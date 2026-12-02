import { supabase } from '../../../shared/api/supabase';
import { settleWithin } from './searchSettle.js';
import {
  listTourAttractionCat2,
  listTourAttractionCat3,
  normalizeTourAttractionCat1,
  normalizeTourAttractionCat2,
  normalizeTourAttractionCat3,
  TOUR_ATTRACTION_CAT1,
} from './koreaTourAttractionCategories';
import {
  labelScenicAreaCode,
  listScenicRegionAreas,
  mapTourAttractionRow,
  normalizeScenicAreaCode,
  SCENIC_REGION_AREA_CODES,
  SCENIC_REGION_ORDER,
  scenicAreaCodeForHubId,
  scenicRegionForAreaCode,
} from './koreaTourAttractionMap';
import { sanitizeScenicDbSearchQuery } from './scenicSearch';
import { resolveTourAreaForHub } from './koreaSigunguByHub';
import { resolveCityAttractionHub } from './cityAttractionHubs';
import { resolveExploreSearchAlias } from './exploreSearchAliases.js';
import {
  pickTourAttractionRowForTitle,
  pickUniqueTourAttractionRowForTitle,
  tourRowTitleMatchesCompactQuery,
} from './koreaTourAttractionTitleMatch';
import { invokeTourApiProxy, TOUR_API_BODY_LOCALE } from '../../../utils/tourApiProxy.js';
import { pickTourKeywordContentId } from '../../../utils/tourKeywordPick.js';

export { pickTourAttractionRowForTitle } from './koreaTourAttractionTitleMatch';

export {
  labelScenicAreaCode,
  listScenicRegionAreas,
  mapTourAttractionRow,
  normalizeScenicAreaCode,
  SCENIC_REGION_AREA_CODES,
  SCENIC_REGION_ORDER,
  scenicAreaCodeForHubId,
  scenicRegionForAreaCode,
};

const LIST_SELECT =
  'content_id, title, addr1, addr2, area_code, sigungu_code, mapx, mapy, first_image, active, cat1, cat2, cat3, modified_time';

/** PR #653 mock·공유 URL — TourAPI LIVE canonical id */
const LEGACY_TOUR_CONTENT_ID_ALIASES = {
  '127982': '125901',
};

/**
 * @param {string | number | null | undefined} contentId
 */
export function resolveKoreaTourContentId(contentId) {
  const id = String(contentId ?? '').trim();
  if (!/^\d{1,32}$/.test(id)) return '';
  return LEGACY_TOUR_CONTENT_ID_ALIASES[id] || id;
}

/**
 * hub 시·군명 → addr1 ilike 패턴 (보령 / 보령시 / 보령군).
 * PostgREST `.or()` 특수문자 제거.
 * @param {string | null | undefined} hubName
 * @returns {string | null}
 */
export function scenicLocalityQueryForHubName(hubName) {
  const raw = String(hubName || '').trim();
  if (!raw) return null;
  const bare = raw
    .replace(/(특별자치시|광역시|특별시|자치시|시|군|구)$/u, '')
    .replace(/[,.()%]/g, '')
    .trim();
  return bare.length >= 2 ? bare : null;
}

/**
 * @param {{
 *   region?: string | null,
 *   areaCode?: string | null,
 *   areaCodes?: string[] | null,
 *   cat1?: string | null,
 *   cat2?: string | null,
 *   cat3?: string | null,
 *   localityQuery?: string | null,
 *   searchQuery?: string | null,
 * }} [opts]
 */
function resolveAttractionFilters(opts = {}) {
  const searchQuery = sanitizeScenicDbSearchQuery(opts.searchQuery);
  const region =
    opts.region && opts.region !== '전체' ? String(opts.region).trim() : null;
  const areaCode = normalizeScenicAreaCode(region, opts.areaCode);
  let areaCodes = Array.isArray(opts.areaCodes) ? opts.areaCodes.filter(Boolean) : null;
  if (areaCode) {
    areaCodes = [areaCode];
  } else if ((!areaCodes || !areaCodes.length) && region) {
    areaCodes = SCENIC_REGION_AREA_CODES[region] || null;
  }
  const cat1 = normalizeTourAttractionCat1(opts.cat1);
  const cat2 = normalizeTourAttractionCat2(cat1, opts.cat2);
  const cat3 = normalizeTourAttractionCat3(cat1, cat2, opts.cat3);
  const localityQuery = scenicLocalityQueryForHubName(opts.localityQuery);
  return {
    region,
    areaCode,
    areaCodes,
    cat1,
    cat2,
    cat3,
    localityQuery,
    searchQuery: searchQuery || null,
  };
}

/**
 * @param {*} q
 * @param {{
 *   areaCodes?: string[] | null,
 *   cat1?: string | null,
 *   cat2?: string | null,
 *   cat3?: string | null,
 *   localityQuery?: string | null,
 *   searchQuery?: string | null,
 * }} filters
 */
