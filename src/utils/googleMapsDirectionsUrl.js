import { parseCoord, resolvePlaceCoords } from './placeStaticMap.js';

/**
 * @param {{ lat?: unknown, lng?: unknown, latitude?: unknown, longitude?: unknown, mapx?: unknown, mapy?: unknown }} location
 * @returns {{ lat: number, lng: number } | null}
 */
export function resolveLocationCoords(location) {
  const direct = resolvePlaceCoords(location);
  if (direct) return direct;
  if (!location || typeof location !== 'object') return null;
  const lat = parseCoord(location.mapy);
  const lng = parseCoord(location.mapx);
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
 * @param {unknown} location
 * @returns {string}
 */
export function resolveReliablePlaceAddress(location) {
  if (!location || typeof location !== 'object') return '';
  const parts = [location.addr1, location.addr2, location.address, location.formatted_address]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  if (parts.length === 0) return '';
  const merged = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (merged.length < 4) return '';
  return merged;
}

/**
 * @param {unknown} location
 * @returns {{ coords: { lat: number, lng: number } | null, placeId: string, address: string, label: string }}
 */
export function resolveGoogleMapsDirectionsTarget(location) {
  const coords = resolveLocationCoords(location);
  const placeId = normalizePlaceId(
    location?.google_place_id ?? location?.googlePlaceId ?? location?.place_id,
  );
  const address = coords ? '' : resolveReliablePlaceAddress(location);
  const label = String(
    location?.name || location?.title || location?.label || location?.name_en || '',
  ).trim();
  return { coords, placeId, address, label };
}

/**
 * @param {unknown} location
 * @returns {boolean}
 */
export function hasGoogleMapsDirectionsTarget(location) {
  const target = resolveGoogleMapsDirectionsTarget(location);
  if (target.coords) return true;
  if (target.placeId) return true;
  return Boolean(target.address);
}

/**
 * @param {{
 *   coords?: { lat: number, lng: number } | null,
 *   placeId?: string,
 *   address?: string,
 *   name?: string,
 * }} target
 * @returns {string}
 */
export function buildGoogleMapsDirectionsUrl(target) {
  const coords = target?.coords;
  const placeId = normalizePlaceId(target?.placeId);
  const address = String(target?.address ?? '').trim();
  const name = String(target?.name ?? '').trim();

  const params = new URLSearchParams({ api: '1' });

  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    const lat = Number(coords.lat.toFixed(6));
    const lng = Number(coords.lng.toFixed(6));
    if (lat === 0 && lng === 0) return '';
    params.set('destination', `${lat},${lng}`);
  } else if (address) {
    params.set('destination', address);
  } else if (placeId) {
    params.set('destination_place_id', placeId);
    if (name) params.set('destination', name);
  } else {
    return '';
  }

  if (placeId && coords) {
    params.set('destination_place_id', placeId);
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * @param {unknown} location
 * @returns {string}
 */
export function buildGoogleMapsDirectionsUrlFromLocation(location) {
  const resolved = resolveGoogleMapsDirectionsTarget(location);
  if (!resolved.coords && !resolved.placeId && !resolved.address) return '';
  return buildGoogleMapsDirectionsUrl({
    coords: resolved.coords,
    placeId: resolved.placeId,
    address: resolved.address,
    name: resolved.label,
  });
}