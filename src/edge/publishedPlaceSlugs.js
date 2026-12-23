import { PUBLISHED_PLACE_SLUG_LIST } from './publishedPlaceSlugs.generated.js';

const PUBLISHED = new Set(PUBLISHED_PLACE_SLUG_LIST);

// Runtime places the static catalogs cannot prove absent: TourAPI ids, place_stats hangul, coord pins.
const TOUR_SLUG_RE = /^tour-\d{1,32}$/;
const COORD_SLUG_PREFIX_RE = /^(?:city|loc|search|label)-/;
const COORD_SLUG_TAIL_RE = /-(-?\d+\.?\d*)-(-?\d+\.?\d*)$/;
const HANGUL_RE = /[\uAC00-\uD7A3]/;

function normalizeSlug(slug) {
  return String(slug ?? '').trim().toLowerCase();
}

/** Percent-encoded path segments must decode before hangul/coord checks. Malformed % → not confirmed missing. */
function slugForMissingCheck(slug) {
  try {
    return decodeURIComponent(String(slug ?? ''));
  } catch {
    return null;
  }
}

export function isPublishedPlaceSlug(slug) {
  const normalized = normalizeSlug(slug);
  if (normalized === 'gangwon') return true;
  return Boolean(normalized) && PUBLISHED.has(normalized);
}

/**
 * True only when no published catalog and no runtime resolver can own this slug.
 * Unknown tour/hangul/coord slugs stay false: a hard 404 there drops real pages.
 */
export function isConfirmedMissingPlaceSlug(slug) {
  const decoded = slugForMissingCheck(slug);
  if (decoded === null) return false;
  const normalized = normalizeSlug(decoded);
  if (!normalized) return true;
  if (PUBLISHED.has(normalized)) return false;
  if (TOUR_SLUG_RE.test(normalized)) return false;
  if (HANGUL_RE.test(normalized)) return false;
  if (COORD_SLUG_PREFIX_RE.test(normalized) && COORD_SLUG_TAIL_RE.test(normalized)) return false;
  return true;
}
