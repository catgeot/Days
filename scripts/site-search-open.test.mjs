import assert from 'node:assert/strict';
import test from 'node:test';

import { GATEO_ENV_FLAG_NAMES } from '../src/shared/gateoFeatureFlags.js';
import {
  applySiteSearchOpenPin,
  awaitSiteSearchEnterSinglePoi,
  isSiteSearchOpenEnabled,
  resolveSiteSearchEnterSinglePoi,
  siteSearchCatalogPlaceParam,
  siteSearchExploreEnterCommit,
  siteSearchFallbackLinkHref,
} from '../src/pages/Home/lib/siteSearchOpen.js';
import { awaitPreferEnterSuggestion } from '../src/pages/Home/lib/searchEnterMatch.js';
import { buildLocalSearchSuggestions } from '../src/pages/Home/lib/searchSuggestions.js';
import { getPlaceUrlParam } from '../src/pages/Home/lib/formatUrlName.js';
import { visitedRowToSearchSpot } from '../src/pages/Home/lib/visitedPlaceSearch.js';

function withSiteSearchFlag(enabled, fn) {
  const key = GATEO_ENV_FLAG_NAMES.SITE_SEARCH;
  const prev = globalThis.__VITE_ENV__[key];
  globalThis.__VITE_ENV__[key] = enabled ? '1' : '';
  try {
    return fn();
  } finally {
    globalThis.__VITE_ENV__[key] = prev;
  }
}

const heungjeongRow = {
  place_id: 'pyeongchang',
  name_ko: '흥정계곡',
  name_en: 'Pyeongchang',
  lat: 37.62466863,
  lng: 128.34930501,
};

/** uiPlace hangul slug is not a /place path (#653). Param is the row's own coords. */
const heungjeongUrlParam = `search-${heungjeongRow.lat}-${heungjeongRow.lng}`;

test('flag off — sitewide open helpers stay legacy', () => {
  withSiteSearchFlag(false, () => {
    assert.equal(isSiteSearchOpenEnabled(), false);
    const spot = visitedRowToSearchSpot(heungjeongRow);
    assert.equal(siteSearchExploreEnterCommit(spot).mode, 'legacy');
    assert.equal(applySiteSearchOpenPin(spot), spot);
    assert.equal(siteSearchCatalogPlaceParam(spot), heungjeongUrlParam);
  });
});

test('flag on — Explore Enter uses home open, not /place/pyeongchang', () => {
  withSiteSearchFlag(true, () => {
    const spot = visitedRowToSearchSpot(heungjeongRow);
    const commit = siteSearchExploreEnterCommit(spot);
    assert.equal(commit.mode, 'home');
    assert.equal(commit.pin.slug, '흥정계곡');
    assert.equal(siteSearchCatalogPlaceParam(spot), '');
    const normalized = applySiteSearchOpenPin(spot);
    assert.equal(normalized.slug, '흥정계곡');
    assert.equal(normalized.parentCity, undefined);
  });
});

test('flag on — 평창 hub still opens catalog place', () => {
  withSiteSearchFlag(true, () => {
    const spot = {
      slug: 'pyeongchang',
      name: '평창',
      name_ko: '평창',
      name_en: 'Pyeongchang',
      lat: 37.37,
      lng: 128.39,
      country: '대한민국',
    };
    const commit = siteSearchExploreEnterCommit(spot);
    assert.equal(commit.mode, 'place');
    assert.equal(commit.param, 'pyeongchang');
  });
});

test('flag on — Explore Enter picks one POI when duplicate exact Korean names', () => {
  withSiteSearchFlag(true, () => {
    const primary = visitedRowToSearchSpot({
      place_id: '흥정계곡',
      name_ko: '흥정계곡',
      name_en: 'Heungjeong Valley',
      lat: 37.62466863,
      lng: 128.34930501,
    });
    const duplicate = visitedRowToSearchSpot({
      place_id: '흥정계곡-alt',
      name_ko: '흥정계곡',
      name_en: '',
      lat: 37.625,
      lng: 128.35,
    });
    const local = [
      primary,
      duplicate,
      {
        name: '흥정계곡오토캠핑장',
        name_en: 'Heungjeong Auto Camping',
        lat: 37.62,
        lng: 128.35,
        country: '대한민국',
      },
    ];
    const direct = resolveSiteSearchEnterSinglePoi('흥정계곡', local);
    assert.ok(direct);
    assert.equal(direct.name, '흥정계곡');
    assert.equal(direct.id, 'visited-흥정계곡');
  });
});