function applyAttractionListFilters(q, filters) {
  let next = q;
  if (filters.areaCodes?.length) {
    next = next.in('area_code', filters.areaCodes);
  }
  if (filters.localityQuery) {
    const qLoc = filters.localityQuery;
    next = next.or(
      `addr1.ilike.%${qLoc}%,addr1.ilike.%${qLoc}시%,addr1.ilike.%${qLoc}군%`,
    );
  }
  if (filters.searchQuery) {
    const qText = filters.searchQuery;
    next = next.or(`title.ilike.%${qText}%,addr1.ilike.%${qText}%`);
  }
  if (filters.cat3) {
    next = next.eq('cat3', filters.cat3);
  } else if (filters.cat2) {
    next = next.eq('cat2', filters.cat2);
  } else if (filters.cat1) {
    next = next.eq('cat1', filters.cat1);
  }
  return next;
}

/** 동일 시도·주소(시군)끼리 뭉친 뒤 최근 수정·제목순 */
function applyAttractionListOrder(q) {
  return q
    .order('area_code', { ascending: true, nullsFirst: false })
    .order('addr1', { ascending: true, nullsFirst: false })
    .order('modified_time', { ascending: false, nullsFirst: false })
    .order('title', { ascending: true });
}

/** 대표 이미지 있음 */
function applyHasImageFilter(q) {
  return q.not('first_image', 'is', null).neq('first_image', '');
}

/** 대표 이미지 없음 */
function applyNoImageFilter(q) {
  return q.or('first_image.is.null,first_image.eq.');
}

function tourTitleSearchNeedles(title) {
  const q = sanitizeScenicDbSearchQuery(title);
  const compact = q.replace(/\s+/g, '');
  const needles = [];
  if (q.length >= 2) needles.push(q);
  if (compact.length >= 2 && compact !== q) needles.push(compact);
  const alias = resolveExploreSearchAlias(title);
  const canonical = alias?.canonical ? sanitizeScenicDbSearchQuery(alias.canonical) : '';
  const canonicalCompact = canonical.replace(/\s+/g, '');
  if (canonical.length >= 2 && !needles.includes(canonical)) needles.push(canonical);
  if (canonicalCompact.length >= 2 && canonicalCompact !== canonical && !needles.includes(canonicalCompact)) {
    needles.push(canonicalCompact);
  }
  return needles;
}

function applyTitleIlikeNeedles(q, needles) {
  if (!needles.length) return q;
  if (needles.length === 1) return q.ilike('title', `%${needles[0]}%`);
  return q.or(needles.map((n) => `title.ilike.%${n}%`).join(','));
}

/**
 * @param {{
 *   region?: string | null,
 *   areaCode?: string | null,
 *   areaCodes?: string[] | null,
 *   cat1?: string | null,
 *   cat2?: string | null,
 *   cat3?: string | null,
 *   localityQuery?: string | null,
 *   searchQuery?: string | null,
 * }} [opts]
 * @returns {Promise<{ count: number, error: string | null }>}
 */
export async function countKoreaTourAttractions(opts = {}) {
  const filters = resolveAttractionFilters(opts);

  let q = supabase
    .from('tourapi_attraction')
    .select('content_id', { count: 'exact', head: true })
    .eq('active', true)
    .eq('content_type_id', '12');
  q = applyAttractionListFilters(q, filters);

  const { count, error } = await q;
  if (error) {
    console.warn('[koreaTourAttractions] count', error.message || error);
    return { count: 0, error: error.message || String(error) };
  }
  return { count: count ?? 0, error: null };
}

/**
 * 필터 칩용 건수.
 * - 권역(최상단 대분류)·시도: 종목 무관 **지역 전체** 수량
 * - 종목 대·중·소분류: 현재 권역·시도(·시군 hub) 아래 해당 종목 수량
 * @param {{
 *   region?: string | null,
 *   areaCode?: string | null,
 *   cat1?: string | null,
 *   cat2?: string | null,
 *   cat3?: string | null,
 *   localityQuery?: string | null,
 * }} [opts]
 * @returns {Promise<{
 *   regionCounts: Record<string, number>,
 *   areaCounts: Record<string, number>,
 *   cat1Counts: Record<string, number>,
 *   cat2Counts: Record<string, number>,
 *   cat3Counts: Record<string, number>,
 *   error: string | null,
 * }>}
 */
