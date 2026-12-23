import assert from 'node:assert/strict';
import test from 'node:test';

import { formatPlaceSlug } from '../../src/shared/place/formatPlaceSlug.js';
import {
  resolveCanonicalPlace as resolveCanonicalPlaceRule,
  canApplyKoreaCanonicalAlias,
} from '../../src/shared/place/resolveCanonicalPlace.js';
import { resolveCanonicalPlace } from '../../src/pages/Home/lib/resolveCanonicalPlace.js';
import { getPlaceUrlParam } from '../../src/pages/Home/lib/formatUrlName.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import { resolveGlobeLabelPinFields } from '../../src/pages/Home/lib/resolveGlobeLabelPin.js';
import { applyCanonicalPlaceIdentity } from '../../src/pages/Home/lib/resolveCanonicalPlace.js';
import { ensureLatinPlaceSlug } from '../../src/pages/Home/lib/uiPlaceAssetQuery.js';
import { buildGygActivitiesSearchQuery } from '../../src/components/PlaceCard/tabs/planner/locationRules.js';
import { resolveCanonicalPlaceRedirectPath } from '../../src/edge/canonicalPlaceRedirect.js';
import { isConfirmedMissingPlaceSlug, isPublishedPlaceSlug } from '../../src/edge/publishedPlaceSlugs.js';
import { inferInitialPlaceRouteResolve } from '../../src/pages/Home/lib/placeRouteResolvePolicy.js';
import { canonicalPlaceWriteSlug } from '../../src/pages/Home/lib/placeSlugReadKeys.js';
import { CANONICAL_PLACE_LATIN_REDIRECTS } from '../../src/shared/place/canonicalPlaceLatinRedirects.generated.js';
import {
  escapePostgrestIlikeExact,
  placeStatsNameEnEquals,
} from '../../src/pages/Home/lib/placeStatsSlugHydrate.js';
import {
  auditBasePublishedPlaceSlugRegression,
  classifyBasePublishedSlug,
} from '../audit-canonical-place-slug-base-regression.mjs';
import { stripLatinAdminSuffix } from '../../src/shared/place/resolveCanonicalPlace.js';

test('latin transliteration keeps Nordic letters', () => {
  assert.equal(formatPlaceSlug('Þingeyjarsveit'), 'thingeyjarsveit');
  assert.equal(formatPlaceSlug('Östersund'), 'ostersund');
  assert.equal(formatPlaceSlug('Akureyri'), 'akureyri');
});

test('chuncheon aliases canonicalize and 308', () => {
  for (const input of ['춘천', '춘천시', 'chuncheon-si', 'Chuncheon-si']) {
    assert.equal(resolveCanonicalPlace(input).slug, 'chuncheon', input);
  }
  assert.equal(getPlaceUrlParam({
    slug: 'chuncheon-si',
    name: '춘천시',
    name_en: 'Chuncheon-si',
    lat: 37.8813,
    lng: 127.7298,
    country: '대한민국',
    country_en: 'South Korea',
    uiPlace: true,
  }), 'chuncheon');
  assert.equal(resolvePlaceTargetFromSlug('chuncheon-si')?.slug, 'chuncheon');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/chuncheon-si'), '/place/chuncheon');
  assert.equal(
    resolveCanonicalPlaceRedirectPath('/place/chuncheon-si/planner'),
    '/place/chuncheon/planner',
  );
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/춘천시'), '/place/chuncheon');
});

test('gangwon aliases canonicalize; NK kangwon does not merge', () => {
  for (const input of ['강원', '강원도', '강원특별자치도', 'gangwon-do']) {
    assert.equal(resolveCanonicalPlace(input).slug, 'gangwon', input);
  }
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/gangwon-do'), '/place/gangwon');
  assert.equal(isPublishedPlaceSlug('gangwon'), true);
  assert.equal(resolvePlaceTargetFromSlug('gangwon')?.slug, 'gangwon');

  const nk = {
    slug: 'kangwon',
    name: '강원',
    name_en: 'Kangwon',
    lat: 39.17,
    lng: 127.43,
    country: 'North Korea',
    country_en: 'North Korea',
  };
  assert.equal(canApplyKoreaCanonicalAlias(nk), false);
  assert.notEqual(resolveCanonicalPlaceRule(nk).slug, 'gangwon');
  assert.notEqual(resolveCanonicalPlace(nk).slug, 'gangwon');
});

test('jeju aliases merge; seogwipo stays separate', () => {
  for (const input of ['제주도', '제주시', 'jeju-si']) {
    assert.equal(resolveCanonicalPlace(input).slug, 'jeju', input);
  }
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/jeju-si'), '/place/jeju');
  assert.equal(resolveCanonicalPlace('서귀포').slug, 'seogwipo');
  assert.equal(resolveCanonicalPlace('서귀포시').slug, 'seogwipo');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/서귀포시'), '/place/seogwipo');
});

