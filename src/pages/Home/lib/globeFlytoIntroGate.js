import { readGateoEnvFlag, GATEO_ENV_FLAG_NAMES } from '../../../shared/gateoFeatureFlags.js';

/** localStorage. First visit only — query `globe_intro=1` replays for preview. */
export const GLOBE_INTRO_SEEN_KEY = 'gateo_globe_intro_seen_v1';

export const GLOBE_INTRO_QUERY = 'globe_intro';

/** Quiet wait + fly. Cap is the hard stop (moveend or jump-to-pin). */
export const GLOBE_INTRO_QUIET_MS = 400;
export const GLOBE_INTRO_FLY_MS = 7200;
export const GLOBE_INTRO_MAX_MS = 8000;
export const GLOBE_INTRO_SAMPLE_MS = 250;

/** Below the home default (1.25). Map minZoom stays 1 unless this intro arms. */
export const GLOBE_INTRO_START_ZOOM = 0.55;
/** Above rotate resume (2.4) and full marker reveal (3.0) so the pin stays put. */
export const GLOBE_INTRO_END_ZOOM = 3.45;

export const GLOBE_INTRO_SKIP_LABEL = '건너뛸게요';
export const GLOBE_INTRO_SKIP_ARIA = '지구본 둘러보기를 건너뛸게요';
export const GLOBE_INTRO_SKIP_MIN_PX = 44;

function queryValue(search, name) {
  try {
    const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    return String(params.get(name) || '').trim().toLowerCase();
  } catch {
    return '';
  }
}

export function isGlobeIntroQueryOn(search) {
  const value = queryValue(search, GLOBE_INTRO_QUERY);
  return value === '1' || value === 'true' || value === 'yes';
}

export function isGlobeIntroQueryOff(search) {
  const value = queryValue(search, GLOBE_INTRO_QUERY);
  return value === '0' || value === 'false' || value === 'off';
}

/** Env flag, or `?globe_intro=1` so a preview build can show the intro without Vercel env. */
export function isGlobeIntroEnabled({ envOn = false, search = '' } = {}) {
  if (isGlobeIntroQueryOff(search)) return false;
  if (envOn) return true;
  return isGlobeIntroQueryOn(search);
}

export function readGlobeIntroEnvOn() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.GLOBE_INTRO);
}

export function readGlobeIntroSeen(storage) {
  if (!storage || typeof storage.getItem !== 'function') return false;
  try {
    return storage.getItem(GLOBE_INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeGlobeIntroSeen(storage) {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(GLOBE_INTRO_SEEN_KEY, '1');
  } catch {
    // Private mode / blocked storage — intro still ends, it just may replay.
  }
}

export function prefersReducedGlobeMotion(matchMedia) {
  if (typeof matchMedia !== 'function') return false;
  try {
    return matchMedia('(prefers-reduced-motion: reduce)')?.matches === true;
  } catch {
    return false;
  }
}

/** Share links already chose a camera. Parsed from the given search only. */
export function globeIntroHasExplicitView(search) {
  const lat = Number.parseFloat(queryValue(search, 'lat'));
  const lng = Number.parseFloat(queryValue(search, 'lng'));
  return Number.isFinite(lat) && Number.isFinite(lng);
}

export function isGlobeIntroSkipTarget(event) {
  const node = event?.target;
  if (!node || typeof node.closest !== 'function') return false;
  return Boolean(node.closest('[data-globe-intro-skip]'));
}

/**
 * Mount-time gate. No spot catalog — safe to import from the globe chunk when the flag is off.
 * `startZoom` is set only for a real flight so reduced-motion keeps today's initial camera.
 */
export function readGlobeIntroGate({
  envOn = false,
  search = '',
  storage = null,
  matchMedia = null,
  saveData = false,
} = {}) {
  if (!isGlobeIntroEnabled({ envOn, search })) {
    return { run: false, startZoom: null, reducedMotion: false, force: false, reason: 'flag_off' };
  }
  const force = isGlobeIntroQueryOn(search);
  if (!force && readGlobeIntroSeen(storage)) {
    return { run: false, startZoom: null, reducedMotion: false, force: false, reason: 'seen' };
  }
  if (globeIntroHasExplicitView(search)) {
    return { run: false, startZoom: null, reducedMotion: false, force, reason: 'explicit_view' };
  }
  if (saveData === true) {
    return { run: false, startZoom: null, reducedMotion: false, force, reason: 'save_data' };
  }
  const reducedMotion = prefersReducedGlobeMotion(matchMedia);
  if (reducedMotion) {
    return { run: true, startZoom: null, reducedMotion: true, force, reason: 'reduced_motion' };
  }
  return { run: true, startZoom: GLOBE_INTRO_START_ZOOM, reducedMotion: false, force, reason: 'fly' };
}
