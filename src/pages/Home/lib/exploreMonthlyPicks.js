import { TRAVEL_SPOTS } from '../data/travelSpots';
import { MONTHLY_PICKS } from '../data/spotTraits';
import { EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS } from '../data/exploreMonthlyPickHeroUrls.js';
import { resolveListImageUrl } from '../../../utils/listImageUrl.js';
import { getLocalizedPlaceName } from '../../../components/PlaceCard/common/locationDisplay';

/** 「11월의 여행지」 행 — 코드 기본 ON (VITE_GATEO_EXPLORE_V2·쿼리와 무관). */
export function isExploreV2MonthlyRowVisible() {
  return true;
}

const SEOUL_TZ = 'Asia/Seoul';

/**
 * @param {Date} [now]
 * @returns {{ year: number, month: number, day: number, monthKey: string, nextMonthKey: string }}
 */
export function seoulExploreCalendarParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SEOUL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const nextMonth = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  const nextMonthKey = `${nextMonth.y}-${String(nextMonth.m).padStart(2, '0')}`;
  return { year, month, day, monthKey, nextMonthKey };
}

/** @param {Date} [now] */
export function resolveExploreCurrentMonthPickKey(now = new Date()) {
  const { monthKey } = seoulExploreCalendarParts(now);
  return monthKey;
}

/**
 * KST 기준 미리보기 시작일(월 중 day, inclusive). 기본 1일(전달 1일 00:00).
 * 2026-11→12만 20일. 현재 월 전환은 매월 1일 00:00 KST.
 * @param {Date} [now]
 * @param {Record<string, unknown>} [picks]
 */
export function exploreNextMonthPreviewMinDay(now = new Date(), picks = MONTHLY_PICKS) {
  const { year, month, nextMonthKey } = seoulExploreCalendarParts(now);
  if (
    year === 2026 &&
    month === 11 &&
    nextMonthKey === '2026-12' &&
    Array.isArray(picks['2026-12'])
  ) {
    return 20;
  }
  return 1;
}

/** KST minDay 00:00 ~ 말일 23:59:59 */
export function isExploreNextMonthPreviewWindowOpen(
  now = new Date(),
  picks = MONTHLY_PICKS,
) {
  const { day } = seoulExploreCalendarParts(now);
  return day >= exploreNextMonthPreviewMinDay(now, picks);
}

/**
 * @param {Date} [now]
 * @returns {string | null} next month YYYY-MM when preview window is open
 */
export function resolveExploreNextMonthPreviewPickKey(
  now = new Date(),
  picks = MONTHLY_PICKS,
) {
  if (!isExploreNextMonthPreviewWindowOpen(now, picks)) return null;
  return seoulExploreCalendarParts(now).nextMonthKey;
}

/**
 * @param {Date} [now]
 * @param {Record<string, unknown>} [picks]
 */
export function getExploreMonthlyPickSchedule(now = new Date(), picks = MONTHLY_PICKS) {
  const { monthKey, nextMonthKey } = seoulExploreCalendarParts(now);
  const showPreview = isExploreNextMonthPreviewWindowOpen(now, picks);
  const currentPickKey = resolveExploreV2MonthlyPickKey(monthKey, picks);
  const previewMonthKey = showPreview ? nextMonthKey : null;
  const previewPickKey = previewMonthKey
    ? resolveExploreV2MonthlyPickKey(previewMonthKey, picks)
    : null;
  return {
    currentMonthKey: monthKey,
    nextMonthKey,
    showPreview,
    currentPickKey,
    previewPickKey,
  };
}

const HTTPS_SOURCE = /^https:\/\/.+/i;

export function isValidMonthlyPickSource(url) {
  return typeof url === 'string' && HTTPS_SOURCE.test(url.trim());
}

