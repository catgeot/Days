import assert from 'node:assert/strict';
import test from 'node:test';

import {
  exploreMonthlyPickerPillLabel,
  exploreMonthlyPickerOptionLabel,
} from '../../src/pages/Home/lib/exploreMonthlyPicks.js';
import { isExploreMonthlySectionInView } from '../../src/pages/Home/lib/exploreMonthlySectionInView.js';
import {
  exploreMobileScrollToTopBottomPx,
  exploreMonthlyPillBottomAboveMooni,
  exploreMonthlyPillBottomAlignedToAnchor,
  exploreMonthlyPillExploreAnchorFallback,
  EXPLORE_MOBILE_MONTHLY_PILL_BOTTOM_PX,
  measureExploreMonthlyPillExploreAnchor,
  rectsOverlap,
} from '../../src/pages/Home/lib/exploreMonthlyPillMobileLayout.js';

test('floating pill label: ko 12월 and en Dec', () => {
  assert.equal(
    exploreMonthlyPickerPillLabel({ month: 12, isPreview: false, monthKey: '2026-12' }, 'ko'),
    '12월',
  );
  assert.equal(
    exploreMonthlyPickerPillLabel({ month: 12, isPreview: false, monthKey: '2026-12' }, 'en'),
    'Dec',
  );
  assert.equal(exploreMonthlyPickerOptionLabel({ month: 1, isPreview: true }, 'ko'), '1월 미리 보기');
});

test('section in view helper respects intersection', () => {
  assert.equal(
    isExploreMonthlySectionInView({
      isIntersecting: true,
      intersectionRatio: 0.2,
      boundingClientRect: { top: 100, bottom: 400 },
      rootBounds: { top: 80, bottom: 800 },
    }),
    true,
  );
  assert.equal(
    isExploreMonthlySectionInView({
      isIntersecting: true,
      intersectionRatio: 0.01,
      boundingClientRect: { top: 0, bottom: 40 },
      rootBounds: { top: 100, bottom: 800 },
    }),
    false,
  );
  assert.equal(isExploreMonthlySectionInView({ isIntersecting: false, intersectionRatio: 0 }), false);
  assert.equal(isExploreMonthlySectionInView(null), false);
});

test('pill bottom above MOONi top with 8px gap', () => {
  assert.equal(
    exploreMonthlyPillBottomAboveMooni({ viewportHeight: 844, mooniTop: 708, gap: 8 }),
    144,
  );
  const pillBottom = 844 - 144;
  assert.equal(pillBottom, 700);
  assert.ok(
    !rectsOverlap(
      { left: 299, right: 374, top: 656, bottom: 700, width: 75, height: 44 },
      { left: 294, right: 374, top: 708, bottom: 812, width: 80, height: 104 },
    ),
  );
});

test('explore mobile pill fixed bottom; scroll-to-top sits above with gap', () => {
  const mobileWin = {
    matchMedia: (q) => ({ matches: String(q).includes('768px') }),
    innerHeight: 844,
    innerWidth: 390,
    document: { querySelector: () => null },
  };
  assert.deepEqual(measureExploreMonthlyPillExploreAnchor(mobileWin), {
    bottom: EXPLORE_MOBILE_MONTHLY_PILL_BOTTOM_PX,
    right: 24,
  });
  assert.equal(exploreMobileScrollToTopBottomPx(), 76);
  const scrollBottomDesktop = 800 - 40;
  assert.equal(
    exploreMonthlyPillBottomAlignedToAnchor({ viewportHeight: 800, anchorBottom: scrollBottomDesktop }),
    40,
  );
  const mobileFallback = exploreMonthlyPillExploreAnchorFallback({
    matchMedia: () => ({ matches: false }),
    innerHeight: 844,
  });
  assert.deepEqual(mobileFallback, { bottom: 24, right: 24 });
});