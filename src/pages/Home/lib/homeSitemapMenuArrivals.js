import { REVIEW_HUB_HREF } from '../../../logbookOfficialReviews/logbookReviewHubArrival.js';

/** Home sitemap menu — stable hash anchors (design unchanged; ids only). */
export const GATEO_SITEMAP_ANCHOR = Object.freeze({
  EXPLORE_SEARCH: 'gateo-sitemap-explore-search',
  EXPLORE_MONTHLY: 'gateo-sitemap-explore-monthly',
  EXPLORE_THEMES: 'gateo-sitemap-explore-themes',
  KOREA_FESTIVALS: 'gateo-sitemap-korea-festivals',
  KOREA_SCENIC: 'gateo-sitemap-korea-scenic',
  WORLD_EVENTS: 'gateo-sitemap-world-events',
  LOGBOOK_TRAVELOGUES: 'gateo-sitemap-logbook-travelogues',
  LOGBOOK_CURATION: 'gateo-sitemap-logbook-curation',
  LOGBOOK_CALENDAR: 'gateo-sitemap-logbook-calendar',
});

const ITEM_HREF = Object.freeze({
  explore_search: `/explore#${GATEO_SITEMAP_ANCHOR.EXPLORE_SEARCH}`,
  monthly_picks: `/explore#${GATEO_SITEMAP_ANCHOR.EXPLORE_MONTHLY}`,
  theme_picks: `/explore#${GATEO_SITEMAP_ANCHOR.EXPLORE_THEMES}`,
  korea_festivals: `/korea#${GATEO_SITEMAP_ANCHOR.KOREA_FESTIVALS}`,
  world_events: `/world-events#${GATEO_SITEMAP_ANCHOR.WORLD_EVENTS}`,
  korea_scenic: '/korea/theme/scenic#korea-scenic-curated-heading',
  travel_courses: '/korea/theme/courses#korea-courses-heading',
  review_hub: REVIEW_HUB_HREF,
  travelogues: `/blog?type=travelogue#${GATEO_SITEMAP_ANCHOR.LOGBOOK_TRAVELOGUES}`,
  how_reviews_made: '/blog/how-reviews-are-made',
  write_entry: '/blog/write',
  calendar: `/blog#${GATEO_SITEMAP_ANCHOR.LOGBOOK_CALENDAR}`,
  social_places: '/social',
  sign_in: '/auth/login',
  sign_up: '/auth/signup',
  my_travel_log: '/blog?tab=mine',
  curation: '/blog/curation',
});

/**
 * @param {string} itemKey
 * @returns {string | undefined}
 */
export function homeSitemapMenuHrefForItemKey(itemKey) {
  return ITEM_HREF[itemKey];
}

/**
 * Unique destination fingerprint for health tests (navigate rows only).
 * @param {import('./homeSitemapMenu.js').HomeSitemapMenuItem} item
 * @returns {string}
 */
export function homeSitemapMenuDestinationKey(item) {
  if (item.action === 'mooni') return 'action:mooni';
  if (item.action === 'logout') return 'action:logout';
  if (item.action === 'logoPanel') return `action:logoPanel:${item.logoFocus || ''}`;
  if (item.action === 'external') {
    const href = String(item.href || '').trim();
    return href ? `external:${href}` : `external:${item.itemKey}:missing`;
  }
  if (item.action === 'navigate') {
    const href = String(item.to || '').trim();
    if (!href) return `navigate:${item.itemKey}:missing`;
    try {
      const url = new URL(href, 'https://www.gateo.kr');
      const path = url.pathname.replace(/\/$/, '') || '/';
      const search = url.search
        ? `?${new URLSearchParams(url.searchParams).toString()}`
        : '';
      const hash = url.hash || '';
      return `${path}${search}${hash}`;
    } catch {
      return `navigate:${href}`;
    }
  }
  return `unknown:${item.itemKey}`;
}

/** @param {string} hash — with or without leading # */
export function normalizeGateoSitemapHash(hash) {
  return String(hash ?? '').replace(/^#/, '').trim();
}