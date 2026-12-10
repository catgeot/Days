import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isGalleryMooniEnIntroValid,
  isGalleryMooniKoIntroValid,
  resolveGalleryOverviewFixed,
  shouldFetchGalleryOverviewHydration,
  splitPlaceOverview,
} from '../../src/components/PlaceCard/common/placeOverviewText.js';
import {
  galleryDisplaysEnglishOverview,
  resolveGalleryOverviewLocaleNotices,
  shouldShowMobileGalleryOverviewSection,
} from '../../src/components/PlaceCard/common/galleryOverviewLocaleNotices.js';
import { overviewTextIsKoreanOnly } from '../../src/pages/Home/lib/placeSeoText.js';
import {
  hydratePlaceGalleryOverview,
  resetPlaceGalleryOverviewCacheForTests,
} from '../../src/pages/Home/lib/hydratePlaceGalleryOverview.js';

const yapLikePin = {
  slug: 'yap',
  name: 'Yap',
  name_en: 'Yap',
  country: '미크로네시아',
  desc: '야프는 미크로네시아 연방의 돌돈화로 유명한 섬으로, 전통 돌돈 통화와 잠수·문화 체험이 알려져 있습니다.',
  placeChatIntroApplied: true,
};

test('EN yap-like — hide koreanGuide when English overview body shows', () => {
  const enBody = 'Yap is known for stone money and traditional Pacific Island culture.';
  assert.equal(galleryDisplaysEnglishOverview({ locale: 'en', fixedOverview: enBody }), true);
  const notices = resolveGalleryOverviewLocaleNotices({
    locale: 'en',
    location: yapLikePin,
    showDescriptionInKoreanLabel: false,
    fixedOverview: enBody,
  });
  assert.equal(notices.showKoreanGuideNotice, false);
});

test('mobile section — EN koreanGuide when body empty', () => {
  const pin = {
    slug: 'donggureung-royal-tombs',
    name: '동구릉',
    desc: '경기 구리·남양주 조선 왕릉군으로 유네스코 세계문화유산입니다.',
  };
  const notices = resolveGalleryOverviewLocaleNotices({
    locale: 'en',
    location: pin,
    showDescriptionInKoreanLabel: false,
  });
  assert.equal(notices.showKoreanGuideNotice, true);
  assert.equal(
    shouldShowMobileGalleryOverviewSection({
      curationOverview: '',
      fixedOverview: '',
      overviewQuery: '',
      localeNotices: notices,
    }),
    true,
  );
});

test('KO overview — MOONi hydrate wins over SSOT body when present', () => {
  const { fixed } = splitPlaceOverview(yapLikePin, 'ko');
  assert.match(fixed, /야프/);
  assert.equal(
    shouldFetchGalleryOverviewHydration({
      locale: 'ko',
      baseFixed: fixed,
      curation: '',
      location: yapLikePin,
      flagOn: true,
    }),
    true,
  );
  const mooniKo = '야프는 돌돈 통화로 이름난 미크로네시아의 섬입니다.';
  const merged = resolveGalleryOverviewFixed({
    baseFixed: fixed,
    hydratedFixed: mooniKo,
    locale: 'ko',
    flagOn: true,
  });
  assert.equal(merged, mooniKo);
});

test('KO marrakech-like — readonly hydrate fetches place_chat_intro', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const marrakech = {
    slug: 'marrakech',
    name: '마라케시',
    country: '모로코',
    desc: '붉은 성벽으로 둘러싸인 모로코의 천일야화 도시입니다. 제마 엘 프나 광장의 혼돈과 아름다운 리아드(전통 가옥)가 강렬하게 대비됩니다.',
  };
  const mooni = '붉은 성벽으로 둘러싸인 모로코 마라케시는 천년의 역사가 살아 숨 쉬는 곳입니다.';
  let introCalls = 0;
  const hydrated = await hydratePlaceGalleryOverview(marrakech, {
    lng: 'ko',
    readIntro: async () => {
      introCalls += 1;
      return mooni;
    },
    readTour: async () => '',
  });
  assert.equal(introCalls, 1);
  assert.equal(hydrated, mooni);
  const { fixed: base } = splitPlaceOverview(marrakech, 'ko');
  assert.match(base, /천일야화/);
  const merged = resolveGalleryOverviewFixed({
    baseFixed: base,
    hydratedFixed: hydrated,
    locale: 'ko',
    flagOn: true,
  });
  assert.equal(merged, mooni);
  resetPlaceGalleryOverviewCacheForTests();
});

