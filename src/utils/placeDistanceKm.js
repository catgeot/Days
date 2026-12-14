import { haversineKm } from './mrtStayDistance.js';

/**
 * @param {number} userLat
 * @param {number} userLng
 * @param {number} placeLat
 * @param {number} placeLng
 * @returns {number | null}
 */
export function distanceKmToPlace(userLat, userLng, placeLat, placeLng) {
  const lat1 = Number(userLat);
  const lng1 = Number(userLng);
  const lat2 = Number(placeLat);
  const lng2 = Number(placeLng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return null;
  const km = haversineKm(lat1, lng1, lat2, lng2);
  if (!Number.isFinite(km)) return null;
  return km;
}

/** @param {number} km */
export function formatPlaceDistanceKm(km) {
  const n = Number(km);
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 10) return String(Math.round(n * 10) / 10);
  return Math.round(n).toLocaleString('en-US');
}