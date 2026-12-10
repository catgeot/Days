/** @param {IntersectionObserverEntry} entry */
export function isExploreMonthlySectionInView(entry) {
  if (!entry || !entry.isIntersecting || entry.intersectionRatio <= 0) return false;
  const rect = entry.boundingClientRect;
  const root = entry.rootBounds;
  if (!rect || !root) return true;
  if (rect.bottom <= root.top + 8) return false;
  if (rect.top >= root.bottom - 8) return false;
  return true;
}

/**
 * @param {Element | null | undefined} sectionEl
 * @returns {Element | null}
 */
export function resolveExploreMonthlyScrollRoot(sectionEl) {
  if (!sectionEl || typeof sectionEl.closest !== 'function') return null;
  return sectionEl.closest('.modal-scroll-area') || null;
}