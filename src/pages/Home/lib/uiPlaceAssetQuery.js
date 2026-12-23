import { formatUrlName, isEphemeralSlug, isUrlSafeEnglishLabel } from './formatUrlName.js';
import { inferPlaceMatchCategory, PLACE_MATCH_CATEGORY } from './placeMatchCategory.js';
import { resolveLegacyMishealGalleryQuery } from './legacyMishealPlaceSlugs.js';
import { resolveCityAttractionHub } from './cityAttractionHubs.js';
import { applyCanonicalPlaceIdentity } from './resolveCanonicalPlace.js';

const PLACEHOLDER_COUNTRY = new Set([
  'Explore',
  'Global',
  'Ocean',
  '바다',
  '대륙',
  'SEARCHING',
  '',
]);

const KR_COUNTRY_RE = /^(한국|대한민국|korea|south\s*korea|republic of korea)$/i;

/** Latin country for an overseas stock query. Domestic and placeholder countries stay empty. */
function latinOverseasCountry(targetSpot) {
  if (!targetSpot || typeof targetSpot !== 'object') return '';
  const countryEn = String(targetSpot.country_en || '').trim();
  const country = String(targetSpot.country || '').trim();
  if (KR_COUNTRY_RE.test(countryEn) || KR_COUNTRY_RE.test(country)) return '';
  const latin = pickLatinPlaceName({ name_en: countryEn, name: country });
  if (!latin || PLACEHOLDER_COUNTRY.has(latin) || KR_COUNTRY_RE.test(latin)) return '';
  if (!countryEn && !isLatinPlaceName(country)) return '';
  return latin;
}

export function isLatinPlaceName(value) {
  return isUrlSafeEnglishLabel(value);
}

/** Unsplash/YouTube/URL용 — 한글이 섞인 name_en은 쓰지 않음 */
export function pickLatinPlaceName(loc) {
  if (!loc || typeof loc !== 'object') return '';
  for (const key of ['name_en', 'name_preferred', 'name']) {
    const raw = String(loc[key] || '').trim();
    if (!raw) continue;
    const first = raw.split(',')[0].trim();
    if (isLatinPlaceName(first)) return first;
  }
  return '';
}

export function needsLatinPlaceName(loc) {
  if (!loc || typeof loc !== 'object') return false;
  return !pickLatinPlaceName(loc);
}

function adminCore(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s_-]+/g, '')
    .replace(/(gun|si|gu|do|city|county)$/g, '');
}

function adminComparableTokens(value) {
  const raw = String(value || '').trim();
  const tokens = new Set();
  const core = adminCore(raw);
  if (core) tokens.add(core);
  if (!raw) return tokens;
  const hub = resolveCityAttractionHub(raw);
  if (!hub) return tokens;
  for (const part of [hub.name, hub.name_en, hub.hubId, ...(hub.aliases || [])]) {
    const token = adminCore(part);
    if (token) tokens.add(token);
  }
  return tokens;
}

/**
 * Pyeongchang / Pyeongchang-gun — 군·시 접미만 무시. 더 긴 POI 이름은 행정구역이 아님.
 * parentCity가 허브 한글명(평창)이어도 name_en·hubId·alias(Pyeongchang)와 같은 행정으로 본다.
 */
export function latinNameIsAdminArea(latin, admin) {
  const a = adminComparableTokens(latin);
  const b = adminComparableTokens(admin);
  if (!a.size || !b.size) return false;
  for (const token of a) {
    if (b.has(token)) return true;
  }
  return false;
}

export function isPoiAttractionPlace(place) {
  if (!place || typeof place !== 'object') return false;
  if (place.poiAttraction) return true;
  const kind = String(place.kind || '').toLowerCase();
  if (kind === 'attraction' || kind === 'poi') return true;
  return String(place.badge || '') === '명소';
}

function hangulPlaceSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function rejectAdminLatin(place, latinName) {
  if (!isPoiAttractionPlace(place) || !latinName) return latinName || '';
  if (!latinNameIsAdminArea(latinName, place.parentCity)) return latinName;
  return '';
}

/**
 * Mapbox ko 히트에 en 히트의 라틴 지명·국가를 붙인다.
 * 표시명(name)·한글 국가는 유지.
 * POI의 라틴 후보는 상위 시군(parentCity)이면 버린다.
 */
