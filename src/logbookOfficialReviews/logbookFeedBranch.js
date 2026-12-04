/** Public LogBook list branch. Unset shows both kinds; `review` | `travelogue` is shareable. */

export const LOGBOOK_FEED_TYPE_QUERY = 'type';

export const LOGBOOK_FEED_TYPE = Object.freeze({
  REVIEW: 'review',
  TRAVELOGUE: 'travelogue',
});

const FEED_TYPES = new Set(Object.values(LOGBOOK_FEED_TYPE));

function toUrlSearchParams(search) {
  return search instanceof URLSearchParams
    ? search
    : new URLSearchParams(String(search ?? '').replace(/^\?/, ''));
}

/** @param {URLSearchParams | string | null | undefined} search @returns {''|'review'|'travelogue'} */
export function parseLogbookFeedType(search) {
  const raw = String(toUrlSearchParams(search).get(LOGBOOK_FEED_TYPE_QUERY) || '')
    .trim()
    .toLowerCase();
  return FEED_TYPES.has(raw) ? raw : '';
}

/**
 * @param {URLSearchParams} params
 * @param {string} type `review`, `travelogue`, or empty to clear
 */
export function applyLogbookFeedTypeToSearchParams(params, type) {
  const next = new URLSearchParams(params);
  const raw = String(type || '').trim().toLowerCase();
  if (FEED_TYPES.has(raw)) next.set(LOGBOOK_FEED_TYPE_QUERY, raw);
  else next.delete(LOGBOOK_FEED_TYPE_QUERY);
  return next;
}
