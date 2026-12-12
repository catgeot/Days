import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName.js';
import { isPlaceServiceModalOpenEligible } from '../../../pages/Home/lib/placeServiceModalDeeplink.js';
import { plannerSlotForToolkit } from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { airportPickupRowForPlace } from '../../../utils/airportPickupLinks.js';
import { buildWorldEventDetailPath } from '../../../utils/worldEventDetailPath.js';
import { FESTIVAL_HOMEPAGE_OVERRIDES } from '../../../pages/Korea/lib/festivalPublicHomepage.js';
import {
  isGateoFloatingToolbarEnabled,
  isGateoPlaceOnepageEnabled,
} from '../../../shared/gateoFeatureFlags.js';
import {
  armPlaceOnepageGalleryScrollRestore,
  readPlaceOnepageGalleryScrollRestore,
  snapshotGalleryScrollForPlaceBack,
  snapshotScrollBeforeOverlay,
} from './placeScrollMemory.js';

/** Both rollout flags. Production builds keep each one off. */
export function placeOnepageLinksActive() {
  return isGateoPlaceOnepageEnabled() && isGateoFloatingToolbarEnabled();
}

/**
 * Gallery scroll latch used by the booking core. No new storage.
 * @param {object | null | undefined} location
 */
function placeOnepageScrollKey(location) {
  return String(location?.slug || location?.id || location?.name || '').trim();
}

export function rememberPlaceOnepageScroll(location) {
  const key = placeOnepageScrollKey(location);
  if (!key || typeof document === 'undefined') return 0;
  const top = snapshotGalleryScrollForPlaceBack(key);
  const el = document.querySelector('[data-place-gallery-scroll]');
  if (el) snapshotScrollBeforeOverlay(`gallery:${key}`, el, key);
  armPlaceOnepageGalleryScrollRestore(key, top);
  return top;
}

/** Re-apply the latched gallery scroll after a sheet closes on top of the place card. */
export function restorePlaceOnepageGalleryScroll(location) {
  const key = placeOnepageScrollKey(location);
  const top = readPlaceOnepageGalleryScrollRestore(key);
  if (!key || top <= 0 || typeof document === 'undefined') return;
  const apply = () => {
    const el = document.querySelector('[data-place-gallery-scroll]');
    if (!el || Math.abs(el.scrollTop - top) <= 1) return;
    el.scrollTop = top;
  };
  apply();
  let frames = 0;
  const tick = () => {
    apply();
    frames += 1;
    if (frames < 6) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.setTimeout(apply, 80);
  window.setTimeout(apply, 240);
}

function normalizeHttpUrl(value) {
  const raw = String(value || '').trim();
  if (!/^https?:\/\//i.test(raw)) return '';
  try {
    const url = new URL(raw);
    url.hash = '';
    const path = url.pathname.replace(/\/+$/, '') || '/';
    return `${url.protocol}//${url.host}${path}${url.search}`;
  } catch {
    return raw.replace(/\/$/, '');
  }
}

/** Official ticket and Google Maps slot URLs already rendered by PlaceVerifiedFacts. */
export function factOfficialDestinationUrls(card) {
  const urls = [];
  for (const slot of card?.slots || []) {
    if (slot?.linkRole !== 'booking' && slot?.linkRole !== 'map') continue;
    const url = normalizeHttpUrl(slot.value);
    if (url) urls.push(url);
  }
  return urls;
}

export function hrefDuplicatesFactOfficialLink(href, card) {
  const key = normalizeHttpUrl(href);
  if (!key) return false;
  return factOfficialDestinationUrls(card).includes(key);
}

function homepageKey(value) {
  try {
    const url = new URL(String(value || '').trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname.replace(/\/+$/, '') || '/';
    return `${host}${path}`;
  } catch {
    return '';
  }
}

/**
 * Numeric TourAPI content id when the world event is the same festival sheet.
 * Otherwise ''.
 * @param {object | null | undefined} event
 */
export function festivalContentIdForWorldEvent(event) {
  const explicit = String(event?.festivalContentId || event?.contentId || '').trim();
  if (/^\d{1,32}$/.test(explicit)) return explicit;
  const id = String(event?.id || '').trim();
  const prefixed = /^korea-festival-(\d{1,32})$/.exec(id);
  if (prefixed) return prefixed[1];
  if (/^\d{1,32}$/.test(id)) return id;
  const key = homepageKey(event?.sourceUrl);
  if (!key) return '';
  for (const [contentId, row] of Object.entries(FESTIVAL_HOMEPAGE_OVERRIDES)) {
    if (homepageKey(row?.url) === key) return String(contentId);
  }
  return '';
}

/**
 * Festival sheet when a content id exists. Other events keep the world-event page.
 * @param {object | null | undefined} event
 */
export function placeOnepageEventDetailHref(event) {
  const contentId = festivalContentIdForWorldEvent(event);
  if (contentId) return `/korea?festival=${encodeURIComponent(contentId)}`;
  return buildWorldEventDetailPath(event?.id);
}

/**
 * Local-info row under the booking core. Missing data omits the link.
 * An empty list hides the row.
 * @param {object | null | undefined} location
 */
export function resolvePlaceOnepageLocalInfoLinks(location) {
  const slug = String(getPlaceUrlParam(location) || location?.slug || '').trim();
  const card = resolveVerifiedFacts(location);
  const blocked = new Set(factOfficialDestinationUrls(card));
  /** @type {Array<{ id: 'pickup' | 'stay' | 'tour', href: string, external: boolean, service?: 'stay' | 'tour', row?: object }>} */
  const links = [];

  const pickup = airportPickupRowForPlace(location);
  const pickupHref = normalizeHttpUrl(pickup?.href);
  if (pickup?.href && pickupHref && !blocked.has(pickupHref)) {
    links.push({
      id: 'pickup',
      href: pickup.href,
      external: true,
      row: pickup,
    });
  }

  if (slug && plannerSlotForToolkit(card, 'accommodation')) {
    links.push({
      id: 'stay',
      href: `/place/${slug}?open=stay&from=local_info`,
      external: false,
      service: 'stay',
    });
  }

  if (slug && isPlaceServiceModalOpenEligible(location, 'tour')) {
    links.push({
      id: 'tour',
      href: `/place/${slug}?open=tour&from=local_info`,
      external: false,
      service: 'tour',
    });
  }

  return { links, showRow: links.length > 0 };
}
