/**
 * Fixed TrustLinkBar geometry (see `TrustLinkBar.jsx`) — /calendar clearance only.
 * Do not import from shared layout; global footer work is a separate PR.
 */
export const GATEO_TRUST_LINK_BAR_HEIGHT_PX = 32;

/** Breath room between scroll content and the fixed trust bar on /calendar. */
export const CALENDAR_TRUST_BAR_CLEARANCE_GAP_PX = 20;

/** @type {import('react').CSSProperties} */
export const calendarTrustBarClearanceCssVars = {
  '--gateo-trust-link-bar-height': `${GATEO_TRUST_LINK_BAR_HEIGHT_PX}px`,
  '--calendar-trust-bar-clearance-gap': `${CALENDAR_TRUST_BAR_CLEARANCE_GAP_PX}px`,
};

export const calendarTrustBarClearancePaddingClass =
  'pb-[calc(var(--gateo-trust-link-bar-height)+env(safe-area-inset-bottom,0px)+var(--calendar-trust-bar-clearance-gap))]';