export async function fetchScenicFilterChipCounts(opts = {}) {
  const region =
    opts.region && opts.region !== '전체' ? String(opts.region).trim() : null;
  const areaCode = normalizeScenicAreaCode(region, opts.areaCode);
  const cat1 = normalizeTourAttractionCat1(opts.cat1);
  const cat2 = normalizeTourAttractionCat2(cat1, opts.cat2);
  const localityQuery = scenicLocalityQueryForHubName(opts.localityQuery);
  const searchQuery = sanitizeScenicDbSearchQuery(opts.searchQuery) || null;

  /** @type {Record<string, number>} */
  const regionCounts = {};
  /** @type {Record<string, number>} */
  const areaCounts = {};
  /** @type {Record<string, number>} */
  const cat1Counts = {};
  /** @type {Record<string, number>} */
  const cat2Counts = {};
  /** @type {Record<string, number>} */
  const cat3Counts = {};

  /** @type {string[]} */
  const errors = [];

  const jobs = [
    ...SCENIC_REGION_ORDER.map(async (r) => {
      const { count, error } = await countKoreaTourAttractions({
        region: r,
        searchQuery,
      });
      if (error) errors.push(error);
      regionCounts[r] = count;
    }),
    ...listScenicRegionAreas(region).map(async (a) => {
      const { count, error } = await countKoreaTourAttractions({
        region,
        areaCode: a.code,
        searchQuery,
      });
      if (error) errors.push(error);
      areaCounts[a.code] = count;
    }),
    ...TOUR_ATTRACTION_CAT1.map(async (c) => {
      const { count, error } = await countKoreaTourAttractions({
        region,
        areaCode,
        cat1: c.code,
        localityQuery,
        searchQuery,
      });
      if (error) errors.push(error);
      cat1Counts[c.code] = count;
    }),
    ...listTourAttractionCat2(cat1).map(async (c) => {
      const { count, error } = await countKoreaTourAttractions({
        region,
        areaCode,
        cat1,
        cat2: c.code,
        localityQuery,
        searchQuery,
      });
      if (error) errors.push(error);
      cat2Counts[c.code] = count;
    }),
    ...listTourAttractionCat3(cat1, cat2).map(async (c) => {
      const { count, error } = await countKoreaTourAttractions({
        region,
        areaCode,
        cat1,
        cat2,
        cat3: c.code,
        localityQuery,
        searchQuery,
      });
      if (error) errors.push(error);
      cat3Counts[c.code] = count;
    }),
  ];

  await Promise.all(jobs);
  return {
    regionCounts,
    areaCounts,
    cat1Counts,
    cat2Counts,
    cat3Counts,
    error: errors[0] || null,
  };
}

/**
 * @param {{
 *   region?: string | null,
 *   areaCode?: string | null,
 *   areaCodes?: string[] | null,
 *   cat1?: string | null,
 *   cat2?: string | null,
 *   cat3?: string | null,
 *   localityQuery?: string | null,
 *   searchQuery?: string | null,
 *   limit?: number,
 *   offset?: number,
 * }} [opts]
 */
export async function fetchKoreaTourAttractions(opts = {}) {
  const limit = Math.min(Math.max(Number(opts.limit) || 40, 1), 100);
  const offset = Math.max(Number(opts.offset) || 0, 0);
  const filters = resolveAttractionFilters(opts);

  const baseCount = () =>
    applyAttractionListFilters(
      supabase
        .from('tourapi_attraction')
        .select('content_id', { count: 'exact', head: true })
        .eq('active', true)
        .eq('content_type_id', '12'),
      filters,
    );

  const baseList = () =>
    applyAttractionListOrder(
      applyAttractionListFilters(
        supabase
          .from('tourapi_attraction')
          .select(LIST_SELECT)
          .eq('active', true)
          .eq('content_type_id', '12'),
        filters,
      ),
    );

  const { count: totalCount, error: totalErr } = await baseCount();
  if (totalErr) {
    console.warn('[koreaTourAttractions]', totalErr.message || totalErr);
    return { spots: [], count: 0, error: totalErr.message || String(totalErr) };
  }

  const { count: withImageCountRaw, error: withErr } = await applyHasImageFilter(
    baseCount(),
  );
  if (withErr) {
    console.warn('[koreaTourAttractions] with-image count', withErr.message || withErr);
    return { spots: [], count: 0, error: withErr.message || String(withErr) };
  }

  const withImageCount = withImageCountRaw ?? 0;
  /** @type {Record<string, unknown>[]} */
  const rows = [];

  if (offset < withImageCount) {
    const take = Math.min(limit, withImageCount - offset);
    const { data, error } = await applyHasImageFilter(baseList()).range(
      offset,
      offset + take - 1,
    );
    if (error) {
      console.warn('[koreaTourAttractions]', error.message || error);
      return { spots: [], count: 0, error: error.message || String(error) };
    }
    rows.push(...(data || []));
  }

  if (rows.length < limit) {
    const withoutOffset = Math.max(0, offset - withImageCount);
    const take = limit - rows.length;
    const { data, error } = await applyNoImageFilter(baseList()).range(
      withoutOffset,
      withoutOffset + take - 1,
    );
    if (error) {
      console.warn('[koreaTourAttractions]', error.message || error);
      return { spots: [], count: 0, error: error.message || String(error) };
    }
    rows.push(...(data || []));
  }

  const spots = rows.map(mapTourAttractionRow).filter(Boolean);
  return { spots, count: totalCount ?? spots.length, error: null };
}

/**
 * 내 주변 bbox 페이지·상한.
 * 단일 limit(구 500)이면 서울·화천·양구처럼 bbox 후보가 많을 때
 * DB 앞쪽만 가져와 관내 최근접이 샘플에서 빠진다 → range 페이지네이션.
 */
