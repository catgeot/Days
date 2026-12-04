import { filterPublicLogbookFeedRows } from './logbookPublicFeed.js';
import { listLogbookPlaceChips, reportMatchesLogbookPlace } from './logbookReadingMeta.js';

/**
 * Public travelogue rows the card list renders before search.
 * Header, branch chip, place chips, and cards share this list.
 * Editorial drafts stay out. published_at is not a second gate.
 */
export function buildLogbookTravelogueFeed(rows) {
  const list = filterPublicLogbookFeedRows(rows);
  const placeChips = listLogbookPlaceChips(list);
  const placeChipSum = placeChips.reduce((sum, chip) => sum + chip.count, 0);
  return {
    rows: list,
    count: list.length,
    placeChips,
    placeChipSum,
  };
}

export function travelogueRowsForPlace(feedRows, locationFilter) {
  const list = Array.isArray(feedRows) ? feedRows : [];
  return list.filter((row) => reportMatchesLogbookPlace(row, locationFilter));
}

/** Right-edge fade only while a nowrap row still hides chips. */
export function shouldShowLogbookChipRowFade({
  scrollWidth = 0,
  clientWidth = 0,
  scrollLeft = 0,
  flexWrap = 'nowrap',
} = {}) {
  if (flexWrap === 'wrap') return false;
  const overflow = scrollWidth > clientWidth + 8;
  const atEnd = scrollLeft + clientWidth >= scrollWidth - 8;
  return overflow && !atEnd;
}
