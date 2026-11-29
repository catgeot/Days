import { readPlaceMonthlyPickKey } from './placeMonthlyReason.js';

/** Home monthly cards navigate to `/place/:slug?monthly=YYYY-MM`. */
export function placeSearchOpenedMonthlyCard(search) {
  return Boolean(readPlaceMonthlyPickKey(search));
}

/**
 * Browser Back from a place the summary itself opened restores that summary.
 * A place opened from the monthly card must not: the card visit already
 * selected the pin via addScoutPin, and restoring it again mounts the summary
 * and unmounts the monthly cards.
 * In-app close and explore-search return keep their existing skip.
 */
export function shouldRestoreHomeSummaryAfterPlaceBack({
  fromMonthlyCard = false,
  fromSearch = false,
  skipSummary = false,
} = {}) {
  if (fromSearch || skipSummary || fromMonthlyCard) return false;
  return true;
}