const NEAR_BBOX_PAGE = 1000;
const NEAR_BBOX_FETCH_CAP = 3000;

/**
 * 좌표 기준 주변 type12 (bbox 전수 → 거리순).
 * 권역 목록 샘플 후 거리 필터하면 화천처럼 관내·최근접이 빠질 수 있어 별도 경로.
 *
 * @param {{
 *   lat: number,
 *   lng: number,
 *   radiusKm?: number,
 *   limit?: number,
 *   cat1?: string | null,
 *   cat2?: string | null,
 *   cat3?: string | null,
 * }} opts
 * @returns {Promise<{ spots: object[], count: number, error: string | null }>}
 */
export async function fetchKoreaTourAttractionsNear(opts = {}) {
  const lat = Number(opts.lat);
  const lng = Number(opts.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { spots: [], count: 0, error: 'lat/lng required' };
  }
  const radiusKm = Math.min(Math.max(Number(opts.radiusKm) || 80, 1), 120);
  const limit = Math.min(Math.max(Number(opts.limit) || 100, 1), 200);
  const cat1 = normalizeTourAttractionCat1(opts.cat1);
  const cat2 = normalizeTourAttractionCat2(cat1, opts.cat2);
  const cat3 = normalizeTourAttractionCat3(cat1, cat2, opts.cat3);

  const dLat = radiusKm / 111;
  const cos = Math.cos((lat * Math.PI) / 180);
  const dLng = radiusKm / (111 * Math.max(Math.abs(cos), 0.2));

  /** @type {Record<string, unknown>[]} */
  const rows = [];
  for (let from = 0; from < NEAR_BBOX_FETCH_CAP; from += NEAR_BBOX_PAGE) {
    const to = Math.min(from + NEAR_BBOX_PAGE, NEAR_BBOX_FETCH_CAP) - 1;
    let q = supabase
      .from('tourapi_attraction')
      .select(LIST_SELECT)
      .eq('active', true)
      .eq('content_type_id', '12')
      .gte('mapy', lat - dLat)
      .lte('mapy', lat + dLat)
      .gte('mapx', lng - dLng)
      .lte('mapx', lng + dLng)
      .range(from, to);

    if (cat3) q = q.eq('cat3', cat3);
    else if (cat2) q = q.eq('cat2', cat2);
    else if (cat1) q = q.eq('cat1', cat1);

    const { data, error } = await q;
    if (error) {
      console.warn('[koreaTourAttractions] near', error.message || error);
      return { spots: [], count: 0, error: error.message || String(error) };
    }
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < NEAR_BBOX_PAGE) break;
  }

  const r2 = radiusKm * radiusKm;
  /** @type {{ spot: object, distKm: number }[]} */
  const scored = [];
  for (const row of rows) {
    const spot = mapTourAttractionRow(row);
    if (!spot || spot.lat == null || spot.lng == null) continue;
    const dy = (spot.lat - lat) * 111;
    const dx = (spot.lng - lng) * 111 * cos;
    const dist2 = dy * dy + dx * dx;
    if (dist2 > r2) continue;
    scored.push({ spot, distKm: Math.sqrt(dist2) });
  }
  scored.sort(
    (a, b) =>
      a.distKm - b.distKm ||
      String(a.spot?.name || '').localeCompare(String(b.spot?.name || ''), 'ko'),
  );

  const sliced = scored.slice(0, limit);
  return {
    spots: sliced.map((s) => ({ ...s.spot, distKm: s.distKm })),
    count: sliced.length,
    error: null,
  };
}

/**
 * @param {string} contentId
 */
export async function fetchKoreaTourAttractionById(contentId) {
  const id = resolveKoreaTourContentId(contentId);
  if (!/^\d{1,32}$/.test(id)) return null;
  const { data, error } = await supabase
    .from('tourapi_attraction')
    .select(LIST_SELECT)
    .eq('content_id', id)
    .eq('active', true)
    .maybeSingle();
  if (error) {
    console.warn('[koreaTourAttractions] byId', error.message || error);
    return null;
  }
  if (data) return mapTourAttractionRow(data);
  if (/^99\d{8,30}$/.test(id)) return null;
  return fetchKoreaTourAttractionByIdLive(id);
}

/**
 * /place/tour-* — empty vs transient error (missing vs retry UI).
 * @returns {Promise<{ status: 'ok', row: object } | { status: 'empty' } | { status: 'error', error: unknown }>}
 */
export async function fetchKoreaTourAttractionByIdForPlaceRoute(contentId) {
  const id = resolveKoreaTourContentId(contentId);
  if (!/^\d{1,32}$/.test(id)) return { status: 'empty' };
  try {
    const { data, error } = await supabase
      .from('tourapi_attraction')
      .select(LIST_SELECT)
      .eq('content_id', id)
      .eq('active', true)
      .maybeSingle();
    if (error) return { status: 'error', error };
    if (data) return { status: 'ok', row: mapTourAttractionRow(data) };
    if (/^99\d{8,30}$/.test(id)) return { status: 'empty' };
    const res = await invokeTourApiProxy(
      'detailCommon',
      { contentId: id },
      { locale: TOUR_API_BODY_LOCALE },
    );
    const item = res?.items?.[0] || res?.common || null;
    const row = mapDetailCommonItemToDbRow(id, item);
    return row ? { status: 'ok', row: mapTourAttractionRow(row) } : { status: 'empty' };
  } catch (err) {
    return { status: 'error', error: err };
  }
}

