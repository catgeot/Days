/**
 * Mapbox Search Box — 타이핑 제안·도시 주변 명소 보강.
 * 실패 시 null/[] 반환 (큐레이션만으로 degrade).
 */
import { isIslandPlaceQuery } from './exploreSearchAliases.js';
import { geocodeForwardSuggestionHits } from './mapboxGeocodeSuggestions.js';
import { shouldSupplementGeocodeHits } from './travelSearchHomonyms.js';
import { placeUrlSlug, resolveCityAttractionHub } from './cityAttractionHubs.js';
import { dropFarHomonymBusinessHits } from './searchHomonymRegion.js';
import {
  ensureLatinPlaceSlug,
  isLatinPlaceName,
  latinNameIsAdminArea,
  mergeLatinPlaceFields,
  mergeSearchBoxEnglishHits,
  mergeSearchBoxWithGeocodeHits,
  needsLatinPlaceName,
} from './uiPlaceAssetQuery.js';
import {
  applyUniversityCampusPlace,
  resolveKoUniversityAlias,
  resolveUniversitySearchHits,
  universityPlaceNeedsCampusSnap,
} from '../../../utils/mrtStayQuery.js';
import { stampExploreRestaurantSuggestion } from '../../../shared/search/exploreRestaurantStamp.js';
import { readStaticViteEnv } from '../../../shared/readStaticViteEnv.js';
import { searchFetchSignal } from './searchSettle.js';

const MAPBOX_TOKEN = typeof import.meta !== 'undefined'
  ? readStaticViteEnv(() => import.meta.env.VITE_MAPBOX_TOKEN)
  : '';
const SEARCHBOX_BASE = 'https://api.mapbox.com/search/searchbox/v1';

/** 여행 명소에 가까운 category canonical id */
export const TOURISM_CATEGORY_IDS = [
  'tourist_attraction',
  'monument',
  'museum',
  'beach',
  'park',
  'place_of_worship',
  'viewpoint',
  'historic_site',
];

const HAS_HANGUL_RE = /[\uAC00-\uD7A3]/;

/** Search Box v1 context는 객체. Geocoding v5는 배열. Explore 기본값 금지. */
export function countryFromSearchBoxProperties(props = {}) {
  const ctx = props.context;
  if (ctx && typeof ctx === 'object' && !Array.isArray(ctx)) {
    const fromObj = ctx.country?.name || ctx.country?.country_code;
    if (fromObj) return String(fromObj).trim();
  }
  if (Array.isArray(ctx)) {
    const row = ctx.find((c) => c?.country || String(c?.id || '').startsWith('country'));
    const fromArr = row?.country?.name || row?.name || row?.text;
    if (fromArr) return String(fromArr).trim();
  }
  const name = String(props.name || props.name_preferred || '').trim();
  const formatted = String(props.place_formatted || '').trim();
  if (formatted.includes(',')) {
    const tail = formatted.split(',').pop()?.trim() || '';
    if (tail && tail !== name) return tail;
  }
  const address = String(props.full_address || '').trim();
  if (address.includes(',')) {
    const tail = address.split(',').pop()?.trim() || '';
    if (tail && tail !== name) return tail;
  }
  return '';
}

export const SEARCH_BOX_PLACE_TYPES = 'place,city,poi';
/** region 포함 · poi 제외 — 한국 IP에서 사바 사헤브 같은 POI가 섬을 가리지 않게 */
export const SEARCH_BOX_ISLAND_TYPES = 'region,place,city';

/**
 * Search Box types. 섬/island 쿼리는 region을 넣고 poi는 뺀다.
 * @param {string} query
 */
export function searchBoxTypesForQuery(query) {
  if (isIslandPlaceQuery(query)) return SEARCH_BOX_ISLAND_TYPES;
  return SEARCH_BOX_PLACE_TYPES;
}

let searchBoxAvailable = null;
let warnedUnavailable = false;

