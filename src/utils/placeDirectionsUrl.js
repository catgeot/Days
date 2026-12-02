import { parseCoord, resolvePlaceCoords } from './placeStaticMap.js';

export const DEFAULT_DIRECTIONS_PROVIDER = 'google';

/**
 * One-line country overrides for directions vendor (KR → naver/kakao later).
 * @type {Record<string, 'google' | 'naver' | 'kakao'>}
 */
export const DIRECTIONS_PROVIDER_BY_COUNTRY = {
  // KR: 'naver', // TODO(place-directions): enable when Naver directions URL is implemented
};

/**
 * @param {unknown} country
 * @returns {string}
 */
export function countryDirectionsMapKey(country) {
  const c = String(country ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!c) return '';
  if (
    c.includes('대한민') ||
    c === 'korea' ||
    c.includes('south korea') ||
    c === 'kr' ||
    c.includes('republic of korea')
  ) {
    return 'KR';
  }
  if (c.includes('태국') || c === 'thailand' || c === 'th') return 'TH';
  return c;
}

/**
 * @param {unknown} country
 * @returns {'google' | 'naver' | 'kakao'}
 */
export function resolveDirectionsProvider(country) {
  const key = countryDirectionsMapKey(country);
  return DIRECTIONS_PROVIDER_BY_COUNTRY[key] ?? DEFAULT_DIRECTIONS_PROVIDER;
}

/**
 * @param {{ lat?: unknown, lng?: unknown, mapx?: unknown, mapy?: unknown }} source
 * @returns {{ lat: number, lng: number } | null}
 */
export function resolveCoordsFromScalars(source) {
  if (!source || typeof source !== 'object') return null;
  const direct = resolvePlaceCoords(source);
  if (direct) return direct;
  const lat = parseCoord(source.mapy ?? source.lat ?? source.latitude);
  const lng = parseCoord(source.mapx ?? source.lng ?? source.longitude);
  if (lat == null || lng == null) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/**
 * @param {unknown} value
 */
function normalizePlaceId(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length < 8) return '';
  if (/^(0+|test|undefined|null)$/i.test(raw)) return '';
  return raw;
}

/**
 * @param {unknown} address
 * @returns {string}
 */
export function resolveReliablePlaceAddress(address) {
  if (typeof address !== 'string') return '';
  const merged = address.trim().replace(/\s+/g, ' ');
  if (merged.length < 4) return '';
  return merged;
}

/**
 * @param {unknown} location
 * @returns {string}
 */
export function resolveReliablePlaceAddressFromLocation(location) {
  if (!location || typeof location !== 'object') return '';
  const parts = [location.addr1, location.addr2, location.address, location.formatted_address]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  if (parts.length === 0) return '';
  return resolveReliablePlaceAddress(parts.join(' '));
}

/**
 * Page-agnostic directions payload for cards, gallery, reviews, globe pins.
 * @param {{
 *   lat?: unknown,
 *   lng?: unknown,
 *   mapx?: unknown,
 *   mapy?: unknown,
 *   name?: unknown,
 *   country?: unknown,
 *   placeId?: unknown,
 *   address?: unknown,
 * }} fields
 */
export function normalizeDirectionsTarget(fields) {
  const name = String(fields?.name ?? '').trim();
  const country = String(fields?.country ?? fields?.country_en ?? '').trim();
  const coords = resolveCoordsFromScalars(fields);
  const placeId = normalizePlaceId(fields?.placeId);
  const address =
    coords ? '' : resolveReliablePlaceAddress(fields?.address) ||
      resolveReliablePlaceAddressFromLocation(fields);
  return { lat: coords?.lat ?? null, lng: coords?.lng ?? null, name, country, placeId, address };
}

/**
 * @param {unknown} location
 * @returns {ReturnType<typeof normalizeDirectionsTarget>}
 */
export function directionsInputFromLocation(location) {
  if (!location || typeof location !== 'object') {
    return normalizeDirectionsTarget({});
  }
  const name = String(
    location.name || location.title || location.label || location.name_en || '',
  ).trim();
  const country = String(location.country || location.country_en || '').trim();
  const placeId =
    location.google_place_id ?? location.googlePlaceId ?? location.place_id ?? undefined;
  const address = resolveReliablePlaceAddressFromLocation(location);
  return normalizeDirectionsTarget({
    lat: location.lat,
    lng: location.lng,
    mapx: location.mapx,
    mapy: location.mapy,
    name,
    country,
    placeId,
    address,
  });
}

/**
 * @param {ReturnType<typeof normalizeDirectionsTarget>} target
 */
export function hasDirectionsTarget(target) {
  const t = normalizeDirectionsTarget(target ?? {});
  if (t.lat != null && t.lng != null) return true;
  if (t.placeId) return true;
  return Boolean(t.address);
}

/**
 * @param {{
 *   lat?: number | null,
 *   lng?: number | null,
 *   name?: string,
 *   placeId?: string,
 *   address?: string,
 * }} target
 * @returns {string}
 */
export function buildGoogleDirectionsUrl(target) {
  const placeId = normalizePlaceId(target?.placeId);
  const address = String(target?.address ?? '').trim();
  const name = String(target?.name ?? '').trim();
  const lat = parseCoord(target?.lat);
  const lng = parseCoord(target?.lng);
  const hasCoords = lat != null && lng != null;

  const params = new URLSearchParams({ api: '1' });

  if (hasCoords) {
    const latFixed = Number(lat.toFixed(6));
    const lngFixed = Number(lng.toFixed(6));
    if (latFixed === 0 && lngFixed === 0) return '';
    params.set('destination', `${latFixed},${lngFixed}`);
  } else if (address) {
    params.set('destination', address);
  } else if (placeId) {
    params.set('destination_place_id', placeId);
    if (name) params.set('destination', name);
  } else {
    return '';
  }

  if (placeId && hasCoords) {
    params.set('destination_place_id', placeId);
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** @returns {string} TODO(place-directions): Naver Map directions — not implemented */
export function buildNaverDirectionsUrl() {
  return '';
}

/** @returns {string} TODO(place-directions): Kakao Map directions — not implemented */
export function buildKakaoDirectionsUrl() {
  return '';
}

/**
 * Shared SSOT — outbound directions URL for a place pin / card target.
 * @param {{
 *   lat?: unknown,
 *   lng?: unknown,
 *   mapx?: unknown,
 *   mapy?: unknown,
 *   name?: unknown,
 *   country?: unknown,
 *   placeId?: unknown,
 *   address?: unknown,
 * }} input
 * @returns {string}
 */
export function buildDirectionsUrl(input) {
  const target = normalizeDirectionsTarget(input ?? {});
  const provider = resolveDirectionsProvider(target.country);

  const providerPayload = {
    lat: target.lat,
    lng: target.lng,
    name: target.name,
    placeId: target.placeId,
    address: target.address,
  };

  switch (provider) {
    case 'naver':
      return buildNaverDirectionsUrl(providerPayload);
    case 'kakao':
      return buildKakaoDirectionsUrl(providerPayload);
    case 'google':
    default:
      return buildGoogleDirectionsUrl(providerPayload);
  }
}