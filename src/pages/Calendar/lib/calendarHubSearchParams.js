import { CALENDAR_HUB_TABS, normalizeCalendarHubTab } from './calendarHubTabs.js';
import {
  daysInMonth,
  defaultViewMonth,
  firstMonthDayIso,
  parseIsoDate,
  sortedMonthDaysWithItems,
  toIsoDate,
} from './calendarMonthModel.js';
import { seoulTodayYmd } from '../../Korea/festivalDateFilter.js';
import { ymdToIso } from './calendarMonthModel.js';

/** @param {{ year: number, month: number, day: number }} parts */
export function isValidCalendarDay(parts) {
  if (!parts || parts.month < 1 || parts.month > 12) return false;
  const max = daysInMonth(parts.year, parts.month);
  return parts.day >= 1 && parts.day <= max;
}

/** @param {string | null | undefined} raw */
export function parseCalendarDateParam(raw) {
  const p = parseIsoDate(String(raw || '').trim());
  if (!p || !isValidCalendarDay(p)) return null;
  return toIsoDate(p.year, p.month, p.day);
}

/**
 * @param {URLSearchParams} params
 * @param {{
 *   activeTab: string,
 *   viewYear: number,
 *   viewMonth: number,
 *   selectedIso?: string | null,
 *   itemId?: string | null,
 * }} state
 */
export function buildCalendarHubSearchParams(params, state) {
  const next = new URLSearchParams(params);
  const month = `${state.viewYear}-${String(state.viewMonth).padStart(2, '0')}`;
  next.set('month', month);

  const tab = normalizeCalendarHubTab(state.activeTab);
  const tabDef = CALENDAR_HUB_TABS.find((t) => t.id === tab);
  if (tabDef && tab !== 'anniversaries') next.set('tab', tabDef.query);
  else next.delete('tab');

  const dateIso = parseCalendarDateParam(state.selectedIso);
  if (dateIso) next.set('date', dateIso);
  else next.delete('date');

  const itemId = String(state.itemId || '').trim();
  if (tab === 'anniversaries' && itemId) next.set('item', itemId);
  else next.delete('item');

  return next;
}

/**
 * Default selected day when URL has no valid `date` (B1 rules).
 * @param {number} year
 * @param {number} month
 * @param {number[]} sortedDaysWithItems
 */
export function defaultSelectedIsoForMonth(year, month, sortedDaysWithItems) {
  const def = defaultViewMonth();
  if (year === def.year && month === def.month) {
    const today = ymdToIso(seoulTodayYmd());
    const p = parseIsoDate(today);
    if (p && p.year === year && p.month === month) return today;
  }
  return firstMonthDayIso(year, month, sortedDaysWithItems);
}

/** B1 ⑥ — month picker / prev·next: always first day with items, never implicit today. */
export function selectedIsoForMonthNavigation(year, month, sortedDaysWithItems) {
  return firstMonthDayIso(year, month, sortedDaysWithItems);
}

export { sortedMonthDaysWithItems };