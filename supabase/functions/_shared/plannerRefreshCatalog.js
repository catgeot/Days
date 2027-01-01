import cityAttractionHubs from '../../../src/pages/Home/data/cityAttractionHubs.json' with { type: 'json' };
import {
  listPromoSlugsFromSocialFestivals,
  PLANNER_REFRESH_FESTIVAL_REGION_SLUGS,
} from './plannerRefreshCorePlaces.js';

function normSlug(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

/** /place/:slug route hydrate — hubId exact lookup (화천·부산 등 코어 홍보 hub) */
const hubByHubId = new Map(
  (Array.isArray(cityAttractionHubs) ? cityAttractionHubs : [])
    .map((hub) => [normSlug(hub.hubId), hub])
    .filter(([id]) => id),
);

export function listPlannerRefreshPromoFestivalSlugSet() {
  const out = new Set();
  for (const slug of listPromoSlugsFromSocialFestivals()) {
    const id = normSlug(slug);
    if (id) out.add(id);
  }
  for (const slug of PLANNER_REFRESH_FESTIVAL_REGION_SLUGS) {
    const id = normSlug(slug);
    if (id) out.add(id);
  }
  return out;
}

/** `hubToPlacePin` + `buildPlannerToolkitInvokeBody`와 같은 필드 출처. */
export function hubRecordToPlannerRefreshCatalogMeta(hub) {
  if (!hub || typeof hub !== 'object') return null;
  const slug = normSlug(hub.hubId);
  if (!slug) return null;
  return {
    slug,
    name: hub.name,
    name_en: hub.name_en || hub.name,
    country: hub.country || 'Explore',
    country_en: hub.country_en || 'Explore',
    lat: hub.lat,
    lng: hub.lng,
  };
}

export function resolvePlannerRefreshHubCatalogMeta(slug) {
  return hubRecordToPlannerRefreshCatalogMeta(hubByHubId.get(normSlug(slug)) || null);
}

/**
 * workflow_dispatch explicit slugs 전용 — 코어 홍보·축제 hub를 route hydrate와 같은 hub SSOT로 카탈로그에 합침.
 */
export function augmentPlannerRefreshCatalogForExplicitSlugs(baseCatalog, requestedSlugs = []) {
  const promoFestival = listPlannerRefreshPromoFestivalSlugSet();
  const out = baseCatalog instanceof Map ? new Map(baseCatalog) : new Map(baseCatalog);
  for (const raw of requestedSlugs) {
    const slug = normSlug(raw);
    if (!slug || out.has(slug) || !promoFestival.has(slug)) continue;
    const meta = resolvePlannerRefreshHubCatalogMeta(slug);
    if (meta) out.set(slug, meta);
  }
  return out;
}