/** @param {import('../data/spotTraits.js').MonthlyPickSource | string} raw */
export function normalizeMonthlyPickSource(raw) {
  if (typeof raw === 'string') {
    const url = raw.trim();
    return isValidMonthlyPickSource(url) ? { url, label: '출처' } : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const url = String(raw.url || '').trim();
  const label = String(raw.label || '').trim();
  if (!isValidMonthlyPickSource(url) || !label) return null;
  return { url, label };
}

/**
 * @param {string | null | undefined} monthKey
 * @param {Record<string, unknown>} [picks]
 */
export function resolveExploreV2MonthlyPickKey(monthKey, picks = MONTHLY_PICKS) {
  if (!monthKey) return null;
  return picks[monthKey] ? monthKey : null;
}

/** @param {string} monthKey */
export function monthlyPickHeadingMonthLabel(monthKey) {
  const month = Number(String(monthKey).split('-')[1]);
  if (!Number.isFinite(month) || month < 1 || month > 12) return '이달';
  return `${month}월`;
}

/**
 * @param {string} monthKey
 * @returns {{ entry: import('../data/spotTraits.js').MonthlyPickEntry, spot: typeof TRAVEL_SPOTS[number] }[]}
 */
export function buildVisibleMonthlyPickCards(monthKey) {
  if (!monthKey) return [];
  const entries = MONTHLY_PICKS[monthKey];
  if (!Array.isArray(entries)) return [];

  const bySlug = new Map(
    TRAVEL_SPOTS.map((spot) => [(spot.slug || '').toLowerCase(), spot]),
  );

  const cards = [];
  for (const entry of entries) {
    const sources = (entry.sources || [])
      .map(normalizeMonthlyPickSource)
      .filter(Boolean);
    if (sources.length === 0) continue;
    const spot = bySlug.get(String(entry.slug || '').toLowerCase());
    if (!spot) continue;
    cards.push({
      entry: { ...entry, sources },
      spot,
    });
  }
  return cards;
}

export function resolveExploreMonthlyPickHeroUrl(spot) {
  const slug = String(spot?.slug || '').toLowerCase();
  if (!slug) return '';
  const raw = EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS[slug] || '';
  if (!raw) return '';
  return resolveListImageUrl(raw, { role: 'list', width: 640 });
}

export function monthlyPickDisplayName(spot, slug = '', language = 'ko') {
  const isEn = String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en');
  const lang = isEn ? 'en' : 'ko';
  return (
    getLocalizedPlaceName(spot, lang) ||
    String(spot?.name || slug || '').trim()
  );
}

/** @param {import('../data/spotTraits.js').MonthlyPickEntry | null | undefined} entry */
export function resolveMonthlyPickSummary(entry, language = 'ko') {
  const isEn = String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en');
  const primary = isEn ? entry?.reason_en : entry?.reason;
  const fallback = isEn ? entry?.reason : entry?.reason_en;
  return String(primary || fallback || '').trim();
}

/**
 * @param {ReturnType<typeof buildVisibleMonthlyPickCards>} cards
 */
export function partitionExploreMonthlyPickCardsByHero(cards) {
  const withHero = [];
  const excluded = [];
  for (const card of cards) {
    const imageUrl = resolveExploreMonthlyPickHeroUrl(card.spot);
    if (imageUrl) withHero.push({ ...card, imageUrl });
    else {
      excluded.push({
        slug: card.entry.slug,
        name: monthlyPickDisplayName(card.spot, card.entry.slug),
      });
    }
  }
  return { withHero, excluded };
}

export function exploreV2MonthlyPickHeadline(monthKey) {
  const monthLabel = monthlyPickHeadingMonthLabel(monthKey);
  return `${monthLabel}의 여행지`;
}

export function exploreV2MonthlyPickPreviewHeadline(monthKey) {
  const monthLabel = monthlyPickHeadingMonthLabel(monthKey);
  return `${monthLabel}의 여행지 미리 보기`;
}

export function monthlyPickHeadingMonthNumber(monthKey) {
  return Number(String(monthKey || '').split('-')[1]) || 0;
}

/**
 * Next-month preview window aligned with `homeMonthlySwitchState` (KST start day, confirmed picks only).
 * @param {number} previewStartDay — same as `HOME_MONTHLY_PREVIEW_START_DAY` (default 1).
 */
export function isHomeAlignedNextMonthPreviewOpen(
  now = new Date(),
  picks = MONTHLY_PICKS,
  previewStartDay = 1,
) {
  const { day, nextMonthKey } = seoulExploreCalendarParts(now);
  if (day < previewStartDay) return false;
  const nextEntries = picks?.[nextMonthKey];
  return Array.isArray(nextEntries) && nextEntries.length > 0;
}

/**
 * @typedef {{ monthKey: string, month: number, isPreview: boolean }} ExploreMonthlyPickerOption
 */

/**
 * Selectable months for explore in-row picker (confirmed current + preview next when home window open).
 * @param {number} previewStartDay
 * @returns {{ options: ExploreMonthlyPickerOption[], defaultMonthKey: string | null }}
 */
export function getExploreMonthlyPickerSchedule(
  now = new Date(),
  picks = MONTHLY_PICKS,
  previewStartDay = 1,
) {
  const parts = seoulExploreCalendarParts(now);
  const currentPickKey = resolveExploreV2MonthlyPickKey(parts.monthKey, picks);
  /** @type {ExploreMonthlyPickerOption[]} */
  const options = [];
  if (currentPickKey) {
    options.push({
      monthKey: currentPickKey,
      month: parts.month,
      isPreview: false,
    });
  }
  if (isHomeAlignedNextMonthPreviewOpen(now, picks, previewStartDay)) {
    const nextKey = resolveExploreV2MonthlyPickKey(parts.nextMonthKey, picks);
    if (nextKey) {
      const nextMonth = parts.month === 12 ? 1 : parts.month + 1;
      options.push({
        monthKey: nextKey,
        month: nextMonth,
        isPreview: true,
      });
    }
  }
  return {
    options,
    defaultMonthKey: currentPickKey || options[0]?.monthKey || null,
  };
}

/** @param {ExploreMonthlyPickerOption} option */
export function exploreMonthlyPickerOptionLabel(option, language = 'ko') {
  const isEn = String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en');
  if (option.isPreview) {
    if (isEn) return `Preview ${option.month}`;
    return `${option.month}월 미리 보기`;
  }
  if (isEn) return String(option.month);
  return `${option.month}월`;
}