test('akureyri three entry paths share slug, bilingual names, and tour query', () => {
  const hangulLabel = resolveGlobeLabelPinFields({
    clickedLabel: '아퀴레이리',
    clickedLabelEn: '',
    address: {
      name_en: 'Akureyri',
      name_ko: '아퀴레이리',
      country: '아이슬란드',
      country_en: 'Iceland',
    },
    lat: 65.6835,
    lng: -18.0878,
  });
  const latinLabel = resolveGlobeLabelPinFields({
    clickedLabel: 'Akureyri',
    clickedLabelEn: 'Akureyri',
    address: {
      name_en: 'Akureyri',
      name_ko: '아퀴레이리',
      country: '아이슬란드',
      country_en: 'Iceland',
    },
    lat: 65.6835,
    lng: -18.0878,
  });
  const searchHit = ensureLatinPlaceSlug({
    name: '아퀴레이리',
    name_ko: '아퀴레이리',
    name_en: 'Akureyri',
    country: '아이슬란드',
    country_en: 'Iceland',
    lat: 65.6835,
    lng: -18.0878,
    uiPlace: true,
  });

  for (const pin of [hangulLabel, latinLabel, searchHit]) {
    const identity = applyCanonicalPlaceIdentity({ ...pin, lat: 65.6835, lng: -18.0878, uiPlace: true });
    assert.equal(identity.slug, 'akureyri');
    assert.equal(identity.name_en, 'Akureyri');
    assert.match(String(identity.name || identity.name_ko), /아퀴레이리|Akureyri/);
    assert.ok(buildGygActivitiesSearchQuery(identity));
    assert.equal(getPlaceUrlParam(identity), 'akureyri');
  }
});

test('ostersund keeps korean and latin names', () => {
  const fromKo = resolveCanonicalPlace({
    name: '외스테르순드',
    name_ko: '외스테르순드',
    name_en: 'Östersund',
    country: '스웨덴',
    country_en: 'Sweden',
    lat: 63.1792,
    lng: 14.6357,
  });
  assert.equal(fromKo.slug, 'ostersund');
  assert.equal(formatPlaceSlug('Östersund'), 'ostersund');
  const pin = applyCanonicalPlaceIdentity({
    name: '외스테르순드',
    name_ko: '외스테르순드',
    name_en: 'Östersund',
    uiPlace: true,
    lat: 63.1792,
    lng: 14.6357,
    country_en: 'Sweden',
  });
  assert.equal(pin.slug, 'ostersund');
  assert.equal(pin.name_en, 'Östersund');
  assert.ok(buildGygActivitiesSearchQuery(pin));
});

test('oulu hangul label matches hub within 15km', () => {
  const fields = resolveGlobeLabelPinFields({
    clickedLabel: '오울루',
    clickedLabelEn: '',
    address: {
      name_en: 'Oulu',
      name_ko: '오울루',
      country: '핀란드',
      country_en: 'Finland',
    },
    lat: 65.0121,
    lng: 25.4651,
  });
  assert.equal(fields.slug, 'oulu');
  assert.equal(fields.name, '오울루');
  assert.equal(fields.name_en, 'Oulu');
  assert.equal(getPlaceUrlParam({ ...fields, lat: 65.0121, lng: 25.4651, uiPlace: true }), 'oulu');
});

test('unknown slug stays missing at the catalog edge', () => {
  assert.equal(resolvePlaceTargetFromSlug('not-a-real-slug'), null);
  assert.equal(isConfirmedMissingPlaceSlug('not-a-real-slug'), true);
  assert.equal(inferInitialPlaceRouteResolve('not-a-real-slug', {}).status, 'pending');
});

test('representative canonical routes keep 308 aliases and 404 for missing slugs', () => {
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/chuncheon-si'), '/place/chuncheon');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/gangwon-do'), '/place/gangwon');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/jeju-do'), '/place/jeju');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/jeju-si'), '/place/jeju');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/seogwipo'), null);
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/kangwon'), null);
  assert.equal(resolvePlaceTargetFromSlug('seogwipo')?.slug, 'seogwipo');
  assert.equal(resolveCanonicalPlace('akureyri').slug, 'akureyri');
  assert.equal(resolveCanonicalPlace('ostersund').slug, 'ostersund');
  assert.equal(getPlaceUrlParam({
    name: '외스테르순드',
    name_en: 'Östersund',
    lat: 63.1792,
    lng: 14.6357,
    country_en: 'Sweden',
    uiPlace: true,
  }), 'ostersund');
  assert.equal(isConfirmedMissingPlaceSlug('not-a-real-slug'), true);
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/not-a-real-slug'), null);
});

