import { trackEvent } from './trackEvent.js';
import { isGateoPlaceBookingClickEnabled } from '../gateoFeatureFlags.js';

export const PLACE_BOOKING_PLACEMENTS = {
  place_summary_modal: 'place_summary_modal',
  place_planner: 'place_planner',
  place_onepage_modal: 'place_onepage_modal',
  place_onepage_section: 'place_onepage_section',
};

const FESTIVAL_BOOKING_CLICK_KEYS = [
  'festival_id',
  'program_key',
  'provider',
  'link_url',
  'placement',
  'ui_lang',
  'audience',
];

export const PLACE_BOOKING_CLICK_KEYS = [
  ...FESTIVAL_BOOKING_CLICK_KEYS,
  'place_slug',
  'service',
  'has_dates',
  'price_shown',
];

/**
 * @param {{
 *   placeSlug?: string,
 *   service?: string,
 *   provider?: string,
 *   placement?: string,
 *   hasDates?: boolean,
 *   priceShown?: boolean,
 *   uiLang?: string,
 *   url?: string,
 * }} input
 */
export function placeBookingClickParams({
  placeSlug = '',
  service = '',
  provider = '',
  placement = '',
  hasDates = false,
  priceShown = false,
  uiLang = '',
  url = '',
} = {}) {
  const svc = String(service || '').trim();
  return {
    festival_id: '',
    program_key: svc,
    provider: String(provider ?? ''),
    link_url: String(url ?? ''),
    placement: String(placement ?? ''),
    ui_lang: String(uiLang ?? ''),
    audience: '',
    place_slug: String(placeSlug || '')
      .trim()
      .toLowerCase(),
    service: svc,
    has_dates: Boolean(hasDates),
    price_shown: Boolean(priceShown),
  };
}

/**
 * @param {Parameters<typeof placeBookingClickParams>[0]} input
 */
export function trackPlaceBookingClick(input) {
  if (!isGateoPlaceBookingClickEnabled()) return;
  try {
    trackEvent('booking_click', placeBookingClickParams(input));
  } catch {
    // analytics must not break navigation
  }
}

/** @param {import('react').MouseEvent} event */
export function bindPlaceBookingPartnerClick(event, existingHandler, bookingInput) {
  existingHandler?.(event);
  if (event.defaultPrevented) return;
  trackPlaceBookingClick(bookingInput);
}

/** @param {string} url */
export function inferPartnerProviderFromUrl(url) {
  const u = String(url || '').toLowerCase();
  if (u.includes('myrealtrip') || u.includes('my.link')) return 'mrt';
  if (u.includes('trip.com')) return 'tripcom';
  if (u.includes('klook')) return 'klook';
  if (u.includes('getyourguide')) return 'getyourguide';
  if (u.includes('12go')) return '12go';
  if (u.includes('directferries')) return 'directferries';
  return 'partner';
}

/**
 * @param {string} toolkitType
 * @returns {string}
 */
export function plannerToolkitBookingService(toolkitType) {
  switch (toolkitType) {
    case 'flight':
      return 'flight';
    case 'map_poi':
      return 'tour';
    case 'ferry_booking':
      return 'ferry';
    case 'rental_car':
      return 'rental';
    case 'airport_transfer':
      return 'transfer';
    default:
      return String(toolkitType || 'planner');
  }
}