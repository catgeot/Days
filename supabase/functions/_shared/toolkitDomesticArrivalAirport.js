import { isDomesticKoreaCountry } from '../../../src/data/countryEntryIso.js';
import { DEFAULT_HUB_RADIUS_KM, RENTAL_AIRPORT_HUBS } from '../../../src/utils/rentalAirportHubs.js';
import travelSpotAirportsData from '../../../src/pages/Home/data/travelSpotAirports.json' with { type: 'json' };
import koreaOriginCities from '../../../src/pages/Home/data/koreaOriginCities.json' with { type: 'json' };

const KOREA_ORIGIN_BY_ID = new Map(
  (Array.isArray(koreaOriginCities) ? koreaOriginCities : [])
    .map((row) => [String(row?.id || '').trim().toLowerCase(), row])
    .filter(([id]) => id),
);

function koreaOriginCityBySlug(slug) {
  const key = String(slug || '')
    .trim()
    .toLowerCase();
  return key ? KOREA_ORIGIN_BY_ID.get(key) || null : null;
}

const STATIC_SPOT_AIRPORT_MAP = travelSpotAirportsData.spots ?? {};
const STATIC_PLACE_ID_AIRPORT_MAP = travelSpotAirportsData.placeIds ?? {};
const MIN_ALIAS_LEN = 4;

const toRad = (d) => (d * Math.PI) / 180;

function distanceKm(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizePlaceIdKey(s) {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function isCuratedStaticAirportRow(row) {
  if (!row) return false;
  return row.source === 'curated-override' || row.source === 'multi-rule' || row.confidence === 'high';
}

function getTravelSpotAirportRow(location) {
  const slug = String(location?.slug ?? '').toLowerCase();
  if (slug && STATIC_SPOT_AIRPORT_MAP[slug]) return STATIC_SPOT_AIRPORT_MAP[slug];

  if (slug) {
    const slugPlaceRow =
      STATIC_PLACE_ID_AIRPORT_MAP[slug] ?? STATIC_PLACE_ID_AIRPORT_MAP[normalizePlaceIdKey(slug)];
    if (slugPlaceRow?.primaryIatas?.length) {
      const linkedSlug = slugPlaceRow.linkedSlug ? String(slugPlaceRow.linkedSlug).toLowerCase() : '';
      const linkedRow = linkedSlug ? STATIC_SPOT_AIRPORT_MAP[linkedSlug] : null;
      if (linkedRow && isCuratedStaticAirportRow(linkedRow)) return linkedRow;
      return slugPlaceRow;
    }
  }

  const keys = [];
  for (const raw of [location?.place_id, location?.placeId, location?.name]) {
    if (raw == null || raw === '') continue;
    const s = String(raw).trim();
    keys.push(s, normalizePlaceIdKey(s), s.toLowerCase());
  }
  for (const k of keys) {
    const row = STATIC_PLACE_ID_AIRPORT_MAP[k] ?? STATIC_PLACE_ID_AIRPORT_MAP[normalizePlaceIdKey(k)];
    if (!row?.primaryIatas?.length) continue;
    const linkedSlug = row.linkedSlug ? String(row.linkedSlug).toLowerCase() : '';
    const linkedRow = linkedSlug ? STATIC_SPOT_AIRPORT_MAP[linkedSlug] : null;
    if (linkedRow && isCuratedStaticAirportRow(linkedRow)) return linkedRow;
    return row;
  }
  return null;
}

function hubByIata(iata) {
  return RENTAL_AIRPORT_HUBS.find((h) => h.iata === iata) || null;
}

function nearestHubWithinRadius(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best = null;
  let bestD = Infinity;
  for (const hub of RENTAL_AIRPORT_HUBS) {
    const maxR = hub.radiusKm ?? DEFAULT_HUB_RADIUS_KM;
    const d = distanceKm(lat, lng, hub.lat, hub.lng);
    if (d <= maxR && d < bestD) {
      bestD = d;
      best = { officialKo: hub.officialKo, iata: hub.iata };
    }
  }
  return best;
}

function aliasMatchesHay(hay, raw, iata) {
  const al = String(raw || '').toLowerCase();
  if (!al) return false;
  if (al.length === 3 && al === String(iata || '').toLowerCase()) {
    return new RegExp(`(?:^|[^a-z])${al}(?:[^a-z]|$)`).test(hay);
  }
  return hay.includes(al);
}

/**
 * Edge 프롬프트 입력용. 클라이언트 `resolveRentalAirport`와 같은 정적 맵·허브 반경을 씁니다.
 * i18n을 끌어오지 않도록 렌터카 모듈 전체는 import하지 않습니다.
 *
 * @param {Record<string, unknown> | null | undefined} location
 * @returns {{ officialKo: string, iata: string } | null}
 */
export function resolveToolkitDomesticArrivalAirport(location) {
  if (!location || typeof location !== 'object') return null;

  const staticRow = getTravelSpotAirportRow(location);
  if (staticRow?.primaryIatas?.length) {
    const linkCode =
      staticRow.preferredLinkIata && staticRow.primaryIatas.includes(staticRow.preferredLinkIata)
        ? staticRow.preferredLinkIata
        : staticRow.primaryIatas[0];
    const hub = hubByIata(linkCode);
    if (hub) return { officialKo: hub.officialKo, iata: hub.iata };
  }

  let lat = typeof location.lat === 'number' ? location.lat : Number(location.lat);
  let lng = typeof location.lng === 'number' ? location.lng : Number(location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    const origin = koreaOriginCityBySlug(location.slug);
    if (origin) {
      lat = Number(origin.lat);
      lng = Number(origin.lng);
    }
  }
  const geoHub = Number.isFinite(lat) && Number.isFinite(lng) ? nearestHubWithinRadius(lat, lng) : null;
  if (geoHub) return geoHub;

  const slug = String(location.slug || '').toLowerCase();
  const name = String(location.name || '').toLowerCase();
  const nameEn = String(location.name_en || '').toLowerCase();
  const country = String(location.country || '').toLowerCase();
  const countryEn = String(location.country_en || '').toLowerCase();
  const hay = `${slug} ${name} ${nameEn} ${country} ${countryEn}`.replace(/-/g, ' ');

  let bestAlias = null;
  let bestLen = 0;
  for (const hub of RENTAL_AIRPORT_HUBS) {
    const iataLower = hub.iata.toLowerCase();
    for (const raw of hub.aliases || []) {
      const al = raw.toLowerCase();
      const isIataToken = al.length === 3 && /^[a-z]{3}$/.test(al) && al === iataLower;
      const isKorean = /[가-힣]/.test(raw);
      const minLen = isKorean ? 2 : MIN_ALIAS_LEN;
      if (al.length < minLen && !isIataToken) continue;
      if (!aliasMatchesHay(hay, raw, hub.iata)) continue;
      if (al.length > bestLen) {
        bestLen = al.length;
        bestAlias = { officialKo: hub.officialKo, iata: hub.iata };
      }
    }
  }
  return bestAlias;
}

export function isToolkitDomesticKoreaPlace(country, countryEn, slug) {
  if (isDomesticKoreaCountry(country, countryEn)) return true;
  const countryText = String(country || countryEn || '').trim();
  if (countryText) return false;
  return Boolean(koreaOriginCityBySlug(slug));
}
