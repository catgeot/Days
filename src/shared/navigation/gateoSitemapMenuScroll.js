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

export const GATEO_SITEMAP_ARRIVAL_FOCUS_ATTR = 'data-gateo-sitemap-arrival-focus';

/**
 * Focus explore search input after sitemap hash scroll (retries until layout settles).
 * @param {() => HTMLInputElement | null | undefined} getInput
 * @param {{ anchorEl?: HTMLElement | null, maxAttempts?: number, attemptDelayMs?: number }} [options]
 * @returns {() => void}
 */
export function scheduleGateoSitemapExploreSearchFocus(getInput, options = {}) {
  const maxAttempts = options.maxAttempts ?? 24;
  const attemptDelayMs = options.attemptDelayMs ?? 50;
  const anchorEl = options.anchorEl instanceof HTMLElement ? options.anchorEl : null;
  let cancelled = false;
  let attempts = 0;
  let timer = 0;

  const clearAnchorHighlight = () => {
    anchorEl?.removeAttribute(GATEO_SITEMAP_ARRIVAL_FOCUS_ATTR);
  };

  const applyAnchorHighlight = () => {
    anchorEl?.setAttribute(GATEO_SITEMAP_ARRIVAL_FOCUS_ATTR, '');
  };

  const tryFocus = () => {
    if (cancelled) return;
    const input = getInput();
    if (!(input instanceof HTMLInputElement)) {
      if (attempts++ < maxAttempts) {
        timer = window.setTimeout(() => requestAnimationFrame(tryFocus), attemptDelayMs);
      }
      return;
    }

    input.focus({ preventScroll: true });
    const focused = document.activeElement === input;
    if (focused) {
      clearAnchorHighlight();
      return;
    }

    if (attempts++ < maxAttempts) {
      timer = window.setTimeout(() => requestAnimationFrame(tryFocus), attemptDelayMs);
      return;
    }

    applyAnchorHighlight();
    const len = input.value?.length ?? 0;
    try {
      input.setSelectionRange(len, len);
    } catch {
      /* read-only or unsupported */
    }
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(tryFocus);
  });

  return () => {
    cancelled = true;
    if (timer) window.clearTimeout(timer);
    clearAnchorHighlight();
  };
}