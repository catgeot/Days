/** Gap between the fixed header/tab row and the overview card or an opened topic title. */
export const PLACE_STICKY_GAP_PX = 8;

function visibleBottom(el) {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  if (rect.width < 1 || rect.height < 1 || style.display === 'none' || style.visibility === 'hidden') return 0;
  return rect.bottom;
}

function tallestVisibleBottom(selector) {
  let best = 0;
  document.querySelectorAll(selector).forEach((el) => {
    best = Math.max(best, visibleBottom(el));
  });
  return best;
}

/** Bottom of the fixed place header, including the tab row when it is on screen. */
export function measurePlaceStickyHeaderBottom() {
  if (typeof document === 'undefined') return 0;
  return Math.max(
    tallestVisibleBottom('[data-place-sticky-header]'),
    tallestVisibleBottom('[data-place-header-secondary-tabs]'),
    tallestVisibleBottom('[data-place-chrome-hit]'),
    0,
  );
}

export function placeStickyClearanceTop() {
  return measurePlaceStickyHeaderBottom() + PLACE_STICKY_GAP_PX;
}
