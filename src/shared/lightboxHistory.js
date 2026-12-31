import { createOverlayHistorySession, isOverlayHistoryState } from './overlayHistory.js';

/** History key for an open photo lightbox. Same URL as the page underneath. */
export const LIGHTBOX_HISTORY_KEY = 'gateoLightbox';

/** If history.back() never delivers popstate, drop the swallow listener. */
export const LIGHTBOX_HISTORY_SWALLOW_MS = 500;

export function isLightboxHistoryState(state) {
  return isOverlayHistoryState(state, LIGHTBOX_HISTORY_KEY);
}

/**
 * One same-URL history entry per open lightbox.
 * Photo changes must not call open() again.
 * iOS edge-swipe pops this entry; capture-phase popstate closes the lightbox
 * and stopImmediatePropagation keeps React Router on the current route.
 * Explicit close / unmount calls history.back() once so the stack stays balanced.
 * A route push while open leaves this entry underneath; dispose steps back once
 * and replaceState restores the new route over that slot.
 */
export function createLightboxHistorySession(win, options = {}) {
  return createOverlayHistorySession(win, {
    ...options,
    historyKey: LIGHTBOX_HISTORY_KEY,
    swallowTimeoutMs: options.swallowTimeoutMs ?? LIGHTBOX_HISTORY_SWALLOW_MS,
  });
}