function mapSearchKeywordItemToDbRow(item) {
  const contentId = String(item?.contentId || item?.contentid || '').trim();
  const title = String(item?.title || '').trim();
  if (!contentId || !title) return null;
  const type = String(
    item?.contentTypeId || item?.contenttypeid || item?.content_type_id || '12',
  ).trim();
  if (type && type !== '12') return null;
  return {
    content_id: contentId,
    title,
    addr1: item?.addr1 != null ? String(item.addr1) : '',
    addr2: item?.addr2 != null ? String(item.addr2) : '',
    area_code: item?.areaCode != null ? String(item.areaCode) : item?.areacode,
    sigungu_code: item?.sigunguCode != null ? String(item.sigunguCode) : item?.sigungucode,
    mapx: item?.mapx,
    mapy: item?.mapy,
    first_image: item?.firstimage || item?.firstImage || item?.imageUrl || '',
    active: true,
    cat1: item?.cat1,
    cat2: item?.cat2,
    cat3: item?.cat3,
    modified_time: item?.modifiedtime || item?.modifiedTime,
  };
}

function mapDetailCommonItemToDbRow(contentId, item) {
  if (!item) return null;
  const title = String(item?.title || '').trim();
  if (!title) return null;
  const contentTypeId = String(
    item?.contenttypeid || item?.contentTypeId || item?.content_type_id || '',
  ).trim();
  return {
    content_id: String(contentId),
    ...(contentTypeId ? { content_type_id: contentTypeId } : {}),
    title,
    addr1: item?.addr1 != null ? String(item.addr1) : '',
    addr2: item?.addr2 != null ? String(item.addr2) : '',
    area_code: item?.areacode != null ? String(item.areacode) : item?.areaCode,
    sigungu_code: item?.sigungucode != null ? String(item.sigungucode) : item?.sigunguCode,
    mapx: item?.mapx,
    mapy: item?.mapy,
    first_image: item?.firstimage || item?.firstimage2 || item?.imageUrl || '',
    active: true,
    cat1: item?.cat1,
    cat2: item?.cat2,
    cat3: item?.cat3,
    modified_time: item?.modifiedtime || item?.modifiedTime,
  };
}

async function fetchKoreaTourAttractionByIdLive(contentId) {
  try {
    const res = await invokeTourApiProxy(
      'detailCommon',
      { contentId },
      { locale: TOUR_API_BODY_LOCALE },
    );
    const item = res?.items?.[0] || res?.common || null;
    const row = mapDetailCommonItemToDbRow(contentId, item);
    return row ? mapTourAttractionRow(row) : null;
  } catch (err) {
    console.warn('[koreaTourAttractions] byIdLive', err?.message || err);
    return null;
  }
}

/** @type {Map<string, Promise<unknown>>} */
const searchKeywordInflight = new Map();
/** @type {Map<string, unknown>} */
const searchKeywordCache = new Map();

function searchKeywordCacheKey(keyword, numOfRows, pageNo) {
  return `${String(keyword || '').trim()}|${numOfRows}|${pageNo}`;
}

async function invokeSearchKeywordCached(keyword, { numOfRows = 20, pageNo = 1 } = {}) {
  const key = searchKeywordCacheKey(keyword, numOfRows, pageNo);
  if (searchKeywordCache.has(key)) return searchKeywordCache.get(key);
  const inflight = searchKeywordInflight.get(key);
  if (inflight) return inflight;
  const promise = invokeTourApiProxy(
    'searchKeyword',
    { keyword, numOfRows, pageNo },
    { locale: TOUR_API_BODY_LOCALE },
  )
    .then((res) => {
      searchKeywordCache.set(key, res);
      searchKeywordInflight.delete(key);
      return res;
    })
    .catch((err) => {
      searchKeywordInflight.delete(key);
      throw err;
    });
  searchKeywordInflight.set(key, promise);
  return promise;
}

