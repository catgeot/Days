import { normalizeFestivalQuery } from '../../Korea/festivalSearch.js';
import { fetchKoreaFestivalsRolling12 } from '../../Korea/fetchKoreaFestivalsWindow.js';
import { mergeManualFestivalsIntoFestivalItems } from '../../Korea/manualFestivalEntries.js';
import { formatFestivalDetailDateRange } from '../../Korea/festivalDateFilter.js';
import { festivalGridPlaceLabel } from '../../Korea/festivalGridPlaceLabel.js';
import { festivalListDisplayTitleLines } from '../../Korea/festivalDisplayTitle.js';
import { festivalItemThumbSrc } from '../../Korea/festivalListThumb.js';
import { isFestivalEnded } from '../../Korea/festivalDeepLinkItem.js';
import { isGateoSiteSearchEnabled } from '../../../shared/gateoFeatureFlags.js';
import { EXPLORE_BADGE_FESTIVAL } from '../../../i18n/exploreUi.js';
import { hangulChoseong } from '../../../utils/hangulSearch.js';
import { filterChoseongRows, isExploreChoseongQuery } from './exploreChoseongMatch.js';
import { settleWithin } from './searchSettle.js';

const MAX_ACTIVE = 5;
const MAX_ENDED = 2;

/** Max wait for festival pool before first hybrid paint (prepend if ready). */
export const EXPLORE_FESTIVAL_MERGE_WAIT_MS = 300;

/**
 * Index after SSOT/city/hub/settlement block — before Mapbox geocode rows.
 * @param {object[]} items
 */
function collapseWhitespace(value) {
  return String(value || '').replace(/\s+/g, '');
}

/**
 * Festival title contains query (whitespace-insensitive) — explore insert boost only.
 * @param {object} festivalRow
 * @param {string} query
 */
export function exploreFestivalTitleContainsQuery(festivalRow, query) {
  const raw = collapseWhitespace(query);
  if (!raw) return false;
  const tokens = exploreFestivalSearchTokens(query);
  const title = collapseWhitespace(festivalRow?.name || festivalRow?.title || '');
  if (!title) return false;
  const probes = new Set([raw.toLowerCase()]);
  for (const tok of tokens) {
    if (tok) probes.add(collapseWhitespace(tok).toLowerCase());
  }
  const titleLower = title.toLowerCase();
  for (const probe of probes) {
    if (probe && titleLower.includes(probe)) return true;
  }
  return false;
}

export function explorePlaceBlockInsertIndex(items) {
  for (let i = 0; i < (items || []).length; i += 1) {
    const src = String(items[i]?.source || '');
    if (src === 'mapbox' || src === 'mapbox-geocode') return i;
  }
  return (items || []).length;
}

/**
 * Late festival merge: below curated city/place rows (no shift above insert index).
 * @param {object[]} festivals
 * @param {object[]} items
 * @param {{ maxItems?: number }} [opts]
 */
export function appendExploreFestivalBelowPlaceBlock(festivals, items, opts = {}) {
  if (!festivals?.length) return items || [];
  const maxItems = opts.maxItems ?? 24;
  const query = String(opts.query || '');
  const festIds = new Set(festivals.map((row) => row.id));
  const base = (items || []).filter((row) => !festIds.has(row.id));

  if (query.trim()) {
    const titleBoost = [];
    const rest = [];
    for (const row of festivals) {
      if (exploreFestivalTitleContainsQuery(row, query)) titleBoost.push(row);
      else rest.push(row);
    }
    if (titleBoost.length) {
      let merged = base;
      const cityIdx = merged.findIndex(
        (row) => row?.kind === 'city' || row?.source === 'ssot',
      );
      const insertAt = cityIdx >= 0 ? cityIdx + 1 : 0;
      merged = [
        ...merged.slice(0, insertAt),
        ...titleBoost,
        ...merged.slice(insertAt),
      ];
      if (rest.length) {
        const idx = explorePlaceBlockInsertIndex(merged);
        merged = [...merged.slice(0, idx), ...rest, ...merged.slice(idx)];
      }
      return merged.slice(0, maxItems);
    }
  }

  const idx = explorePlaceBlockInsertIndex(base);
  return [...base.slice(0, idx), ...festivals, ...base.slice(idx)].slice(0, maxItems);
}