test('flag on — Explore Enter single POI skips disambiguation (흥정계곡)', () => {
  withSiteSearchFlag(true, () => {
    const spot = visitedRowToSearchSpot(heungjeongRow);
    const local = [
      spot,
      {
        name: '흥정계곡오토캠핑장',
        name_en: 'Heungjeong Auto Camping',
        lat: 37.62,
        lng: 128.35,
        country: '대한민국',
      },
    ];
    const direct = resolveSiteSearchEnterSinglePoi('흥정계곡', local);
    assert.ok(direct);
    assert.equal(direct.name, '흥정계곡');
    const commit = siteSearchExploreEnterCommit(direct);
    assert.equal(commit.mode, 'home');
    assert.equal(commit.pin.slug, '흥정계곡');
  });
});

test('flag on — 개심사 Enter prefers 서산 gaesimsa over homonym tour row', () => {
  withSiteSearchFlag(true, () => {
    const seosan = {
      name: '개심사',
      slug: 'gaesimsa',
      hubId: 'seosan',
      contentId: '125908',
      source: 'hub',
      parentCity: '서산',
      lat: 36.7468958,
      lng: 126.5902297,
      uiPlace: true,
      country: '대한민국',
    };
    const goesan = {
      name: '개심사',
      slug: 'tour-999001',
      contentId: '999001',
      source: 'tourapi',
      parentCity: '괴산',
      lat: 36.8,
      lng: 127.79,
      uiPlace: true,
      country: '대한민국',
    };
    const direct = resolveSiteSearchEnterSinglePoi('개심사', [goesan, seosan]);
    assert.ok(direct);
    assert.equal(direct.slug, 'gaesimsa');
  });
});

test('flag on — county hub query keeps disambiguation path (평창)', () => {
  withSiteSearchFlag(true, () => {
    const local = buildLocalSearchSuggestions('평창');
    assert.equal(resolveSiteSearchEnterSinglePoi('평창', local), null);
  });
});

test('flag on — AI limit fallback uses POI slug, not county pyeongchang', () => {
  withSiteSearchFlag(true, () => {
    const spot = visitedRowToSearchSpot(heungjeongRow);
    const href = siteSearchFallbackLinkHref(spot, '흥정계곡');
    assert.equal(href, `/place/${heungjeongUrlParam}`);
    assert.notEqual(href, '/place/pyeongchang');
  });
});

test('flag off — AI limit href matches legacy catalog param priority', () => {
  withSiteSearchFlag(false, () => {
    const spot = visitedRowToSearchSpot(heungjeongRow);
    const legacyParam = siteSearchCatalogPlaceParam(spot) || getPlaceUrlParam(spot);
    const legacyHref = legacyParam
      ? `/place/${legacyParam}`
      : `/explore?q=${encodeURIComponent('흥정계곡')}`;
    assert.equal(siteSearchFallbackLinkHref(spot, '흥정계곡'), legacyHref);
  });
});

test('flag on — awaitSiteSearchEnterSinglePoi resolves 흥정계곡 from cached suggestions (instant Enter)', async () => {
  await withSiteSearchFlag(true, async () => {
    const spot = visitedRowToSearchSpot({
      place_id: '흥정계곡',
      name_ko: '흥정계곡',
      name_en: 'Heungjeong Valley',
      lat: 37.62466863,
      lng: 128.34930501,
    });
    const direct = await awaitSiteSearchEnterSinglePoi('흥정계곡', {
      cachedSuggestions: [spot],
      timeoutMs: 200,
    });
    assert.ok(direct);
    assert.equal(direct.name, '흥정계곡');
  });
});

test('awaitPreferEnterSuggestion picks exact name from local without delay', async () => {
  const spot = {
    name: '흥정계곡',
    name_en: 'Heungjeong Valley',
    lat: 37.62,
    lng: 128.35,
    country: '대한민국',
  };
  const pick = await awaitPreferEnterSuggestion('흥정계곡', [spot], { timeoutMs: 100 });
  assert.ok(pick);
  assert.equal(pick.name, '흥정계곡');
});

test('flag on — AI limit fallback uses catalog slug for 평창', () => {
  withSiteSearchFlag(true, () => {
    const spot = {
      slug: 'pyeongchang',
      name: '평창',
      name_ko: '평창',
      name_en: 'Pyeongchang',
      lat: 37.37,
      lng: 128.39,
      country: '대한민국',
    };
    assert.equal(siteSearchFallbackLinkHref(spot, '평창'), '/place/pyeongchang');
  });
});
