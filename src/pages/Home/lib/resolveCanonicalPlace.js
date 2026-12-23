import { TRAVEL_SPOTS } from '../data/travelSpots.js';
import { resolveCityAttractionHub, resolveHubPlaceFromSlug, hubToPlacePin } from './cityAttractionHubs.js';
import { matchNearbyCatalogPlace } from './nearbyCatalogPlace.js';
import {
  resolveCanonicalPlace as resolveCanonicalPlaceRule,
  canonicalPlaceSlug as canonicalPlaceSlugRule,
  gangwonCanonicalPin,
  isLatinCanonicalPlaceSlug,
  stripLatinAdminSuffix,
  canApplyKoreaCanonicalAlias,
} from '../../../shared/place/resolveCanonicalPlace.js';
import { formatPlaceSlug } from '../../../shared/place/formatPlaceSlug.js';

function catalogPinForSlug(slug) {
  const key = String(slug || '').trim().toLowerCase();
  if (!key) return null;
  if (key === 'gangwon') return gangwonCanonicalPin();
  const spot = TRAVEL_SPOTS.find((s) => String(s.slug || '').toLowerCase() === key);
  if (spot) return spot;
  const hub = resolveHubPlaceFromSlug(key);
  if (hub) return hub;
  return null;
}

function namesFromPin(pin) {
  if (!pin) return {};
  return {
    name: pin.name_ko || pin.name,
    name_en: pin.name_en || pin.name,
    name_ko: pin.name_ko || pin.name,
    country: pin.country,
    country_en: pin.country_en,
    lat: pin.lat,
    lng: pin.lng,
  };
}

/**
 * Client SSOT: rule canon + 15km hub/catalog names.
 * @param {string | object | null | undefined} input
 * @param {object} [extra]
 */
export function resolveCanonicalPlace(input, extra = {}) {
  const obj = input && typeof input === 'object' ? input : {};
  const ctx = {
    country: extra.country ?? obj.country,
    country_en: extra.country_en ?? obj.country_en,
    lat: extra.lat ?? obj.lat,
    lng: extra.lng ?? obj.lng,
  };

  const nearby = matchNearbyCatalogPlace({
    lat: ctx.lat,
    lng: ctx.lng,
    label: extra.label ?? obj.name ?? obj.name_ko,
    labelEn: extra.labelEn ?? obj.name_en,
    nameKo: obj.name_ko,
    nameEn: obj.name_en,
  });
  const selfName = String(obj.name_ko || obj.name || (typeof input === 'string' ? input : '')).trim();
  const nearbyNameMismatch =
    Boolean(nearby?.pin?.slug) &&
    Boolean(selfName) &&
    /[\uAC00-\uD7A3]/.test(selfName) &&
    selfName !== nearby.pin.name &&
    selfName !== nearby.pin.name_ko;
  if (nearby?.pin?.slug && !nearbyNameMismatch) {
    const pin = nearby.pin;
    return {
      slug: pin.slug,
      name: pin.name,
      name_en: pin.name_en,
      name_ko: pin.name_ko || pin.name,
      country: pin.country,
      country_en: pin.country_en,
      lat: pin.lat,
      lng: pin.lng,
      pin,
      redirected: true,
      source: nearby.kind,
    };
  }

  const rule = resolveCanonicalPlaceRule(input, ctx);
  let catalogSlug = rule.slug;
  if (catalogSlug && canApplyKoreaCanonicalAlias(ctx)) {
    const stripped = stripLatinAdminSuffix(catalogSlug);
    if (stripped && stripped !== catalogSlug && catalogPinForSlug(stripped)) {
      catalogSlug = stripped;
    }
  }
  const catalog = catalogPinForSlug(catalogSlug);
  if (catalog) {
    return {
      ...rule,
      ...namesFromPin(catalog),
      slug: catalog.slug || catalogSlug,
      pin: catalog.hubId ? catalog : catalog,
      source: catalog.source || 'catalog',
    };
  }

  if (rule.slug === 'gangwon') {
    return { ...rule, ...gangwonCanonicalPin(), pin: gangwonCanonicalPin() };
  }

  const hubQuery =
    (typeof input === 'object' && (input.name_ko || input.name || input.name_en)) ||
    (typeof input === 'string' ? input : '');
  const hubByName = resolveCityAttractionHub(hubQuery);
  const hubNameMismatch =
    Boolean(hubByName) &&
    Boolean(selfName) &&
    /[\uAC00-\uD7A3]/.test(selfName) &&
    selfName !== hubByName.name &&
    !(hubByName.aliases || []).includes(selfName);
  if (hubByName && !hubNameMismatch) {
    const pin = hubToPlacePin(hubByName);
    return {
      slug: pin.slug,
      name: pin.name,
      name_en: pin.name_en,
      name_ko: pin.name_ko,
      country: pin.country,
      country_en: pin.country_en,
      lat: pin.lat,
      lng: pin.lng,
      pin,
      redirected: true,
      source: 'hub',
    };
  }

  const latin = rule.name_en || (typeof input === 'object' ? input.name_en : '');
  const slug = catalogSlug || rule.slug || formatPlaceSlug(latin);
  return {
    ...rule,
    slug,
    redirected: Boolean(rule.redirected || (slug && rule.slug && slug !== rule.slug)),
    name_en: rule.name_en || latin || '',
  };
}

export function canonicalPlaceSlug(input, extra = {}) {
  return String(resolveCanonicalPlace(input, extra).slug || canonicalPlaceSlugRule(input, extra) || '')
    .trim()
    .toLowerCase();
}

export function applyCanonicalPlaceIdentity(place) {
  if (!place || typeof place !== 'object') return place;
  const hangulName = String(place.name_ko || place.name || '').trim();
  const isPoi =
    place.poiAttraction ||
    place.kind === 'poi' ||
    place.kind === 'attraction' ||
    place.badge === '명소' ||
    (place.badge === '장소' && /[\uAC00-\uD7A3]/.test(hangulName) && !resolveCityAttractionHub(hangulName));
  if (isPoi) {
    const latin = String(place.name_en || '').trim();
    const slug = place.slug && !/[\uAC00-\uD7A3]/.test(place.slug)
      ? place.slug
      : (/[\uAC00-\uD7A3]/.test(String(place.slug || '')) ? place.slug : formatPlaceSlug(latin) || place.slug);
    return slug ? { ...place, slug } : place;
  }
  const resolved = resolveCanonicalPlace(place);
  if (!resolved?.slug) return place;
  return {
    ...place,
    slug: resolved.slug,
    canonical_slug: resolved.slug,
    name: resolved.name || place.name,
    name_en: resolved.name_en || place.name_en,
    name_ko: resolved.name_ko || place.name_ko,
    ...(resolved.country ? { country: place.country || resolved.country } : {}),
    ...(resolved.country_en ? { country_en: place.country_en || resolved.country_en } : {}),
  };
}

export { isLatinCanonicalPlaceSlug, gangwonCanonicalPin };
