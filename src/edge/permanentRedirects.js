import {
  EXPLORE_SEO_CONTINENTS,
  isExploreSeoContinent,
} from '../pages/Home/lib/exploreCategorySeo.js';

/** Sitemap explore themes that render as the continent paradise page. */
const RETIRED_EXPLORE_CATEGORIES = ['adventure', 'culture', 'nature', 'urban'];
const RETIRED_EXPLORE_CATEGORY_SET = new Set(RETIRED_EXPLORE_CATEGORIES);

function normalizeRedirectPath(pathname) {
  const raw = String(pathname || '').trim();
  if (!raw) return '/';
  const pathOnly = raw.split('?')[0].split('#')[0];
  if (pathOnly === '/') return '/';
  return pathOnly.replace(/\/+$/, '') || '/';
}

/**
 * Permanent targets for URLs that only client-redirect today.
 * @returns {string | null} pathname, query preserved by the caller
 */
export function resolvePermanentRedirectPath(pathname) {
  const path = normalizeRedirectPath(pathname);
  if (path === '/korea/theme') return '/korea/theme/scenic';

  const match = path.match(/^\/explore\/([^/]+)\/([^/]+)$/);
  if (!match) return null;
  const [, continent, category] = match;
  if (!isExploreSeoContinent(continent) || !RETIRED_EXPLORE_CATEGORY_SET.has(category)) return null;
  return `/explore/${continent}/paradise`;
}

export function listPermanentRedirectRules() {
  const rules = [];
  for (const continent of EXPLORE_SEO_CONTINENTS) {
    for (const category of RETIRED_EXPLORE_CATEGORIES) {
      rules.push({
        from: `/explore/${continent}/${category}`,
        to: `/explore/${continent}/paradise`,
      });
    }
  }
  rules.push({ from: '/korea/theme', to: '/korea/theme/scenic' });
  return rules;
}
