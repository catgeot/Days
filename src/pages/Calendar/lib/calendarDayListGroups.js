import { inclusiveRangeDayCount, parseIsoDate } from './calendarMonthModel.js';

export const CALENDAR_NEAR_DAYS = 7;

/** @typedef {'starts-today' | 'ending-soon' | 'just-started' | 'ongoing'} CalendarHubDayListBucket */

export const CALENDAR_HUB_DAY_LIST_BUCKET_ORDER = /** @type {const} */ ([
  'starts-today',
  'ending-soon',
  'just-started',
  'ongoing',
]);

/**
 * One bucket per item; priority ①→④.
 *
 * @param {string} selectedIso
 * @param {string} startIso
 * @param {string} endIso
 * @returns {CalendarHubDayListBucket}
 */
export function calendarHubDayListBucket(selectedIso, startIso, endIso) {
  const start = startIso || endIso || '';
  const end = endIso || startIso || '';
  if (!selectedIso || !start) return 'ongoing';

  if (start === selectedIso) return 'starts-today';

  const daysUntilEnd = inclusiveRangeDayCount(selectedIso, end);
  if (daysUntilEnd <= CALENDAR_NEAR_DAYS) return 'ending-soon';

  if (start < selectedIso) {
    const daysSinceStart = inclusiveRangeDayCount(start, selectedIso);
    if (daysSinceStart <= CALENDAR_NEAR_DAYS) return 'just-started';
  }

  return 'ongoing';
}

/**
 * Stable partition: preserve input order within each bucket.
 *
 * @template T
 * @param {T[]} items
 * @param {string} selectedIso
 * @param {(item: T) => { startIso: string, endIso: string }} getRange
 * @returns {Array<{ id: CalendarHubDayListBucket, items: T[] }>}
 */
export function groupCalendarHubDayListItems(items, selectedIso, getRange) {
  /** @type {Map<CalendarHubDayListBucket, T[]>} */
  const buckets = new Map(
    CALENDAR_HUB_DAY_LIST_BUCKET_ORDER.map((id) => [id, []]),
  );
  for (const item of items) {
    const { startIso, endIso } = getRange(item);
    const bucket = calendarHubDayListBucket(selectedIso, startIso, endIso);
    buckets.get(bucket)?.push(item);
  }
  return CALENDAR_HUB_DAY_LIST_BUCKET_ORDER.map((id) => ({
    id,
    items: buckets.get(id) ?? [],
  })).filter((group) => group.items.length > 0);
}

/**
 * @param {string} iso
 * @param {string} locale
 */
export function formatCalendarHubSelectedDayHeadline(iso, locale) {
  const p = parseIsoDate(iso);
  if (!p) return iso;
  const d = new Date(p.year, p.month - 1, p.day);
  if (locale === 'en') {
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }
  const weekdayKo = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${p.month}월 ${p.day}일 (${weekdayKo})`;
}