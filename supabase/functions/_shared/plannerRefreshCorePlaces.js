import { MONTHLY_PICKS } from '../../../src/pages/Home/data/spotTraits.js';
import { citiesData } from '../../../src/pages/Home/data/citiesData.js';
import socialPromoFestivals from '../../../src/pages/Korea/data/socialPromoFestivals.json' with { type: 'json' };

/** 소셜 홍보 축제 → 호스트 여행지. 운영 목록이 바뀌면 여기만 맞춘다. */
export const PLANNER_REFRESH_PROMO_SLUGS = ['hwacheon', 'busan'];

/** 추천 축제 지역(현재 소셜 홍보와 같은 호스트). */
export const PLANNER_REFRESH_FESTIVAL_REGION_SLUGS = ['hwacheon', 'busan'];

export const PLANNER_REFRESH_INCOMPLETE_PLACE_IDS = [
  'yanggu',
  'rocky-mountains',
  'kings-canyon',
  'sahara-desert',
];

export const PLANNER_REFRESH_EMPTY_PLACE_IDS = ['bogota', 'almaty', 'tashkent'];

function normSlug(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function addSlug(set, value) {
  const slug = normSlug(value);
  if (slug) set.add(slug);
}

export function listMonthlyPickSlugs(monthlyPicks = MONTHLY_PICKS) {
  const out = new Set();
  for (const entries of Object.values(monthlyPicks || {})) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) addSlug(out, entry?.slug);
  }
  return [...out];
}

export function listSiteRecommendedSlugs(cities = citiesData) {
  const out = new Set();
  for (const city of cities || []) {
    if (!city || city.country === '바다' || city.country_en === 'Ocean') continue;
    addSlug(out, city.slug);
  }
  return [...out];
}

export function listPromoSlugsFromSocialFestivals(rows = socialPromoFestivals) {
  const out = new Set(PLANNER_REFRESH_PROMO_SLUGS.map(normSlug));
  for (const row of rows || []) {
    const note = String(row?.note ?? '');
    if (note.includes('화천')) addSlug(out, 'hwacheon');
    if (note.includes('해운대') || note.includes('부산')) addSlug(out, 'busan');
  }
  return [...out];
}

/**
 * @param {{ topViewedPlaceIds?: string[], extraCorePlaceIds?: string[] }} [input]
 * @returns {{ slugs: string[], sources: Record<string, string[]> }}
 */
export function buildPlannerRefreshCorePlaceSet(input = {}) {
  const sources = {
    monthly: listMonthlyPickSlugs(),
    promo: listPromoSlugsFromSocialFestivals(),
    festivalRegions: [...PLANNER_REFRESH_FESTIVAL_REGION_SLUGS],
    siteRecommended: listSiteRecommendedSlugs(),
    topViewed: (input.topViewedPlaceIds || []).map(normSlug).filter(Boolean).slice(0, 50),
    extra: (input.extraCorePlaceIds || []).map(normSlug).filter(Boolean),
  };
  const slugs = new Set();
  for (const list of Object.values(sources)) {
    for (const slug of list) addSlug(slugs, slug);
  }
  return { slugs: [...slugs], sources };
}
