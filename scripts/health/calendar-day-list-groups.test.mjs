import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CALENDAR_NEAR_DAYS,
  calendarHubDayListBucket,
  formatCalendarHubSelectedDayHeadline,
  groupCalendarHubDayListItems,
} from '../../src/pages/Calendar/lib/calendarDayListGroups.js';

const S = '2027-01-01';

test('CALENDAR_NEAR_DAYS is 7', () => {
  assert.equal(CALENDAR_NEAR_DAYS, 7);
});

test('bucket — starts today (single-day)', () => {
  assert.equal(calendarHubDayListBucket(S, S, S), 'starts-today');
});

test('bucket — ending soon boundary 7 vs 8 days to end', () => {
  assert.equal(calendarHubDayListBucket(S, '2026-11-01', '2027-01-07'), 'ending-soon');
  assert.equal(calendarHubDayListBucket(S, '2026-11-01', '2027-01-08'), 'ongoing');
});

test('bucket — just started boundary 7 vs 8 days since start', () => {
  assert.equal(calendarHubDayListBucket(S, '2026-12-26', '2027-02-01'), 'just-started');
  assert.equal(calendarHubDayListBucket(S, '2026-12-25', '2027-02-01'), 'ongoing');
});

test('bucket — priority starts-today over ending-soon', () => {
  assert.equal(calendarHubDayListBucket(S, S, '2027-01-03'), 'starts-today');
});

test('bucket — priority ending-soon over just-started', () => {
  assert.equal(calendarHubDayListBucket(S, '2026-12-28', '2027-01-04'), 'ending-soon');
});

test('groupCalendarHubDayListItems — stable order and only non-empty groups', () => {
  const items = [
    { id: 'opera', startIso: '2026-09-01', endIso: '2027-06-30' },
    { id: 'rose', startIso: '2027-01-01', endIso: '2027-01-01' },
    { id: 'ending', startIso: '2026-12-01', endIso: '2027-01-05' },
  ];
  const groups = groupCalendarHubDayListItems(items, S, (row) => row);
  assert.deepEqual(
    groups.map((g) => g.id),
    ['starts-today', 'ending-soon', 'ongoing'],
  );
  assert.deepEqual(
    groups[0].items.map((r) => r.id),
    ['rose'],
  );
  assert.deepEqual(
    groups[1].items.map((r) => r.id),
    ['ending'],
  );
  assert.deepEqual(
    groups[2].items.map((r) => r.id),
    ['opera'],
  );
});

test('formatCalendarHubSelectedDayHeadline — ko and en', () => {
  assert.equal(formatCalendarHubSelectedDayHeadline('2027-01-01', 'ko'), '1월 1일 (금)');
  assert.equal(formatCalendarHubSelectedDayHeadline('2027-01-01', 'en'), 'Fri, Jan 1');
});