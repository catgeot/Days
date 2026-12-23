import { formatPlaceSlug } from './formatPlaceSlug.js';
import {
  canApplyKoreaCanonicalAlias,
  resolveCanonicalPlace,
  stripLatinAdminSuffix,
} from './resolveCanonicalPlace.js';

const EPHEMERAL_PREFIX_RE = /^(?:search|loc|label)-/i;
const CITY_COORD_RE = /^city--?\d+(?:\.\d+)?--?\d+(?:\.\d+)?$/i;
const GEO_COORD_RE = /^geo-(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/i;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;
const LATIN_UPPER_RE = /[A-Z]/;
const SPACE_RE = /\s/;
const HANGUL_RE = /[\uAC00-\uD7A3]/;
const MAGAZINE_EN_RE = /@en$/i;
const COORD_TAIL_RE = /(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/;
const INTRO_KEY_MAX = 120;
const GEO_NULL_EPS = 0.000001;

export function isNonStringPlaceWriteInput(raw) {
  return raw != null && typeof raw === 'object';
}

export function hasPlaceWriteControlChars(raw) {
  if (raw == null || typeof raw === 'object') return false;
  return CONTROL_RE.test(String(raw));
}

export function splitPlaceWriteLocaleKey(raw) {
  if (isNonStringPlaceWriteInput(raw)) {
    return { base: '', suffix: '' };
  }
  const value = String(raw ?? '').trim();
  if (MAGAZINE_EN_RE.test(value)) {
    return {
      base: value.replace(MAGAZINE_EN_RE, '').trim(),
      suffix: '@en',
    };
  }
  return { base: value, suffix: '' };
}

function parseGeoCoordKey(key) {
  const match = String(key ?? '').trim().match(GEO_COORD_RE);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function isGeoCoordWriteKey(key) {
  return parseGeoCoordKey(key) != null;
}

function isInvalidGeoCoord(lat, lng) {
  return Math.abs(lat) > 90
    || Math.abs(lng) > 180
    || (Math.abs(lat) < GEO_NULL_EPS && Math.abs(lng) < GEO_NULL_EPS);
}

function coordTailLngAbs(key) {
  const match = String(key ?? '').match(COORD_TAIL_RE);
  if (!match) return null;
  const lng = Number(match[2]);
  return Number.isFinite(lng) ? Math.abs(lng) : null;
}

function isSyntheticCoordPrefixKey(value) {
  return EPHEMERAL_PREFIX_RE.test(value) || CITY_COORD_RE.test(value);
}

/** After canonicalization: empty, synthetic pins, invalid geo, |lng|>180, spaces, uppercase, controls. */
export function isIrregularPlaceWriteKey(key) {
  if (isNonStringPlaceWriteInput(key)) return true;
  if (hasPlaceWriteControlChars(key)) return true;
  const value = String(key ?? '').trim();
  if (!value) return true;
  if (SPACE_RE.test(value) || LATIN_UPPER_RE.test(value)) return true;
  if (isSyntheticCoordPrefixKey(value)) return true;
  const geo = parseGeoCoordKey(value);
  if (geo) return isInvalidGeoCoord(geo.lat, geo.lng);
  const lngAbs = coordTailLngAbs(value);
  if (lngAbs != null && lngAbs > 180) return true;
  return false;
}

function representativeOrKnown(slug, ctx, isKnownCanonicalSlug) {
  const resolved = resolveCanonicalPlace(slug, ctx);
  if (resolved?.source === 'representative' && resolved.slug) return resolved.slug;
  if (typeof isKnownCanonicalSlug === 'function' && isKnownCanonicalSlug(slug)) return slug;
  return '';
}

function rejectedCanon(suffix = '') {
  return { key: '', slug: '', suffix, irregular: true };
}

/**
 * Rule canonical slug for DB writes. Catalog/hub matching stays in the caller.
 * `@en` magazine/intro suffix is preserved on `key`.
 */
export function canonicalizePlaceWriteKey(raw, ctx = {}, opts = {}) {
  if (isNonStringPlaceWriteInput(raw) || hasPlaceWriteControlChars(raw)) {
    return rejectedCanon();
  }

  const { base, suffix } = splitPlaceWriteLocaleKey(raw);
  if (!base) {
    return { key: '', slug: '', suffix, irregular: true };
  }

  const geo = parseGeoCoordKey(base);
  if (geo) {
    const slug = base.toLowerCase();
    const key = suffix ? `${slug}${suffix}` : slug;
    return {
      key,
      slug,
      suffix,
      irregular: isInvalidGeoCoord(geo.lat, geo.lng),
    };
  }

  const aliasCanonical = String(opts.aliasCanonical ?? '').trim();
  const working = aliasCanonical || base;
  const resolved = resolveCanonicalPlace(working, ctx);
  let slug = String(resolved.slug || '').trim().toLowerCase();

  if (!slug) {
    if (HANGUL_RE.test(working)) slug = working;
    else slug = formatPlaceSlug(working) || working.trim().toLowerCase();
  }

  if (canApplyKoreaCanonicalAlias(ctx)) {
    const stripped = stripLatinAdminSuffix(slug);
    if (stripped && stripped !== slug) {
      const known = representativeOrKnown(stripped, ctx, opts.isKnownCanonicalSlug);
      if (known) slug = known;
    }
  }

  const again = resolveCanonicalPlace(slug, ctx);
  if (again?.slug) slug = String(again.slug).trim().toLowerCase() || slug;

  const key = suffix ? `${slug}${suffix}` : slug;
  return {
    key,
    slug,
    suffix,
    irregular: isIrregularPlaceWriteKey(slug),
  };
}

export function gatePlaceWriteKey(raw, ctx = {}, opts = {}) {
  const canon = canonicalizePlaceWriteKey(raw, ctx, opts);
  if (!canon.slug || canon.irregular) {
    return {
      ok: false,
      key: canon.key,
      slug: canon.slug,
      suffix: canon.suffix,
      reason: 'irregular_place_write_key',
      status: 400,
    };
  }
  return {
    ok: true,
    key: canon.key,
    slug: canon.slug,
    suffix: canon.suffix,
  };
}

/** Display-name intro keys stay as-is; only synthetic/control keys are refused. */
export function gatePlaceChatIntroWriteKey(raw) {
  if (isNonStringPlaceWriteInput(raw) || hasPlaceWriteControlChars(raw)) {
    return { ok: false, key: '', reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  const key = String(raw ?? '').trim();
  if (!key || key.length > INTRO_KEY_MAX || CONTROL_RE.test(key)) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  const { base } = splitPlaceWriteLocaleKey(key);
  if (!base || isSyntheticCoordPrefixKey(base)) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  const geo = parseGeoCoordKey(base);
  if (geo && isInvalidGeoCoord(geo.lat, geo.lng)) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  const lngAbs = coordTailLngAbs(base);
  if (lngAbs != null && lngAbs > 180) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  return { ok: true, key };
}

export function gateSavedTripPlaceFields(trip) {
  const destinationRaw = trip?.destination;
  const slugRaw = trip?.curation_data?.slug ?? trip?.slug;
  if (hasPlaceWriteControlChars(destinationRaw) || hasPlaceWriteControlChars(slugRaw)) {
    return { ok: false, reason: 'irregular_saved_trip_place_key', status: 400 };
  }
  const destination = String(destinationRaw ?? '').trim();
  const slug = String(slugRaw ?? '').trim();
  // curation placeId may still be a #1144 search-/loc- pin until Phase 2-3.
  for (const value of [destination, slug]) {
    if (!value) continue;
    if (CONTROL_RE.test(value) || isSyntheticCoordPrefixKey(value)) {
      return { ok: false, reason: 'irregular_saved_trip_place_key', status: 400 };
    }
    const geo = parseGeoCoordKey(value);
    if (geo && isInvalidGeoCoord(geo.lat, geo.lng)) {
      return { ok: false, reason: 'irregular_saved_trip_place_key', status: 400 };
    }
    const lngAbs = coordTailLngAbs(value);
    if (lngAbs != null && lngAbs > 180) {
      return { ok: false, reason: 'irregular_saved_trip_place_key', status: 400 };
    }
  }
  return { ok: true };
}