test('review reads keep the canonical eq query and legacy keys', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../src/hooks/usePlaceReviews.js', import.meta.url), 'utf8');
  assert.match(src, /fetchPlaceReviewRows\(\[placeSlug\]\)/);
  assert.match(src, /\.eq\('place_slug', slugs\[0\]\)/);
  assert.match(src, /\.in\('place_slug', slugs\)/);
});

test('client write keys use the canonical slug', () => {
  assert.equal(canonicalPlaceWriteSlug({
    slug: 'chuncheon-si',
    name: '춘천시',
    name_en: 'Chuncheon-si',
    country: '대한민국',
    lat: 37.8811,
    lng: 127.7298,
  }), 'chuncheon');
});

test('seoul-jung-gu resolves to junggu and does not strip into a 404', () => {
  assert.equal(resolveCanonicalPlace('seoul-jung-gu').slug, 'junggu');
  assert.equal(resolvePlaceTargetFromSlug('seoul-jung-gu')?.slug, 'junggu');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/seoul-jung-gu'), '/place/junggu');
  assert.equal(isPublishedPlaceSlug('junggu'), true);
  assert.equal(stripLatinAdminSuffix('seoul-jung-gu'), 'seoul-jung');
  assert.equal(resolveCanonicalPlaceRule('jung-gu').slug, 'jung-gu');
  assert.equal(resolvePlaceTargetFromSlug('jung-gu')?.slug, 'junggu');
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/jung-gu'), null);
  assert.equal(isPublishedPlaceSlug('jung-gu'), true);
});

test('legacy transliteration slugs 308 to the replacement canonical slug', () => {
  const expected = {
    akovo: 'dakovo',
    brum: 'baerum',
    'duong-ong': 'duong-dong',
    'flor-fjre': 'flor-fjaere',
    garabr: 'gardabaer',
    hafnarfjorur: 'hafnarfjordur',
    'ien-ban': 'dien-ban',
    inowrocaw: 'inowroclaw',
    kbenhavn: 'kobenhavn',
    'konstantynow-odzki': 'konstantynow-lodzki',
    lillestrm: 'lillestrom',
    'mount-flyen-bergen': 'mount-floyen-bergen',
    'mount-sr': 'mount-srd',
    neusa: 'neusass',
    niepoomice: 'niepolomice',
    oawa: 'olawa',
    odz: 'lodz',
    orowo: 'orlowo',
    'phong-ien': 'phong-dien',
    puawy: 'pulawy',
    redowo: 'redlowo',
    'sacre-cur': 'sacre-coeur',
    schelitz: 'schesslitz',
    'sverresborg-trndelag-folk-museum': 'sverresborg-trondelag-folk-museum',
    'vre-holmegate': 'ovre-holmegate',
    wrocaw: 'wroclaw',
  };
  assert.deepEqual(CANONICAL_PLACE_LATIN_REDIRECTS, expected);
  for (const [legacy, canon] of Object.entries(expected)) {
    assert.equal(resolveCanonicalPlaceRule(legacy).slug, canon, legacy);
    assert.equal(resolveCanonicalPlaceRedirectPath(`/place/${legacy}`), `/place/${canon}`, legacy);
    assert.equal(isPublishedPlaceSlug(canon), true, canon);
    assert.ok(resolvePlaceTargetFromSlug(legacy), legacy);
    assert.ok(resolvePlaceTargetFromSlug(canon), canon);
  }
});

test('base 3c2106de published slugs have zero 404 regressions', () => {
  const report = auditBasePublishedPlaceSlugRegression();
  assert.equal(report.baseCount, 12789);
  assert.equal(report.counts[404], 0, report.failures.map((row) => row.slug).join(','));
  assert.equal(report.counts[200] + report.counts[308], 12789);
  assert.equal(classifyBasePublishedSlug('seoul-jung-gu').status, 308);
  assert.equal(classifyBasePublishedSlug('wrocaw').status, 308);
  assert.equal(classifyBasePublishedSlug('chuncheon').status, 200);
});

test('place_stats name_en lookup is case-insensitive and escapes ilike wildcards', async () => {
  assert.equal(escapePostgrestIlikeExact('akureyri'), 'akureyri');
  assert.equal(escapePostgrestIlikeExact('100%_off\\x'), '100\\%\\_off\\\\x');
  assert.equal(placeStatsNameEnEquals('Akureyri', 'akureyri'), true);
  assert.equal(placeStatsNameEnEquals('Akureyri', 'reykjavik'), false);

  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../src/pages/Home/lib/placeStatsSlugHydrate.js', import.meta.url), 'utf8');
  assert.match(src, /\.ilike\('name_en', escapePostgrestIlikeExact\(raw\)\)/);
  assert.doesNotMatch(src, /\.eq\('name_en', raw\)/);
});
