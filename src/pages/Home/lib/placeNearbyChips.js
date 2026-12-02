import {
  attractionToPlacePin,
  listCityAttractionHubs,
  placeUrlSlug,
} from './cityAttractionHubs.js';
import { isHiddenHubScenicAttraction } from './koreaScenicSpotVisibility.js';
import { haversineKm } from './searchHomonymRegion.js';

/** 같은 권역 명소만. 좌표가 없거나 이 반경 밖이면 칩을 만들지 않는다. */
export const PLACE_NEARBY_CHIP_MAX_KM = 20;
export const PLACE_NEARBY_CHIP_MAX = 6;

function compact(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function selfKeys(location) {
  const keys = new Set();
  for (const value of [
    location?.slug,
    location?.canonical_slug,
    location?.name,
    location?.name_ko,
    location?.name_en,
    location?.id,
  ]) {
    const key = compact(value);
    if (key) keys.add(key);
  }
  return keys;
}

export function roundedCoordKey(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return '';
  return `${a.toFixed(4)},${b.toFixed(4)}`;
}

function preferNearbyHit(a, b, viewerHubId) {
  const hub = String(viewerHubId || '').trim().toLowerCase();
  if (hub) {
    const aMatch = String(a.pin.hubId || '').trim().toLowerCase() === hub;
    const bMatch = String(b.pin.hubId || '').trim().toLowerCase() === hub;
    if (aMatch && !bMatch) return a;
    if (bMatch && !aMatch) return b;
  }
  if (a.km < b.km) return a;
  if (b.km < a.km) return b;
  return a;
}

function dedupeHitsByRoundedCoord(hits, viewerHubId) {
  const byCoord = new Map();
  for (const hit of hits) {
    const key = roundedCoordKey(hit.pin.lat, hit.pin.lng);
    if (!key) continue;
    const prev = byCoord.get(key);
    byCoord.set(key, prev ? preferNearbyHit(prev, hit, viewerHubId) : hit);
  }
  return [...byCoord.values()];
}

/**
 * 장소 하단 칩 — 좌표가 있는 허브 명소만. 카탈로그 무작위·해외 폴백 없음.
 * @param {object | null | undefined} location
 * @param {{ maxKm?: number, max?: number }} [opts]
 * @returns {{ name: string, data: object, isBridge: false }[]}
 */
export function listPlaceNearbyChips(location, opts = {}) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

  const maxKm = Number(opts.maxKm) > 0 ? Number(opts.maxKm) : PLACE_NEARBY_CHIP_MAX_KM;
  const max = Number(opts.max) > 0 ? Number(opts.max) : PLACE_NEARBY_CHIP_MAX;
  const mine = selfKeys(location);
  const hits = [];

  for (const hub of listCityAttractionHubs()) {
    for (const attraction of hub?.attractions || []) {
      if (isHiddenHubScenicAttraction(hub.hubId, attraction?.name)) continue;
      const alat = Number(attraction?.lat);
      const alng = Number(attraction?.lng);
      if (!Number.isFinite(alat) || !Number.isFinite(alng)) continue;
      const slug = placeUrlSlug(attraction.name_en, attraction.name);
      const names = [attraction.name, attraction.name_en, slug].map(compact).filter(Boolean);
      if (names.some((key) => mine.has(key))) continue;
      const km = haversineKm(lat, lng, alat, alng);
      if (!Number.isFinite(km) || km > maxKm) continue;
      const pin = attractionToPlacePin(hub, attraction);
      if (!pin?.name) continue;
      hits.push({ km, pin });
    }
  }

  const deduped = dedupeHitsByRoundedCoord(hits, location?.hubId);
  deduped.sort(
    (a, b) => a.km - b.km || String(a.pin.name).localeCompare(String(b.pin.name), 'ko'),
  );
  return deduped.slice(0, max).map((hit) => ({
    name: hit.pin.name,
    data: hit.pin,
    isBridge: false,
  }));
}
