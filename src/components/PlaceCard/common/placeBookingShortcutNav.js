import {
  armPlaceBookingShortcutGalleryScroll,
  isPlaceBookingShortcutGalleryScrollArmed,
  markPlaceBookingShortcutGalleryScrollDone,
} from './placeScrollMemory.js';

const BOOKING_SCROLL_MARGIN_PX = 12;
const BOOKING_SCROLL_MARGIN_MOBILE_PX = 56;
const BOOKING_IN_VIEW_TOP_RATIO = 0.55;
const BOOKING_SCROLL_MAX_ATTEMPTS = 64;
const BOOKING_SCROLL_RETRY_MS = [0, 50, 120, 240, 400, 600, 900, 1200];

function resolveBookingCoreScrollContainer(target) {
  if (!target) return null;
  return (
    target.closest('[data-place-overview-scroll]') ||
    target.closest('[data-place-gallery-scroll]')
  );
}

/** Tailwind `hidden` / display:none ancestors — do not scroll or disarm while gallery tab is off-screen. */
export function isPlaceBookingShortcutScrollerVisible(scroller) {
  if (!scroller?.isConnected) return false;
  let node = scroller;
  while (node) {
    if (node instanceof HTMLElement) {
      if (node.classList.contains('hidden')) return false;
      const cs = window.getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    node = node.parentElement;
  }
  return scroller.getBoundingClientRect().height > 8;
}

function bookingScrollMarginPx() {
  if (typeof window === 'undefined') return BOOKING_SCROLL_MARGIN_PX;
  return window.innerWidth < 1024 ? BOOKING_SCROLL_MARGIN_MOBILE_PX : BOOKING_SCROLL_MARGIN_PX;
}

export function bookingCoreScrollTop(scroller, target) {
  const targetRect = target.getBoundingClientRect();
  const scrollerRect = scroller.getBoundingClientRect();
  const margin = bookingScrollMarginPx();
  return Math.max(
    0,
    Math.round(scroller.scrollTop + (targetRect.top - scrollerRect.top) - margin),
  );
}

export function isBookingCoreInViewport(target) {
  if (!target || typeof window === 'undefined') return false;
  const rect = target.getBoundingClientRect();
  return rect.top < window.innerHeight * BOOKING_IN_VIEW_TOP_RATIO && rect.bottom > 40;
}

/**
 * Scroll `#place-booking-core` inside gallery (mobile) or overview (desktop left) scroller.
 * @param {{ behavior?: ScrollBehavior }} [opts]
 * @returns {{ scrollDepth: number, viewport: number, scrollTop: number } | null}
 */
export function scrollPlaceBookingCoreIntoView(opts = {}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const target = document.getElementById('place-booking-core');
  const scroller = resolveBookingCoreScrollContainer(target);
  if (!target || !scroller) return null;

  const max = scroller.scrollHeight - scroller.clientHeight;
  const nextTop = bookingCoreScrollTop(scroller, target);
  const reduced =
    opts.behavior === 'auto' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = reduced ? 'auto' : opts.behavior || 'smooth';
  if (behavior === 'auto') scroller.scrollTop = nextTop;
  else scroller.scrollTo({ top: nextTop, behavior });

  const scrollDepth = max > 0 ? Math.round((scroller.scrollTop / max) * 100) : 0;
  return { scrollDepth, viewport: window.innerWidth, scrollTop: scroller.scrollTop };
}

/** Gallery mount after tab switch — retries until booking block is in the upper viewport. */
export function schedulePlaceBookingCoreScroll({ placeKey = '', onDone } = {}) {
  if (typeof window === 'undefined') return () => {};
  let cancelled = false;
  let reported = false;
  const timers = [];

  const run = () => {
    if (cancelled || reported) return;
    const target = document.getElementById('place-booking-core');
    const scroller = resolveBookingCoreScrollContainer(target);
    if (!target || !scroller) return;
    if (!isPlaceBookingShortcutScrollerVisible(scroller)) return;

    const meta =
      scrollPlaceBookingCoreIntoView({ behavior: 'auto' }) || {
        scrollDepth: 0,
        viewport: window.innerWidth,
        scrollTop: scroller.scrollTop,
      };

    if (!isBookingCoreInViewport(target)) {
      scrollPlaceBookingCoreIntoView({ behavior: 'auto' });
    }
    if (isBookingCoreInViewport(target) && isPlaceBookingShortcutScrollerVisible(scroller)) {
      reported = true;
      if (placeKey) markPlaceBookingShortcutGalleryScrollDone(placeKey);
      onDone?.(meta);
    }
  };

  BOOKING_SCROLL_RETRY_MS.forEach((ms) => {
    timers.push(window.setTimeout(run, ms));
  });
  let frames = 0;
  const poll = () => {
    if (cancelled || reported) return;
    run();
    frames += 1;
    if (frames < BOOKING_SCROLL_MAX_ATTEMPTS) timers.push(window.setTimeout(poll, 32));
  };
  timers.push(window.setTimeout(poll, 0));

  return () => {
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}

/**
 * From any place sub-tab: switch to gallery home when needed, then scroll to booking core.
 * @param {{ mediaMode: string, placeKey?: string, setMediaMode: (mode: string) => void, onScrolled?: (meta: { scrollDepth: number, viewport: number }) => void }} opts
 */
export function runPlaceBookingShortcut({ mediaMode, placeKey = '', setMediaMode, onScrolled }) {
  const key = String(placeKey || '').trim();
  const finish = (meta) => {
    if (meta) onScrolled?.(meta);
  };

  const schedule = () => schedulePlaceBookingCoreScroll({ placeKey: key, onDone: finish });

  if (mediaMode === 'GALLERY') {
    const target = document.getElementById('place-booking-core');
    if (target && isBookingCoreInViewport(target)) {
      finish({ scrollDepth: 0, viewport: window.innerWidth });
      return;
    }
    schedule();
    return;
  }

  if (key) armPlaceBookingShortcutGalleryScroll(key);
  setMediaMode('GALLERY');
  schedule();
}

export { isPlaceBookingShortcutGalleryScrollArmed };