#!/usr/bin/env node
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import {
  resolvePlaceHeaderEyebrow,
  resolvePlaceHeaderLocality,
} from '../../src/pages/Home/lib/placeHeaderLocality.js';
import { mergeMrtStayFetchQuery } from '../../src/utils/mrtStayQuery.js';
import { resolveMrtTnaQuery } from '../../src/utils/mrtTnaQuery.js';
import { resolveGalleryStockQuery } from '../../src/pages/Home/lib/uiPlaceAssetQuery.js';
import {
  galleryUnsplashSearchQuery,
  resolveGallerySaveTarget,
} from '../../src/utils/gallerySaveGuard.js';
import { resolveTourApiPlace } from '../../src/utils/tourApiMatch.js';
import { buildPlaceChatIntroKeys } from '../../src/pages/Home/lib/placeChatIntro.js';
import { resolvePlaceCrossLinks } from '../../src/pages/Home/lib/resolvePlaceCrossLinks.js';
import { buildPlacePlannerPath } from '../../src/utils/placePlannerPath.js';
import { toDestinationRef } from '../../src/pages/Home/lib/exploreRecentHistory.js';
import { listCityAttractionHubs } from '../../src/pages/Home/lib/cityAttractionHubs.js';
import { PUBLISHED_PLACE_SLUG_LIST } from '../../src/edge/publishedPlaceSlugs.generated.js';
import { getLocalizedCountryName } from '../../src/components/PlaceCard/common/locationDisplay.js';
import { isPlaceholderCountry } from '../../src/utils/travelSpotResolve.js';

const REGION_47_COUNTRIES = new Set([
  '마카오',
  '하와이',
  '남극',
  '사하라',
  '미드웨이 환초',
  '영국령 세인트 헬레나',
  '프랑스령 레위니옹',
  '프랑스 남부 연방 영토',
  '바다',
  '스코틀랜드',
  '영국령 어센션 섬',
  '영국령 트리스탄 다 쿠냐',
]);

function mainHeaderEyebrow(location, locale = 'ko') {
  const rawCountry = getLocalizedCountryName(location, locale);
  const countryLabel = isPlaceholderCountry(rawCountry) ? '' : rawCountry;
  return resolvePlaceHeaderLocality(location, locale) || countryLabel;
}

const SLUGS = ['jinhae', 'hwacheon', 'saha-dadaepo-beach', 'valencia', 'pokhara', 'harbin'];

