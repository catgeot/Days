import { isGlobeIntroEnabled, isGlobeIntroQueryOn } from './globeFlytoIntroGate.js';

let arrivalSlugForVisit = null;
const listeners = new Set();

function normalizeSlug(slug) {
  return String(slug || '').trim().toLowerCase();
}

export function subscribeGlobeIntroWatchArrival(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getGlobeIntroWatchArrivalSnapshot() {
  return arrivalSlugForVisit;
}

function notifyGlobeIntroWatchArrival() {
  for (const listener of listeners) {
    try {
      listener();
    } catch (err) {
      console.error('[globe-intro] watch arrival listener failed', err);
    }
  }
}

/** Set when the home globe intro actually starts (fly or reduced-motion pin). */
export function setGlobeIntroWatchArrivalSlug(slug) {
  const next = normalizeSlug(slug);
  const prev = arrivalSlugForVisit;
  arrivalSlugForVisit = next || null;
  if (prev !== arrivalSlugForVisit) notifyGlobeIntroWatchArrival();
}

export function clearGlobeIntroWatchArrivalSlug() {
  if (!arrivalSlugForVisit) return;
  arrivalSlugForVisit = null;
  notifyGlobeIntroWatchArrival();
}

/**
 * Move the card whose slug matches the intro arrival to index 0 among destinations.
 * Preserves relative order of all other items; no add/remove.
 */
export function reorderHomeWatchDestinationsForGlobeIntro(destinations, arrivalSlug) {
  const slug = normalizeSlug(arrivalSlug);
  if (!slug || !Array.isArray(destinations) || destinations.length < 2) {
    return destinations;
  }
  const index = destinations.findIndex((item) => normalizeSlug(item?.slug) === slug);
  if (index <= 0) return destinations;
  const matched = destinations[index];
  const head = destinations.slice(0, index);
  const tail = destinations.slice(index + 1);
  return [matched, ...head, ...tail];
}

export function shouldReorderHomeWatchForGlobeIntro({
  envOn = false,
  search = '',
  arrivalSlug = null,
} = {}) {
  if (!isGlobeIntroEnabled({ envOn, search })) return false;
  return Boolean(normalizeSlug(arrivalSlug || arrivalSlugForVisit));
}

export function resolveGlobeIntroWatchArrivalSlug({
  envOn = false,
  search = '',
  arrivalSlug = null,
} = {}) {
  if (!shouldReorderHomeWatchForGlobeIntro({ envOn, search, arrivalSlug })) return '';
  return normalizeSlug(arrivalSlug || arrivalSlugForVisit);
}

/**
 * Horizontal watch rows keep scrollLeft when React reorders <li> siblings, so the
 * viewport can still show the old “second tile” offset (~one card width) after
 * the intro arrival card moves to DOM index 0.
 */
function shouldExposeGlobeIntroWatchQa() {
  if (typeof window === 'undefined') return false;
  if (!isGlobeIntroQueryOn(window.location.search)) return false;
  if (import.meta.env.DEV) return true;
  try {
    return window.sessionStorage?.getItem('gateo_qa') === '1';
  } catch {
    return false;
  }
}

/** E2E / QA preview (`?globe_intro=1` + gateo_qa or DEV): simulate intro arrival without map fly. */
export function exposeGlobeIntroWatchQaHooks() {
  if (typeof window === 'undefined' || !shouldExposeGlobeIntroWatchQa()) return;
  if (window.__gateoGlobeIntroWatchQa) return;
  window.__gateoGlobeIntroWatchQa = {
    setArrivalSlug: setGlobeIntroWatchArrivalSlug,
    clearArrivalSlug: clearGlobeIntroWatchArrivalSlug,
  };
}

export function resetHomeWatchRowScrollLeft(scroller, reducedMotion = false) {
  if (!scroller) return;
  if (reducedMotion) {
    scroller.scrollLeft = 0;
    return;
  }
  try {
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  } catch {
    scroller.scrollLeft = 0;
  }
}