import { trackEvent } from './trackEvent.js';

let sectionModalTracked = false;

/** Section click already sent service_modal_open; the deeplink consumer should not send a second one. */
export function markPlaceOnepageSectionModalTracked() {
  sectionModalTracked = true;
}

export function consumePlaceOnepageSectionModalTracked() {
  const marked = sectionModalTracked;
  sectionModalTracked = false;
  return marked;
}

export function trackBookingShortcutClick({ slug = '', viewport = 0, scrollDepth = 0 } = {}) {
  trackEvent('booking_shortcut_click', {
    slug: String(slug || '').trim().toLowerCase(),
    viewport: Number(viewport) || 0,
    scroll_depth: Number(scrollDepth) || 0,
  });
}
