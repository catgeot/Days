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

/** @param {Date} [now] @returns {string} YYYY-MM-DD (Asia/Seoul calendar) */
export function seoulTodayIso(now = new Date()) {
  return ymdToIso(seoulTodayYmd(now));
}

/** @param {string} fromIso @param {string} toIso */
export function isoCalendarDayDiff(fromIso, toIso) {
  const s = new Date(`${fromIso}T12:00:00Z`);
  const e = new Date(`${toIso}T12:00:00Z`);
  return Math.round((e.getTime() - s.getTime()) / 86_400_000);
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

/** Multi-day item on `selectedIso` (list card status badge, not the grid band). */
export function calendarHubCardShowsOngoing(selectedIso, startIso, endIso) {
  const start = startIso || endIso || '';
  const end = endIso || startIso || '';
  if (start === end) return false;
  return isoInInclusiveRange(selectedIso, start, end);
}

/**
 * Today-based range status for calendar hub list cards (KST `todayIso` passed in for tests).
 * @param {string} todayIso YYYY-MM-DD
 * @param {string} startIso
 * @param {string} [endIso]
 * @param {'ko' | 'en' | string} [locale]
 * @returns {string}
 */
export function calendarHubCardRangeStatusLabel(todayIso, startIso, endIso, locale = 'ko') {
  const start = startIso || endIso || '';
  const end = endIso || startIso || '';
  if (!todayIso || !start || start === end) return '';

  const en = locale === 'en';

  if (todayIso > end) return en ? 'Ended' : '종료';

  if (todayIso < start) {
    const n = isoCalendarDayDiff(todayIso, start);
    if (en) return n === 1 ? 'Opens in 1 day' : `Opens in ${n} days`;
    return `${n}일 후 개막`;
  }

  if (todayIso === start) return en ? 'Opens today' : '오늘 개막';
  if (todayIso === end) return en ? 'Ends today' : '오늘 폐막';

  const n = inclusiveRangeDayCount(todayIso, end);
  if (en) return n === 1 ? '1 day left' : `${n} days left`;
  return `${n}일 남음`;
}

/** @param {string} baseSub @param {string} todayIso @param {'ko' | 'en' | string} locale */
export function formatCalendarHubItemSub(
  baseSub,
  selectedIso,
  startIso,
  endIso,
  todayIso,
  locale,
) {
  if (!calendarHubCardShowsOngoing(selectedIso, startIso, endIso)) {
    return baseSub;
  }
  const statusLabel = calendarHubCardRangeStatusLabel(todayIso, startIso, endIso, locale);
  if (!statusLabel) return baseSub;
  return baseSub ? `${baseSub} · ${statusLabel}` : statusLabel;
}

/**
 * @param {{ startIso: string, endIso?: string }[]} ranges
 * @param {number} year
 * @param {number} month
 * @returns {{ startDays: Set<number> }}
 */
export function monthRangeDayMarkers(ranges, year, month) {
  const startDays = new Set();
  const total = daysInMonth(year, month);
  for (let day = 1; day <= total; day += 1) {
    const iso = toIsoDate(year, month, day);
    let isStart = false;
    for (const range of ranges) {
      const start = range.startIso || range.endIso || '';
      const end = range.endIso || range.startIso || '';
      if (!isoInInclusiveRange(iso, start, end)) continue;
      if (iso === start) isStart = true;
    }
    if (isStart) startDays.add(day);
  }
  return { startDays };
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