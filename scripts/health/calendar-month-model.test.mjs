import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  firstMonthDayIso,
  monthRangeDayMarkers,
  nextMonthDayIsoAfter,
  sortedMonthDaysWithItems,
} from '../../src/pages/Calendar/lib/calendarMonthModel.js';

test('monthRangeDayMarkers — start dot vs ongoing band', () => {
  const ranges = [
    { startIso: '2026-11-28', endIso: '2027-01-10' },
    { startIso: '2027-01-09', endIso: '2027-01-31' },
  ];
  const { startDays, ongoingDays } = monthRangeDayMarkers(ranges, 2027, 1);
  assert.ok(ongoingDays.has(2));
  assert.ok(!startDays.has(2));
  assert.ok(startDays.has(9));
  assert.ok(!ongoingDays.has(9));
  assert.ok(ongoingDays.has(15));
});

test('sortedMonthDaysWithItems and next day hint', () => {
  const ranges = [{ startIso: '2027-01-16', endIso: '2027-01-16' }, { startIso: '2027-01-26', endIso: '2027-01-26' }];
  const days = sortedMonthDaysWithItems(ranges, 2027, 1);
  assert.deepEqual(days, [16, 26]);
  assert.equal(firstMonthDayIso(2027, 1, days), '2027-01-16');
  assert.equal(nextMonthDayIsoAfter('2027-01-16', days, 2027, 1), '2027-01-26');
  assert.equal(nextMonthDayIsoAfter('2027-01-26', days, 2027, 1), '');
});