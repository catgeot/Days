import { ANNIVERSARY_EDITORIAL_SLUG_BY_DATE_TITLE } from '../data/anniversaryEditorialSlugMap.js';
import { fetchPublishedEditorialIndex } from '../../../edge/editorialSupabase.js';

/**
 * @param {{ date?: string, title?: string }} item
 */
export function anniversaryEditorialMapKey(item) {
  return `${item?.date || ''}|${item?.title || ''}`;
}

/**
 * Explicit editorial slug for this anniversary (not gated on publish state).
 * @param {{ date?: string, title?: string }} item
 */
export function mappedEditorialBlogSlug(item) {
  return ANNIVERSARY_EDITORIAL_SLUG_BY_DATE_TITLE.get(anniversaryEditorialMapKey(item)) ?? null;
}

/**
 * @param {{ date?: string, title?: string }} item
 * @param {Set<string>} publishedSlugSet
 */
export function resolveAnniversaryBlogSlug(item, publishedSlugSet) {
  const candidate = mappedEditorialBlogSlug(item);
  if (!candidate || !publishedSlugSet?.has(candidate)) return null;
  return candidate;
}

/** @returns {Promise<Set<string>>} */
export async function fetchPublishedEditorialSlugSet(options) {
  const rows = await fetchPublishedEditorialIndex(options);
  return new Set(rows.map((row) => String(row?.slug || '').trim()).filter(Boolean));
}