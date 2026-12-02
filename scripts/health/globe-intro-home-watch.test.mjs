import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  clearGlobeIntroWatchArrivalSlug,
  reorderHomeWatchDestinationsForGlobeIntro,
  resetHomeWatchRowScrollLeft,
  resolveGlobeIntroWatchArrivalSlug,
  setGlobeIntroWatchArrivalSlug,
  shouldReorderHomeWatchForGlobeIntro,
} from '../../src/pages/Home/lib/globeIntroHomeWatch.js';

const dec12Destinations = () => [
  { slug: 'sapporo', name: '삿포로', href: '/place/sapporo' },
  { slug: 'vienna', name: '빈', href: '/place/vienna' },
  { slug: 'melbourne', name: '멜버른', href: '/place/melbourne' },
];

test('flag off leaves destination order unchanged', () => {
  clearGlobeIntroWatchArrivalSlug();
  const list = dec12Destinations();
  const original = list.map((item) => item.slug);
  assert.equal(shouldReorderHomeWatchForGlobeIntro({ envOn: false, search: '', arrivalSlug: 'vienna' }), false);
  assert.deepEqual(
    reorderHomeWatchDestinationsForGlobeIntro(list, resolveGlobeIntroWatchArrivalSlug({ envOn: false, search: '', arrivalSlug: 'vienna' })),
    list,
  );
  assert.deepEqual(list.map((item) => item.slug), original);
});

test('intro arrival slug moves matching card to first among destinations', () => {
  clearGlobeIntroWatchArrivalSlug();
  const list = dec12Destinations();
  setGlobeIntroWatchArrivalSlug('vienna');
  assert.equal(shouldReorderHomeWatchForGlobeIntro({ envOn: false, search: '?globe_intro=1' }), true);
  const reordered = reorderHomeWatchDestinationsForGlobeIntro(
    list,
    resolveGlobeIntroWatchArrivalSlug({ envOn: false, search: '?globe_intro=1' }),
  );
  assert.deepEqual(reordered.map((item) => item.slug), ['vienna', 'sapporo', 'melbourne']);
});

test('no matching slug leaves order unchanged', () => {
  clearGlobeIntroWatchArrivalSlug();
  const list = dec12Destinations();
  setGlobeIntroWatchArrivalSlug('paris');
  assert.equal(
    shouldReorderHomeWatchForGlobeIntro({ envOn: false, search: '?globe_intro=1', arrivalSlug: 'paris' }),
    true,
  );
  const reordered = reorderHomeWatchDestinationsForGlobeIntro(
    list,
    resolveGlobeIntroWatchArrivalSlug({ envOn: false, search: '?globe_intro=1', arrivalSlug: 'paris' }),
  );
  assert.deepEqual(reordered.map((item) => item.slug), ['sapporo', 'vienna', 'melbourne']);
});

test('relative order of other destination cards is preserved', () => {
  clearGlobeIntroWatchArrivalSlug();
  const list = [
    { slug: 'alpha', name: 'A' },
    { slug: 'beta', name: 'B' },
    { slug: 'gamma', name: 'C' },
    { slug: 'delta', name: 'D' },
  ];
  const reordered = reorderHomeWatchDestinationsForGlobeIntro(list, 'gamma');
  assert.deepEqual(reordered.map((item) => item.slug), ['gamma', 'alpha', 'beta', 'delta']);
});

test('env flag on applies reorder when intro engaged', () => {
  clearGlobeIntroWatchArrivalSlug();
  setGlobeIntroWatchArrivalSlug('vienna');
  assert.equal(shouldReorderHomeWatchForGlobeIntro({ envOn: true, search: '' }), true);
  assert.equal(resolveGlobeIntroWatchArrivalSlug({ envOn: true, search: '' }), 'vienna');
});

test('intro reorder resets preserved scrollLeft on the row scroller', () => {
  const scroller = {
    scrollLeft: 114,
    scrollTo({ left, behavior }) {
      assert.equal(behavior, 'auto');
      this.scrollLeft = left;
    },
  };
  resetHomeWatchRowScrollLeft(scroller, false);
  assert.equal(scroller.scrollLeft, 0);
  scroller.scrollLeft = 88;
  resetHomeWatchRowScrollLeft(scroller, true);
  assert.equal(scroller.scrollLeft, 0);
});

test('HomeWatchCard monthly «월 여행지» and default «지금 볼 거리» share one destination reorder', () => {
  const homeWatch = fs.readFileSync(
    new URL('../../src/pages/Home/components/HomeWatchCard.jsx', import.meta.url),
    'utf8',
  );
  assert.match(homeWatch, /reorderHomeWatchDestinationsForGlobeIntro/);
  assert.match(homeWatch, /resetHomeWatchRowScrollLeft/);
  assert.match(homeWatch, /exposeGlobeIntroWatchQaHooks/);
  assert.match(
    homeWatch,
    /let destinations = buildHomeWatchMonthlyDestinations[\s\S]*reorderHomeWatchDestinationsForGlobeIntro[\s\S]*buildHomeWatchSlots/,
  );
});