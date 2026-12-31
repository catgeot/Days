import assert from 'node:assert/strict';
import test from 'node:test';

import { MONTHLY_PICKS } from '../../src/pages/Home/data/spotTraits.js';
import {
  parseExploreWhenMonthNumber,
  resolveExploreWhenMonthPickKey,
} from '../../src/pages/Home/lib/exploreWhenQuery.js';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

test('parseExploreWhenMonthNumber accepts abbreviations and numbers', () => {
  assert.equal(parseExploreWhenMonthNumber('feb'), 2);
  assert.equal(parseExploreWhenMonthNumber('FEB'), 2);
  assert.equal(parseExploreWhenMonthNumber('2'), 2);
  assert.equal(parseExploreWhenMonthNumber('12'), 12);
  assert.equal(parseExploreWhenMonthNumber(''), null);
  assert.equal(parseExploreWhenMonthNumber('spring'), null);
});

test('resolveExploreWhenMonthPickKey maps when to MONTHLY_PICKS key', () => {
  const now = EXPLORE_MONTHLY_PICKER_FIXTURE_NOW;
  const fixturePicks = { ...MONTHLY_PICKS, '2027-02': MONTHLY_PICKS['2027-01'] };
  assert.equal(resolveExploreWhenMonthPickKey('feb', now, fixturePicks), '2027-02');
  assert.equal(resolveExploreWhenMonthPickKey('dec', now, MONTHLY_PICKS), '2026-12');
  assert.equal(resolveExploreWhenMonthPickKey('jan', now, MONTHLY_PICKS), '2027-01');
});