/** @type {Promise<object[]> | null} */
let festivalSearchPoolPromise = null;

/** @type {WeakMap<object, object[]>} */
let festivalChoseongIndexes = new WeakMap();
let festivalChoseongIndexBuilds = 0;

export function exploreFestivalChoseongIndexBuildCount() {
  return festivalChoseongIndexBuilds;
}

export function resetExploreFestivalChoseongIndexForTests() {
  festivalChoseongIndexes = new WeakMap();
  festivalChoseongIndexBuilds = 0;
}

function festivalChoseongRows(pool) {
  if (!Array.isArray(pool)) return [];
  const cached = festivalChoseongIndexes.get(pool);
  if (cached) return cached;
  festivalChoseongIndexBuilds += 1;
  const rows = [];
  for (const item of pool) {
    const title = item?.title;
    if (typeof title !== 'string') continue;
    const choseong = hangulChoseong(title);
    if (!choseong) continue;
    const id = String(item?.contentId || title);
    rows.push({
      id,
      choseong,
      tier: 0,
      popularity: 0,
      nameLength: title.trim().length,
      label: title.trim(),
      item,
    });
  }
  festivalChoseongIndexes.set(pool, rows);
  return rows;
}

export function resetExploreFestivalSearchPoolForTests() {
  festivalSearchPoolPromise = null;
}

/**
 * Explore-only spaced query tokens (does not change /korea `filterBySearchQuery`).
 * @param {string} query
 * @returns {string[]}
 */
export function exploreFestivalSearchTokens(query) {
  const raw = String(query || '').trim();
  if (!raw) return [];
  if (/\s/.test(raw)) {
    const spaced = raw.split(/\s+/).map((part) => normalizeFestivalQuery(part)).filter(Boolean);
    if (spaced.length > 1 && spaced.every((tok) => tok.length >= 2)) {
      return spaced;
    }
  }
  const single = normalizeFestivalQuery(raw);
  return single ? [single] : [];
}

/**
 * Normalized search fields for explore festival matching (KO title/addr + EN title/region labels).
 * @param {object} item
 * @param {string} [locale]
 */