const MAIN_REQUEST_FINGERPRINTS = {
  jinhae: {
    stayKeyword: '창원',
    stayAlts: ['진해', 'Jinhae'],
    stayCountry: '한국',
    tnaKeyword: '창원',
    tnaAlts: ['진해'],
    galleryPrimary: 'Jinhae',
    unsplash: 'Jinhae South Korea',
    tourPhoto: '진해',
    intro: ['창원 진해', '대한민국 진해'],
    planner: '/place/jinhae/planner',
    recentCountry: '대한민국',
    collections: ['마산 가고파꼬부랑길', '진해 제황산공원', '창원 용지공원', '창원 주남저수지', '창원 진해군항제'],
    festivalHrefs: [],
    attractions: ['창원 주남저수지', '창원 진해군항제', '진해 제황산공원', '창원 용지공원', '마산 가고파꼬부랑길'],
  },
  hwacheon: {
    stayKeyword: '화천',
    stayAlts: ['Hwacheon'],
    stayCountry: '한국',
    tnaKeyword: '화천',
    tnaAlts: [],
    galleryPrimary: 'Hwacheon',
    unsplash: 'Hwacheon South Korea',
    tourPhoto: '화천',
    intro: ['대한민국 화천', '화천'],
    planner: '/place/hwacheon/planner',
    recentCountry: '대한민국',
    collections: ['비수구미계곡', '파로호', '평화의댐', '화천 붕어섬'],
    festivalHrefs: [],
    attractions: ['평화의댐', '파로호', '화천 붕어섬', '비수구미계곡', '딴산'],
  },
  'saha-dadaepo-beach': {
    stayKeyword: '사하',
    stayAlts: [],
    stayCountry: '한국',
    tnaKeyword: '사하',
    tnaAlts: ['사하 다대포해수욕장'],
    galleryPrimary: 'Saha Dadaepo Beach',
    unsplash: 'Saha Dadaepo Beach South Korea',
    tourPhoto: '사하 다대포해수욕장',
    intro: ['대한민국 사하 다대포해수욕장', '사하 다대포해수욕장'],
    planner: '/place/saha-dadaepo-beach/planner',
    recentCountry: '대한민국',
    collections: [],
    festivalHrefs: [],
    attractions: ['사하 다대포해수욕장', '사하 감천문화마을', '사하 암남공원', '사하 을숙도', '사하 몰운대'],
  },
  valencia: {
    stayKeyword: '발렌시아',
    stayAlts: ['Valencia'],
    stayCountry: '스페인',
    tnaKeyword: '발렌시아',
    tnaAlts: ['Valencia'],
    galleryPrimary: 'Valencia Spain',
    unsplash: 'Valencia Spain',
    tourPhoto: '',
    intro: ['스페인 발렌시아', '발렌시아'],
    planner: '/place/valencia/planner',
    recentCountry: '스페인',
    collections: [],
    festivalHrefs: [],
    attractions: ['예술과학도시', '발렌시아 대성당', '중앙시장 발렌시아', '실크거래소', '투리아 정원'],
  },
  pokhara: {
    stayKeyword: '포카라',
    stayAlts: ['Pokhara'],
    stayCountry: '네팔',
    tnaKeyword: '포카라',
    tnaAlts: ['Pokhara'],
    galleryPrimary: 'Pokhara Nepal',
    unsplash: 'Pokhara Nepal',
    tourPhoto: '',
    intro: ['네팔 포카라', '포카라'],
    planner: '/place/pokhara/planner',
    recentCountry: '네팔',
    collections: [],
    festivalHrefs: [],
    attractions: ['포카라 페와호', '포카라 세계평화탑', '포카라 사라앙코트', '포카라 데비스폴스', '포카라 구파테쇼르동굴'],
  },
  harbin: {
    stayKeyword: '하얼빈',
    stayAlts: ['Harbin'],
    stayCountry: '중국',
    tnaKeyword: '하얼빈',
    tnaAlts: ['Harbin'],
    galleryPrimary: 'Harbin China',
    unsplash: 'Harbin China',
    tourPhoto: '',
    intro: ['중국 하얼빈', '하얼빈'],
    planner: '/place/harbin/planner',
    recentCountry: '중국',
    collections: [],
    festivalHrefs: [],
    attractions: ['하얼빈 성소피아성당', '하얼빈 중앙대가', '하얼빈 태양섬', '하얼빈 빙설대세계', '하얼빈 조호둔공원'],
  },
};

test('헤더 표시만 바꾸고 기존 지역 함수 값은 main과 같아요', () => {
  const valencia = resolvePlaceTargetFromSlug('valencia');
  const pokhara = resolvePlaceTargetFromSlug('pokhara');
  const jinhae = resolvePlaceTargetFromSlug('jinhae');
  const dadaepo = resolvePlaceTargetFromSlug('saha-dadaepo-beach');
  assert.equal(resolvePlaceHeaderLocality(valencia, 'ko'), '발렌시아시');
  assert.equal(resolvePlaceHeaderLocality(pokhara, 'ko'), '포카라시');
  assert.equal(resolvePlaceHeaderLocality(jinhae, 'ko'), '창원시');
  assert.equal(resolvePlaceHeaderLocality(dadaepo, 'ko'), '부산 사하구');
  assert.equal(resolvePlaceHeaderEyebrow(valencia, 'ko'), '스페인');
  assert.equal(resolvePlaceHeaderEyebrow(pokhara, 'ko'), '네팔');
  assert.equal(resolvePlaceHeaderEyebrow(jinhae, 'ko'), '대한민국 · 창원시');
  assert.equal(resolvePlaceHeaderEyebrow(dadaepo, 'ko'), '대한민국 · 부산 사하구');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('seoul'), 'ko'), '대한민국');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('hawaii'), 'ko'), '하와이');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('guam'), 'ko'), '미국령');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('guam'), 'en'), 'U.S. territory');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('saipan'), 'ko'), '미국령');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('singapore'), 'ko'), '');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('singapore'), 'en'), '');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('maldives'), 'ko'), '');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('edinburgh'), 'ko'), '스코틀랜드');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('ruins-of-st-pauls'), 'ko'), '마카오');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('hong-kong'), 'ko'), '중국');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('macau'), 'ko'), '중국');
  assert.equal(resolvePlaceHeaderEyebrow(valencia, 'en'), 'Spain');
  assert.equal(resolvePlaceHeaderEyebrow(jinhae, 'en'), 'South Korea · Changwon-si');
  assert.equal(resolvePlaceTargetFromSlug('guam')?.country, '괌');
});

