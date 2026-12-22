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

const TOUR_SLUG_RE = /^tour-\d{1,32}$/;
const COORD_SLUG_PREFIX_RE = /^(?:city|loc|search|label)-/;
const COORD_SLUG_TAIL_RE = /-(-?\d+\.?\d*)-(-?\d+\.?\d*)$/;
const HANGUL_RE = /[\uAC00-\uD7A3]/;

const toUrlSlug = (nameEn) => {
  if (!nameEn) return '';
  return String(nameEn)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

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

  const exactSpot = TRAVEL_SPOTS.find(
    (s) =>
      s.slug === normalized ||
      String(s.id) === decoded ||
      toUrlSlug(s.name_en || s.name) === normalized,
  );
  if (exactSpot) return true;
  if (resolveHubPlaceFromSlug(normalized)) return true;
  if (resolveSettlementPlaceFromSlug(normalized)) return true;
  if (
    (citiesData || []).some(
      (c) => c.slug === normalized || toUrlSlug(c.name_en || c.name) === normalized,
    )
  ) {
    return true;
  }
  if (resolveExploreAliasPlaceFromSlug(normalized)) return true;
  if (resolveTravelSpotFromPlaceId(buildSpotLookup(TRAVEL_SPOTS), TRAVEL_SPOTS, normalized)?.spot) {
    return true;
  }
  if (resolveLegacyMishealPlace(normalized)) return true;
  return false;
}
