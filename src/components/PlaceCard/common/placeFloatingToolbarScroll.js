/** @typedef {'GALLERY'|'REVIEWS'|'VIDEO'|'WIKI'|'PLANNER'|'WORLD_EVENTS'|string} PlaceMediaMode */

export const FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX = 48;

export const FLOATING_TOOLBAR_BTN_PX = 44;

const FLOATING_TOOLBAR_FAB_EDGE_INSET_PX = 8;
const FLOATING_TOOLBAR_FAB_AFTER_TAB_GAP_PX = 6;

/** 개요 단락 안 세로 메뉴(버튼 5 × 44px + gap)가 들어가는 최소 칸 높이. */
export const OVERVIEW_MENU_SLOT_MIN_PX = 248;

export function intersectionAreaPx(a, b) {
  if (!a || !b) return 0;
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right <= left || bottom <= top) return 0;
  return (right - left) * (bottom - top);
}

export function findVisibleOverviewMenuSlot() {
  if (typeof document === 'undefined') return null;
  const slots = document.querySelectorAll('[data-place-overview-menu-slot]');
  for (const el of slots) {
    const rect = el.getBoundingClientRect();
    if (rect.width >= 40 && rect.height >= 40) return el;
  }
  return null;
}

/** 1280 왼쪽 개요 스크롤이 보이면 그 루트, 아니면 갤러리 스크롤. */
/**
 * Gallery scroll — collapsed red … FAB beside the header core tab chips (right end, same row).
 * @param {{ menuSlot?: Element | null }} [opts]
 */
export function measureFloatingToolbarGalleryFabAnchor(opts = {}) {
  if (typeof document === 'undefined') {
    return { top: 64, left: FLOATING_TOOLBAR_FAB_EDGE_INSET_PX };
  }
  const btn = FLOATING_TOOLBAR_BTN_PX;
  const tabRow = document.querySelector('[data-place-core-tabs-row]');
  const headerTabs = document.querySelector('[data-place-header-secondary-tabs]');
  const tabRowRect = tabRow?.getBoundingClientRect();
  const headerRect = headerTabs?.getBoundingClientRect();
  const rowVisible = tabRowRect && tabRowRect.width >= 40 && tabRowRect.height >= 16;

  if (rowVisible) {
    const top = Math.round(tabRowRect.top + (tabRowRect.height - btn) / 2);
    const containerRight =
      headerRect && headerRect.width >= 40 ? headerRect.right : tabRowRect.right;
    const containerLeft =
      headerRect && headerRect.width >= 40 ? headerRect.left : tabRowRect.left;
    let left = Math.round(containerRight - btn - FLOATING_TOOLBAR_FAB_EDGE_INSET_PX);
    const tabButtons = tabRow
      ? [...tabRow.querySelectorAll('button, a')].filter((el) => {
          if (el.closest('[data-testid="place-floating-toolbar"]')) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        })
      : [];
    const lastTab = tabButtons[tabButtons.length - 1];
    if (lastTab) {
      const minLeft = Math.round(
        lastTab.getBoundingClientRect().right + FLOATING_TOOLBAR_FAB_AFTER_TAB_GAP_PX,
      );
      left = Math.max(left, minLeft);
    }
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : containerRight;
    const maxLeft = Math.round(viewportW - btn - FLOATING_TOOLBAR_FAB_EDGE_INSET_PX);
    left = Math.min(left, maxLeft);
    left = Math.max(FLOATING_TOOLBAR_FAB_EDGE_INSET_PX, containerLeft + FLOATING_TOOLBAR_FAB_EDGE_INSET_PX, left);
    return { top: Math.max(8, top), left };
  }

  const menuSlot = opts.menuSlot ?? null;
  if (menuSlot) {
    const rect = menuSlot.getBoundingClientRect();
    const tabsBottom = headerRect?.bottom ?? 64;
    return {
      top: Math.round(Math.max(8, tabsBottom + FLOATING_TOOLBAR_FAB_EDGE_INSET_PX)),
      left: Math.round(rect.left),
    };
  }
  return { top: 64, left: FLOATING_TOOLBAR_FAB_EDGE_INSET_PX };
}

export function findGalleryMenuScrollRoot() {
  if (typeof document === 'undefined') return null;
  const overview = document.querySelector('[data-place-overview-scroll]');
  if (overview) {
    const rect = overview.getBoundingClientRect();
    if (rect.width >= 40 && rect.height >= 40) return overview;
  }
  return document.querySelector('[data-place-gallery-scroll]');
}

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
const HOME_HINT_MOBILE_PAD_BELOW_PX = 10;
const HOME_HINT_MAX_TOP_PX = 420;
export const HOME_HINT_DESKTOP_MIN_WIDTH_PX = 1024;

