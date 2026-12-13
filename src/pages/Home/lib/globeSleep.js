/** Sleep the home globe only when something opaque covers at least half the viewport. */

export const GLOBE_SLEEP_COVER_MIN = 0.5;

/** Home summary card and its dim scrim never count, even if a ratio is passed as 1. */
export const SUMMARY_PLACE_CARD_KIND = 'summary-place-card';
export const SUMMARY_SCRIM_KIND = 'summary-scrim';

const EXCLUDED_OVERLAY_KINDS = new Set([
  SUMMARY_PLACE_CARD_KIND,
  SUMMARY_SCRIM_KIND,
]);

function normalizePath(pathname) {
  const path = String(pathname || '/').split('?')[0].split('#')[0];
  if (!path || path === '') return '/';
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

function finiteRatio(value) {
  const ratio = Number(value);
  return Number.isFinite(ratio) ? ratio : 0;
}

/**
 * Opaque cover of a known surface. Summary kinds are excluded on purpose:
 * the card is a corner/side panel, and treating it as a full cover hid the
 * WebGL canvas (`invisible`) so the page's black background showed through.
 */
export function overlayCoversGlobe(overlay, min = GLOBE_SLEEP_COVER_MIN) {
  if (!overlay || overlay.dimsOnly) return false;
  const kind = overlay.kind || overlay.id || '';
  if (EXCLUDED_OVERLAY_KINDS.has(kind)) return false;
  return finiteRatio(overlay.coverRatio) >= min;
}

export function summaryPlaceCardCoverRatio(viewportWidth = 1280, viewportHeight = 800) {
  const width = Math.max(1, Number(viewportWidth) || 1);
  const height = Math.max(1, Number(viewportHeight) || 1);
  const cardWidth = width >= 1280 ? 440 : width >= 1024 ? 400 : Math.min(360, Math.max(0, width - 48));
  const cardHeight = Math.min(420, height * 0.46);
  return (cardWidth * cardHeight) / (width * height);
}

/** Stay/tour list sheet: fullscreen below lg, otherwise the black panel beside the summary card. */
export function sideSheetCoverRatio(viewportWidth = 1280) {
  const width = Math.max(1, Number(viewportWidth) || 1);
  if (width < 1024) return 1;
  const card = width >= 1280 ? 440 : 400;
  const gutter = 32 + 12;
  return Math.max(0, width - card - gutter) / width;
}

/** Logo drawer is full-bleed under the md breakpoint and 450px from md up. */
export function logoDrawerCoverRatio(viewportWidth = 1280) {
  const width = Math.max(1, Number(viewportWidth) || 1);
  if (width < 768) return 1;
  return Math.min(1, 450 / width);
}

/**
 * Route that replaces or covers the globe.
 * Place tabs (reviews, planner, …) stay under `/place/`.
 * Festival, scenic, events, and travelogue pages are full documents.
 */
export function globeCoveringRouteKind(pathname) {
  const path = normalizePath(pathname);
  if (path.startsWith('/place/') && /\/planner$/.test(path)) return 'planner';
  if (path.startsWith('/place/') && /\/reviews$/.test(path)) return 'reviews';
  if (path.startsWith('/place/')) return 'place-detail';
  if (path === '/explore' || path.startsWith('/explore/')) return 'explore';
  if (path.startsWith('/korea/theme/scenic')) return 'scenic';
  if (path === '/korea' || path.startsWith('/korea/')) return 'festival';
  if (path.startsWith('/world-events')) return 'world-events';
  if (path.startsWith('/blog') || path.startsWith('/p/')) return 'travelogue';
  return null;
}

function routeCoversGlobe(scene) {
  const kind = globeCoveringRouteKind(scene.pathname);
  if (!kind) return false;
  const placeFamily = kind === 'place-detail' || kind === 'reviews' || kind === 'planner';
  if (placeFamily && scene.placeDetailSuppressed) return false;
  return true;
}

/**
 * @param {object} [scene]
 * @param {string} [scene.pathname]
 * @param {boolean} [scene.flightCinemaActive] flight arc must keep painting
 * @param {boolean} [scene.tourPlaybackActive] 3D tour camera is the globe itself
 * @param {boolean} [scene.summaryPlaceCardOpen]
 * @param {boolean} [scene.placeDetailSuppressed] `/place` URL but only the summary card is mounted
 * @param {{ kind?: string, id?: string, coverRatio?: number, dimsOnly?: boolean }[]} [scene.overlays]
 */
export function shouldSleepGlobe(scene = {}) {
  if (scene.flightCinemaActive) return false;

  const overlays = Array.isArray(scene.overlays) ? scene.overlays : [];
  if (overlays.some((overlay) => overlayCoversGlobe(overlay))) return true;

  // Orbit playback paints on the globe. A covering sheet is a separate overlay above.
  if (scene.tourPlaybackActive && !routeCoversGlobe(scene)) return false;

  return routeCoversGlobe(scene);
}

export function buildHomeGlobeSleepScene({
  pathname = '/',
  viewportWidth = 1280,
  viewportHeight = 800,
  flightCinemaActive = false,
  summaryPlaceCardOpen = false,
  placeDetailSuppressed = false,
  tourPlaybackActive = false,
  chatOpen = false,
  logoPanelOpen = false,
  serviceSheetOpen = false,
  plannerOverlayOpen = false,
} = {}) {
  const overlays = [];
  if (summaryPlaceCardOpen) {
    overlays.push({
      kind: SUMMARY_PLACE_CARD_KIND,
      coverRatio: summaryPlaceCardCoverRatio(viewportWidth, viewportHeight),
    });
  }
  if (chatOpen) {
    overlays.push({ kind: 'chat', coverRatio: 1 });
  }
  if (logoPanelOpen) {
    overlays.push({
      kind: 'logo-drawer',
      coverRatio: logoDrawerCoverRatio(viewportWidth),
    });
  }
  if (serviceSheetOpen) {
    overlays.push({
      kind: 'tour-3d',
      coverRatio: sideSheetCoverRatio(viewportWidth),
    });
  }
  if (plannerOverlayOpen) {
    overlays.push({ kind: 'planner', coverRatio: 1 });
  }
  return {
    pathname,
    viewportWidth,
    viewportHeight,
    flightCinemaActive,
    summaryPlaceCardOpen,
    placeDetailSuppressed,
    tourPlaybackActive,
    overlays,
  };
}
