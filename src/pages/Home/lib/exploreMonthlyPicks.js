import { MONTHLY_PICKS } from '../data/spotTraits';
import { resolveExploreMonthlyPickVerifiedHeroUrl } from '../data/exploreMonthlyPickHeroUrls.js';
import { resolveListImageUrl } from '../../../utils/listImageUrl.js';
import { getLocalizedPlaceName } from '../../../components/PlaceCard/common/locationDisplay';
import { isPublishedPlaceSlug } from '../../../edge/publishedPlaceSlugs.js';
import { getPlaceUrlParam } from './formatUrlName.js';
import { resolvePlaceTargetFromSlug } from './placeRouteHydrate.js';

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
 * Catalog · hub · settlement pins that the place route can open.
 * Unpublished slugs stay out so a monthly card never lands on the edge 404.
 * @param {string} slug
 */
export function resolveMonthlyPickSpot(slug) {
  const raw = String(slug || '').trim().toLowerCase();
  if (!raw || !isPublishedPlaceSlug(raw)) return null;
  const target = resolvePlaceTargetFromSlug(raw);
  if (!target || typeof target !== 'object') return null;
  const canonical = String(getPlaceUrlParam(target) || target.slug || raw)
    .trim()
    .toLowerCase();
  if (!canonical || !isPublishedPlaceSlug(canonical)) return null;
  if (canonical === String(target.slug || '').trim().toLowerCase()) return target;
  return { ...target, slug: canonical };
}

/**
 * @param {string} monthKey
 * @returns {{ entry: import('../data/spotTraits.js').MonthlyPickEntry, spot: object }[]}
 */
export function buildVisibleMonthlyPickCards(monthKey) {
  if (!monthKey) return [];
  const entries = MONTHLY_PICKS[monthKey];
  if (!Array.isArray(entries)) return [];

  const cards = [];
  for (const entry of entries) {
    const sources = (entry.sources || [])
      .map(normalizeMonthlyPickSource)
      .filter(Boolean);
    if (sources.length === 0) continue;
    const spot = resolveMonthlyPickSpot(entry.slug);
    if (!spot) continue;
    cards.push({
      entry: { ...entry, sources },
      spot,
    });
  }
  return cards;
}

export function resolveExploreMonthlyPickHeroUrl(spot, monthKey = '') {
  const slug = String(spot?.slug || '').toLowerCase();
  if (!slug) return '';
  const raw = resolveExploreMonthlyPickVerifiedHeroUrl(slug, monthKey);
  if (!raw) return '';
  return resolveListImageUrl(raw, { role: 'list', width: 640 });
}

/** 월별 카드 UI — 잘못된 한글 표기 SSOT (hub alias·레거시 오탈자 정규화) */
const MONTHLY_PICK_KO_NAME_FIX = {
  샷포로: '삿포로',
  삿뽀로: '삿포로',
};

export function normalizeMonthlyPickKoPlaceName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '';
  return MONTHLY_PICK_KO_NAME_FIX[trimmed] || trimmed;
}

export function monthlyPickDisplayName(spot, slug = '', language = 'ko') {
  const isEn = String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en');
  const lang = isEn ? 'en' : 'ko';
  const raw =
    getLocalizedPlaceName(spot, lang) ||
    String(spot?.name || slug || '').trim();
  if (lang === 'ko') return normalizeMonthlyPickKoPlaceName(raw);
  return raw;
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
export function partitionExploreMonthlyPickCardsByHero(cards, monthKey = '') {
  const withHero = [];
  const excluded = [];
  for (const card of cards) {
    const imageUrl = resolveExploreMonthlyPickHeroUrl(card.spot, monthKey);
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

export function monthlyPickEnMonthLong(month) {
  const m = Number(month);
  if (!Number.isFinite(m) || m < 1 || m > 12) return '';
  return new Date(2000, m - 1, 1).toLocaleDateString('en-US', { month: 'long' });
}

export function monthlyPickEnMonthShort(month) {
  const m = Number(month);
  if (!Number.isFinite(m) || m < 1 || m > 12) return '';
  return new Date(2000, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
}

export function exploreV2MonthlyPickHeadline(monthKey) {
  const monthLabel = monthlyPickHeadingMonthLabel(monthKey);
  return `${monthLabel}의 여행지`;
}

export function exploreV2MonthlyPickPreviewHeadline(monthKey) {
  const monthLabel = monthlyPickHeadingMonthLabel(monthKey);
  return `${monthLabel}의 여행지 미리 보기`;
}

export function exploreV2MonthlyPickHeadlineEn(monthKey) {
  const name = monthlyPickEnMonthLong(monthlyPickHeadingMonthNumber(monthKey));
  return name ? `${name} destinations` : 'destinations';
}

export function exploreV2MonthlyPickPreviewHeadlineEn(monthKey) {
  const name = monthlyPickEnMonthLong(monthlyPickHeadingMonthNumber(monthKey));
  return name ? `Preview ${name} destinations` : 'Preview destinations';
}

export function monthlyPickHeadingMonthNumber(monthKey) {
  return Number(String(monthKey || '').split('-')[1]) || 0;
}

/** @param {{ monthKey: string, month: number, isPreview: boolean }} option */
export function exploreMonthlyPickerOptionLabel(option, language = 'ko') {
  const isEn = String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en');
  if (option.isPreview) {
    if (isEn) {
      const name = monthlyPickEnMonthLong(option.month);
      return name ? `Preview ${name}` : 'Preview';
    }
    return `${option.month}월 미리 보기`;
  }
  if (isEn) {
    const short = monthlyPickEnMonthShort(option.month);
    return short || String(option.month);
  }
  return `${option.month}월`;
}

/** Compact label for the floating month pill (e.g. 12월 / Dec). */
export function exploreMonthlyPickerPillLabel(option, language = 'ko') {
  const month = Number(option?.month) || 0;
  if (!month) return '';
  const isEn = String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en');
  if (isEn) {
    const d = new Date(2000, month - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'short' });
  }
  return `${month}월`;
}