export function usesMobileHomeHintLayout() {
  return typeof window !== 'undefined' && window.innerWidth < HOME_HINT_DESKTOP_MIN_WIDTH_PX;
}

function collectHomeHintProtectedElements() {
  const protectedSelectors = [
    '[data-place-chrome-hit] button',
    '[data-testid="place-header-bookmark"] button',
    '[data-testid="place-header-bookmark-desktop"] button',
    '[data-testid="place-header-chrome-actions"] button',
    '[data-testid="place-header-chrome-actions"] a',
    '[data-place-core-tabs-row] button',
    '[data-place-core-tabs-row] a',
    '[data-testid="place-floating-toolbar"]',
    '[data-place-gallery-overview-lead]',
    '[data-place-gallery-mobile-overview] p',
    '[data-place-overview-scroll] p',
    '[data-place-gallery-overview-skeleton]',
    '[data-testid="place-scenic-gateway"]',
  ];
  return protectedSelectors.flatMap((sel) => [...document.querySelectorAll(sel)]);
}

function rectsOverlap2d(a, b, pad = 0) {
  return (
    a.left < b.right + pad &&
    a.right > b.left - pad &&
    a.top < b.bottom + pad &&
    a.bottom > b.top - pad
  );
}

function measureHomeHintBox(left, top, height, width) {
  return { left, top, right: left + width, bottom: top + height, width, height };
}

function findNonOverlappingHomeHintTop(left, startTop, height, width) {
  let candidate = startTop;
  while (candidate < HOME_HINT_MAX_TOP_PX) {
    const hint = measureHomeHintBox(left, candidate, height, width);
    const overlaps = collectHomeHintProtectedElements().some((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      return rectsOverlap2d(hint, r, 1);
    });
    if (!overlaps) return candidate;
    candidate += 4;
  }
  return null;
}

/**
 * 1280+: 뒤로 버튼 아래(기존). 390: 헤더 탭 아래 + 갤러리 scroll padding으로 본문 밀기.
 */
export function measureFloatingToolbarHomeHintPosition() {
  if (typeof document === 'undefined') {
    return { top: 64, left: 12, galleryScrollPaddingPx: 0 };
  }
  const measured = document.querySelector('[data-testid="place-floating-toolbar-home-hint"]');
  const measuredRect = measured?.getBoundingClientRect?.();
  const height = measuredRect?.height > 0 ? measuredRect.height : 44;
  let left = 12;
  let startTop = 64;

  if (usesMobileHomeHintLayout()) {
    const headerTabs = document.querySelector('[data-place-header-secondary-tabs]');
    if (headerTabs) {
      const tabs = headerTabs.getBoundingClientRect();
      left = Math.max(8, Math.round(tabs.left));
      startTop = Math.round(tabs.bottom + HOME_HINT_GAP_PX);
    }
  } else {
    const chrome = document.querySelector('[data-place-chrome-hit]');
    const backBtn = chrome?.querySelector('button');
    if (backBtn) {
      const back = backBtn.getBoundingClientRect();
      left = Math.max(8, Math.round(back.left));
      startTop = Math.round(back.bottom + HOME_HINT_GAP_PX);
    }
  }

  const width =
    measuredRect?.width > 0
      ? measuredRect.width
      : Math.min(224, Math.max(160, window.innerWidth - left - 72));

  const top = findNonOverlappingHomeHintTop(left, startTop, height, width);
  const galleryScrollPaddingPx =
    top != null && usesMobileHomeHintLayout() ? height + HOME_HINT_MOBILE_PAD_BELOW_PX : 0;

  return { top, left, galleryScrollPaddingPx };
}

export function applyFloatingToolbarHomeHintGalleryPadding(paddingPx) {
  if (typeof document === 'undefined') return;
  const scroll = document.querySelector('[data-place-gallery-scroll]');
  if (!scroll) return;
  if (paddingPx > 0) {
    scroll.style.paddingTop = `${paddingPx}px`;
    scroll.dataset.placeHomeHintPad = '1';
  } else if (scroll.dataset.placeHomeHintPad) {
    scroll.style.paddingTop = '';
    delete scroll.dataset.placeHomeHintPad;
  }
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