async function lookupKoreaTourAttractionByTitleLive(title, hubId) {
  const hints = hubNameHints(hubId);
  const keywords = new Set([title]);
  const bareParen = String(title || '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  if (bareParen.length >= 2 && bareParen !== title) keywords.add(bareParen);
  for (const part of String(title || '').trim().split(/\s+/)) {
    if (part.length >= 2) keywords.add(part);
  }
  if (String(title || '').includes('고산사')) keywords.add('고산사');

  /** @type {object[]} */
  const merged = [];
  const seen = new Set();
  for (const keyword of keywords) {
    try {
      const res = await invokeSearchKeywordCached(keyword, { numOfRows: 20, pageNo: 1 });
      for (const item of res?.items || []) {
        const row = mapSearchKeywordItemToDbRow(item);
        if (!row?.content_id || seen.has(row.content_id)) continue;
        seen.add(row.content_id);
        merged.push(row);
      }
    } catch {
      /* next keyword */
    }
  }
  if (!merged.length) {
    const id = await lookupTourContentIdByTitleLive(title, hints);
    if (!id) return null;
    return fetchKoreaTourAttractionByIdLive(id);
  }
  const mapped = merged.map((row) => mapTourAttractionRow(row)).filter(Boolean);
  const picked = pickTourAttractionRowForTitle(mapped, title, hints);
  if (picked) return picked;
  if (hubId === 'hongseong') {
    return (
      mapped.find((row) => String(row?.name || '').includes('홍성')) ||
      mapped.find((row) => String(row?.addr1 || '').includes('홍성')) ||
      null
    );
  }
  return null;
}

async function lookupTourContentIdByTitleLive(title, hints) {
  const keywords = new Set([title]);
  for (const part of String(title || '').trim().split(/\s+/)) {
    if (part.length >= 2) keywords.add(part);
  }
  for (const keyword of keywords) {
    try {
      const res = await invokeSearchKeywordCached(keyword, { numOfRows: 12, pageNo: 1 });
      const id = pickTourKeywordContentId(res?.items, title);
      if (!id) continue;
      const item = (res?.items || []).find(
        (row) => String(row?.contentId || row?.contentid || '').trim() === id,
      );
      const mapped = item ? mapTourAttractionRow(mapSearchKeywordItemToDbRow(item)) : null;
      if (mapped && pickTourAttractionRowForTitle([mapped], title, hints)) return id;
      if (!hints.length) return id;
    } catch {
      /* next */
    }
  }
  return '';
}

function dedupeTourAttractionSpots(rows) {
  /** @type {object[]} */
  const out = [];
  const seen = new Set();
  for (const row of rows || []) {
    const canonical = resolveKoreaTourContentId(row?.contentId || row?.content_id || row?.id);
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    out.push({ ...row, contentId: canonical, id: canonical });
  }
  return out;
}

function tourTitleLiveSearchKeywords(title) {
  const keywords = new Set();
  const q = sanitizeScenicDbSearchQuery(title);
  if (q.length >= 2) keywords.add(q);
  const bare = q.replace(/\([^)]*\)/g, '').trim();
  if (bare.length >= 2 && bare !== q) keywords.add(bare);
  for (const needle of tourTitleSearchNeedles(title)) {
    if (needle.length >= 2) keywords.add(needle);
  }
  return [...keywords];
}

/**
 * @param {string} title
 * @param {{ hubId?: string, limit?: number }} [opts]
 */
async function lookupKoreaTourAttractionsMatchingTitleLive(
  title,
  { hubId = '', limit = 40, fetchAll = false } = {},
) {
  const hints = hubNameHints(hubId);
  const keywords = tourTitleLiveSearchKeywords(title);
  /** @type {Record<string, unknown>[]} */
  const merged = [];
  const seen = new Set();
  const pageSize = fetchAll ? 100 : Math.min(20, Math.max(1, Number(limit) || 20));
  const maxPages = fetchAll ? 50 : 1;
  for (const keyword of keywords) {
    for (let pageNo = 1; pageNo <= maxPages; pageNo += 1) {
      let items = [];
      try {
        const res = await invokeSearchKeywordCached(keyword, { numOfRows: pageSize, pageNo });
        items = res?.items || [];
      } catch (err) {
        console.warn('[koreaTourAttractions] matchingTitleLive', err?.message || err);
        break;
      }
      for (const item of items) {
        const row = mapSearchKeywordItemToDbRow(item);
        if (!row?.content_id) continue;
        const canonical = resolveKoreaTourContentId(row.content_id);
        if (seen.has(canonical)) continue;
        seen.add(canonical);
        merged.push({ ...row, content_id: canonical });
      }
      if (!fetchAll || items.length < pageSize) break;
    }
  }
  let mapped = merged.map((row) => mapTourAttractionRow(row)).filter(Boolean);
  mapped = mapped.filter((row) => tourRowTitleMatchesCompactQuery(row, title));
  if (hubId && hints.length) {
    mapped = mapped.filter((row) => {
      const addr = String(row?.addr1 || '');
      const name = String(row?.name || '');
      return hints.some((h) => addr.includes(h) || name.includes(h));
    });
  }
  const deduped = dedupeTourAttractionSpots(mapped);
  if (fetchAll) return deduped;
  return deduped.slice(0, Math.max(1, limit));
}

const MATCHING_TITLE_PAGE = 200;
const MATCHING_TITLE_MAX = 5000;

