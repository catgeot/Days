import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPlaceChatIntroKeys,
  resolvePlaceChatIntroPersistKey,
  withPlaceChatIntroLocale,
} from '../src/pages/Home/lib/placeChatIntro.js';
import { hubToPlacePin } from '../src/pages/Home/lib/cityAttractionHubs.js';
import { resolveCanonicalPlaceName } from '../src/data/placeNameAliases.js';
import {
  resolveSettlement,
  settlementToPlacePin,
} from '../src/pages/Home/lib/mapboxSettlementPlaces.js';

test('완도 상왕봉 is looked up before the bare 상왕봉 key that also matches 가야산', () => {
  const wando = buildPlaceChatIntroKeys(
    { name: '상왕봉', parentCity: '완도', country: '대한민국' },
    'ko',
  );
  const gayasan = buildPlaceChatIntroKeys(
    { name: '상왕봉', parentCity: '가야산', country: '대한민국' },
    'ko',
  );

  assert.deepEqual(wando, ['완도 상왕봉', '대한민국 상왕봉']);
  assert.deepEqual(gayasan, ['가야산 상왕봉', '대한민국 상왕봉']);
  assert.equal(wando.includes('상왕봉'), false);
  assert.equal(gayasan.includes('상왕봉'), false);
  assert.equal(wando[0], '완도 상왕봉');
  assert.equal(wando[1], '대한민국 상왕봉');
  assert.equal(wando.includes('가야산 상왕봉'), false);
  assert.equal(gayasan.includes('완도 상왕봉'), false);
});

test('places without parentCity keep the country-then-name key order', () => {
  const keys = buildPlaceChatIntroKeys({ name: '상왕봉', country: '대한민국' }, 'ko');
  assert.deepEqual(keys, ['대한민국 상왕봉', '상왕봉']);
});

test('parentCity then country-prefixed name reuses PROD rows (e.g. 경복궁)', () => {
  const keys = buildPlaceChatIntroKeys(
    { name: '경복궁', parentCity: '서울', country: '대한민국' },
    'ko',
  );
  assert.deepEqual(keys, ['서울 경복궁', '대한민국 경복궁']);
  assert.equal(withPlaceChatIntroLocale(keys[1], 'ko'), '대한민국 경복궁');
});

test('en locale uses @en storage for country-prefixed key (Gyeongbokgung)', () => {
  const keys = buildPlaceChatIntroKeys(
    {
      name: '경복궁',
      name_en: 'Gyeongbokgung Palace',
      parentCity: '서울',
      country: '대한민국',
      country_en: 'South Korea',
    },
    'en',
  );
  assert.deepEqual(keys, ['서울 Gyeongbokgung Palace', 'South Korea Gyeongbokgung Palace']);
  assert.equal(
    withPlaceChatIntroLocale(keys[1], 'en'),
    'South Korea Gyeongbokgung Palace@en',
  );
});

test('SETTLEMENT_INTRO_PARENT_ONLY_IDS: gangneung-gyo-dong keys only 강릉 교동', () => {
  const gangneungGyodong = {
    id: 'settlement-gangneung-gyo-dong',
    placeId: 'gangneung-gyo-dong',
    hubId: 'gangneung',
    name: '교동',
    parentCity: '강릉',
    country: '대한민국',
  };
  assert.deepEqual(buildPlaceChatIntroKeys(gangneungGyodong, 'ko'), ['강릉 교동']);
});

test('unlisted settlement 속초 설악동: same keys as main parentCity spot', () => {
  const hit = resolveSettlement('설악동');
  assert.ok(hit, '설악동 SSOT');
  const pin = settlementToPlacePin(hit.row, hit.settlement);
  const keys = buildPlaceChatIntroKeys(pin, 'ko');
  assert.deepEqual(keys, ['속초 설악동', '대한민국 설악동']);
  const mainEquivalent = buildPlaceChatIntroKeys(
    { name: '설악동', parentCity: '속초', country: '대한민국' },
    'ko',
  );
  assert.deepEqual(keys, mainEquivalent);
});

test('강화 교동 (non-settlement): country-prefixed 대한민국 교동 still in key list', () => {
  const ganghwaGyodong = { name: '교동', parentCity: '강화', country: '대한민국' };
  const keys = buildPlaceChatIntroKeys(ganghwaGyodong, 'ko');
  assert.equal(keys[0], '강화 교동');
  assert.equal(keys[1], '대한민국 교동');
});

test('Japan 쓰시마 hub and 대마도 travel spot share canonical place_chat_intro key', () => {
  const tsushimaHub = hubToPlacePin({
    hubId: 'tsushima',
    name: '쓰시마',
    name_en: 'Tsushima',
    country: '일본',
    country_en: 'Japan',
  });
  const daemadoSpot = {
    slug: 'tsushima',
    name: '대마도',
    name_en: 'Tsushima (Daemado)',
    country: '일본',
    country_en: 'Japan',
  };
  const hubKeys = buildPlaceChatIntroKeys(tsushimaHub, 'ko');
  const spotKeys = buildPlaceChatIntroKeys(daemadoSpot, 'ko');
  assert.equal(hubKeys[0], '일본 대마도');
  assert.equal(spotKeys[0], '일본 대마도');
  assert.equal(hubKeys[0], spotKeys[0]);
  assert.ok(hubKeys.includes('일본 쓰시마'), 'lookup retains alias country+name');
  assert.ok(hubKeys.includes('쓰시마'), 'lookup retains original bare name');
  assert.equal(resolvePlaceChatIntroPersistKey(tsushimaHub, 'ko'), '일본 대마도');
  assert.equal(resolvePlaceChatIntroPersistKey(daemadoSpot, 'ko'), '일본 대마도');
});

test('en locale: Tsushima hub aliases to Tsushima (Daemado) with original lookup candidates', () => {
  const tsushimaHub = {
    name: '쓰시마',
    name_en: 'Tsushima',
    country: '일본',
    country_en: 'Japan',
  };
  const keys = buildPlaceChatIntroKeys(tsushimaHub, 'en');
  assert.equal(keys[0], 'Japan Tsushima (Daemado)');
  assert.ok(keys.includes('Japan Tsushima'));
  assert.ok(keys.includes('Tsushima'));
  assert.equal(withPlaceChatIntroLocale(keys[0], 'en'), 'Japan Tsushima (Daemado)@en');
});

test('place name alias is country-scoped (대한민국 쓰시마 unaffected)', () => {
  const resolved = resolveCanonicalPlaceName('쓰시마', '대한민국', 'ko');
  assert.equal(resolved.aliased, false);
  assert.equal(resolved.canonical, '쓰시마');
  const keys = buildPlaceChatIntroKeys({ name: '쓰시마', country: '대한민국' }, 'ko');
  assert.equal(keys[0], '대한민국 쓰시마');
});

test('non-aliased places unchanged (도쿄)', () => {
  const keys = buildPlaceChatIntroKeys({ name: '도쿄', country: '일본' }, 'ko');
  assert.deepEqual(keys, ['일본 도쿄', '도쿄']);
});
