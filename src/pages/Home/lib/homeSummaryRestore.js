import { readPlaceMonthlyPickKey } from './placeMonthlyReason.js';

const HOME_MONTHLY_PLACE_NAV_KEY = 'gateo:home-monthly-place-nav';

/** Home monthly cards navigate to `/place/:slug?monthly=YYYY-MM`. */
export function placeSearchOpenedMonthlyCard(search) {
  return Boolean(readPlaceMonthlyPickKey(search));
}

/** Set when a monthly-card tile navigates before `?monthly=` may be stripped. */
export function markHomeMonthlyPlaceNavigation(monthKey = '') {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const normalized = String(monthKey || '1').trim() || '1';
    sessionStorage.setItem(HOME_MONTHLY_PLACE_NAV_KEY, normalized);
  } catch {
    /* quota / private mode */
  }
}

export function peekHomeMonthlyPlaceNavigation() {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(HOME_MONTHLY_PLACE_NAV_KEY) != null;
  } catch {
    return false;
  }
}

export function readHomeMonthlyPlaceNavigationKey() {
  if (typeof sessionStorage === 'undefined') return '';
  try {
    return String(sessionStorage.getItem(HOME_MONTHLY_PLACE_NAV_KEY) || '').trim();
  } catch {
    return '';
  }
}

/** Clears the sticky monthly-place marker (browser Back handled). */
export function consumeHomeMonthlyPlaceNavigation() {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    const had = sessionStorage.getItem(HOME_MONTHLY_PLACE_NAV_KEY) != null;
    sessionStorage.removeItem(HOME_MONTHLY_PLACE_NAV_KEY);
    return had;
  } catch {
    return false;
  }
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