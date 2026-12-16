import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hydratePlaceGalleryOverview,
  resetPlaceGalleryOverviewCacheForTests,
  shouldWithholdDomesticTourOverview,
} from '../../src/pages/Home/lib/hydratePlaceGalleryOverview.js';
import {
  resetPlaceChatIntroEnsureStateForTests,
  resolvePlaceChatIntroEnsureSettlementForTests,
} from '../../src/pages/Home/lib/placeChatIntro.js';
import { computeGalleryFactsAndStoriesVisibility } from '../../src/components/PlaceCard/common/placeGalleryFactsAndStoriesVisibility.js';
import {
  domesticPendingSkeletonMinPx,
  overviewBodyHoldPx,
} from '../../src/components/PlaceCard/common/overviewSkeletonReserve.js';
import { localizeExploreResultTitle } from '../../src/pages/Home/lib/exploreResultTitle.js';

const TOUR = 'TourAPI 대체 개요입니다. 생성 중에는 이 문장이 보이면 안 됩니다. 충분히 긴 문장입니다.';
const MOONY = '공산성은 백제 웅진 도읍의 산성으로, 금강이 내려다보이는 자리에 남아 있습니다. 무니 개요입니다.';

function gongsanPin() {
  return {
    slug: 'gongsanseong',
    name: '공산성',
    country: '대한민국',
    parentCity: '공주',
    uiPlace: true,
    desc: '합성 설명',
    placeChatIntroApplied: true,
  };
}

function withWindow(run) {
  const prevWindow = globalThis.window;
  const prevHuman = globalThis.__GATEO_FORCE_HUMAN_SESSION__;
  const prevBot = globalThis.__GATEO_FORCE_BOT_SESSION__;
  globalThis.window = { location: { search: '' }, innerWidth: 390 };
  return Promise.resolve()
    .then(run)
    .finally(() => {
      if (prevWindow === undefined) delete globalThis.window;
      else globalThis.window = prevWindow;
      if (prevHuman === undefined) delete globalThis.__GATEO_FORCE_HUMAN_SESSION__;
      else globalThis.__GATEO_FORCE_HUMAN_SESSION__ = prevHuman;
      if (prevBot === undefined) delete globalThis.__GATEO_FORCE_BOT_SESSION__;
      else globalThis.__GATEO_FORCE_BOT_SESSION__ = prevBot;
      resetPlaceChatIntroEnsureStateForTests();
      resetPlaceGalleryOverviewCacheForTests();
    });
}

test('SSR has no window — domestic empty intro still uses Tour', async () => {
  assert.equal(typeof window, 'undefined');
  assert.equal(shouldWithholdDomesticTourOverview(gongsanPin()), false);
  resetPlaceGalleryOverviewCacheForTests();
  let tourCalls = 0;
  const summary = await hydratePlaceGalleryOverview(gongsanPin(), {
    lng: 'ko',
    readIntro: async () => '',
    readTour: async () => {
      tourCalls += 1;
      return TOUR;
    },
  });
  assert.equal(tourCalls, 1);
  assert.equal(summary, TOUR);
  resetPlaceGalleryOverviewCacheForTests();
});

test('human session withholds Tour until ensure fails, then shows Tour', async () => {
  await withWindow(async () => {
    globalThis.__GATEO_FORCE_HUMAN_SESSION__ = true;
    delete globalThis.__GATEO_FORCE_BOT_SESSION__;
    assert.equal(shouldWithholdDomesticTourOverview(gongsanPin()), true);
    let tourCalls = 0;
    const pending = hydratePlaceGalleryOverview(gongsanPin(), {
      lng: 'ko',
      readIntro: async () => '',
      readTour: async () => {
        tourCalls += 1;
        return TOUR;
      },
    });
    const raced = await Promise.race([
      pending.then(() => 'settled'),
      new Promise((resolve) => setTimeout(() => resolve('pending'), 40)),
    ]);
    assert.equal(raced, 'pending');
    assert.equal(tourCalls, 0);
    resolvePlaceChatIntroEnsureSettlementForTests(gongsanPin(), 'failed', 'ko');
    const summary = await pending;
    assert.equal(tourCalls, 1);
    assert.equal(summary, TOUR);
  });
});