function newSessionToken() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `sb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function warnOnce(msg) {
  if (warnedUnavailable) return;
  warnedUnavailable = true;
  console.warn(`[Mapbox Search Box] ${msg}`);
}

/**
 * @param {Response} response
 */
async function parseJsonOrNull(response) {
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      searchBoxAvailable = false;
      warnOnce(`권한 없음 (${response.status}) — 큐레이션만 사용합니다.`);
    }
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** Search Box context.place · place_formatted 첫 토큰. 국가(맨 끝)는 쓰지 않는다. */
export function searchBoxAdminPlaceName(props = {}) {
  const ctx = props.context;
  if (ctx && typeof ctx === 'object' && !Array.isArray(ctx)) {
    const place = String(ctx.place?.name || '').trim();
    if (place) return place;
  }
  if (Array.isArray(ctx)) {
    const row = ctx.find((entry) => String(entry?.id || '').startsWith('place.'));
    const text = String(row?.text || row?.name || '').trim();
    if (text) return text;
  }
  const formatted = String(props.place_formatted || '').trim();
  if (formatted.includes(',')) {
    const head = formatted.split(',')[0].trim();
    if (head && !/^\d+$/.test(head)) return head;
  }
  return '';
}

function poiCountyLabel(explicitParent, adminPlace, poiName) {
  if (explicitParent) return explicitParent;
  if (!adminPlace) return '';
  if (latinNameIsAdminArea(poiName, adminPlace) || latinNameIsAdminArea(adminPlace, poiName)) {
    return '';
  }
  return adminPlace;
}

export function featureToSuggestion(feature, { hubId, parentCity, source = 'mapbox' } = {}) {
  if (!feature) return null;
  const props = feature.properties || {};
  const coords = feature.geometry?.coordinates;
  const lng = Array.isArray(coords) ? Number(coords[0]) : NaN;
  const lat = Array.isArray(coords) ? Number(coords[1]) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const name = String(props.name || props.name_preferred || props.full_address || '').trim();
  if (!name) return null;

  const featureType = String(props.feature_type || props.place_type?.[0] || '').toLowerCase();
  const isPoi = featureType === 'poi' || (Array.isArray(props.poi_category) && props.poi_category.length > 0);
  const isPlaceLike =
    featureType === 'place' ||
    featureType === 'city' ||
    featureType === 'region' ||
    featureType === 'locality';
  const country = countryFromSearchBoxProperties(props);

  const poiCatIds = Array.isArray(props.poi_category_ids) ? props.poi_category_ids : [];
  const poiCatLabels = Array.isArray(props.poi_category) ? props.poi_category : [];
  const poiCats = [...poiCatIds, ...poiCatLabels];
  const firstCat = poiCats[0] || '';
  const preferred = String(props.name_preferred || props.name || name).trim();
  const rawLatin = isLatinPlaceName(preferred)
    ? preferred
    : isLatinPlaceName(name)
      ? name
      : '';
  const adminPlace = searchBoxAdminPlaceName(props);
  let county = isPoi ? poiCountyLabel(parentCity, adminPlace, name) : parentCity;
  if (county) {
    const hub = resolveCityAttractionHub(county);
    if (hub?.name) county = hub.name;
  }
  // POI 영문명은 기능 자신의 라틴 이름만. context.place / place_formatted(평창)는 parentCity.
  const latinName =
    rawLatin && !(isPoi && county && latinNameIsAdminArea(rawLatin, county))
      ? rawLatin
      : '';
  const latinCountry = isLatinPlaceName(country) ? country : '';

  const base = {
    id: `mapbox-${props.mapbox_id || `${lat}-${lng}`}`,
    kind: isPoi ? 'attraction' : isPlaceLike ? 'city' : 'poi',
    badge: isPoi ? '명소' : featureType === 'place' || featureType === 'city' ? '도시' : '장소',
    name,
    name_en: latinName,
    name_ko: HAS_HANGUL_RE.test(name) ? name : '',
    country,
    country_en: latinCountry || country,
    lat,
    lng,
    mapboxId: props.mapbox_id,
    hubId,
    parentCity: county || undefined,
    ...(isPoi ? { slug: placeUrlSlug(latinName, name), poiAttraction: true } : {}),
    ...(poiCatIds.length ? { poi_category_ids: poiCatIds } : {}),
    ...(poiCatLabels.length ? { poi_category: poiCatLabels } : {}),
    attractionKind: firstCat || undefined,
    source,
    uiPlace: true,
    feature_type: featureType || undefined,
    place_formatted: String(props.place_formatted || props.full_address || '').trim(),
    // 선택 카드: 제목·위치 줄과 겹치는 합성 desc 생략 (full_address는 suggest 경로에서만)
  };
  return stampExploreRestaurantSuggestion(base);
}

/**
 * Forward search (coords included). 타이핑·모호함 해소용.
 * @param {string} query
 * @param {{ limit?: number, types?: string, proximity?: [number, number], country?: string, language?: string }} [opts]
 */
async function searchBoxForwardRaw(query, opts = {}) {
  if (!MAPBOX_TOKEN || searchBoxAvailable === false) return [];
  const q = String(query || '').trim();
  if (!q) return [];

  try {
    const params = new URLSearchParams({
      q,
      access_token: MAPBOX_TOKEN,
      language: opts.language || 'ko',
      limit: String(opts.limit ?? 8),
      auto_complete: 'true',
    });
    if (opts.types) params.set('types', opts.types);
    else params.set('types', searchBoxTypesForQuery(q));
    if (opts.country) params.set('country', opts.country);
    if (Array.isArray(opts.proximity) && opts.proximity.length === 2) {
      params.set('proximity', `${opts.proximity[0]},${opts.proximity[1]}`);
    }

    const response = await fetch(`${SEARCHBOX_BASE}/forward?${params}`, {
      signal: searchFetchSignal(8000),
    });
    const data = await parseJsonOrNull(response);
    if (!data) return [];
    searchBoxAvailable = true;

    const features = Array.isArray(data.features) ? data.features : [];
    return features
      .map((f) => featureToSuggestion(f, { source: 'mapbox' }))
      .filter(Boolean);
  } catch (err) {
    warnOnce(`forward 실패: ${err?.message || err}`);
    return [];
  }
}

async function searchBoxForwardMerged(query, forwardOpts) {
  const language = forwardOpts.language || 'ko';
  const hits = await searchBoxForwardRaw(query, forwardOpts);
  const koEmpty = !hits.length;
  if (language === 'en') return hits.map(ensureLatinPlaceSlug);
  if (!koEmpty && hits.every((h) => isLatinPlaceName(h.name_en))) {
    return hits.map(ensureLatinPlaceSlug);
  }
  const enHits = await searchBoxForwardRaw(query, { ...forwardOpts, language: 'en' });
  return mergeSearchBoxEnglishHits(hits, enHits);
}

export async function searchBoxForward(query, opts = {}) {
  const language = opts.language || 'ko';
  const uni = resolveKoUniversityAlias(query);
  const proximity =
    opts.proximity ||
    (uni ? [uni.lng, uni.lat] : undefined);
  const forwardOpts = { ...opts, proximity, language };
  let merged = await searchBoxForwardMerged(query, forwardOpts);
  if (uni?.campus && uni.campus !== String(query || '').trim()) {
    const campusHits = await searchBoxForwardMerged(uni.campus, forwardOpts);
    if (campusHits.length) merged = [...campusHits, ...merged];
  }
  merged = dropFarHomonymBusinessHits(query, resolveUniversitySearchHits(query, merged));
  if (opts.skipGeocodeFallback) return merged;
  if (!shouldSupplementGeocodeHits(query, merged)) return merged;
  const geoHits = await geocodeForwardSuggestionHits(query, { limit: opts.limit ?? 6 });
  if (!geoHits.length) return merged;
  return dropFarHomonymBusinessHits(
    query,
    resolveUniversitySearchHits(query, mergeSearchBoxWithGeocodeHits(merged, geoHits)),
  );
}

/**
 * 좌표가 있어도 ko 전용 히트면 retrieve(en)로 라틴 name_en을 붙인다.
 * 드롭다운 클릭이 한글 place_id 인물 갤러리로 빠지지 않게.
 */
export async function hydrateSearchBoxLatinName(place) {
  if (!place || typeof place !== 'object') return place;
  let next = place;
  const query = String(place.originalQuery || place.name || place.name_ko || '').trim();
  if (needsLatinPlaceName(next) && next.mapboxId) {
    const retrieved = await searchBoxRetrieve(next.mapboxId, next.sessionToken);
    if (retrieved) {
      const lat = Number(next.lat);
      const lng = Number(next.lng);
      if (resolveKoUniversityAlias(query) && universityPlaceNeedsCampusSnap(query, retrieved)) {
        next = applyUniversityCampusPlace(query, {
          ...next,
          needsRetrieve: false,
        });
      } else {
        next = mergeLatinPlaceFields(
          {
            ...next,
            lat: Number.isFinite(lat) ? next.lat : retrieved.lat,
            lng: Number.isFinite(lng) ? next.lng : retrieved.lng,
            needsRetrieve: false,
          },
          retrieved,
        );
      }
    }
  }
  next = applyUniversityCampusPlace(query, next);
  return ensureLatinPlaceSlug(next);
}

/**
 * Interactive suggest — coords 없음. retrieve 필요.
 * @param {string} query
 * @param {{ limit?: number, sessionToken?: string, proximity?: [number, number], language?: string }} [opts]
 */
export async function searchBoxSuggest(query, opts = {}) {
  if (!MAPBOX_TOKEN || searchBoxAvailable === false) {
    return { suggestions: [], sessionToken: null };
  }
  const q = String(query || '').trim();
  if (!q) return { suggestions: [], sessionToken: null };

  const sessionToken = opts.sessionToken || newSessionToken();

  try {
    const params = new URLSearchParams({
      q,
      access_token: MAPBOX_TOKEN,
      session_token: sessionToken,
      language: opts.language || 'ko',
      limit: String(opts.limit ?? 8),
      types: opts.types || searchBoxTypesForQuery(q),
    });
    if (Array.isArray(opts.proximity) && opts.proximity.length === 2) {
      params.set('proximity', `${opts.proximity[0]},${opts.proximity[1]}`);
    }

    const response = await fetch(`${SEARCHBOX_BASE}/suggest?${params}`, {
      signal: searchFetchSignal(8000),
    });
    const data = await parseJsonOrNull(response);
    if (!data) return { suggestions: [], sessionToken };

    searchBoxAvailable = true;
    const raw = Array.isArray(data.suggestions) ? data.suggestions : [];
    const suggestions = raw.map((s) => {
      const featureType = String(s.feature_type || '').toLowerCase();
      const isPoi = featureType === 'poi';
      const country = countryFromSearchBoxProperties(s);
      const suggestName = String(s.name || '').trim();
      const adminPlace = searchBoxAdminPlaceName(s);
      const county = isPoi ? poiCountyLabel('', adminPlace, suggestName) : '';
      const rawLatin = isLatinPlaceName(s.name) ? suggestName : '';
      const latinName =
        rawLatin && !(isPoi && county && latinNameIsAdminArea(rawLatin, county))
          ? rawLatin
          : '';
      const poiCatIds = Array.isArray(s.poi_category_ids) ? s.poi_category_ids : [];
      const poiCatLabels = Array.isArray(s.poi_category) ? s.poi_category : [];
      const base = {
        id: `suggest-${s.mapbox_id}`,
        kind: isPoi ? 'attraction' : featureType === 'place' || featureType === 'city' ? 'city' : 'poi',
        badge: isPoi ? '명소' : featureType === 'place' || featureType === 'city' ? '도시' : '장소',
        name: suggestName,
        name_en: latinName,
        country,
        country_en: isLatinPlaceName(country) ? country : '',
        mapboxId: s.mapbox_id,
        needsRetrieve: true,
        sessionToken,
        source: 'mapbox',
        uiPlace: true,
        ...(county ? { parentCity: county } : {}),
        ...(isPoi ? { slug: placeUrlSlug(latinName, suggestName), poiAttraction: true } : {}),
        ...(poiCatIds.length ? { poi_category_ids: poiCatIds } : {}),
        ...(poiCatLabels.length ? { poi_category: poiCatLabels } : {}),
        attractionKind: [...poiCatIds, ...poiCatLabels][0] || undefined,
        desc: s.full_address || s.place_formatted || s.name,
        lat: null,
        lng: null,
      };
      return stampExploreRestaurantSuggestion(base);
    }).filter((s) => s.name && s.mapboxId);

    return { suggestions, sessionToken };
  } catch (err) {
    warnOnce(`suggest 실패: ${err?.message || err}`);
    return { suggestions: [], sessionToken };
  }
}

/**
 * Suggest 선택 후 좌표·메타 확보.
 * @param {string} mapboxId
 * @param {string} sessionToken
 */
async function searchBoxRetrieveOnce(mapboxId, sessionToken, language) {
  const params = new URLSearchParams({
    access_token: MAPBOX_TOKEN,
    session_token: sessionToken || newSessionToken(),
    language,
  });
  const response = await fetch(
    `${SEARCHBOX_BASE}/retrieve/${encodeURIComponent(mapboxId)}?${params}`,
    { signal: searchFetchSignal(8000) },
  );
  const data = await parseJsonOrNull(response);
  const feature = data?.features?.[0];
  return featureToSuggestion(feature, { source: 'mapbox' });
}

export async function searchBoxRetrieve(mapboxId, sessionToken) {
  if (!MAPBOX_TOKEN || !mapboxId) return null;
  try {
    const ko = await searchBoxRetrieveOnce(mapboxId, sessionToken, 'ko');
    if (!ko) return null;
    if (isLatinPlaceName(ko.name_en)) return ko;
    const en = await searchBoxRetrieveOnce(mapboxId, sessionToken, 'en');
    return mergeLatinPlaceFields(ko, en);
  } catch (err) {
    warnOnce(`retrieve 실패: ${err?.message || err}`);
    return null;
  }
}

/**
 * 도시 좌표 근처 category POI 목록.
 * @param {number} lng
 * @param {number} lat
 * @param {{ categories?: string[], limitPerCategory?: number, language?: string }} [opts]
 */
export async function searchBoxCategoryNear(lng, lat, opts = {}) {
  if (!MAPBOX_TOKEN || searchBoxAvailable === false) return [];
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return [];

  const categories = opts.categories || TOURISM_CATEGORY_IDS.slice(0, 5);
  const limitPer = opts.limitPerCategory ?? 3;
  const out = [];
  const seen = new Set();

  await Promise.all(
    categories.map(async (categoryId) => {
      try {
        const params = new URLSearchParams({
          access_token: MAPBOX_TOKEN,
          language: opts.language || 'ko',
          limit: String(limitPer),
          proximity: `${lng},${lat}`,
        });
        const response = await fetch(
          `${SEARCHBOX_BASE}/category/${encodeURIComponent(categoryId)}?${params}`,
          { signal: searchFetchSignal(8000) },
        );
        const data = await parseJsonOrNull(response);
        if (!data) return;
        searchBoxAvailable = true;
        for (const feature of data.features || []) {
          const suggestion = featureToSuggestion(feature, {
            source: 'mapbox',
            hubId: opts.hubId,
            parentCity: opts.parentCity,
          });
          if (!suggestion) continue;
          const key = suggestion.name.toLowerCase().replace(/\s+/g, '');
          if (seen.has(key)) continue;
          seen.add(key);
          // 도시 중심에서 너무 먼 POI 제외 (~80km)
          const dLat = suggestion.lat - lat;
          const dLng = suggestion.lng - lng;
          const approxKm = Math.sqrt(dLat * dLat + dLng * dLng) * 111;
          if (approxKm > 80) continue;
          out.push(suggestion);
        }
      } catch {
        // per-category fail: ignore
      }
    }),
  );

  return out;
}

/**
 * 허브 큐레이션 + Mapbox category 보강 (중복 제거, 상한).
 * @param {object} hub
 * @param {{ maxExtra?: number }} [opts]
 */
export async function enrichHubAttractionsFromMapbox(hub, { maxExtra = 6 } = {}) {
  if (!hub || !Number.isFinite(hub.lng) || !Number.isFinite(hub.lat)) return [];
  const curatedNames = new Set(
    (hub.attractions || []).map((a) => String(a.name || '').toLowerCase().replace(/\s+/g, '')),
  );
  curatedNames.add(String(hub.name || '').toLowerCase().replace(/\s+/g, ''));

  const nearby = await searchBoxCategoryNear(hub.lng, hub.lat, {
    hubId: hub.hubId,
    parentCity: hub.name,
    categories: ['tourist_attraction', 'monument', 'museum', 'beach', 'place_of_worship'],
    limitPerCategory: 4,
  });

  const extras = [];
  for (const item of nearby) {
    const key = String(item.name || '').toLowerCase().replace(/\s+/g, '');
    if (!key || curatedNames.has(key)) continue;
    curatedNames.add(key);
    extras.push(item);
    if (extras.length >= maxExtra) break;
  }
  return extras;
}

export function isSearchBoxLikelyAvailable() {
  return Boolean(MAPBOX_TOKEN) && searchBoxAvailable !== false;
}
