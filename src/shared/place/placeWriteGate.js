import { formatPlaceSlug } from './formatPlaceSlug.js';
import {
  canApplyKoreaCanonicalAlias,
  resolveCanonicalPlace,
  stripLatinAdminSuffix,
} from './resolveCanonicalPlace.js';

const EPHEMERAL_PREFIX_RE = /^(?:search|loc|label|city)-/i;
const GEO_NULL_ISLAND_RE = /^geo-0+(?:\.0+)?-0+(?:\.0+)?$/i;
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f]/;
const LATIN_UPPER_RE = /[A-Z]/;
const SPACE_RE = /\s/;
const HANGUL_RE = /[\uAC00-\uD7A3]/;
const MAGAZINE_EN_RE = /@en$/i;
const COORD_TAIL_RE = /(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/;
const INTRO_KEY_MAX = 120;

export function splitPlaceWriteLocaleKey(raw) {
  const value = String(raw ?? '').trim();
  if (MAGAZINE_EN_RE.test(value)) {
    return {
      base: value.replace(MAGAZINE_EN_RE, '').trim(),
      suffix: '@en',
    };
  }
  return { base: value, suffix: '' };
}

function coordTailLngAbs(key) {
  const match = String(key ?? '').match(COORD_TAIL_RE);
  if (!match) return null;
  const lng = Number(match[2]);
  return Number.isFinite(lng) ? Math.abs(lng) : null;
}

/** After canonicalization: empty, synthetic pins, null-island, |lng|>180, spaces, uppercase, controls. */
export function isIrregularPlaceWriteKey(key) {
  const value = String(key ?? '').trim();
  if (!value) return true;
  if (CONTROL_RE.test(value) || SPACE_RE.test(value) || LATIN_UPPER_RE.test(value)) return true;
  if (EPHEMERAL_PREFIX_RE.test(value) || GEO_NULL_ISLAND_RE.test(value)) return true;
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

/**
 * Rule canonical slug for DB writes. Catalog/hub matching stays in the caller.
 * `@en` magazine/intro suffix is preserved on `key`.
 */
export function canonicalizePlaceWriteKey(raw, ctx = {}, opts = {}) {
  const { base, suffix } = splitPlaceWriteLocaleKey(raw);
  if (!base) {
    return { key: '', slug: '', suffix, irregular: true };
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
  const key = String(raw ?? '').trim();
  if (!key || key.length > INTRO_KEY_MAX || CONTROL_RE.test(key)) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  const { base } = splitPlaceWriteLocaleKey(key);
  if (!base || EPHEMERAL_PREFIX_RE.test(base) || GEO_NULL_ISLAND_RE.test(base)) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  const lngAbs = coordTailLngAbs(base);
  if (lngAbs != null && lngAbs > 180) {
    return { ok: false, key, reason: 'irregular_place_chat_intro_key', status: 400 };
  }
  return { ok: true, key };
}

export function gateSavedTripPlaceFields(trip) {
  const destination = String(trip?.destination ?? '').trim();
  const slug = String(trip?.curation_data?.slug ?? trip?.slug ?? '').trim();
  // curation placeId may still be a #1144 search-/loc- pin until Phase 2-3.
  for (const value of [destination, slug]) {
    if (!value) continue;
    if (CONTROL_RE.test(value) || EPHEMERAL_PREFIX_RE.test(value) || GEO_NULL_ISLAND_RE.test(value)) {
      return { ok: false, reason: 'irregular_saved_trip_place_key', status: 400 };
    }
    const lngAbs = coordTailLngAbs(value);
    if (lngAbs != null && lngAbs > 180) {
      return { ok: false, reason: 'irregular_saved_trip_place_key', status: 400 };
    }
  }
  return { ok: true };
}
