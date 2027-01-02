import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CALENDAR_BAND_MAX_DAYS,
  calendarHubCardRangeStatusLabel,
  eventRangeEligibleForOngoingBand,
  firstMonthDayIso,
  formatCalendarHubItemSub,
  inclusiveRangeDayCount,
  monthRangeDayMarkers,
  nextMonthDayIsoAfter,
  seoulTodayIso,
  sortedMonthDaysWithItems,
} from '../../src/pages/Calendar/lib/calendarMonthModel.js';

test('inclusiveRangeDayCount — 31 vs 32 day band eligibility', () => {
  assert.equal(CALENDAR_BAND_MAX_DAYS, 31);
  assert.equal(inclusiveRangeDayCount('2027-01-01', '2027-01-31'), 31);
  assert.ok(eventRangeEligibleForOngoingBand('2027-01-01', '2027-01-31'));
  assert.equal(inclusiveRangeDayCount('2027-01-01', '2027-02-01'), 32);
  assert.ok(!eventRangeEligibleForOngoingBand('2027-01-01', '2027-02-01'));
});

test('monthRangeDayMarkers — start dot only (no ongoing band)', () => {
  const ranges = [
    { startIso: '2026-11-28', endIso: '2027-01-10' },
    { startIso: '2027-01-09', endIso: '2027-01-31' },
  ];
  const { startDays } = monthRangeDayMarkers(ranges, 2027, 1);
  assert.ok(!startDays.has(2));
  assert.ok(startDays.has(9));
  assert.ok(!startDays.has(15));
});

test('calendarHubCardRangeStatusLabel — five states (ko)', () => {
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-01', '2027-01-10', '2027-01-20', 'ko'),
    '9일 후 개막',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-10', '2027-01-10', '2027-01-20', 'ko'),
    '오늘 개막',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-12', '2027-01-10', '2027-01-20', 'ko'),
    '8일 남음',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-19', '2027-01-10', '2027-01-20', 'ko'),
    '1일 남음',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-20', '2027-01-10', '2027-01-20', 'ko'),
    '오늘 폐막',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-25', '2027-01-10', '2027-01-20', 'ko'),
    '종료',
  );
});

test('calendarHubCardRangeStatusLabel — English singular/plural', () => {
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-09', '2027-01-10', '2027-01-20', 'en'),
    'Opens in 1 day',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-01', '2027-01-10', '2027-01-20', 'en'),
    'Opens in 9 days',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-10', '2027-01-10', '2027-01-20', 'en'),
    'Opens today',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-19', '2027-01-10', '2027-01-20', 'en'),
    '1 day left',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-12', '2027-01-10', '2027-01-20', 'en'),
    '8 days left',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-20', '2027-01-10', '2027-01-21', 'en'),
    '1 day left',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-21', '2027-01-10', '2027-01-21', 'en'),
    'Ends today',
  );
});

test('calendarHubCardRangeStatusLabel — skips single-day ranges', () => {
  assert.equal(calendarHubCardRangeStatusLabel('2027-01-01', '2027-01-05', '2027-01-05', 'ko'), '');
});

test('calendarHubCardRangeStatusLabel — month boundaries', () => {
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-01-31', '2027-02-01', '2027-02-10', 'ko'),
    '1일 후 개막',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-02-01', '2027-01-28', '2027-03-01', 'ko'),
    '28일 남음',
  );
  assert.equal(
    calendarHubCardRangeStatusLabel('2027-02-28', '2027-03-01', '2027-03-10', 'ko'),
    '1일 후 개막',
  );
});

test('seoulTodayIso — KST midnight vs UTC (injectable now)', () => {
  assert.equal(seoulTodayIso(new Date('2027-01-14T14:59:00.000Z')), '2027-01-14');
  assert.equal(seoulTodayIso(new Date('2027-01-14T15:00:00.000Z')), '2027-01-15');
  assert.equal(seoulTodayIso(new Date('2027-01-14T14:59:59.999Z')), '2027-01-14');
});

test('formatCalendarHubItemSub — today-based status on multi-day card', () => {
  const sub = formatCalendarHubItemSub(
    '2026.9.1–2027.6.30',
    '2027-01-15',
    '2026-09-01',
    '2027-06-30',
    '2027-06-22',
    'ko',
  );
  assert.match(sub, /8일 남음/);
  assert.equal(
    formatCalendarHubItemSub('2027.1.1', '2027-01-01', '2027-01-01', '2027-01-01', '2027-01-01', 'ko'),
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