test('human session shows Moony text and never Tour when ensure saves', async () => {
  await withWindow(async () => {
    globalThis.__GATEO_FORCE_HUMAN_SESSION__ = true;
    let tourCalls = 0;
    let introReads = 0;
    const pending = hydratePlaceGalleryOverview(gongsanPin(), {
      lng: 'ko',
      readIntro: async () => {
        introReads += 1;
        return introReads > 1 ? MOONY : '';
      },
      readTour: async () => {
        tourCalls += 1;
        return TOUR;
      },
    });
    resolvePlaceChatIntroEnsureSettlementForTests(gongsanPin(), 'saved', 'ko');
    const summary = await pending;
    assert.equal(tourCalls, 0);
    assert.equal(summary, MOONY);
  });
});

test('bot session shows Tour immediately', async () => {
  await withWindow(async () => {
    globalThis.__GATEO_FORCE_BOT_SESSION__ = true;
    delete globalThis.__GATEO_FORCE_HUMAN_SESSION__;
    assert.equal(shouldWithholdDomesticTourOverview(gongsanPin()), false);
    let tourCalls = 0;
    const summary = await hydratePlaceGalleryOverview(gongsanPin(), {
      lng: 'ko',
      readIntro: async () => '',
      readTour: async () => {
        tourCalls += 1;
        return TOUR;
      },
    });
    assert.equal(tourCalls, 1);
    assert.equal(summary, TOUR);
  });
});

test('shorter overview does not keep the loading height', () => {
  assert.equal(overviewBodyHoldPx(120, 40), 0);
  assert.equal(overviewBodyHoldPx(40, 400), 0);
  const pin = gongsanPin();
  const minPx = domesticPendingSkeletonMinPx(pin, 250);
  assert.ok(minPx >= 125 && minPx <= 150, `domestic pending skeleton should be about 5-6 lines, got ${minPx}`);
  assert.equal(domesticPendingSkeletonMinPx({ name: '프라하', country: '체코', desc: MOONY }, 250), 0);
});

test('visit-story shell is gone once reviews finish even if blogs are still loading', () => {
  const done = computeGalleryFactsAndStoriesVisibility({
    hasFacts: true,
    stories: [],
    isLoading: true,
    reviewsLoading: false,
    reviewCount: 0,
    reviewsCountHint: null,
  });
  assert.equal(done.showStoriesLoadingShell, false);
  assert.equal(done.showStoriesBlock, false);

  const arrived = computeGalleryFactsAndStoriesVisibility({
    hasFacts: true,
    stories: [{ id: 'r1', kind: 'review', title: '다녀온 이야기' }],
    isLoading: true,
    reviewsLoading: false,
    reviewCount: 1,
    reviewsCountHint: 1,
  });
  assert.equal(arrived.showStoriesLoadingShell, false);
  assert.equal(arrived.hasStories, true);
  assert.equal(arrived.showStoriesBlock, true);
});

test('english search result titles are not Korean', () => {
  const t = (key, vars) => `${key}:${vars?.query || ''}`;
  const title = localizeExploreResultTitle(
    "'Paris' → 원하는 장소를 선택하세요",
    'Paris',
    t,
    'en',
  );
  assert.equal(title, 'home.explore.resultPickPlace:Paris');
  assert.doesNotMatch(title, /[가-힣]/);
  assert.equal(
    localizeExploreResultTitle("'파리' → 원하는 장소를 선택하세요", '파리', t, 'ko'),
    "'파리' → 원하는 장소를 선택하세요",
  );
});
