import { seoulTodayYmd } from '../../Korea/festivalDateFilter.js';

/** Inclusive span; grid «진행 중» bands only when span ≤ this (all tabs). */
export const CALENDAR_BAND_MAX_DAYS = 31;

/** @param {number} year @param {number} month 1-12 */
export function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

/** @param {number} year @param {number} month @param {number} day */
export function toIsoDate(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** @param {string} iso YYYY-MM-DD */
export function parseIsoDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

/** Sunday=0 */
export function weekdaySun0(year, month, day) {
  return new Date(year, month - 1, day).getDay();
}

export function defaultViewMonth() {
  const ymd = seoulTodayYmd();
  const p = parseIsoDate(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`);
  if (p) return { year: p.year, month: p.month };
  return { year: 2027, month: 1 };
}

/** @param {string} startIso @param {string} endIso @param {number} year @param {number} month */
export function rangeOverlapsMonth(startIso, endIso, year, month) {
  const start = startIso || endIso;
  const end = endIso || startIso;
  if (!start) return false;
  const monthStart = toIsoDate(year, month, 1);
  const monthEnd = toIsoDate(year, month, daysInMonth(year, month));
  return start <= monthEnd && end >= monthStart;
}

/** @param {string} ymd YYYYMMDD */
export function ymdToIso(ymd) {
  const s = String(ymd || '');
  if (!/^\d{8}$/.test(s)) return '';
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

/**
 * Calendar dot day for multi-day items: start date in month, or 1st if started before.
 * @param {string} startIso
 * @param {number} year
 * @param {number} month
 */
export function calendarMarkDay(startIso, year, month, endIso) {
  const overlap = rangeOverlapsMonth(startIso, endIso, year, month);
  if (!overlap) return 0;
  const monthStart = toIsoDate(year, month, 1);
  if (startIso && startIso < monthStart) return 1;
  const p = parseIsoDate(startIso);
  if (!p || p.year !== year || p.month !== month) return 1;
  return p.day;
}

/** @param {string} iso @param {string} startIso @param {string} endIso */
export function isoInInclusiveRange(iso, startIso, endIso) {
  const start = startIso || endIso;
  const end = endIso || startIso;
  if (!start || !iso) return false;
  return iso >= start && iso <= end;
}

/** @param {string} startIso @param {string} [endIso] */
export function inclusiveRangeDayCount(startIso, endIso) {
  const start = startIso || endIso || '';
  const end = endIso || startIso || '';
  if (!start) return 0;
  if (!end || end < start) return 1;
  const s = new Date(`${start}T12:00:00Z`);
  const e = new Date(`${end}T12:00:00Z`);
  return Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
}

/** @param {string} startIso @param {string} [endIso] */
export function eventRangeEligibleForOngoingBand(startIso, endIso) {
  return inclusiveRangeDayCount(startIso, endIso) <= CALENDAR_BAND_MAX_DAYS;
}

/** Multi-day item on `selectedIso` (list card «진행 중», not the grid band). */
export function calendarHubCardShowsOngoing(selectedIso, startIso, endIso) {
  const start = startIso || endIso || '';
  const end = endIso || startIso || '';
  if (start === end) return false;
  return isoInInclusiveRange(selectedIso, start, end);
}

/** @param {string} baseSub @param {string} ongoingLabel */
export function formatCalendarHubItemSub(baseSub, selectedIso, startIso, endIso, ongoingLabel) {
  if (!calendarHubCardShowsOngoing(selectedIso, startIso, endIso) || !ongoingLabel) {
    return baseSub;
  }
  return baseSub ? `${baseSub} · ${ongoingLabel}` : ongoingLabel;
}

/**
 * @param {{ startIso: string, endIso?: string }[]} ranges
 * @param {number} year
 * @param {number} month
 * @returns {{ startDays: Set<number>, ongoingDays: Set<number> }}
 */
export function monthRangeDayMarkers(ranges, year, month) {
  const startDays = new Set();
  const ongoingDays = new Set();
  const total = daysInMonth(year, month);
  for (let day = 1; day <= total; day += 1) {
    const iso = toIsoDate(year, month, day);
    let isStart = false;
    let isOngoing = false;
    for (const range of ranges) {
      const start = range.startIso || range.endIso || '';
      const end = range.endIso || range.startIso || '';
      if (!isoInInclusiveRange(iso, start, end)) continue;
      if (iso === start) isStart = true;
      else if (eventRangeEligibleForOngoingBand(start, end)) isOngoing = true;
    }
    if (isStart) startDays.add(day);
    else if (isOngoing) ongoingDays.add(day);
  }
  return { startDays, ongoingDays };
}

/**
 * @param {{ startIso: string, endIso?: string }[]} ranges
 * @param {number} year
 * @param {number} month
 * @returns {number[]} sorted unique day numbers with at least one item
 */
export function sortedMonthDaysWithItems(ranges, year, month) {
  const days = new Set();
  const total = daysInMonth(year, month);
  for (let day = 1; day <= total; day += 1) {
    const iso = toIsoDate(year, month, day);
    for (const range of ranges) {
      const start = range.startIso || range.endIso || '';
      const end = range.endIso || range.startIso || '';
      if (isoInInclusiveRange(iso, start, end)) {
        days.add(day);
        break;
      }
    }
  }
  return [...days].sort((a, b) => a - b);
}

/**
 * @param {string} selectedIso
 * @param {number[]} sortedDays day numbers in month
 * @param {number} year
 * @param {number} month
 * @returns {string} ISO or ''
 */
export function nextMonthDayIsoAfter(selectedIso, sortedDays, year, month) {
  const p = parseIsoDate(selectedIso);
  if (!p || p.year !== year || p.month !== month) return '';
  const after = sortedDays.find((d) => d > p.day);
  if (!after) return '';
  return toIsoDate(year, month, after);
}

/** @param {number} year @param {number} month @param {number[]} sortedDays */
export function firstMonthDayIso(year, month, sortedDays) {
  if (!sortedDays.length) return toIsoDate(year, month, 1);
  return toIsoDate(year, month, sortedDays[0]);
}