export function exploreFestivalSearchFields(item, locale = 'ko') {
  const chunks = [
    item?.title,
    item?.titleEn,
    item?.addr1,
    festivalGridPlaceLabel(item, { areaCode: 'all', cityName: 'all', locale: 'ko' }),
    festivalGridPlaceLabel(item, { areaCode: 'all', cityName: 'all', locale: 'en' }),
  ];
  if (String(locale || '').startsWith('en')) {
    chunks.push(
      festivalGridPlaceLabel(item, { areaCode: 'all', cityName: 'all', locale }),
    );
  }
  const seen = new Set();
  const out = [];
  for (const chunk of chunks) {
    const norm = normalizeFestivalQuery(chunk);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

function exploreItemMatchesTokens(item, tokens, locale) {
  const fields = exploreFestivalSearchFields(item, locale);
  return tokens.every((tok) => fields.some((field) => field.includes(tok)));
}

/**
 * @param {object[]} items
 * @param {string} query
 * @param {{ locale?: string }} [opts]
 */
/**
 * Explore suggestion row (dropdown / Enter) matches festival tokens.
 * @param {string} query
 * @param {object} suggestion
 * @param {string} [locale]
 */
export function exploreFestivalSuggestionMatchesQuery(query, suggestion, locale = 'ko') {
  if (
    suggestion?.kind !== 'festival' &&
    suggestion?.source !== 'korea-festival' &&
    !suggestion?.festivalContentId
  ) {
    return false;
  }
  const pseudo = {
    title: suggestion?.name,
    titleEn: suggestion?.name_en,
    addr1: suggestion?.desc,
  };
  const tokens = exploreFestivalSearchTokens(query);
  if (!tokens.length) return false;
  return exploreItemMatchesTokens(pseudo, tokens, locale);
}

export function filterExploreFestivalSearchQuery(items, query, opts = {}) {
  const raw = String(query ?? '');
  if (!raw.trim()) return [];
  if (isExploreChoseongQuery(raw)) {
    return filterChoseongRows(festivalChoseongRows(items), raw, Number.MAX_SAFE_INTEGER).filter(Boolean);
  }
  const tokens = exploreFestivalSearchTokens(query);
  if (!tokens.length) return [];
  const locale = opts.locale || 'ko';
  return (items || []).filter((item) => exploreItemMatchesTokens(item, tokens, locale));
}

/**
 * @param {object[]} hits
 * @param {Date} [now]
 * @param {{ maxActive?: number, maxEnded?: number }} [opts]
 */
export function rankExploreFestivalSearchHits(hits, now = new Date(), opts = {}) {
  const maxActive = opts.maxActive ?? MAX_ACTIVE;
  const maxEnded = opts.maxEnded ?? MAX_ENDED;
  /** @type {object[]} */
  const active = [];
  /** @type {object[]} */
  const ended = [];
  for (const item of hits || []) {
    if (isFestivalEnded(item?.eventEndDate, now)) ended.push(item);
    else active.push(item);
  }
  active.sort((a, b) =>
    String(a?.eventStartDate || '').localeCompare(String(b?.eventStartDate || '')),
  );
  ended.sort((a, b) =>
    String(b?.eventEndDate || '').localeCompare(String(a?.eventEndDate || '')),
  );
  return [...active.slice(0, maxActive), ...ended.slice(0, maxEnded)];
}

/**
 * @param {Date} [now]
 * @returns {Promise<object[]>}
 */
export async function loadExploreFestivalSearchPool(now = new Date()) {
  if (!festivalSearchPoolPromise) {
    festivalSearchPoolPromise = fetchKoreaFestivalsRolling12({ now })
      .then((res) => {
        if (!res?.ok || !Array.isArray(res.items)) return [];
        return mergeManualFestivalsIntoFestivalItems(res.items, now);
      })
      .catch(() => []);
  }
  return festivalSearchPoolPromise;
}

/**
 * @param {object} item
 * @param {string} [locale]
 * @param {Date} [now]
 */
export function festivalItemToExploreSuggestion(item, locale = 'ko', now = new Date()) {
  const contentId = String(item?.contentId || '').trim();
  const titleLines = festivalListDisplayTitleLines(item, locale) || {
    primary: String(item?.title || '').trim(),
  };
  const enLocale = String(locale || '').startsWith('en');
  const range = formatFestivalDetailDateRange(
    item?.eventStartDate,
    item?.eventEndDate,
    undefined,
    enLocale ? 'en' : 'ko',
  );
  const place = festivalGridPlaceLabel(item, {
    areaCode: 'all',
    cityName: 'all',
    locale,
  });
  const metaLine = [range, place].filter(Boolean).join(' · ');
  const primary = String(titleLines.primary || item?.title || '').trim();
  const secondary = String(titleLines.secondary || '').trim();
  const thumbUrl = festivalItemThumbSrc(item);

  return {
    id: `festival-${contentId}`,
    kind: 'festival',
    badge: EXPLORE_BADGE_FESTIVAL,
    name: primary,
    name_en: secondary || String(item?.titleEn || primary).trim(),
    festivalContentId: contentId,
    exploreHref: `/korea?festival=${encodeURIComponent(contentId)}`,
    desc: metaLine,
    searchOverlayDesc: metaLine,
    country: '대한민국',
    country_en: 'South Korea',
    source: 'korea-festival',
    festivalEnded: isFestivalEnded(item?.eventEndDate, now instanceof Date ? now : new Date()),
    ...(thumbUrl ? { thumbUrl, imageUrl: thumbUrl } : {}),
  };
}

/**
 * @param {object[]} pool
 * @param {string} query
 * @param {{ locale?: string, now?: Date, maxActive?: number, maxEnded?: number }} [opts]
 */
export function buildExploreFestivalSuggestionsFromPool(pool, query, opts = {}) {
  if (!isGateoSiteSearchEnabled()) return [];
  const q = String(query || '').trim();
  if (!q) return [];
  const locale = opts.locale || 'ko';
  const now = opts.now instanceof Date ? opts.now : new Date();
  const hits = rankExploreFestivalSearchHits(
    filterExploreFestivalSearchQuery(pool || [], q, { locale }),
    now,
    opts,
  );
  return hits.map((item) => festivalItemToExploreSuggestion(item, locale, now));
}

/**
 * Gated by `VITE_GATEO_SITE_SEARCH` (=1 in prod).
 * @param {string} query
 * @param {{ locale?: string, now?: Date }} [opts]
 */
export async function buildExploreFestivalSearchSuggestions(query, opts = {}) {
  if (!isGateoSiteSearchEnabled()) return [];
  const q = String(query || '').trim();
  if (!q) return [];
  const pool = await loadExploreFestivalSearchPool(
    opts.now instanceof Date ? opts.now : new Date(),
  );
  return buildExploreFestivalSuggestionsFromPool(pool, q, opts);
}

/**
 * @param {object[]} festivals
 * @param {object[]} items
 * @param {{ maxItems?: number }} [opts]
 */
export function prependExploreFestivalSuggestions(festivals, items, opts = {}) {
  if (!festivals?.length) return items || [];
  const maxItems = opts.maxItems ?? 24;
  const festIds = new Set(festivals.map((row) => row.id));
  const rest = (items || []).filter((row) => !festIds.has(row.id));
  return [...festivals, ...rest].slice(0, maxItems);
}

/**
 * /explore typing list — festivals stay below the place block.
 * Ready within 300ms: include them in the first paint. Later: append on the late paint.
 * Neither paint puts a festival above a destination or city that is already in the list.
 * @param {string} query
 * @param {object[]} hybridItems
 * @param {{ locale?: string, now?: Date, startedAt?: number, festPromise?: Promise<object[]>, maxItems?: number }} [opts]
 * @returns {Promise<{ items: object[], late: (() => Promise<object[]>) | null }>}
 */
export async function applyExploreFestivalMergeStrategy(query, hybridItems, opts = {}) {
  if (!isGateoSiteSearchEnabled()) {
    return { items: hybridItems || [], late: null };
  }
  const t0 = typeof opts.startedAt === 'number' ? opts.startedAt : Date.now();
  const festP =
    opts.festPromise ||
    buildExploreFestivalSearchSuggestions(query, opts).catch(() => []);

  const elapsed = Date.now() - t0;
  const remain = Math.max(0, EXPLORE_FESTIVAL_MERGE_WAIT_MS - elapsed);

  if (remain > 0) {
    const raced = await Promise.race([
      festP.then((festivals) => ({ festivals, settled: true })),
      new Promise((resolve) => {
        setTimeout(() => resolve({ festivals: null, settled: false }), remain);
      }),
    ]);
    if (raced.settled && raced.festivals?.length) {
      return {
        items: appendExploreFestivalBelowPlaceBlock(raced.festivals, hybridItems, {
          ...opts,
          query,
        }),
        late: null,
      };
    }
    if (raced.settled) {
      return { items: hybridItems || [], late: null };
    }
  }

  return {
    items: hybridItems || [],
    late: async () => {
      const festivals = await festP;
      if (!festivals?.length) return hybridItems || [];
      return appendExploreFestivalBelowPlaceBlock(festivals, hybridItems, {
        ...opts,
        query,
      });
    },
  };
}

/**
 * /explore typing list only — async merge after hybrid suggestions.
 * @param {string} query
 * @param {object[]} hybridItems
 * @param {{ locale?: string, now?: Date }} [opts]
 */
export async function mergeExploreFestivalIntoHybridSuggestions(query, hybridItems, opts = {}) {
  if (!isGateoSiteSearchEnabled()) return hybridItems || [];
  const { items, late } = await applyExploreFestivalMergeStrategy(query, hybridItems, opts);
  if (!late) return items;
  return settleWithin(late(), 2500, items);
}
