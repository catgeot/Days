import { TRAVEL_SPOTS } from '../data/travelSpots.js';
import { citiesData } from '../data/citiesData.js';
import { resolveHubPlaceFromSlug } from './cityAttractionHubs.js';
import { resolveSettlementPlaceFromSlug } from './mapboxSettlementPlaces.js';
import { resolveExploreAliasPlaceFromSlug } from './koreaPlaceMatchDictionary.js';
import { resolveLegacyMishealPlace } from './legacyMishealPlaceSlugs.js';
import {
  buildSpotLookup,
  resolveTravelSpotFromPlaceId,
} from '../../../utils/travelSpotResolve.js';
import { formatPlaceSlug } from '../../../shared/place/formatPlaceSlug.js';
import {
  canonicalPlaceSlug,
  isLatinCanonicalPlaceSlug,
} from '../../../shared/place/resolveCanonicalPlace.js';
import { resolveCanonicalPlace } from './resolveCanonicalPlace.js';

const TOUR_SLUG_RE = /^tour-\d{1,32}$/;
const COORD_SLUG_PREFIX_RE = /^(?:city|loc|search|label)-/;
const COORD_SLUG_TAIL_RE = /-(-?\d+\.?\d*)-(-?\d+\.?\d*)$/;
const HANGUL_RE = /[\uAC00-\uD7A3]/;

const toUrlSlug = (nameEn) => formatPlaceSlug(nameEn);

function decodeSlug(slug) {
  try {
    return decodeURIComponent(String(slug ?? ''));
  } catch {
    return null;
  }
}

/**
 * Full reload of `/place/:slug` can recover this pin without session cache.
 * Mirrors edge runtime patterns plus the catalogs `resolvePlaceTargetFromSlug` uses.
 */
export function isReloadSafePlaceSlug(slug) {
  const decoded = decodeSlug(slug);
  if (decoded === null) return true;
  const normalized = decoded.trim().toLowerCase();
  if (!normalized) return false;
  if (TOUR_SLUG_RE.test(normalized)) return true;
  if (HANGUL_RE.test(normalized)) return true;
  if (COORD_SLUG_PREFIX_RE.test(normalized) && COORD_SLUG_TAIL_RE.test(normalized)) {
    return true;
  }

  const canon = canonicalPlaceSlug(normalized) || normalized;
  if (resolveCanonicalPlace(canon)?.slug === 'gangwon' && canon === 'gangwon') return true;

  const exactSpot = TRAVEL_SPOTS.find(
    (s) =>
      s.slug === canon ||
      s.slug === normalized ||
      String(s.id) === decoded ||
      toUrlSlug(s.name_en || s.name) === canon ||
      toUrlSlug(s.name_en || s.name) === normalized,
  );
  if (exactSpot) return true;
  if (resolveHubPlaceFromSlug(canon) || resolveHubPlaceFromSlug(normalized)) return true;
  if (resolveSettlementPlaceFromSlug(canon) || resolveSettlementPlaceFromSlug(normalized)) return true;
  if (
    (citiesData || []).some(
      (c) =>
        c.slug === canon ||
        c.slug === normalized ||
        toUrlSlug(c.name_en || c.name) === canon ||
        toUrlSlug(c.name_en || c.name) === normalized,
    )
  ) {
    return true;
  }
  if (resolveExploreAliasPlaceFromSlug(canon) || resolveExploreAliasPlaceFromSlug(normalized)) {
    return true;
  }
  if (
    resolveTravelSpotFromPlaceId(buildSpotLookup(TRAVEL_SPOTS), TRAVEL_SPOTS, canon)?.spot ||
    resolveTravelSpotFromPlaceId(buildSpotLookup(TRAVEL_SPOTS), TRAVEL_SPOTS, normalized)?.spot
  ) {
    return true;
  }
  if (resolveLegacyMishealPlace(canon) || resolveLegacyMishealPlace(normalized)) return true;
  // Unregistered overseas cities keep a latin canonical URL; Edge/place_stats recover on reload.
  if (isLatinCanonicalPlaceSlug(canon)) return true;
  return false;
}
