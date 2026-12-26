#!/usr/bin/env node
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attractionToPlacePin,
  listCityAttractionHubs,
  resolveHubPlaceFromSlug,
} from '../../src/pages/Home/lib/cityAttractionHubs.js';
import {
  resolvePlaceHeaderEyebrow,
  resolvePlaceHeaderLocality,
} from '../../src/pages/Home/lib/placeHeaderLocality.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import { listPlaceNearbyChips, roundedCoordKey } from '../../src/pages/Home/lib/placeNearbyChips.js';
import { getRelatedPlaces } from '../../src/pages/Home/hooks/useSearchEngine.js';
import { buildHybridSearchSuggestions } from '../../src/pages/Home/lib/searchSuggestions.js';
import { buildExploreSiteSearchHybridSuggestions } from '../../src/pages/Home/lib/exploreSiteSearchHybrid.js';
import { buildKoreaTourTitleEnterDisambiguation } from '../../src/pages/Home/lib/exploreKoreaTourTitleCandidates.js';
import { haversineKm } from '../../src/pages/Home/lib/searchHomonymRegion.js';

const BEACH_SLUG = 'saha-dadaepo-beach';

function restaurant(title, addr1, lat, lng, id) {
  return {
    title,
    contentId: id,
    contentTypeId: '39',
    cat1: 'A05',
    addr1,
    mapy: lat,
    mapx: lng,
  };
}

test('다대포 헤더는 허브 alias의 부산 사하구만 보여요', () => {
  const pin = resolveHubPlaceFromSlug(BEACH_SLUG);
  assert.ok(pin, 'saha-dadaepo-beach pin');
  assert.equal(resolvePlaceHeaderLocality(pin, 'ko'), '부산 사하구');
  const en = resolvePlaceHeaderLocality(pin, 'en');
  assert.match(en, /Busan/);
  assert.match(en, /Saha/);
  assert.equal(resolvePlaceHeaderLocality({ name: '없는곳', lat: 1, lng: 1 }, 'ko'), '');
  assert.equal(
    resolvePlaceHeaderLocality({ name: '테스트', addr1: '부산광역시 사하구 다대동' }, 'ko'),
    '부산 사하구',
  );
});

test('해외 허브는 나라, 국내 시군구는 나라와 함께, 지역 나라는 그대로예요', () => {
  const valencia = resolvePlaceTargetFromSlug('valencia');
  const pokhara = resolvePlaceTargetFromSlug('pokhara');
  const jinhae = resolvePlaceTargetFromSlug('jinhae');
  const dadaepo = resolvePlaceTargetFromSlug(BEACH_SLUG);
  const seoul = resolvePlaceTargetFromSlug('seoul');
  const hawaii = resolvePlaceTargetFromSlug('hawaii');
  assert.ok(valencia, 'valencia pin');
  assert.ok(pokhara, 'pokhara pin');
  assert.ok(jinhae, 'jinhae pin');
  assert.ok(dadaepo, 'dadaepo pin');
  assert.ok(seoul, 'seoul pin');
  assert.ok(hawaii, 'hawaii pin');
  assert.equal(resolvePlaceHeaderLocality(valencia, 'ko'), '발렌시아시');
  assert.equal(resolvePlaceHeaderLocality(pokhara, 'ko'), '포카라시');
  assert.equal(resolvePlaceHeaderLocality(jinhae, 'ko'), '창원시');
  assert.equal(resolvePlaceHeaderEyebrow(valencia, 'ko'), '스페인');
  assert.equal(resolvePlaceHeaderEyebrow(pokhara, 'ko'), '네팔');
  assert.equal(resolvePlaceHeaderEyebrow(jinhae, 'ko'), '대한민국 · 창원시');
  assert.equal(resolvePlaceHeaderEyebrow(dadaepo, 'ko'), '대한민국 · 부산 사하구');
  assert.equal(resolvePlaceHeaderEyebrow(seoul, 'ko'), '대한민국');
  assert.equal(resolvePlaceHeaderEyebrow(hawaii, 'ko'), '하와이');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('guam'), 'ko'), '미국령');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('singapore'), 'ko'), '');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('tahiti'), 'ko'), '프랑스령 폴리네시아');
  assert.equal(resolvePlaceHeaderEyebrow(valencia, 'en'), 'Spain');
  assert.equal(resolvePlaceHeaderEyebrow(jinhae, 'en'), 'South Korea · Changwon-si');
  assert.equal(hawaii.country, '하와이');
  assert.equal(resolvePlaceTargetFromSlug('guam')?.country, '괌');
});