async function fetchDbTitleMatches(needles, { take, fetchAll }) {
  const rows = [];
  const seen = new Set();
  const pageSize = fetchAll ? MATCHING_TITLE_PAGE : take;
  const max = fetchAll ? MATCHING_TITLE_MAX : take;
  for (let from = 0; rows.length < max; from += pageSize) {
    const size = Math.min(pageSize, max - rows.length);
    let q = supabase
      .from('tourapi_attraction')
      .select(LIST_SELECT)
      .eq('active', true)
      .eq('content_type_id', '12');
    q = applyTitleIlikeNeedles(q, needles);
    const { data, error } = await q.order('title', { ascending: true }).range(from, from + size - 1);
    if (error) {
      console.warn('[koreaTourAttractions] matchingTitle', error.message || error);
      break;
    }
    const page = (data || []).map(mapTourAttractionRow).filter(Boolean);
    let added = 0;
    for (const row of page) {
      const id = String(row.contentId || '');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      rows.push(row);
      added += 1;
    }
    if (added === 0 && page.length > 0) {
      console.warn('[koreaTourAttractions] matchingTitle page made no progress');
      break;
    }
    if (page.length < size || !fetchAll) break;
  }
  return rows;
}

const FIRST_IMAGE_CHUNK = 80;

/** @type {Map<string, string>} contentId → first_image (세션 메모리) */
const firstImageCache = new Map();
/** first_image 없음으로 확인된 contentId (재조회 방지) */
const firstImageMiss = new Set();
/** @type {Map<string, Promise<void>>} */
const firstImageInflight = new Map();

/**
 * @param {Array<string | null | undefined>} contentIds
 * @returns {string[]}
 */
function normalizeTourAttractionContentIds(contentIds) {
  return [
    ...new Set(
      (Array.isArray(contentIds) ? contentIds : [])
        .map((id) => String(id || '').trim())
        .filter((id) => /^\d{1,32}$/.test(id)),
    ),
  ];
}

/**
 * 메모리 캐시만 동기 조회 (네트워크 없음).
 * @param {Array<string | null | undefined>} contentIds
 * @returns {Map<string, string>}
 */
export function peekKoreaTourAttractionFirstImagesByIds(contentIds) {
  /** @type {Map<string, string>} */
  const out = new Map();
  for (const id of normalizeTourAttractionContentIds(contentIds)) {
    const url = firstImageCache.get(id);
    if (url) out.set(id, url);
  }
  return out;
}

/**
 * TourAPI live firstimage → 세션 캐시. DB first_image 공란 행이 매 검색마다 live를 다시 치지 않게 한다.
 * @param {string | number | null | undefined} contentId
 * @param {string | null | undefined} url
 */
export function rememberKoreaTourAttractionFirstImage(contentId, url) {
  const id = String(contentId || '').trim();
  const image = String(url || '').trim();
  if (!/^\d{1,32}$/.test(id) || !image) return;
  firstImageCache.set(id, image);
  firstImageMiss.delete(id);
}

/** Live/DB settled with no usable first image — skip repeat lookups this session. */
export function rememberKoreaTourAttractionFirstImageMiss(contentId) {
  const id = String(contentId || '').trim();
  if (!/^\d{1,32}$/.test(id)) return;
  firstImageCache.delete(id);
  firstImageMiss.add(id);
}

/**
 * @param {string[]} ids
 * @returns {Promise<void>}
 */
async function loadMissingTourAttractionFirstImages(ids) {
  const missing = ids.filter(
    (id) => !firstImageCache.has(id) && !firstImageMiss.has(id),
  );
  if (!missing.length) return;

  const key = missing.slice().sort().join(',');
  const existing = firstImageInflight.get(key);
  if (existing) {
    await existing;
    return;
  }

  const task = (async () => {
    for (let i = 0; i < missing.length; i += FIRST_IMAGE_CHUNK) {
      const chunk = missing.slice(i, i + FIRST_IMAGE_CHUNK);
      const { data, error } = await supabase
        .from('tourapi_attraction')
        .select('content_id, first_image')
        .in('content_id', chunk)
        .eq('active', true);
      if (error) {
        console.warn(
          '[koreaTourAttractions] firstImages',
          error.message || error,
        );
        continue;
      }
      /** @type {Set<string>} */
      const seen = new Set();
      for (const row of data || []) {
        const id = String(row?.content_id || '').trim();
        const url = String(row?.first_image || '').trim();
        if (!id) continue;
        seen.add(id);
        if (url) {
          firstImageCache.set(id, url);
          firstImageMiss.delete(id);
        } else {
          firstImageMiss.add(id);
        }
      }
      for (const id of chunk) {
        if (!seen.has(id) && !firstImageCache.has(id)) {
          firstImageMiss.add(id);
        }
      }
    }
  })().finally(() => {
    firstImageInflight.delete(key);
  });

  firstImageInflight.set(key, task);
  await task;
}

/**
 * GATEO 선정 명소 등 contentId 목록 → TourAPI first_image 맵.
 * 세션 메모리 캐시 — 이미 본 id는 재호출하지 않음.
 * @param {Array<string | null | undefined>} contentIds
 * @returns {Promise<Map<string, string>>}
 */
