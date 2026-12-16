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
const HOME_HINT_GAP_PX = 8;
const HOME_HINT_MAX_TOP_PX = 420;

function rectsOverlap2d(a, b, pad = 0) {
  return (
    a.left < b.right + pad &&
    a.right > b.left - pad &&
    a.top < b.bottom + pad &&
    a.bottom > b.top - pad
  );
}

/**
 * 홈 안내 말풍선 — 헤더·탭·플로팅 툴바와 겹치지 않게 뒤로 버튼 아래 왼쪽에 배치.
 */
export function measureFloatingToolbarHomeHintPosition() {
  if (typeof document === 'undefined') {
    return { top: 64, left: 12 };
  }
  const chrome = document.querySelector('[data-place-chrome-hit]');
  const backBtn = chrome?.querySelector('button');
  let left = 12;
  let top = 64;
  if (backBtn) {
    const back = backBtn.getBoundingClientRect();
    left = Math.max(8, Math.round(back.left));
    top = Math.round(back.bottom + HOME_HINT_GAP_PX);
  }

  const protectedSelectors = [
    '[data-place-chrome-hit] button',
    '[data-testid="place-header-bookmark"] button',
    '[data-testid="place-header-bookmark-desktop"] button',
    '[data-testid="place-header-chrome-actions"] button',
    '[data-testid="place-header-chrome-actions"] a',
    '[data-place-core-tabs-row] button',
    '[data-place-core-tabs-row] a',
    '[data-testid="place-floating-toolbar"]',
  ];

  const protectedEls = () =>
    protectedSelectors.flatMap((sel) => [...document.querySelectorAll(sel)]);

  const measured = document.querySelector('[data-testid="place-floating-toolbar-home-hint"]');
  const measuredRect = measured?.getBoundingClientRect?.();
  const height = measuredRect?.height > 0 ? measuredRect.height : 44;
  const width =
    measuredRect?.width > 0
      ? measuredRect.width
      : Math.min(224, Math.max(160, window.innerWidth - left - 72));

  let candidate = top;
  while (candidate < HOME_HINT_MAX_TOP_PX) {
    const hint = {
      left,
      top: candidate,
      right: left + width,
      bottom: candidate + height,
    };
    const overlaps = protectedEls().some((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      return rectsOverlap2d(hint, r, 1);
    });
    if (!overlaps) {
      return { top: candidate, left };
    }
    candidate += 4;
  }
  return { top: candidate, left };
}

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