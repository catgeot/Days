import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GLOBE_SLEEP_COVER_MIN,
  SUMMARY_PLACE_CARD_KIND,
  buildHomeGlobeSleepScene,
  globeCoveringRouteKind,
  shouldSleepGlobe,
  sideSheetCoverRatio,
  summaryPlaceCardCoverRatio,
} from '../../src/pages/Home/lib/globeSleep.js';

const summaryOverlay = (viewportWidth, viewportHeight) => ({
  kind: SUMMARY_PLACE_CARD_KIND,
  coverRatio: summaryPlaceCardCoverRatio(viewportWidth, viewportHeight),
});

test('summary place card never sleeps the globe on phone or desktop', () => {
  for (const viewport of [
    { viewportWidth: 390, viewportHeight: 844 },
    { viewportWidth: 1280, viewportHeight: 800 },
  ]) {
    const scene = buildHomeGlobeSleepScene({
      pathname: '/',
      summaryPlaceCardOpen: true,
      ...viewport,
    });
    assert.ok(summaryPlaceCardCoverRatio(viewport.viewportWidth, viewport.viewportHeight) < GLOBE_SLEEP_COVER_MIN);
    assert.equal(shouldSleepGlobe(scene), false);
    assert.equal(shouldSleepGlobe({
      pathname: '/',
      summaryPlaceCardOpen: true,
      overlays: [{ kind: SUMMARY_PLACE_CARD_KIND, coverRatio: 1 }],
    }), false);
    assert.equal(shouldSleepGlobe({
      pathname: '/',
      summaryPlaceCardOpen: true,
      overlays: [{ kind: 'summary-scrim', coverRatio: 1, dimsOnly: true }],
    }), false);
  }
});

test('place detail, reviews, planner, festival, events, scenic, and travelogue pages sleep the globe', () => {
  const covering = [
    '/place/lofoten',
    '/place/lofoten/reviews',
    '/place/lofoten/planner',
    '/korea',
    '/korea/theme/scenic',
    '/world-events',
    '/world-events/aurora-fest',
    '/blog/reine-note',
    '/p/travelogue-1',
    '/explore',
  ];
  for (const pathname of covering) {
    assert.ok(globeCoveringRouteKind(pathname), pathname);
    assert.equal(shouldSleepGlobe({ pathname }), true, pathname);
  }
  assert.equal(globeCoveringRouteKind('/place/lofoten/reviews'), 'reviews');
  assert.equal(globeCoveringRouteKind('/place/lofoten/planner'), 'planner');
  assert.equal(globeCoveringRouteKind('/korea'), 'festival');
  assert.equal(globeCoveringRouteKind('/korea/theme/scenic'), 'scenic');
  assert.equal(globeCoveringRouteKind('/world-events/aurora-fest'), 'world-events');
  assert.equal(globeCoveringRouteKind('/blog/reine-note'), 'travelogue');
});

test('3D tour sheet and other half-screen overlays sleep; tour playback on the globe does not', () => {
  assert.ok(sideSheetCoverRatio(390) >= GLOBE_SLEEP_COVER_MIN);
  assert.ok(sideSheetCoverRatio(1280) >= GLOBE_SLEEP_COVER_MIN);
  assert.equal(shouldSleepGlobe({
    pathname: '/',
    summaryPlaceCardOpen: true,
    overlays: [{ kind: 'tour-3d', coverRatio: 1 }],
  }), true);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 1280,
    viewportHeight: 800,
    summaryPlaceCardOpen: true,
    serviceSheetOpen: true,
  })), true);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 390,
    viewportHeight: 844,
    summaryPlaceCardOpen: true,
    serviceSheetOpen: true,
  })), true);
  assert.equal(shouldSleepGlobe({
    pathname: '/',
    summaryPlaceCardOpen: true,
    tourPlaybackActive: true,
    overlays: [summaryOverlay(1280, 800)],
  }), false);
  assert.equal(shouldSleepGlobe({
    pathname: '/',
    overlays: [{ kind: 'modal', coverRatio: 0.8 }],
  }), true);
  assert.equal(shouldSleepGlobe({
    pathname: '/',
    overlays: [{ kind: 'modal', coverRatio: 0.49 }],
  }), false);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 1280,
    chatOpen: true,
    summaryPlaceCardOpen: true,
  })), true);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 390,
    logoPanelOpen: true,
  })), true);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 1280,
    logoPanelOpen: true,
  })), false);
  assert.equal(shouldSleepGlobe({
    pathname: '/',
    plannerOverlayOpen: true,
    overlays: [{ kind: 'planner', coverRatio: 1 }],
  }), true);
});

test('closing a covering page returns the globe to awake on home and on the summary card', () => {
  assert.equal(shouldSleepGlobe({ pathname: '/place/lofoten' }), true);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 1280,
    viewportHeight: 800,
  })), false);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/',
    viewportWidth: 390,
    viewportHeight: 844,
    summaryPlaceCardOpen: true,
  })), false);
  assert.equal(shouldSleepGlobe(buildHomeGlobeSleepScene({
    pathname: '/place/lofoten',
    summaryPlaceCardOpen: true,
    placeDetailSuppressed: true,
    viewportWidth: 1280,
    viewportHeight: 800,
  })), false);
});

test('flight cinema keeps the globe awake even on a covering route', () => {
  assert.equal(shouldSleepGlobe({
    pathname: '/place/lofoten',
    flightCinemaActive: true,
  }), false);
});
