/** @typedef {'GALLERY'|'REVIEWS'|'VIDEO'|'WIKI'|'PLANNER'|'WORLD_EVENTS'|string} PlaceMediaMode */

export const FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX = 48;

const PLACE_SCROLL_BY_MODE = {
  GALLERY: '[data-place-gallery-scroll]',
  REVIEWS: '[data-place-reviews-scroll-root]',
  WIKI: '[data-place-wiki-scroll-root]',
  VIDEO: '[data-place-video-scroll-root]',
  WORLD_EVENTS: '[data-place-world-events-scroll-root]',
};

const MOBILE_CHROME_BY_MODE = {
  REVIEWS: '[data-place-reviews-scroll-chrome]',
  WIKI: '[data-place-wiki-scroll-chrome]',
  VIDEO: '[data-place-video-scroll-chrome]',
  WORLD_EVENTS: '[data-place-world-events-scroll-chrome]',
};

/** @param {PlaceMediaMode} mediaMode */
export function activeFloatingToolbarMediaMode(pageType, mediaMode) {
  return pageType === 'planner' ? 'PLANNER' : mediaMode;
}

/**
 * @param {'place'|'planner'} pageType
 * @param {PlaceMediaMode} mediaMode
 */
export function floatingToolbarScrollSelector(pageType, mediaMode) {
  if (pageType === 'planner') return '[data-planner-scroll-root]';
  return PLACE_SCROLL_BY_MODE[mediaMode] || '[data-place-gallery-scroll]';
}

/**
 * Gallery home at scroll top may show expanded controls; other tabs start collapsed at top.
 * @param {number} scrollTop
 * @param {PlaceMediaMode} mediaMode
 */
export function shouldCollapseFloatingToolbar(scrollTop, mediaMode) {
  if (scrollTop >= FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX) return true;
  return mediaMode !== 'GALLERY';
}

/** @param {PlaceMediaMode} mediaMode */
export function floatingToolbarMobileChromeSelector(mediaMode) {
  return MOBILE_CHROME_BY_MODE[mediaMode] || null;
}

/**
 * @param {PlaceMediaMode} mediaMode
 * @param {boolean} mobileCollapsed
 */
/** Mobile non-gallery tabs — dock toolbar bottom-right to clear secondary nav pills. */
export function shouldDockFloatingToolbarMobile(pageType, mediaMode) {
  if (pageType === 'planner') return true;
  return mediaMode !== 'GALLERY';
}

export const FLOATING_TOOLBAR_MOBILE_DOCK_BOTTOM_CLASS =
  'bottom-[max(6.5rem,calc(env(safe-area-inset-bottom,0px)+5.25rem))]';

export function measureFloatingToolbarMobileTop(mediaMode, mobileCollapsed) {
  if (typeof document === 'undefined') return 64;
  const chrome = document.querySelector('[data-place-chrome-hit]');
  let top = chrome ? chrome.getBoundingClientRect().bottom + 4 : 64;
  if (!mobileCollapsed && mediaMode !== 'GALLERY') {
    const rowSel = floatingToolbarMobileChromeSelector(mediaMode);
    const row = rowSel ? document.querySelector(rowSel) : null;
    if (row && row.offsetParent !== null) {
      top = Math.max(top, row.getBoundingClientRect().bottom + 4);
    }
  }
  return Math.ceil(top);
}