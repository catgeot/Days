import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CALENDAR_BAND_MAX_DAYS,
  eventRangeEligibleForOngoingBand,
  firstMonthDayIso,
  formatCalendarHubItemSub,
  inclusiveRangeDayCount,
  monthRangeDayMarkers,
  nextMonthDayIsoAfter,
  sortedMonthDaysWithItems,
} from '../../src/pages/Calendar/lib/calendarMonthModel.js';

test('inclusiveRangeDayCount — 31 vs 32 day band eligibility', () => {
  assert.equal(CALENDAR_BAND_MAX_DAYS, 31);
  assert.equal(inclusiveRangeDayCount('2027-01-01', '2027-01-31'), 31);
  assert.ok(eventRangeEligibleForOngoingBand('2027-01-01', '2027-01-31'));
  assert.equal(inclusiveRangeDayCount('2027-01-01', '2027-02-01'), 32);
  assert.ok(!eventRangeEligibleForOngoingBand('2027-01-01', '2027-02-01'));
});

test('monthRangeDayMarkers — start dot vs ongoing band', () => {
  const ranges = [
    { startIso: '2026-11-28', endIso: '2027-01-10' },
    { startIso: '2027-01-09', endIso: '2027-01-31' },
  ];
  const { startDays, ongoingDays } = monthRangeDayMarkers(ranges, 2027, 1);
  assert.ok(!ongoingDays.has(2), '44-day span has no band in January');
  assert.ok(!startDays.has(2));
  assert.ok(startDays.has(9));
  assert.ok(!ongoingDays.has(9));
  assert.ok(ongoingDays.has(15));
});

test('formatCalendarHubItemSub — long event list card ongoing', () => {
  const sub = formatCalendarHubItemSub(
    '2026.9.1–2027.6.30',
    '2027-01-15',
    '2026-09-01',
    '2027-06-30',
    '진행 중',
  );
  assert.match(sub, /진행 중/);
  assert.equal(
    formatCalendarHubItemSub('2027.1.1', '2027-01-01', '2027-01-01', '2027-01-01', '진행 중'),
    '2027.1.1',
  );
});

test('sortedMonthDaysWithItems and next day hint', () => {
  const ranges = [{ startIso: '2027-01-16', endIso: '2027-01-16' }, { startIso: '2027-01-26', endIso: '2027-01-26' }];
  const days = sortedMonthDaysWithItems(ranges, 2027, 1);
  assert.deepEqual(days, [16, 26]);
  assert.equal(firstMonthDayIso(2027, 1, days), '2027-01-16');
  assert.equal(nextMonthDayIsoAfter('2027-01-16', days, 2027, 1), '2027-01-26');
  assert.equal(nextMonthDayIsoAfter('2027-01-26', days, 2027, 1), '');
});