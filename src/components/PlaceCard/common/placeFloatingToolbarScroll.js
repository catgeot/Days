/** @typedef {'GALLERY'|'REVIEWS'|'VIDEO'|'WIKI'|'PLANNER'|'WORLD_EVENTS'|string} PlaceMediaMode */

export const FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX = 48;

/** YouTube embed 우측 하단 설정(톱니) 아이콘 높이 여유 */
export const YOUTUBE_PLAYING_CONTROLS_RESERVE_PX = 56;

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
  const headerCoreTabs = document.querySelector('[data-place-header-secondary-tabs]');
  if (headerCoreTabs) {
    anchorBottom = Math.max(
      anchorBottom,
      Math.ceil(headerCoreTabs.getBoundingClientRect().bottom + 4),
    );
  }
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

/**
 * 유튜브 재생 중 우측 툴바 하단이 iframe 컨트롤과 겹치지 않도록 top 상한.
 * @param {number} baseTopPx
 * @param {number} toolbarHeightPx
 */
export function clampFloatingToolbarTopForYoutube(baseTopPx, toolbarHeightPx) {
  if (typeof document === 'undefined') return baseTopPx;
  const videoRoot = document.querySelector(
    '[data-place-video-scroll-root][data-place-youtube-playing="true"]',
  );
  if (!videoRoot) return baseTopPx;
  const iframe = videoRoot.querySelector('iframe');
  const playerWrap = iframe?.closest('.relative') || videoRoot.querySelector('.flex-1');
  const rect = playerWrap?.getBoundingClientRect?.();
  if (!rect || rect.height < 80) return baseTopPx;
  const height = Math.max(Number(toolbarHeightPx) || 0, 48);
  const maxTop = rect.bottom - height - YOUTUBE_PLAYING_CONTROLS_RESERVE_PX;
  return Math.min(baseTopPx, Math.max(56, maxTop));
}