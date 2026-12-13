/**
 * Gallery home (GALLERY media mode) only — not review / sketch / video / planner / events sub-tabs.
 * @param {string | null | undefined} mediaMode
 */
export function isPlaceFloatingToolbarVisibleForMediaMode(mediaMode) {
  return mediaMode === 'GALLERY';
}