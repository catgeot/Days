import { KLOOK_PLANNER_MOBILE_MAX_BREAKPOINT } from './klookBannerLayout.js';

export const TRIPCOM_FLIGHT_AIRPORT_SEARCH_KEY =
    'place.planner.banners.tripcomFlight.nativeAirportSearch';

export const TRIPCOM_FLIGHT_AIRPORT_SEARCH_DEPART_SHORT_KEY =
    'place.planner.banners.tripcomFlight.nativeAirportSearchDepartShort';

/**
 * @param {{ narrowViewport: boolean, slot: 'depart' | 'arrive' }} params
 */
export function resolveTripcomFlightAirportPlaceholderKey({ narrowViewport, slot }) {
    if (slot === 'depart' && narrowViewport) {
        return TRIPCOM_FLIGHT_AIRPORT_SEARCH_DEPART_SHORT_KEY;
    }
    return TRIPCOM_FLIGHT_AIRPORT_SEARCH_KEY;
}

/** @param {number} width */
export function isPlannerNarrowViewportWidth(width) {
    return width <= KLOOK_PLANNER_MOBILE_MAX_BREAKPOINT;
}

/**
 * @param {HTMLElement} input
 * @param {string} placeholder
 */
export function airportInputPlaceholderFits(input, placeholder) {
    if (!input || !placeholder) return false;
    const width = input.clientWidth;
    if (width <= 0) return false;
    const style = window.getComputedStyle(input);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return placeholder.length <= 6;
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return ctx.measureText(placeholder).width <= width;
}