export async function fetchKoreaTourAttractionFirstImagesByIds(contentIds) {
  const ids = normalizeTourAttractionContentIds(contentIds);
  if (!ids.length) return new Map();
  await loadMissingTourAttractionFirstImages(ids);
  return peekKoreaTourAttractionFirstImagesByIds(ids);
}

function hubNameHints(hubId) {
  const hub = resolveCityAttractionHub(hubId);
  const out = [];
  const raw = String(hub?.name || '').trim();
  const bare = raw.replace(/(특별자치시|광역시|특별시|자치시|시|군|구)$/u, '').trim();
  if (bare.length >= 2) out.push(bare);
  if (raw.length >= 2 && raw !== bare) out.push(raw);
  return out;
}

/**
 * 팔경 멤버명 → tourapi_attraction 1건 (area/sigungu 우선). JSON contentId 기입 아님.
 * @param {{ title?: string, hubId?: string }} opts
 */
export async function lookupKoreaTourAttractionByTitle(opts = {}) {
  const title = sanitizeScenicDbSearchQuery(opts.title);
  if (title.length < 2) return null;
  const hubId = String(opts.hubId || '').trim();
  const area = resolveTourAreaForHub(hubId);
  const hints = hubNameHints(hubId);

  const run = async (useSigungu) => {
    let q = supabase
      .from('tourapi_attraction')
      .select(LIST_SELECT)
      .eq('active', true)
      .ilike('title', `%${title}%`)
      .limit(24);
    if (area?.areaCode) q = q.eq('area_code', area.areaCode);
    if (useSigungu && area?.sigunguCode) q = q.eq('sigungu_code', area.sigunguCode);
    const { data, error } = await q;
    if (error) {
      console.warn('[koreaTourAttractions] lookupByTitle', error.message || error);
      return [];
    }
    return (data || []).map(mapTourAttractionRow).filter(Boolean);
  };

  let rows = await run(true);
  if (!rows.length) rows = await run(false);
  const picked = pickTourAttractionRowForTitle(rows, title, hints);
  if (picked) return picked;
  return lookupKoreaTourAttractionByTitleLive(title, hubId);
}

/**
 * Mapbox 전 First-Pass — 전국 title 조회, 동점 다후보는 null.
 * @param {string} title
 */
const TOUR_TITLE_LOOKUP_DEADLINE_MS = 8000;

async function lookupKoreaTourAttractionFirstPassInner(title, opts = {}) {
  const needles = tourTitleSearchNeedles(title);
  const compact = String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  if (compact.length < 3 || !needles.length) return null;
  const hubHints = Array.isArray(opts.hubHints) ? opts.hubHints : [];
  let q = supabase
    .from('tourapi_attraction')
    .select(LIST_SELECT)
    .eq('active', true)
    .eq('content_type_id', '12');
  q = applyTitleIlikeNeedles(q, needles);
  const { data, error } = await q.limit(24);
  if (error) {
    console.warn('[koreaTourAttractions] firstPass', error.message || error);
    return null;
  }
  const rows = (data || []).map(mapTourAttractionRow).filter(Boolean);
  return pickUniqueTourAttractionRowForTitle(rows, compact || needles[0], hubHints, 88);
}

export function lookupKoreaTourAttractionFirstPass(title, opts = {}) {
  return settleWithin(
    lookupKoreaTourAttractionFirstPassInner(title, opts),
    TOUR_TITLE_LOOKUP_DEADLINE_MS,
    null,
  );
}

/**
 * title ilike 다건 — 향교처럼 유형 검색. 공백 없는 표기(춘천향교)도 찾는다.
 * @param {string} title
 * @param {{ limit?: number }} [opts]
 */
async function lookupKoreaTourAttractionsMatchingTitleInner(
  title,
  { limit = 80, hubId, onDbRows, fetchAll = false } = {},
) {
  const needles = tourTitleSearchNeedles(title);
  if (!needles.length) return [];
  const take = fetchAll
    ? MATCHING_TITLE_MAX
    : Math.min(Math.max(Number(limit) || 80, 1), 400);
  let rows = await fetchDbTitleMatches(needles, { take, fetchAll: Boolean(fetchAll) });
  if (rows.length && typeof onDbRows === 'function') {
    try {
      onDbRows(rows.slice());
    } catch (err) {
      console.warn('[koreaTourAttractions] onDbRows', err?.message || err);
    }
  }
  try {
    const live = await lookupKoreaTourAttractionsMatchingTitleLive(title, {
      hubId: hubId || '',
      limit: take,
      fetchAll: Boolean(fetchAll),
    });
    rows = dedupeTourAttractionSpots([...rows, ...live]);
  } catch (err) {
    console.warn('[koreaTourAttractions] matchingTitleLive', err?.message || err);
  }
  return fetchAll ? rows : rows.slice(0, take);
}

export function lookupKoreaTourAttractionsMatchingTitle(title, opts = {}) {
  return settleWithin(
    lookupKoreaTourAttractionsMatchingTitleInner(title, opts),
    TOUR_TITLE_LOOKUP_DEADLINE_MS,
    [],
  );
}
