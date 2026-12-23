import { TRAVEL_SPOTS } from '../data/travelSpots.js';
import { citiesData } from '../data/citiesData.js';
import { listCityAttractionHubs, hubToPlacePin, resolveCityAttractionHub } from './cityAttractionHubs.js';
import { formatPlaceSlug } from '../../../shared/place/formatPlaceSlug.js';

export const NEARBY_CATALOG_MATCH_KM = 15;

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function compact(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function namesAlign(label, candidates) {
  const key = compact(label);
  const slug = formatPlaceSlug(label);
  if (!key && !slug) return false;
  for (const candidate of candidates) {
    const c = String(candidate || '').trim();
    if (!c) continue;
    if (compact(c) === key) return true;
    if (slug && formatPlaceSlug(c) === slug) return true;
  }
  return false;
}

function hubNameCandidates(hub) {
  return [hub?.name, hub?.name_en, hub?.hubId, ...(hub?.aliases || [])];
}

function catalogNameCandidates(row) {
  return [row?.name, row?.name_en, row?.slug, ...(row?.searchKeys || [])];
}

function withinKm(lat, lng, row, maxKm) {
  const rLat = Number(row?.lat);
  const rLng = Number(row?.lng);
  if (![lat, lng, rLat, rLng].every(Number.isFinite)) return false;
  return haversineKm(lat, lng, rLat, rLng) <= maxKm;
}

/**
 * Prefer a catalog/hub pin within 15km when the clicked label or reverse-geo
 * city matches that place. Does not snap unrelated POIs to the nearest hub.
 */
export function matchNearbyCatalogPlace({
  lat,
  lng,
  label = '',
  labelEn = '',
  nameKo = '',
  nameEn = '',
  maxKm = NEARBY_CATALOG_MATCH_KM,
} = {}) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;

  const labels = [label, labelEn, nameKo, nameEn].filter((v) => String(v || '').trim());

  for (const text of labels) {
    const hub = resolveCityAttractionHub(text);
    if (hub && withinKm(la, ln, hub, maxKm)) {
      return { kind: 'hub', pin: hubToPlacePin(hub), hub };
    }
  }

  let bestHub = null;
  let bestHubKm = Infinity;
  for (const hub of listCityAttractionHubs()) {
    if (!withinKm(la, ln, hub, maxKm)) continue;
    const km = haversineKm(la, ln, Number(hub.lat), Number(hub.lng));
    const labelHit = labels.some((text) => namesAlign(text, hubNameCandidates(hub)));
    if (!labelHit && labels.length) continue;
    if (km < bestHubKm) {
      bestHubKm = km;
      bestHub = hub;
    }
  }
  if (bestHub) return { kind: 'hub', pin: hubToPlacePin(bestHub), hub: bestHub };

  const pools = [
    { kind: 'spot', rows: TRAVEL_SPOTS },
    { kind: 'city', rows: citiesData || [] },
  ];
  for (const pool of pools) {
    let best = null;
    let bestKm = Infinity;
    for (const row of pool.rows) {
      if (!withinKm(la, ln, row, maxKm)) continue;
      const km = haversineKm(la, ln, Number(row.lat), Number(row.lng));
      const labelHit = !labels.length || labels.some((text) => namesAlign(text, catalogNameCandidates(row)));
      if (!labelHit) continue;
      if (km < bestKm) {
        bestKm = km;
        best = row;
      }
    }
    if (best) {
      return {
        kind: pool.kind,
        pin: {
          ...best,
          slug: best.slug || formatPlaceSlug(best.name_en || best.name),
          canonical_slug: best.slug || formatPlaceSlug(best.name_en || best.name),
          name_ko: best.name,
          uiPlace: pool.kind !== 'spot',
          type: 'temp-base',
        },
      };
    }
  }

  return null;
}
