import travelSpotsList from '../pages/Home/data/travelSpots-list.json' with { type: 'json' };
import { reviewLinkUrlKey } from './placeReviewContentBlocks.js';
import { parseCoord } from './placeStaticMap.js';

const spotBySlug = new Map(
  (Array.isArray(travelSpotsList) ? travelSpotsList : []).map((spot) => [
    String(spot?.slug || '').trim().toLowerCase(),
    spot,
  ]),
);

const MAP_CHIP_LABEL_RE = /^(.*?)(?:\s+지도|\s+map)$/i;

const GENERIC_MAP_CHIP_LABELS = new Set([
  '지도에서 보기',
  '지도에서 열기',
  '지도 열기',
  '지도 보기',
  '지도',
  '구글 지도에서 보기',
  'view on map',
  'open on map',
  'open in map',
  'open map',
  'open in google maps',
  'show on map',
  'see on map',
  'google maps',
  'map',
].map((label) => label.replace(/\s+/g, ' ').trim().toLowerCase()));

const DECIMAL_COORD_PAIR_RE = /^-?\d+(?:\.\d+)?\s*[,+\s]\s*-?\d+(?:\.\d+)?/;
const AT_COORD_RE = /@-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?/;
const DMS_COORD_RE = /\d+\s*°\s*\d*['′]?\s*\d*(?:\.\d+)?\s*["″]?\s*[NS]\s+.*\d+\s*°.*[EW]/i;

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function trimCoord(value) {
  return String(Number(value.toFixed(6)));
}

function readLatLng(lat, lng) {
  const la = parseCoord(lat);
  const ln = parseCoord(lng);
  if (la == null || ln == null) return null;
  if (la < -90 || la > 90 || ln < -180 || ln > 180) return null;
  if (la === 0 && ln === 0) return null;
  return { lat: la, lng: ln };
}

function normalizePlaceId(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length < 8) return '';
  if (/^(0+|test|undefined|null)$/i.test(raw)) return '';
  return raw;
}

/**
 * One token, or empty. Coordinates are not bare.
 * @param {unknown} query
 */
export function isBareMapSearchQuery(query) {
  const q = String(query ?? '').replace(/\s+/g, ' ').trim();
  if (!q) return true;
  if (/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(q)) return false;
  return q.split(/[\s,]+/).filter(Boolean).length < 2;
}

/**
 * Stored queries like "Hinterdorfstrasse 3920 Zermatt" put the postal code
 * where Google Maps reads a house number and return no results.
 * @param {unknown} rawQuery
 * @param {unknown} cityName
 */
export function qualifyReviewMapQuery(rawQuery, cityName) {
  let q = String(rawQuery ?? '').replace(/\s+/g, ' ').trim();
  const city = String(cityName ?? '').replace(/\s+/g, ' ').trim();
  if (/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(q)) return q;

  if (city) {
    const cityRe = escapeRegExp(city);
    q = q.replace(/,\s*\d{4,6}\b/g, ' ');
    q = q.replace(new RegExp(`\\s+\\d{4,6}(?=\\s+${cityRe}\\s*$)`, 'i'), '');
    q = q.replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/,\s*,/g, ',').trim();
    q = q.replace(/^[,\s]+|[,\s]+$/g, '');
    const trailing = q.match(new RegExp(`^(.*?)(?:[,\\s]+)${cityRe}\\s*$`, 'i'));
    if (trailing) {
      const place = trailing[1].replace(/[,\s]+$/g, '').trim();
      q = place ? `${place}, ${city}` : city;
    } else if (q && !new RegExp(`\\b${cityRe}\\b`, 'i').test(q)) {
      q = `${q}, ${city}`;
    } else if (!q) {
      q = city;
    }
  }

  return q.replace(/\s+/g, ' ').trim();
}

/**
 * Google Maps search URL for a review place chip.
 * Coords win. Otherwise "<place>, <city>" — never a single-word query.
 * @param {{
 *   lat?: unknown,
 *   lng?: unknown,
 *   placeId?: unknown,
 *   placeName?: unknown,
 *   cityName?: unknown,
 *   query?: unknown,
 * }} [input]
 * @returns {string}
 */
export function buildReviewPlaceMapSearchUrl(input = {}) {
  const coords = readLatLng(input.lat, input.lng);
  const placeId = normalizePlaceId(input.placeId);
  const params = new URLSearchParams();
  params.set('api', '1');

  if (coords) {
    params.set('query', `${trimCoord(coords.lat)},${trimCoord(coords.lng)}`);
    if (placeId) params.set('query_place_id', placeId);
    return `https://www.google.com/maps/search/?${params.toString()}`;
  }

  const query = input.query != null && String(input.query).trim()
    ? String(input.query).replace(/\s+/g, ' ').trim()
    : qualifyReviewMapQuery(input.placeName, input.cityName);
  if (isBareMapSearchQuery(query)) return '';

  params.set('query', query);
  if (placeId) params.set('query_place_id', placeId);
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/**
 * @param {URL} parsed
 */
export function isGoogleMapsReviewUrl(parsed) {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'maps.google.com') return true;
  if (host === 'maps.app.goo.gl') return true;
  if (host === 'goo.gl' && parsed.pathname.startsWith('/maps')) return true;
  if (host === 'google.com' || host.endsWith('.google.com')) {
    return parsed.pathname.includes('/maps');
  }
  if (host === 'google.co.kr' || host.endsWith('.google.co.kr')) {
    return parsed.pathname.includes('/maps');
  }
  return false;
}

