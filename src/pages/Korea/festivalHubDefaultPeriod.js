import {
  formatFestivalMonthDay,
  formatFestivalRangeLabel,
  formatWindow30UntilMetaLabel,
  replaceMonthTabWithDateChips,
  seoulTodayYmd,
  upcomingWeekendRangeYmd,
  window30RangeYmd,
} from './festivalDateFilter.js';
import { seasonRangeById } from './festivalTimeFilter.js';

const SEASON_IDS = new Set(['spring', 'summer', 'autumn', 'winter']);

/**
 * Flag-on list window. Default `thisMonth` uses the Seoul 30-day window
 * (today..today+29), the same range as «한 달 이내», not rolling30DayRangeYmd.
 * @param {string} timeId
 * @param {Date} [now]
 * @param {{ start?: string, end?: string } | null} [customRange]
 * @returns {{ eventStartDate: string, eventEndDate: string } | null}
 */
export function festivalHubFlagOnRangeYmd(timeId, now = new Date(), customRange = null) {
  if (timeId === 'thisMonth' || timeId === 'window30') return window30RangeYmd(now);
  if (timeId === 'date') {
    return {
      eventStartDate: String(customRange?.start || ''),
      eventEndDate: String(customRange?.end || ''),
    };
  }
  return null;
}

/**
 * Period token for the flag-on meta line (#486 slot: after place, before count).
 * Unselected default shows the full window30 range (e.g. `10.17–11.15`). «한 달 이내» uses `11.15까지`.
 * @param {{
 *   timeTab: string,
 *   now?: Date,
 *   seoulToday?: string,
 *   customRange?: { start?: string, end?: string } | null,
 *   locale?: string,
 * }} p
 */
export function festivalHubPeriodMetaLabel({
  timeTab,
  now = new Date(),
  seoulToday,
  customRange = null,
  locale = 'ko',
}) {
  const today = seoulToday || seoulTodayYmd(now);
  if (timeTab === 'thisMonth') {
    const range = window30RangeYmd(now);
    return formatFestivalRangeLabel(
      range.eventStartDate,
      range.eventEndDate,
      today,
    );
  }
  if (timeTab === 'window30') {
    const range = window30RangeYmd(now);
    const end = formatFestivalMonthDay(range.eventEndDate, today, {
      rangeStart: range.eventStartDate,
      rangeEnd: range.eventEndDate,
    });
    if (!end) return '';
    return formatWindow30UntilMetaLabel(end, locale);
  }
  if (timeTab === 'date') {
    return formatFestivalRangeLabel(customRange?.start, customRange?.end, today);
  }
  if (timeTab === 'now') return formatFestivalMonthDay(today, today, { showYear: true });
  if (timeTab === 'weekend') {
    const { startYmd, endYmd } = upcomingWeekendRangeYmd(now);
    return formatFestivalRangeLabel(startYmd, endYmd, today);
  }
  if (SEASON_IDS.has(timeTab)) {
    const range = seasonRangeById(timeTab, now);
    return formatFestivalRangeLabel(range.eventStartDate, range.eventEndDate, today);
  }
  return '';
}

/**
 * Flag-on period row: no «이번 주말». «이번 달» becomes the 30-day chip plus
 * a stable pick-dates chip. The applied range is not written onto that chip.
 * @param {{ id: string, label: string }[]} tabs
 * @param {{ window30Label: string, window30Headline?: string, dateLabel: string }} labels
 */
export function festivalHubFlagOnPeriodTabs(tabs, labels) {
  const withoutWeekend = (tabs || []).filter((tab) => tab?.id !== 'weekend');
  return replaceMonthTabWithDateChips(withoutWeekend, {
    window30Label: labels.window30Label,
    window30Headline: labels.window30Headline,
    dateLabel: labels.dateLabel,
  });
}

/**
 * Label stored on the top time category tab.
 * Flag-on with no period chip selected uses «기간» / «Dates» so the 30-day
 * default is not called «이번 달». A picked non-date chip keeps that chip's label.
 * The date chip keeps the short «기간» — the range lives on the list meta line.
 * Flag-off still resolves «이번 달» / the active tab.
 * @param {{
 *   dateChipEnabled?: boolean,
 *   activeTab?: { label?: string, headline?: string } | null,
 *   timeTab?: string,
 *   t: (key: string, opts?: object) => string,
 * }} p
 */
export function festivalHubTimeMajorLabel({
  dateChipEnabled = false,
  activeTab = null,
  timeTab = '',
  t,
}) {
  if (dateChipEnabled && timeTab === 'date') {
    return String(t('korea.festival.periodCategory', { defaultValue: '기간' }) || '');
  }
  if (dateChipEnabled && activeTab?.headline) return String(activeTab.headline);
  if (activeTab?.label) return String(activeTab.label);
  if (dateChipEnabled) {
    return String(t('korea.festival.periodCategory', { defaultValue: '기간' }) || '');
  }
  if (timeTab === 'thisMonth') return String(t('korea.festival.timeTab.thisMonth') || '');
  return String(t('korea.festival.timeTab.now') || '');
}

/**
 * Visible text on the top time category tab.
 * English flag-on is the neutral «Dates». English flag-off stays «Time».
 * Korean shows the resolved label («기간» until a chip is picked).
 * @param {{
 *   dateChipEnabled?: boolean,
 *   locale?: string,
 *   timeMajorLabel?: string,
 *   t: (key: string, opts?: object) => string,
 * }} p
 */
export function festivalHubTimeMajorDisplay({
  dateChipEnabled = false,
  locale = 'ko',
  timeMajorLabel = '',
  t,
}) {
  if (String(locale || '').startsWith('en')) {
    if (dateChipEnabled) {
      return String(t('korea.festival.periodCategory', { defaultValue: 'Dates' }) || '');
    }
    return String(t('korea.common.time') || '');
  }
  return String(timeMajorLabel || '');
}
