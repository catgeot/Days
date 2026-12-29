const DEFAULT_POLL_MS = 80;
const DEFAULT_MAX_MS = 12_000;

/**
 * @param {HTMLElement | null | undefined} scrollRoot
 */
export function measureGateoSitemapHeaderOffset(scrollRoot) {
  if (typeof document === 'undefined') return 12;
  if (scrollRoot instanceof HTMLElement && scrollRoot.matches('[data-logbook-main-scroll]')) {
    const band = document.querySelector('[data-logbook-mobile-header]');
    if (band instanceof HTMLElement) {
      return Math.ceil(band.getBoundingClientRect().height) + 10;
    }
    return 12;
  }
  if (scrollRoot instanceof HTMLElement && scrollRoot.classList.contains('modal-scroll-area')) {
    const header =
      document.querySelector('[data-testid="explore-header-desktop"]')
      || document.querySelector('[data-testid="explore-header-mobile"]');
    if (header instanceof HTMLElement) {
      return Math.ceil(header.getBoundingClientRect().height) + 12;
    }
    return 16;
  }
  const koreaHeader = document.querySelector('[data-korea-festival-header]');
  if (koreaHeader instanceof HTMLElement && scrollRoot?.closest?.('[data-korea-page]')) {
    return Math.ceil(koreaHeader.getBoundingClientRect().height) + 10;
  }
  return 12;
}

/**
 * @param {HTMLElement | null | undefined} scrollRoot
 * @param {HTMLElement} el
 * @param {{ headerOffset?: number, behavior?: ScrollBehavior }} [options]
 */
export function scrollGateoTargetIntoView(scrollRoot, el, options = {}) {
  if (!(el instanceof HTMLElement)) return false;
  const headerOffset = options.headerOffset ?? measureGateoSitemapHeaderOffset(scrollRoot);
  const behavior =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : (options.behavior ?? 'auto');

  if (scrollRoot instanceof HTMLElement && scrollRoot.contains(el)) {
    const rootRect = scrollRoot.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const nextTop = Math.max(0, scrollRoot.scrollTop + (elRect.top - rootRect.top) - headerOffset);
    if (behavior === 'auto') scrollRoot.scrollTop = nextTop;
    else scrollRoot.scrollTo({ top: nextTop, behavior });
    return true;
  }

  const y = window.scrollY + el.getBoundingClientRect().top - headerOffset;
  window.scrollTo({ top: Math.max(0, y), behavior });
  return true;
}

/**
 * @param {{
 *   resolveElement: () => HTMLElement | null,
 *   resolveScrollRoot?: () => HTMLElement | null,
 *   headerOffset?: number,
 *   onReady?: (el: HTMLElement, scrollRoot: HTMLElement | null) => void,
 *   maxWaitMs?: number,
 *   pollMs?: number,
 * }} options
 * @returns {() => void}
 */
export function scheduleGateoSitemapArrival(options) {
  const maxWait = options.maxWaitMs ?? DEFAULT_MAX_MS;
  const poll = options.pollMs ?? DEFAULT_POLL_MS;
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let timer = 0;
  let cancelled = false;

  const tick = () => {
    if (cancelled) return;
    const el = options.resolveElement();
    if (el instanceof HTMLElement) {
      const scrollRoot = options.resolveScrollRoot?.() ?? null;
      const offset = options.headerOffset ?? measureGateoSitemapHeaderOffset(scrollRoot);
      scrollGateoTargetIntoView(scrollRoot, el, { headerOffset: offset, behavior: 'auto' });
      if (options.onReady) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (cancelled) return;
            options.onReady?.(el, scrollRoot);
          });
        });
      }
      return;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - start < maxWait) {
      timer = window.setTimeout(tick, poll);
    }
  };

  tick();
  return () => {
    cancelled = true;
    if (timer) window.clearTimeout(timer);
  };
}

export const GATEO_EXPLORE_SEARCH_ANCHOR_ATTR = 'data-gateo-sitemap-explore-search';

/**
 * @param {HTMLElement | null | undefined} header
 */
function isVisibleExploreHeader(header) {
  if (!(header instanceof HTMLElement)) return false;
  if (header.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
  if (typeof getComputedStyle === 'function' && getComputedStyle(header).display === 'none') {
    return false;
  }
  return header.getClientRects().length > 0;
}

/** Visible explore header only — desktop/mobile headers both stay mounted. */
export function resolveVisibleExploreSearchHeader() {
  if (typeof document === 'undefined') return null;
  for (const testId of ['explore-header-desktop', 'explore-header-mobile']) {
    const header = document.querySelector(`[data-testid="${testId}"]`);
    if (isVisibleExploreHeader(header)) return header;
  }
  return null;
}

export function resolveVisibleExploreSearchAnchor() {
  const header = resolveVisibleExploreSearchHeader();
  if (!header) return null;
  const el = header.querySelector(`[${GATEO_EXPLORE_SEARCH_ANCHOR_ATTR}]`);
  return el instanceof HTMLElement ? el : null;
}

export function resolveVisibleExploreSearchInput() {
  const header = resolveVisibleExploreSearchHeader();
  if (!header) return null;
  const input = header.querySelector('[data-testid="explore-search-input"]');
  return input instanceof HTMLInputElement ? input : null;
}

export function isGateoSitemapMenuOpen() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[data-testid="home-sitemap-menu"]'));
}

/** One-shot focus of the visible explore search field. */
export function focusGateoSitemapExploreSearchOnce() {
  const input = resolveVisibleExploreSearchInput();
  if (!(input instanceof HTMLInputElement)) return false;
  input.focus({ preventScroll: true });
  return document.activeElement === input;
}

/**
 * Wait until the sitemap menu is gone and the visible explore search is mounted,
 * then scroll and focus once. Layout-effect callers hit the ready path immediately.
 * @param {{ resolveScrollRoot?: () => HTMLElement | null, maxWaitMs?: number }} [options]
 * @returns {() => void}
 */
export function scheduleGateoSitemapExploreSearchArrival(options = {}) {
  const maxWait = options.maxWaitMs ?? DEFAULT_MAX_MS;
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let cancelled = false;
  let raf = 0;

  const attempt = () => {
    if (cancelled) return;
    if (!isGateoSitemapMenuOpen()) {
      const anchor = resolveVisibleExploreSearchAnchor();
      const input = resolveVisibleExploreSearchInput();
      if (anchor && input) {
        const scrollRoot = options.resolveScrollRoot?.() ?? null;
        const offset = measureGateoSitemapHeaderOffset(scrollRoot);
        scrollGateoTargetIntoView(scrollRoot, anchor, { headerOffset: offset, behavior: 'auto' });
        focusGateoSitemapExploreSearchOnce();
        return;
      }
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - start < maxWait) {
      raf = requestAnimationFrame(attempt);
    }
  };

  attempt();
  return () => {
    cancelled = true;
    if (raf) cancelAnimationFrame(raf);
  };
}