/**
 * @param {unknown} text
 */
export function isCoordinateLikeMapPlaceName(text) {
  let q = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!q) return true;
  if (AT_COORD_RE.test(q)) {
    const beforeAt = q.split('@')[0].replace(/\s+$/, '');
    if (!beforeAt || isCoordinateLikeMapPlaceName(beforeAt)) return true;
    q = beforeAt;
  }
  if (DMS_COORD_RE.test(q)) return true;
  if (/^-?\d+(?:\.\d+)?\s*°\s*[NS]\b/i.test(q) && /\d+\s*°\s*[EW]\b/i.test(q)) return true;
  if (DECIMAL_COORD_PAIR_RE.test(q)) return true;
  if (/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?(?:z|\d+m)?$/i.test(q)) return true;
  return false;
}

function decodeMapsUrlSegment(segment) {
  try {
    return decodeURIComponent(String(segment).replace(/\+/g, ' ')).replace(/\s+/g, ' ').trim();
  } catch {
    return String(segment).replace(/\+/g, ' ').replace(/\s+/g, ' ').trim();
  }
}

function readMapsSearchQuery(parsed) {
  let query = parsed.searchParams.get('query')
    || parsed.searchParams.get('q')
    || '';
  if (!query) {
    const pathQuery = parsed.pathname.match(/\/maps\/search\/([^/]+)/);
    if (pathQuery) query = decodeMapsUrlSegment(pathQuery[1]);
  }
  return query.replace(/\s+/g, ' ').trim();
}

function readMapsPlacePathName(parsed) {
  const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/@?]+)/);
  if (!placeMatch) return '';
  return decodeMapsUrlSegment(placeMatch[1]);
}

/**
 * @param {unknown} url
 */
export function extractGoogleMapsSearchTarget(url) {
  const raw = String(url ?? '').trim();
  const empty = { query: '', placeId: '', lat: null, lng: null, google: false };
  if (!raw) return empty;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return empty;
  }
  const google = isGoogleMapsReviewUrl(parsed);
  if (!google) return empty;

  const query = readMapsSearchQuery(parsed);
  const placeId = normalizePlaceId(parsed.searchParams.get('query_place_id'));
  const coord = query.match(/^(-?\d+(?:\.\d+)?)\s*[,+\s]\s*(-?\d+(?:\.\d+)?)/);
  return {
    query,
    placeId,
    lat: coord ? Number(coord[1]) : null,
    lng: coord ? Number(coord[2]) : null,
    google: true,
  };
}

/**
 * @param {{ kind?: string, url?: string, lat?: unknown, lng?: unknown, google_place_id?: string, place_id?: string, placeId?: string }} item
 * @param {{ cityName?: string }} [context]
 */
export function rewriteReviewPlaceMapHref(item, context = {}) {
  const original = String(item?.url ?? '').trim();
  if (!item || item.kind !== 'map') return original;

  const cityName = String(context.cityName ?? '').trim();
  const placeId = normalizePlaceId(item.google_place_id || item.place_id || item.placeId);
  const directCoords = readLatLng(item.lat, item.lng);
  const extracted = extractGoogleMapsSearchTarget(original);
  const coords = directCoords || (extracted.lat != null && extracted.lng != null
    ? { lat: extracted.lat, lng: extracted.lng }
    : null);
  const id = placeId || extracted.placeId;

  if (coords) {
    return buildReviewPlaceMapSearchUrl({ ...coords, placeId: id }) || original;
  }
  if (!extracted.google) return original;

  const qualified = qualifyReviewMapQuery(extracted.query, cityName);
  return buildReviewPlaceMapSearchUrl({ query: qualified, placeId: id }) || original;
}

/**
 * Single-word, postal-as-house-number, or empty search text.
 * @param {unknown} query
 */
export function reviewMapQueryLikelyFails(query) {
  const q = String(query ?? '').replace(/\s+/g, ' ').trim();
  if (!q) return true;
  if (/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(q)) return false;
  if (isBareMapSearchQuery(q)) return true;
  if (/^(map|maps|google maps|지도|위치)$/i.test(q)) return true;
  if (!q.includes(',') && /^[^\d,]+\s+\d{4,6}\s+\S+$/.test(q)) return true;
  return false;
}

/**
 * @param {unknown} slug
 */
export function reviewDestinationEnglishName(slug) {
  const spot = spotBySlug.get(String(slug ?? '').trim().toLowerCase());
  return String(spot?.name_en || '').trim();
}

/**
 * @param {unknown} label
 */
