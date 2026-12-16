export const EXPLORE_MONTHLY_PILL_MOONI_GAP_PX = 8;
export const EXPLORE_SCROLL_TO_TOP_TEST_ID = 'explore-scroll-to-top';
/** Explore 모바일: 월 선택 알약 고정 위치 */
export const EXPLORE_MOBILE_MONTHLY_PILL_BOTTOM_PX = 24;
export const EXPLORE_MOBILE_MONTHLY_PILL_HEIGHT_PX = 44;
export const EXPLORE_SCROLL_TO_TOP_ABOVE_MONTHLY_PILL_GAP_PX = 8;

/** 스크롤-to-top 버튼 `bottom` (px) — 알약 위 8px 간격 */
export function exploreMobileScrollToTopBottomPx() {
  return (
    EXPLORE_MOBILE_MONTHLY_PILL_BOTTOM_PX
    + EXPLORE_MOBILE_MONTHLY_PILL_HEIGHT_PX
    + EXPLORE_SCROLL_TO_TOP_ABOVE_MONTHLY_PILL_GAP_PX
  );
}

/**
 * CSS `bottom` for a fixed pill whose bottom edge sits `gap` px above the MOONi FAB top.
 * @param {{ viewportHeight: number, mooniTop: number, gap?: number }} params
 * @returns {number | null}
 */
export function exploreMonthlyPillBottomAboveMooni({ viewportHeight, mooniTop, gap = EXPLORE_MONTHLY_PILL_MOONI_GAP_PX }) {
  const vh = Number(viewportHeight);
  const top = Number(mooniTop);
  if (!Number.isFinite(vh) || !Number.isFinite(top)) return null;
  return Math.max(0, vh - top + gap);
}

/**
 * CSS `bottom` so the pill's bottom edge matches `anchorBottom` in viewport coords.
 * @param {{ viewportHeight: number, anchorBottom: number }} params
 * @returns {number | null}
 */
export function exploreMonthlyPillBottomAlignedToAnchor({ viewportHeight, anchorBottom }) {
  const vh = Number(viewportHeight);
  const bottom = Number(anchorBottom);
  if (!Number.isFinite(vh) || !Number.isFinite(bottom)) return null;
  return Math.max(0, vh - bottom);
}

/** @param {typeof window | undefined} win @returns {{ bottom: number, right: number } | null} */
export function exploreMonthlyPillExploreAnchorFallback(win) {
  if (!win) return null;
  const isDesktop = win.matchMedia('(min-width: 768px)').matches;
  return {
    bottom: isDesktop ? 40 : 24,
    right: isDesktop ? 32 : 24,
  };
}

/** @param {DOMRect | { left: number, right: number, top: number, bottom: number, width: number, height: number }} a @param {typeof a} b */
export function rectsOverlap(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1 || a.height < 1 || b.height < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Home / non-explore: anchor above MOONi FAB (mobile only).
 * @param {typeof window | undefined} win
 * @returns {{ bottom: number, right: number } | null}
 */
export function measureExploreMonthlyPillMobileAnchor(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win || win.matchMedia('(min-width: 768px)').matches) return null;
  const fab = win.document.querySelector('.mooni-fab');
  if (!fab) return null;
  const rect = fab.getBoundingClientRect();
  const bottom = exploreMonthlyPillBottomAboveMooni({
    viewportHeight: win.innerHeight,
    mooniTop: rect.top,
  });
  if (bottom == null) return null;
  const right = Math.max(16, win.innerWidth - rect.right);
  return { bottom, right };
}

/**
 * Explore modal: align pill bottom with scroll-to-top FAB (all breakpoints).
 * @param {typeof window | undefined} win
 * @returns {{ bottom: number, right: number } | null}
 */
export function measureExploreMonthlyPillExploreAnchor(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return null;
  const isDesktop = win.matchMedia('(min-width: 768px)').matches;
  if (!isDesktop) {
    return {
      bottom: EXPLORE_MOBILE_MONTHLY_PILL_BOTTOM_PX,
      right: 24,
    };
  }
  const btn = win.document.querySelector(`[data-testid="${EXPLORE_SCROLL_TO_TOP_TEST_ID}"]`);
  if (btn) {
    const shown =
      !btn.classList.contains('pointer-events-none') && Number(win.getComputedStyle(btn).opacity) > 0.5;
    const rect = btn.getBoundingClientRect();
    const anchorBottom = shown
      ? rect.bottom
      : win.innerHeight - (isDesktop ? 40 : 24);
    const bottom = exploreMonthlyPillBottomAlignedToAnchor({
      viewportHeight: win.innerHeight,
      anchorBottom,
    });
    if (bottom == null) return exploreMonthlyPillExploreAnchorFallback(win);
    let right = isDesktop ? 32 : 24;
    if (isDesktop && rect.width > 0) {
      right = Math.max(32, Math.round(win.innerWidth - rect.left + 12));
    }
    return { bottom: Math.round(bottom), right: Math.round(right) };
  }
  return exploreMonthlyPillExploreAnchorFallback(win);
}