export function mergeLatinPlaceFields(base, english) {
  if (!base || typeof base !== 'object') return base;
  const latinName = rejectAdminLatin(
    base,
    pickLatinPlaceName(english) || pickLatinPlaceName(base),
  );
  const latinCountry = pickLatinPlaceName({
    name_en: english?.country_en,
    name: english?.country,
  }) || pickLatinPlaceName({
    name_en: base?.country_en,
    name: base?.country,
  });
  if (!latinName && !latinCountry) return base;
  return {
    ...base,
    ...(latinName ? { name_en: latinName } : {}),
    ...(latinCountry ? { country_en: latinCountry } : {}),
  };
}

const normalizePlaceKey = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');

/** Search Box ko/en·지오코딩이 같은 핀인지 — mapbox_id가 달라도 좌표로 붙인다 */
export const SAME_PLACE_CENTER_DEG = 0.08;

export function samePlaceCenter(a, b, maxDeg = SAME_PLACE_CENTER_DEG) {
  const lat1 = Number(a?.lat);
  const lng1 = Number(a?.lng);
  const lat2 = Number(b?.lat);
  const lng2 = Number(b?.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return false;
  return Math.abs(lat1 - lat2) <= maxDeg && Math.abs(lng1 - lng2) <= maxDeg;
}

/** 라틴 name_en이 있으면 uiPlace slug를 영문으로 — 한글 place_id 인물 갤러리 고착 방지 */
export function ensureLatinPlaceSlug(place) {
  if (!place || typeof place !== 'object') return place;
  const picked = pickLatinPlaceName(place);
  if (isPoiAttractionPlace(place) && latinNameIsAdminArea(picked, place.parentCity)) {
    const slug = hangulPlaceSlug(place.name_ko || place.name);
    return {
      ...place,
      name_en: '',
      ...(slug ? { slug } : {}),
    };
  }
  const latin = picked;
  if (!latin) return applyCanonicalPlaceIdentity(place);
  const next = { ...place, name_en: latin };
  const slug = formatUrlName(latin);
  if (!slug) return applyCanonicalPlaceIdentity(next);
  const current = String(place.slug || '').trim();
  const withSlug =
    current && !isEphemeralSlug(current) && !/[\uAC00-\uD7A3]/.test(current)
      ? next
      : { ...next, slug };
  return applyCanonicalPlaceIdentity(withSlug);
}

export function mergeSearchBoxEnglishHits(koHits, enHits) {
  const enList = enHits || [];
  const byId = new Map(enList.filter((h) => h?.mapboxId).map((h) => [h.mapboxId, h]));
  const koList = koHits || [];
  if (!koList.length) {
    return enList.map((hit) => ensureLatinPlaceSlug(hit));
  }
  return koList.map((hit) => {
    if (isLatinPlaceName(hit?.name_en)) return ensureLatinPlaceSlug(hit);
    const byMapbox = hit?.mapboxId ? byId.get(hit.mapboxId) : null;
    const byCenter = byMapbox ? null : enList.find((h) => samePlaceCenter(h, hit));
    return ensureLatinPlaceSlug(mergeLatinPlaceFields(hit, byMapbox || byCenter));
  });
}

/** Geocoding 보강 히트를 Search Box 앞에 — 같은 핀은 한 장만 */
export function mergeSearchBoxWithGeocodeHits(searchHits, geocodeHits) {
  const out = [];
  const push = (hit) => {
    if (!hit) return;
    if (out.some((row) => samePlaceCenter(row, hit))) return;
    out.push(ensureLatinPlaceSlug(hit));
  };
  for (const hit of geocodeHits || []) push(hit);
  for (const hit of searchHits || []) push(hit);
  return out;
}

/** Enter 지오코딩 영문을 Search Box 동명·근접 히트에 이식 — 드롭다운·선택 카드가 다른 핀이 되지 않게 */
export function overlayGeocodeLatinOnHits(hits, coords) {
  const list = Array.isArray(hits) ? hits : [];
  if (!coords) return list;
  const geo = {
    name: coords.name,
    name_en: coords.name_en,
    country: coords.country,
    country_en: coords.country_en,
    lat: coords.lat,
    lng: coords.lng,
  };
  const geoNameKey = normalizePlaceKey(geo.name);
  const geoLatinKey = normalizePlaceKey(pickLatinPlaceName(geo));
  return list.map((hit) => {
    if (!hit) return hit;
    const nameHit = normalizePlaceKey(hit.name);
    const latinHit = normalizePlaceKey(pickLatinPlaceName(hit));
    const sameName =
      (geoNameKey && nameHit === geoNameKey) ||
      (geoLatinKey && (nameHit === geoLatinKey || latinHit === geoLatinKey));
    if (!sameName && !samePlaceCenter(hit, geo)) return hit;
    return ensureLatinPlaceSlug(mergeLatinPlaceFields(hit, geo));
  });
}

function dictionaryEnglish(name, dictionary) {
  if (!name || !dictionary) return '';
  const direct = dictionary[name];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  return '';
}

/**
 * 스톡 갤러리 1차 쿼리. 한글 단독 검색은 인물 오탐 → 라틴 지명만.
 * @returns {{ primaryQuery: string, backupQuery: string, koreanName: string }}
 */
export function resolveGalleryStockQuery(targetSpot, fallbackDictionary = {}) {
  const koreanName =
    typeof targetSpot === 'object'
      ? String(targetSpot?.name || '').trim()
      : String(targetSpot || '').trim();
  const legacyGallery =
    typeof targetSpot === 'object' ? resolveLegacyMishealGalleryQuery(targetSpot) : null;
  if (legacyGallery?.primary) {
    return {
      primaryQuery: legacyGallery.primary,
      backupQuery: legacyGallery.backup || '',
      koreanName,
    };
  }
  const latin = typeof targetSpot === 'object' ? pickLatinPlaceName(targetSpot) : '';
  const fromDict =
    dictionaryEnglish(koreanName, fallbackDictionary) ||
    (typeof targetSpot === 'object'
      ? dictionaryEnglish(String(targetSpot?.name_en || '').trim(), fallbackDictionary)
      : '');
  let primaryQuery = latin || fromDict || '';

  let backupQuery = '';
  if (typeof targetSpot === 'object' && primaryQuery) {
    const category = inferPlaceMatchCategory(targetSpot);
    const regionEn = pickLatinPlaceName(targetSpot.galleryRegionSpot);
    const parentEn = pickLatinPlaceName({
      name_en: targetSpot.parentCity,
      name: targetSpot.stayAdmin?.cityEn,
    });
    const country = pickLatinPlaceName({
      name_en: targetSpot.country_en,
      name: targetSpot.country,
    }) || String(targetSpot.country_en || targetSpot.country || '').trim();
    if (category === PLACE_MATCH_CATEGORY.NATURE_SCENIC) {
      const region = regionEn || parentEn;
      backupQuery = region
        ? `${primaryQuery} ${region} landscape`
        : `${primaryQuery} landscape nature`;
    } else if (category === PLACE_MATCH_CATEGORY.HISTORY) {
      backupQuery = `${primaryQuery} heritage historic`;
    } else if (category === PLACE_MATCH_CATEGORY.STATION) {
      backupQuery = `${primaryQuery} railway station`;
    } else if (regionEn && regionEn.toLowerCase() !== primaryQuery.toLowerCase()) {
      backupQuery = `${primaryQuery} ${regionEn}`;
    } else if (country && country !== primaryQuery && !PLACEHOLDER_COUNTRY.has(country)) {
      backupQuery = `${primaryQuery} ${country}`;
    }
    const overseasCountry = latinOverseasCountry(targetSpot);
    if (overseasCountry && !primaryQuery.toLowerCase().includes(overseasCountry.toLowerCase())) {
      primaryQuery = `${primaryQuery} ${overseasCountry}`;
    }
  }

  return { primaryQuery, backupQuery, koreanName };
}

function usableCountry(location) {
  const latin = pickLatinPlaceName({
    name_en: location?.country_en,
    name: location?.country,
  });
  if (latin) return latin;
  const raw = String(location?.country || '').trim();
  if (!raw || PLACEHOLDER_COUNTRY.has(raw)) return '';
  return raw;
}

/** YouTube Edge 쿼리 — 라틴 지명이 있으면 한글 인명 검색을 1차로 쓰지 않음 */
export function resolvePlaceVideoQueries(location) {
  const latin = pickLatinPlaceName(location);
  const country = usableCountry(location);
  if (latin) {
    const query = country ? `${latin} ${country}` : latin;
    return { query, fallbackQuery: `${latin} travel vlog` };
  }
  const name = String(location?.name || '').trim();
  const query = country ? `${name} ${country}` : name;
  return { query, fallbackQuery: `${query} travel vlog` };
}