export function isGenericMapChipLabel(label) {
  const key = String(label ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  return GENERIC_MAP_CHIP_LABELS.has(key);
}

/**
 * @param {unknown} candidate
 * @returns {string}
 */
export function sanitizeReviewMapPlaceName(candidate) {
  let name = String(candidate ?? '').replace(/\s+/g, ' ').trim();
  const atIdx = name.indexOf('@');
  if (atIdx > 0 && AT_COORD_RE.test(name.slice(atIdx))) {
    name = name.slice(0, atIdx).trim();
  }
  if (!name || isCoordinateLikeMapPlaceName(name)) return '';
  return name;
}

/**
 * Place title from a Google Maps URL (search query, q, or /maps/place/ segment).
 * @param {unknown} url
 * @returns {string}
 */
export function extractGoogleMapsPlaceNameFromUrl(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return '';
  }

  if (!isGoogleMapsReviewUrl(parsed)) return '';

  const extracted = extractGoogleMapsSearchTarget(raw);
  if (extracted.google) {
    const fromQuery = sanitizeReviewMapPlaceName(extracted.query);
    if (fromQuery) return fromQuery;
    if (extracted.lat != null || extracted.placeId) return '';
  }

  return sanitizeReviewMapPlaceName(readMapsPlacePathName(parsed));
}

/**
 * «힌터도르프 지도» → place name; generic labels use the map URL when present.
 * @param {unknown} label
 * @param {unknown} [url]
 */
export function reviewMapChipPlaceName(label, url) {
  const trimmed = String(label ?? '').trim();
  if (isGenericMapChipLabel(trimmed)) {
    return extractGoogleMapsPlaceNameFromUrl(url);
  }
  const suffixName = trimmed.match(MAP_CHIP_LABEL_RE)?.[1]?.trim() || '';
  if (suffixName) return suffixName;
  return '';
}

/**
 * @param {{ kind?: string, label?: string, url?: string, google_place_id?: string, place_id?: string, placeId?: string }} item
 * @param {unknown} destinationName
 * @returns {string[]}
 */
function reviewMapChipDedupeKeys(item, destinationName) {
  const keys = [];
  const url = String(item?.url ?? '').trim();
  if (url) {
    const urlKey = reviewLinkUrlKey(url);
    if (urlKey) keys.push(`url:${urlKey}`);
  }
  const extracted = extractGoogleMapsSearchTarget(url);
  if (extracted.query && !isCoordinateLikeMapPlaceName(extracted.query)) {
    keys.push(`query:${extracted.query.toLowerCase()}`);
  }
  const placeId = normalizePlaceId(
    item?.google_place_id || item?.place_id || item?.placeId,
  ) || extracted.placeId;
  if (placeId) keys.push(`pid:${placeId}`);
  const resolvedName = reviewMapChipPlaceName(item?.label, url);
  if (resolvedName) {
    const dest = String(destinationName ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
    keys.push(`name:${resolvedName.toLowerCase()}|dest:${dest}`);
  }
  return keys.length > 0 ? keys : (url ? [`url:${url}`] : []);
}

/**
 * Visible map chips only — drop duplicates (URL, query, place id, or name+destination).
 * @param {Array<{ kind?: string, url?: string, label?: string }>} items
 * @param {{ destinationName?: string }} [options]
 */
export function dedupeReviewMapLinkItems(items, options = {}) {
  const destinationName = options.destinationName ?? '';
  const seen = new Set();
  const result = [];
  for (const item of items || []) {
    if (!item || item.kind !== 'map') {
      result.push(item);
      continue;
    }
    const keys = reviewMapChipDedupeKeys(item, destinationName);
    if (keys.some((key) => seen.has(key))) continue;
    keys.forEach((key) => seen.add(key));
    result.push(item);
  }
  return result;
}

/**
 * Hide nameless map chips, then dedupe visible chips (hidden rows do not consume dedupe keys).
 * @param {Array<{ kind?: string, label?: string, url?: string }>} items
 * @param {{ destinationName?: string, translate?: (key: string, options?: { name?: string }) => string }} [options]
 */
export function prepareReviewMapLinkChipItems(items, options = {}) {
  const { destinationName = '', translate } = options;
  const visible = [];
  for (const item of items || []) {
    if (!item) continue;
    if (item.kind !== 'map') {
      visible.push(item);
      continue;
    }
    const chipLabel = formatReviewPlaceChipLabel(item.label, translate, { url: item.url });
    if (!chipLabel) continue;
    visible.push(item);
  }
  return dedupeReviewMapLinkItems(visible, { destinationName });
}

/**
 * Visible chip text. Short form: two chips fit one 390px row; the hours suffix does not.
 * Generic map labels without a derivable place name return '' (chip hidden).
 * @param {unknown} label
 * @param {(key: string, options?: { name?: string }) => string} [translate]
 * @param {{ url?: string }} [options]
 */
export function formatReviewPlaceChipLabel(label, translate, options = {}) {
  const trimmed = String(label ?? '').trim();
  const url = options.url ?? '';
  const name = reviewMapChipPlaceName(label, url);
  if (!name) {
    if (isGenericMapChipLabel(trimmed)) return '';
    return trimmed;
  }
  if (typeof translate === 'function') {
    return translate('place.reviewPlaceChip.label', { name });
  }
  return `📍 ${name}`;
}
