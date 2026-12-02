export const EXPLORE_MONTHLY_PILL_MOONI_GAP_PX = 8;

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

/** @param {DOMRect | { left: number, right: number, top: number, bottom: number, width: number, height: number }} a @param {typeof a} b */
export function rectsOverlap(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1 || a.height < 1 || b.height < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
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