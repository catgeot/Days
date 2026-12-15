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
 * Scroll top shows expanded controls on place tabs; planner stays folded at top.
 * @param {number} scrollTop
 * @param {PlaceMediaMode} mediaMode
 * @param {'place'|'planner'} [pageType]
 */
export function shouldCollapseFloatingToolbar(scrollTop, mediaMode, pageType = 'place') {
  if (scrollTop >= FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX) return true;
  if (pageType === 'planner') return true;
  return false;
}

/** @param {PlaceMediaMode} mediaMode */
export function floatingToolbarMobileChromeSelector(mediaMode) {
  return MOBILE_CHROME_BY_MODE[mediaMode] || null;
}

/**
 * @param {PlaceMediaMode} [mediaMode]
 * @param {{ scrollTop?: number; expanded?: boolean }} [opts]
 */
export function measureFloatingToolbarMobileTop(mediaMode = 'GALLERY', opts = {}) {
  if (typeof document === 'undefined') return 64;
  const scrollTop = opts.scrollTop ?? 0;
  const expanded = opts.expanded !== false;
  const chrome = document.querySelector('[data-place-chrome-hit]');
  const baseTop = Math.ceil(chrome ? chrome.getBoundingClientRect().bottom + 4 : 64);

  if (!expanded || scrollTop >= FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX) {
    return baseTop;
  }

  let anchorBottom = baseTop;
  const tabChromeSel = floatingToolbarMobileChromeSelector(mediaMode);
  if (tabChromeSel) {
    const tabChrome = document.querySelector(tabChromeSel);
    if (tabChrome) {
      anchorBottom = Math.max(anchorBottom, Math.ceil(tabChrome.getBoundingClientRect().bottom + 4));
    }
  }
  if (mediaMode === 'REVIEWS') {
    const mobileHeader = document.querySelector('[data-place-reviews-mobile-header]');
    if (mobileHeader) {
      anchorBottom = Math.max(anchorBottom, Math.ceil(mobileHeader.getBoundingClientRect().bottom + 4));
    }
  }
  return anchorBottom;
}