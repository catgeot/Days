import { FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP } from './festivalDetailBottomSectionOrder.js';

/**
 * @param {number} visibleCount
 * @param {number} totalOrdinary
 * @param {number} [step]
 */
export function nearbySightsRemainingOrdinary(visibleCount, totalOrdinary, step = FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP) {
  const total = Math.max(0, Number(totalOrdinary) || 0);
  const visible = Math.max(0, Number(visibleCount) || 0);
  const remaining = Math.max(0, total - visible);
  if (remaining === 0) return 0;
  return Math.min(step, remaining);
}

/**
 * @param {{
 *   visibleCount: number,
 *   totalOrdinary: number,
 *   nearbySightsExpanded: boolean,
 *   hasFestivalCoords: boolean,
 *   initialFetchLimit?: number,
 *   step?: number,
 * }} input
 */
export function shouldShowFestivalNearbySightsMoreButton(input) {
  const step = input.step ?? FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP;
  if (nearbySightsRemainingOrdinary(input.visibleCount, input.totalOrdinary, step) > 0) {
    return true;
  }
  if (input.nearbySightsExpanded || !input.hasFestivalCoords) return false;
  const cap = Math.max(0, Number(input.initialFetchLimit) || 0);
  return cap > 0 && input.totalOrdinary >= cap;
}

/**
 * @param {number} visibleCount
 * @param {number} totalOrdinary
 * @param {boolean} nearbySightsExpanded
 * @param {number} [step]
 */
export function nearbySightsMoreButtonRevealCount(
  visibleCount,
  totalOrdinary,
  nearbySightsExpanded,
  step = FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP,
) {
  const fromList = nearbySightsRemainingOrdinary(visibleCount, totalOrdinary, step);
  if (fromList > 0) return fromList;
  if (!nearbySightsExpanded) return step;
  return 0;
}