import { nearbySightStableKey } from './festivalNearbySights.js';

/**
 * Collapsed UI hides ordinary (distance-sorted rest) rows after N; bundle rows stay visible.
 * @param {object[]} restSpots
 * @param {number} maxVisible
 */
export function hiddenOrdinaryNearbySightKeys(restSpots, maxVisible) {
  const cap = Math.max(0, Number(maxVisible) || 0);
  const total = (restSpots || []).filter(Boolean).length;
  if (cap >= total) return new Set();
  const hidden = new Set();
  let shown = 0;
  for (const spot of restSpots || []) {
    const key = nearbySightStableKey(spot);
    if (!key) continue;
    if (shown >= cap) hidden.add(key);
    else shown += 1;
  }
  return hidden;
}

/** @param {object[]} restSpots */
export function ordinaryNearbySightCount(restSpots) {
  return (restSpots || []).filter(Boolean).length;
}