test('EN @en intro valid — MOONi hydrate wins over fixed English body', () => {
  const fixedEn = 'Explore London with landmarks, museums, and the Thames.';
  const mooniEn =
    'London layers royal history, free world-class museums, and West End theatre along the River Thames.';
  assert.equal(isGalleryMooniEnIntroValid(mooniEn), true);
  const merged = resolveGalleryOverviewFixed({
    baseFixed: fixedEn,
    hydratedFixed: mooniEn,
    locale: 'en',
    flagOn: true,
  });
  assert.equal(merged, mooniEn);
});

test('EN @en intro invalid — Hangul falls back to fixed English', () => {
  const fixedEn = 'Fixed English catalog description for display.';
  const bad = '런던은 강과 왕실이 어우러진 도시입니다.';
  assert.equal(isGalleryMooniEnIntroValid(bad), false);
  assert.equal(
    resolveGalleryOverviewFixed({
      baseFixed: fixedEn,
      hydratedFixed: bad,
      locale: 'en',
      flagOn: true,
    }),
    fixedEn,
  );
});

test('EN @en intro invalid — draft / prompt markers fall back', () => {
  const fixedEn = 'Fallback English body.';
  const cases = [
    'Draft: London is a great city for travelers.',
    'TODO rewrite this London summary later.',
    'Note: This is placeholder copy about London.',
    'As an AI, here is a summary of London.',
    'Here is an overview of London for tourists.',
    '[London travel guide content pending]',
    '# London\nA capital on the Thames.',
  ];
  for (const bad of cases) {
    assert.equal(isGalleryMooniEnIntroValid(bad), false, bad);
    assert.equal(
      resolveGalleryOverviewFixed({
        baseFixed: fixedEn,
        hydratedFixed: bad,
        locale: 'en',
        flagOn: true,
      }),
      fixedEn,
    );
  }
});

test('EN @en intro invalid — leading label prefixes fall back', () => {
  const fixedEn = 'Fixed English fallback for labeled draft intros.';
  const prefixes = [
    'Summary: London spans royal history and the River Thames.',
    'overview: London pairs museums with West End theatre.',
    'Intro: London is a global capital of culture.',
    'Introduction: London welcomes visitors year-round.',
    'Description: London stretches along the Thames.',
    'tl;dr: London is worth a long weekend.',
  ];
  for (const bad of prefixes) {
    assert.equal(isGalleryMooniEnIntroValid(bad), false, bad);
    assert.equal(
      resolveGalleryOverviewFixed({
        baseFixed: fixedEn,
        hydratedFixed: bad,
        locale: 'en',
        flagOn: true,
      }),
      fixedEn,
    );
  }
});

test('KO intro invalid — leading Korean label prefixes fall back', () => {
  const fixedKo = '붉은 성벽으로 둘러싸인 모로코의 천일야화 도시입니다. 제마 엘 프나 광장의 혼돈과 아름다운 리아드가 대비됩니다.';
  const prefixes = [
    '요약: 마라케시는 붉은 성벽과 메디나가 살아 있는 도시입니다.',
    '개요: 마라케시 메디나는 향과 색이 겹치는 골목이 많습니다.',
    '소개: 마라케시는 모로코에서 가장 인기 있는 여행지 중 하나입니다.',
  ];
  for (const bad of prefixes) {
    assert.equal(isGalleryMooniKoIntroValid(bad), false, bad);
    assert.equal(
      resolveGalleryOverviewFixed({
        baseFixed: fixedKo,
        hydratedFixed: bad,
        locale: 'ko',
        flagOn: true,
      }),
      fixedKo,
    );
  }
});