test('다대포 하단 칩은 좌표 근처 명소만, 없으면 비워요', () => {
  const pin = resolveHubPlaceFromSlug(BEACH_SLUG);
  const chips = listPlaceNearbyChips(pin);
  assert.ok(chips.length >= 1);
  assert.ok(chips.length <= 6);
  assert.ok(chips.some((chip) => /감천|몰운대|을숙도|암남|하단/.test(chip.name)));
  for (const chip of chips) {
    const km = haversineKm(pin.lat, pin.lng, chip.data.lat, chip.data.lng);
    assert.ok(km <= 20, `${chip.name} ${km}`);
    assert.equal(chip.data.country, '대한민국');
    assert.equal(chip.isBridge, false);
  }
  assert.deepEqual(listPlaceNearbyChips({ name: '좌표없음' }), []);
  assert.deepEqual(getRelatedPlaces(null), []);
  const related = getRelatedPlaces(pin);
  assert.deepEqual(
    related.map((chip) => chip.name),
    chips.map((chip) => chip.name),
  );
  const gamcheon = chips.filter((chip) => /감천/.test(chip.name));
  assert.equal(gamcheon.length, 1, gamcheon.map((c) => c.name).join(', '));
  assert.equal(gamcheon[0]?.name, '사하 감천문화마을');
});

test('주변 칩은 소수 넷째자리 좌표 기준으로 중복되지 않아요', () => {
  for (const hub of listCityAttractionHubs()) {
    for (const attraction of hub?.attractions || []) {
      const pin = attractionToPlacePin(hub, attraction);
      const lat = Number(pin.lat);
      const lng = Number(pin.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const chips = listPlaceNearbyChips(pin);
      const seen = new Set();
      for (const chip of chips) {
        const key = roundedCoordKey(chip.data.lat, chip.data.lng);
        assert.ok(key, `${pin.name}: chip missing coords ${chip.name}`);
        assert.equal(
          seen.has(key),
          false,
          `${pin.name}: duplicate chip coords ${key} (${chip.name})`,
        );
        seen.add(key);
      }
    }
  }
});

test('다대포 제안은 한 지역 장소 기준으로 먼 식당을 빼요', async () => {
  const items = await buildHybridSearchSuggestions('다대포', {
    includeMapbox: false,
    tourTitleLookupRows: async () => [],
    restaurantLookupItems: async () => [
      restaurant('다대포횟집', '서울특별시 중구', 37.56, 126.97, 'd1'),
      restaurant('다대포칼국수', '경기도 수원시 팔달구', 37.26, 127.03, 'd2'),
      restaurant('다대포해물', '충청북도 청주시 상당구', 36.64, 127.49, 'd3'),
      restaurant('다대포해변식당', '부산광역시 사하구', 35.05, 128.96, 'd4'),
    ],
  });
  const names = items.map((item) => item.name);
  assert.ok(names.some((name) => name.includes('다대포해수욕장')), names.join(' | '));
  assert.ok(names.includes('다대포해변식당'));
  assert.equal(names.includes('다대포횟집'), false);
  assert.equal(names.includes('다대포칼국수'), false);
  assert.equal(names.includes('다대포해물'), false);
  const beachAt = names.findIndex((name) => name.includes('다대포해수욕장'));
  const restaurantAt = names.indexOf('다대포해변식당');
  assert.ok(beachAt >= 0 && beachAt < restaurantAt);
});

test('Enter 하이브리드가 멈추면 로컬 다대포로 끝나요', async () => {
  const started = Date.now();
  const items = await buildExploreSiteSearchHybridSuggestions('다대포', {
    deadlineMs: 40,
    hybridOpts: {
      includeMapbox: false,
      tourTitleLookupRows: () => new Promise(() => {}),
      restaurantLookupItems: () => new Promise(() => {}),
    },
  });
  assert.ok(Date.now() - started < 500);
  assert.ok(items.some((item) => String(item.name).includes('다대포')));
});

test('Tour 제목 조회가 멈추면 Enter 분기는 null로 끝나요', async () => {
  const started = Date.now();
  const result = await buildKoreaTourTitleEnterDisambiguation('다대포', {
    deadlineMs: 30,
    lookupRows: () => new Promise(() => {}),
  });
  assert.equal(result, null);
  assert.ok(Date.now() - started < 400);
});
