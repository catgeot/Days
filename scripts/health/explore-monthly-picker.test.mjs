import assert from 'node:assert/strict';
import test from 'node:test';

import {
  GATEO_ENV_FLAG_NAMES,
  isExploreMonthlyPickerQueryEnabled,
  isGateoExploreMonthlyPickerEnabled,
} from '../../src/shared/gateoFeatureFlags.js';
import { homeMonthlySwitchState } from '../../src/pages/Home/lib/homeWatchCardModel.js';
import {
  exploreMonthlyPickerOptionLabel,
  getExploreMonthlyPickerSchedule,
  isHomeAlignedNextMonthPreviewOpen,
} from '../../src/pages/Home/lib/exploreMonthlyPicks.js';
import { MONTHLY_PICKS } from '../../src/pages/Home/data/spotTraits.js';

/** @param {number} y @param {number} m @param {number} d @param {number} [h] */
function instantAtKst(y, m, d, h = 0) {
  return new Date(Date.UTC(y, m - 1, d, h - 9));
}

test('explore monthly picker flag defaults off; env and query enable', () => {
  const key = GATEO_ENV_FLAG_NAMES.EXPLORE_MONTHLY_PICKER;
  const prev = globalThis.__VITE_ENV__[key];
  try {
    globalThis.__VITE_ENV__[key] = '';
    assert.equal(isGateoExploreMonthlyPickerEnabled(''), false);
    assert.equal(isExploreMonthlyPickerQueryEnabled('?monthly_picker=1'), true);
    assert.equal(isExploreMonthlyPickerQueryEnabled('?monthly_picker=0'), false);
    assert.equal(isGateoExploreMonthlyPickerEnabled('?monthly_picker=1'), true);
    globalThis.__VITE_ENV__[key] = '1';
    assert.equal(isGateoExploreMonthlyPickerEnabled(''), true);
  } finally {
    globalThis.__VITE_ENV__[key] = prev;
  }
});

test('picker month list matches home preview window (Dec 2026 — 12 + Jan preview)', () => {
  const now = instantAtKst(2026, 12, 2, 12);
  const home = homeMonthlySwitchState(now, 1, MONTHLY_PICKS);
  assert.equal(home.previewOpen, true);
  const { options, defaultMonthKey } = getExploreMonthlyPickerSchedule(now, MONTHLY_PICKS, 1);
  assert.equal(defaultMonthKey, '2026-12');
  assert.equal(options.length, 2);
  assert.equal(options[0].monthKey, '2026-12');
  assert.equal(options[0].isPreview, false);
  assert.equal(options[1].monthKey, '2027-01');
  assert.equal(options[1].isPreview, true);
  assert.equal(
    isHomeAlignedNextMonthPreviewOpen(now, MONTHLY_PICKS, 1),
    home.previewOpen,
  );
});

test('picker omits unconfirmed next month (Feb 2027 not in picks window)', () => {
  const jan2027 = instantAtKst(2027, 1, 10, 12);
  const home = homeMonthlySwitchState(jan2027, 1, MONTHLY_PICKS);
  assert.equal(home.previewOpen, false);
  const { options } = getExploreMonthlyPickerSchedule(jan2027, MONTHLY_PICKS, 1);
  assert.equal(options.length, 1);
  assert.equal(options[0].monthKey, '2027-01');
});

test('picker labels: current month and preview suffix', () => {
  assert.equal(
    exploreMonthlyPickerOptionLabel({ month: 12, isPreview: false }, 'ko'),
    '12월',
  );
  assert.equal(
    exploreMonthlyPickerOptionLabel({ month: 1, isPreview: true }, 'ko'),
    '1월 미리 보기',
  );
});