test('EN @en intro invalid — truncated sentence falls back', () => {
  const fixedEn = 'Complete English fallback sentence for the gallery.';
  const cases = [
    'London blends history and modern culture along the Thames',
    'Prague old town overlooks the Vltava river and bridges…',
    'Marrakech medina buzzes with souks and riads...',
  ];
  for (const bad of cases) {
    assert.equal(isGalleryMooniEnIntroValid(bad), false, bad);
    assert.equal(
      resolveGalleryOverviewFixed({
        baseFixed: fixedEn,
        hydratedFixed: bad,
        locale: 'en',
        flagOn: true,
      }),
      fixedEn,
    );
  }
});

test('EN in-page — fetch hydrate when base is Korean-only', () => {
  const { fixed: enBase } = splitPlaceOverview(yapLikePin, 'en');
  assert.equal(overviewTextIsKoreanOnly(enBase), true);
  assert.equal(
    shouldFetchGalleryOverviewHydration({
      locale: 'en',
      baseFixed: enBase,
      curation: '',
      location: yapLikePin,
      flagOn: true,
    }),
    true,
  );
});

test('KO→EN switch — hydrated EN replaces Korean placeholder body', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const { fixed: enBase } = splitPlaceOverview(yapLikePin, 'en');
  const enIntro = 'Yap is known for its stone money and traditional Pacific Island culture.';
  const hydrated = await hydratePlaceGalleryOverview(yapLikePin, {
    lng: 'en',
    readIntro: async () => enIntro,
    readTour: async () => '',
  });
  assert.equal(hydrated, enIntro);
  const merged = resolveGalleryOverviewFixed({
    baseFixed: enBase,
    hydratedFixed: hydrated,
    locale: 'en',
    flagOn: true,
  });
  assert.equal(merged, enIntro);
  assert.equal(overviewTextIsKoreanOnly(merged), false);
  resetPlaceGalleryOverviewCacheForTests();
});

test('EN→KO switch — Korean base wins without stale EN hydrate', () => {
  const { fixed: koBase } = splitPlaceOverview(yapLikePin, 'ko');
  const merged = resolveGalleryOverviewFixed({
    baseFixed: koBase,
    hydratedFixed: 'Stale English summary from prior locale.',
    locale: 'ko',
    flagOn: true,
  });
  assert.match(merged, /야프/);
  assert.doesNotMatch(merged, /Stale English/);
});

test('EN — stale KO hydrate from prior locale must not display', () => {
  const staleKoHydrate = '추크 라군은 수중 박물관으로 불리는 곳입니다.';
  const merged = resolveGalleryOverviewFixed({
    baseFixed: '',
    hydratedFixed: staleKoHydrate,
    locale: 'en',
    flagOn: true,
  });
  assert.equal(merged, '');
  const withEnHydrate = resolveGalleryOverviewFixed({
    baseFixed: staleKoHydrate,
    hydratedFixed: 'Chuuk Lagoon is known for WWII shipwreck diving.',
    locale: 'en',
    flagOn: true,
  });
  assert.match(withEnHydrate, /Chuuk/);
  assert.equal(overviewTextIsKoreanOnly(withEnHydrate), false);
});

test('EN with no translation — placeholder label only when body stays Korean', () => {
  const { fixed: enBase } = splitPlaceOverview(yapLikePin, 'en');
  const merged = resolveGalleryOverviewFixed({
    baseFixed: enBase,
    hydratedFixed: '',
    locale: 'en',
    flagOn: true,
  });
  assert.equal(overviewTextIsKoreanOnly(merged), true);
  const validEn = 'English-only summary with enough detail for travelers.';
  assert.equal(isGalleryMooniEnIntroValid(validEn), true);
  const withEn = resolveGalleryOverviewFixed({
    baseFixed: enBase,
    hydratedFixed: validEn,
    locale: 'en',
    flagOn: true,
  });
  assert.equal(withEn, validEn);
  assert.equal(overviewTextIsKoreanOnly(withEn), false);
});
