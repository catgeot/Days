/**
 * Scroll `#place-booking-core` inside gallery or desktop overview scroller.
 * @returns {{ scrollDepth: number, viewport: number } | null}
 */
export function scrollPlaceBookingCoreIntoView() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const target = document.getElementById('place-booking-core');
  if (!target) return null;
  const scroller = target.closest('[data-place-gallery-scroll], [data-place-overview-scroll]');
  const max = scroller ? scroller.scrollHeight - scroller.clientHeight : 0;
  const scrollDepth = scroller && max > 0 ? Math.round((scroller.scrollTop / max) * 100) : 0;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({
    behavior: reduced ? 'auto' : 'smooth',
    block: 'start',
  });
  return { scrollDepth, viewport: window.innerWidth };
}

const BOOKING_SCROLL_MAX_FRAMES = 80;

/**
 * From any place sub-tab: switch to gallery home when needed, then scroll to booking core.
 * @param {{ mediaMode: string, setMediaMode: (mode: string) => void, onScrolled?: (meta: { scrollDepth: number, viewport: number }) => void }} opts
 */
export function runPlaceBookingShortcut({ mediaMode, setMediaMode, onScrolled }) {
  const attemptScroll = () => {
    const meta = scrollPlaceBookingCoreIntoView();
    if (meta) {
      onScrolled?.(meta);
      return true;
    }
    return false;
  };

  if (mediaMode === 'GALLERY') {
    attemptScroll();
    return;
  }

  setMediaMode('GALLERY');
  let frames = 0;
  const poll = () => {
    if (attemptScroll()) return;
    frames += 1;
    if (frames < BOOKING_SCROLL_MAX_FRAMES) {
      requestAnimationFrame(poll);
    }
  };
  requestAnimationFrame(poll);
}