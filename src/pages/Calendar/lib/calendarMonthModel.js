import { seoulTodayYmd } from '../../Korea/festivalDateFilter.js';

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