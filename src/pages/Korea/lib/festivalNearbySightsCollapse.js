import { nearbySightStableKey } from './festivalNearbySights.js';

/**
 * Collapsed UI hides ordinary (distance-sorted rest) rows after N; bundle rows stay visible.
 * @param {object[]} restSpots
 * @param {number} maxVisible
 * @param {boolean} uiExpanded
 */
export function hiddenOrdinaryNearbySightKeys(restSpots, maxVisible, uiExpanded) {
  if (uiExpanded) return new Set();
  const hidden = new Set();
  let shown = 0;
  for (const spot of restSpots || []) {
    const key = nearbySightStableKey(spot);
    if (!key) continue;
    if (shown >= maxVisible) hidden.add(key);
    else shown += 1;
  }
  return hidden;
}

/** @param {object[]} restSpots */
export function ordinaryNearbySightCount(restSpots) {
  return (restSpots || []).filter(Boolean).length;
}