test('지역 47곳·타히티·버뮤다·그린란드 헤더는 main과 같아요', () => {
  const regionPins = [];
  for (const slug of PUBLISHED_PLACE_SLUG_LIST) {
    const pin = resolvePlaceTargetFromSlug(slug);
    if (!pin) continue;
    if (!REGION_47_COUNTRIES.has(String(pin.country || '').trim())) continue;
    regionPins.push(pin);
    assert.equal(
      resolvePlaceHeaderEyebrow(pin, 'ko'),
      mainHeaderEyebrow(pin, 'ko'),
      `${slug} ko`,
    );
    assert.equal(
      resolvePlaceHeaderEyebrow(pin, 'en'),
      mainHeaderEyebrow(pin, 'en'),
      `${slug} en`,
    );
  }
  assert.equal(regionPins.length, 47);
  for (const slug of ['tahiti', 'bermuda', 'greenland', 'midway-atoll', 'st-helena', 'la-reunion']) {
    const pin = resolvePlaceTargetFromSlug(slug);
    assert.ok(pin, slug);
    assert.equal(resolvePlaceHeaderEyebrow(pin, 'ko'), mainHeaderEyebrow(pin, 'ko'), `${slug} ko`);
    assert.equal(resolvePlaceHeaderEyebrow(pin, 'en'), mainHeaderEyebrow(pin, 'en'), `${slug} en`);
  }
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('tahiti'), 'ko'), '프랑스령 폴리네시아');
  assert.equal(resolvePlaceHeaderEyebrow(resolvePlaceTargetFromSlug('hawaii'), 'ko'), '하와이');
});

test('진해·화천·다대포·발렌시아·포카라·하얼빈 요청 키는 헤더 문구와 분리돼요', () => {
  globalThis.__VITE_ENV__.VITE_GATEO_PLACE_CROSSLINK = '1';
  const now = new Date('2026-06-15T00:00:00Z');
  for (const slug of SLUGS) {
    const pin = resolvePlaceTargetFromSlug(slug);
    const expected = MAIN_REQUEST_FINGERPRINTS[slug];
    const stay = mergeMrtStayFetchQuery(pin);
    const tna = resolveMrtTnaQuery(pin);
    const gallery = resolveGalleryStockQuery(pin);
    const unsplash = galleryUnsplashSearchQuery(
      gallery.primaryQuery,
      resolveGallerySaveTarget(pin, slug),
    );
    const tour = resolveTourApiPlace(pin);
    const links = resolvePlaceCrossLinks(pin, { locale: 'ko', now });
    const hub = listCityAttractionHubs().find((row) => row.hubId === pin.hubId);
    assert.equal(stay.keyword, expected.stayKeyword, `${slug} stay keyword`);
    assert.deepEqual(stay.altKeywords, expected.stayAlts, `${slug} stay alts`);
    assert.equal(stay.countryHint, expected.stayCountry, `${slug} stay country`);
    assert.equal(tna.keyword, expected.tnaKeyword, `${slug} tna keyword`);
    assert.deepEqual(tna.altKeywords, expected.tnaAlts, `${slug} tna alts`);
    assert.equal(gallery.primaryQuery, expected.galleryPrimary, `${slug} gallery`);
    assert.equal(unsplash, expected.unsplash, `${slug} unsplash`);
    assert.equal(String(tour?.photoKeyword || ''), expected.tourPhoto, `${slug} tour photo`);
    assert.deepEqual(buildPlaceChatIntroKeys(pin, 'ko'), expected.intro, `${slug} intro`);
    assert.equal(buildPlacePlannerPath(pin.slug || slug), expected.planner, `${slug} planner`);
    assert.equal(toDestinationRef(pin)?.country, expected.recentCountry, `${slug} recent`);
    assert.deepEqual(
      (links.collections || []).map((row) => row.name || row.title),
      expected.collections,
      `${slug} collections`,
    );
    assert.deepEqual(
      (links.festivals || []).map((row) => row.href),
      expected.festivalHrefs,
      `${slug} festival hrefs`,
    );
    assert.deepEqual(
      (hub?.attractions || []).slice(0, 5).map((row) => row.name),
      expected.attractions,
      `${slug} attractions`,
    );
    const header = resolvePlaceHeaderEyebrow(pin, 'ko');
    assert.equal(String(stay.keyword).includes('대한민국 ·'), false, `${slug} stay leaked header`);
    assert.equal(String(gallery.primaryQuery).includes(header) && header.includes('·'), false);
  }
});
