import assert from 'node:assert/strict';
import test from 'node:test';

import {
  GATEO_ENV_FLAG_NAMES,
  isExploreMonthlyPickerQueryDisabled,
  isExploreMonthlyPickerQueryEnabled,
  isGateoExploreMonthlyPickerEnabled,
} from '../../src/shared/gateoFeatureFlags.js';
import {
  getExploreMonthlyPickerSchedule,
  homeMonthlySwitchState,
} from '../../src/pages/Home/lib/homeWatchCardModel.js';
import { exploreMonthlyPickerOptionLabel } from '../../src/pages/Home/lib/exploreMonthlyPicks.js';
import {
  EXPLORE_MONTHLY_PICKER_FIXTURE_NOW,
  instantAtKst,
} from '../../src/pages/Home/lib/exploreMonthlyPickerFixture.js';
import { MONTHLY_PICKS } from '../../src/pages/Home/data/spotTraits.js';

test('explore monthly picker defaults on; query and env disable or override', () => {
  const key = GATEO_ENV_FLAG_NAMES.EXPLORE_MONTHLY_PICKER;
  const prev = globalThis.__VITE_ENV__[key];
  try {
    globalThis.__VITE_ENV__[key] = '';
    assert.equal(isGateoExploreMonthlyPickerEnabled(''), true);
    assert.equal(isGateoExploreMonthlyPickerEnabled('?monthly_picker=0'), false);
    assert.equal(isExploreMonthlyPickerQueryEnabled('?monthly_picker=1'), true);
    assert.equal(isExploreMonthlyPickerQueryDisabled('?monthly_picker=0'), true);
    assert.equal(isExploreMonthlyPickerQueryEnabled('?monthly_picker=0'), false);
    assert.equal(isGateoExploreMonthlyPickerEnabled('?monthly_picker=1'), true);
    globalThis.__VITE_ENV__[key] = '0';
    assert.equal(isGateoExploreMonthlyPickerEnabled(''), false);
    assert.equal(isGateoExploreMonthlyPickerEnabled('?monthly_picker=1'), true);
    globalThis.__VITE_ENV__[key] = '1';
    assert.equal(isGateoExploreMonthlyPickerEnabled(''), true);
  } finally {
    globalThis.__VITE_ENV__[key] = prev;
  }
});

test('picker schedule uses homeMonthlySwitchState (fixture 2026-12-02 22:00 KST)', () => {
  const now = EXPLORE_MONTHLY_PICKER_FIXTURE_NOW;
  const home = homeMonthlySwitchState(now, 1, MONTHLY_PICKS);
  assert.equal(home.currentMonthKey, '2026-12');
  assert.equal(home.previewOpen, true);
  const { options, defaultMonthKey } = getExploreMonthlyPickerSchedule(now, MONTHLY_PICKS, 1);
  assert.equal(defaultMonthKey, '2026-12');
  assert.equal(options.length, 2);
  assert.equal(options[0].monthKey, '2026-12');
  assert.equal(options[1].monthKey, '2027-01');
  assert.equal(options[1].isPreview, true);
});

test('picker Jan 2027 offers February preview when 2027-02 picks exist', () => {
  const jan = instantAtKst(2027, 1, 15, 12);
  const home = homeMonthlySwitchState(jan, 1, MONTHLY_PICKS);
  assert.equal(home.previewOpen, true);
  const { options, defaultMonthKey } = getExploreMonthlyPickerSchedule(jan, MONTHLY_PICKS, 1);
  assert.equal(defaultMonthKey, '2027-01');
  assert.equal(options.length, 2);
  assert.equal(options[0].monthKey, '2027-01');
  assert.equal(options[1].monthKey, '2027-02');
  assert.equal(options[1].isPreview, true);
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
  assert.equal(
    exploreMonthlyPickerOptionLabel({ month: 12, isPreview: false }, 'en'),
    'Dec',
  );
  assert.equal(
    exploreMonthlyPickerOptionLabel({ month: 1, isPreview: true }, 'en'),
    'Preview January',
  );
});