import { armPlaceBookingShortcutGalleryScroll } from './placeScrollMemory.js';

const BOOKING_SCROLL_MARGIN_PX = 12;
const BOOKING_SCROLL_MAX_ATTEMPTS = 48;
const BOOKING_SCROLL_RETRY_MS = [0, 50, 120, 240, 400, 600];

function galleryBookingScroller() {
  if (typeof document === 'undefined') return null;
  const target = document.getElementById('place-booking-core');
  if (target) {
    const nested = target.closest('[data-place-gallery-scroll]');
    if (nested) return nested;
  }
  return document.querySelector('[data-place-gallery-scroll]');
}

function bookingCoreScrollTop(scroller, target) {
  const targetRect = target.getBoundingClientRect();
  const scrollerRect = scroller.getBoundingClientRect();
  return Math.max(
    0,
    Math.round(scroller.scrollTop + (targetRect.top - scrollerRect.top) - BOOKING_SCROLL_MARGIN_PX),
  );
}

function isBookingCoreInViewport(target) {
  const rect = target.getBoundingClientRect();
  return rect.top < window.innerHeight * 0.45 && rect.bottom > 48;
}

/**
 * Scroll `#place-booking-core` inside the gallery scroller (manual scrollTop for hidden→visible races).
 * @returns {{ scrollDepth: number, viewport: number } | null}
 */
export function scrollPlaceBookingCoreIntoView() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const target = document.getElementById('place-booking-core');
  const scroller = galleryBookingScroller();
  if (!target || !scroller) return null;

  const max = scroller.scrollHeight - scroller.clientHeight;
  const nextTop = bookingCoreScrollTop(scroller, target);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) scroller.scrollTop = nextTop;
  else scroller.scrollTo({ top: nextTop, behavior: 'smooth' });

  const scrollDepth = max > 0 ? Math.round((scroller.scrollTop / max) * 100) : 0;
  return { scrollDepth, viewport: window.innerWidth };
}

/** Gallery mount after tab switch — retries until booking block is in the upper viewport. */
export function schedulePlaceBookingCoreScroll({ onDone } = {}) {
  if (typeof window === 'undefined') return () => {};
  let cancelled = false;
  let reported = false;
  const timers = [];

  const run = () => {
    if (cancelled || reported) return;
    const target = document.getElementById('place-booking-core');
    const scroller = galleryBookingScroller();
    if (!target || !scroller) return;
    const meta = scrollPlaceBookingCoreIntoView() || {
      scrollDepth: 0,
      viewport: window.innerWidth,
    };
    if (isBookingCoreInViewport(target)) {
      reported = true;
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
  const finish = (meta) => {
    if (meta) onScrolled?.(meta);
  };

  if (mediaMode === 'GALLERY') {
    const meta = scrollPlaceBookingCoreIntoView();
    if (meta && isBookingCoreInViewport(document.getElementById('place-booking-core'))) {
      finish(meta);
      return;
    }
    schedulePlaceBookingCoreScroll({ onDone: finish });
    return;
  }

  const key = String(placeKey || '').trim();
  if (key) armPlaceBookingShortcutGalleryScroll(key);
  setMediaMode('GALLERY');
  schedulePlaceBookingCoreScroll({ onDone: finish });
}