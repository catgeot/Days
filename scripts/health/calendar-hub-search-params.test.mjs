import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultSelectedIsoForMonth,
  selectedIsoForMonthNavigation,
} from '../../src/pages/Calendar/lib/calendarHubSearchParams.js';

test('selectedIsoForMonthNavigation — current month still uses first item day', () => {
  const days = [16, 26];
  assert.equal(defaultSelectedIsoForMonth(2027, 1, days), '2027-01-02');
  assert.equal(selectedIsoForMonthNavigation(2027, 1, days), '2027-01-16');
});