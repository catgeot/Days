import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName.js';

const pending = new Set();

/** Same key the planner tab uses when a local-info button asks to run the toolkit. */
export function placePlannerRunKey(location) {
  return String(getPlaceUrlParam(location) || location?.slug || location?.id || '')
    .trim()
    .toLowerCase();
}

export function armPlacePlannerRun(location) {
  const key = placePlannerRunKey(location);
  if (key) pending.add(key);
  return key;
}

/** One-shot. A second read in the same tick does not run the toolkit again. */
export function takePlacePlannerRun(location) {
  const key = placePlannerRunKey(location);
  if (!key || !pending.has(key)) return false;
  pending.delete(key);
  return true;
}

export function openPlacePlanner(location, setMediaMode) {
  armPlacePlannerRun(location);
  setMediaMode?.('PLANNER');
}
