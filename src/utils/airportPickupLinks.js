import { isAccessRouteQuery } from './resolveDestinationFromChat.js';
import { getKlookAirportTransferUrl } from './affiliate.js';
import { KOREA_AIRPORT_IATAS } from './koreaAirportIatas.js';
import { RENTAL_AIRPORT_HUBS } from './rentalAirportHubs.js';
import { resolveRentalAirport } from './rentalAirportMatch.js';
import { isGateoAirportPickupLinksEnabled } from '../shared/gateoFeatureFlags.js';
import travelSpotList from '../pages/Home/data/travelSpots-list.json';

/**
 * Overseas hubs use the planner Klook airport-transfer home
 * (`getKlookAirportTransferUrl`). Trip.com city listings opened an empty
 * first screen on device, so every hub shares that URL. The row partner is `klook`.
 */

function normalizeIata(value) {
  return String(value ?? '').trim().toUpperCase();
}

function hubForIata(code) {
  return RENTAL_AIRPORT_HUBS.find((row) => row.iata === code) || null;
}

const spotBySlug = new Map(
  (Array.isArray(travelSpotList) ? travelSpotList : []).map((row) => [row.slug, row]),
);

function placeNames(location) {
  const slug = String(location?.slug || '').trim();
  const spot = slug ? spotBySlug.get(slug) : null;
  const placeKo = String(spot?.name || location?.name || '').trim();
  const placeEn = String(spot?.name_en || location?.name_en || placeKo).trim();
  return { placeKo, placeEn };
}

function describeAirportPickup(code) {
  const hub = hubForIata(code);
  if (!hub) return null;
  const href = getKlookAirportTransferUrl();
  return href ? { href } : null;
}

/**
 * Airport pickup listing URL. Korean airports and unknown codes return null.
 * Overseas hubs use the planner Klook airport-transfer home
 * (`getKlookAirportTransferUrl`).
 *
 * @param {string} iata
 * @returns {string | null}
 */
export function buildAirportPickupUrl(iata) {
  const code = normalizeIata(iata);
  if (!/^[A-Z]{3}$/.test(code)) return null;
  if (KOREA_AIRPORT_IATAS.has(code)) return null;
  return describeAirportPickup(code)?.href || null;
}

/**
 * @param {Record<string, unknown> | null | undefined} location
 * @returns {{ href: string, iata: string, partner: 'klook', placeKo: string, placeEn: string } | null}
 */
export function airportPickupRowForPlace(location) {
  if (!isGateoAirportPickupLinksEnabled()) return null;
  const resolved = resolveRentalAirport(location);
  const iata = normalizeIata(resolved?.iata);
  const href = buildAirportPickupUrl(iata);
  if (!href) return null;
  return {
    href,
    iata,
    partner: 'klook',
    ...placeNames(location),
  };
}

/** MOONi 「가는 방법」 / festival 「가는 법」 turn. */
export function isGettingThereUserText(text) {
  return isAccessRouteQuery(text);
}
