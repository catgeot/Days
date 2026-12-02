import assert from 'node:assert/strict';
import test from 'node:test';

import {
  exploreMonthlyPickerPillLabel,
  exploreMonthlyPickerOptionLabel,
} from '../../src/pages/Home/lib/exploreMonthlyPicks.js';
import { isExploreMonthlySectionInView } from '../../src/pages/Home/lib/exploreMonthlySectionInView.js';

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