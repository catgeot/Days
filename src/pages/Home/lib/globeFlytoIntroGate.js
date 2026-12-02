import { readGateoEnvFlag, GATEO_ENV_FLAG_NAMES } from '../../../shared/gateoFeatureFlags.js';

/** localStorage. First visit only — not written when `?globe_intro=1` preview is active. */
export const GLOBE_INTRO_SEEN_KEY = 'gateo_globe_intro_seen_v1';

export const GLOBE_INTRO_QUERY = 'globe_intro';

/**
 * `?globe_intro=1` — 플래그 OFF 프리뷰용(대표님 QA). 이 탭·이 로드에만 적용.
 * localStorage/sessionStorage·라우트 전파·URL strip 없음. VITE_GATEO_GLOBE_INTRO 정식 ON 또는 Stage 폐기 시 제거.
 */

/** Quiet wait + fly. Cap is the hard stop (moveend or jump-to-pin). */
export const GLOBE_INTRO_QUIET_MS = 400;
export const GLOBE_INTRO_FLY_MS = 7200;
export const GLOBE_INTRO_MAX_MS = 8000;
/** Map never became idle / intro never armed — restore home (not the in-flight cap). */
export const GLOBE_INTRO_ARM_GIVEUP_MS = 12000;
export const GLOBE_INTRO_SAMPLE_MS = 250;

/** Below the home default (1.25). Map minZoom stays 1 unless this intro arms. */
export const GLOBE_INTRO_START_ZOOM = 0.55;
/** Above rotate resume (2.4) and full marker reveal (3.0) so the pin stays put. */
export const GLOBE_INTRO_END_ZOOM = 3.45;

export const GLOBE_INTRO_SKIP_MIN_PX = 44;

/** After first paint / LCP — intro work (import, flyTo) must not run before this. */
export function waitForGlobeIntroPaintDeferral({ windowRef = typeof window !== 'undefined' ? window : null } = {}) {
  if (!windowRef) return Promise.resolve();
  return new Promise((resolve) => {
    const afterLoad = () => {
      if (typeof windowRef.requestIdleCallback === 'function') {
        windowRef.requestIdleCallback(() => resolve(), { timeout: 2000 });
        return;
      }
      windowRef.setTimeout(() => resolve(), 16);
    };
    if (windowRef.document?.readyState === 'complete') afterLoad();
    else windowRef.addEventListener('load', afterLoad, { once: true });
  });
}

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

/** Preview query only — no first-visit persistence for this page load. */
export function isGlobeIntroQueryPreview(search) {
  return isGlobeIntroQueryOn(search);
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

/** Writes seen only when the intro is not a `?globe_intro=1` preview load. */
export function maybeWriteGlobeIntroSeen(storage, gate) {
  if (gate?.persistSeen === false) return;
  writeGlobeIntroSeen(storage);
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
    return {
      run: false,
      startZoom: null,
      reducedMotion: false,
      force: false,
      queryPreview: false,
      persistSeen: false,
      reason: 'flag_off',
    };
  }
  const queryPreview = isGlobeIntroQueryPreview(search);
  const force = queryPreview;
  const persistSeen = !queryPreview;
  if (!force && readGlobeIntroSeen(storage)) {
    return {
      run: false,
      startZoom: null,
      reducedMotion: false,
      force: false,
      queryPreview: false,
      persistSeen: false,
      reason: 'seen',
    };
  }
  if (globeIntroHasExplicitView(search)) {
    return {
      run: false,
      startZoom: null,
      reducedMotion: false,
      force,
      queryPreview,
      persistSeen,
      reason: 'explicit_view',
    };
  }
  if (saveData === true) {
    return {
      run: false,
      startZoom: null,
      reducedMotion: false,
      force,
      queryPreview,
      persistSeen,
      reason: 'save_data',
    };
  }
  const reducedMotion = prefersReducedGlobeMotion(matchMedia);
  if (reducedMotion) {
    return {
      run: true,
      startZoom: null,
      reducedMotion: true,
      force,
      queryPreview,
      persistSeen,
      reason: 'reduced_motion',
    };
  }
  return {
    run: true,
    startZoom: GLOBE_INTRO_START_ZOOM,
    reducedMotion: false,
    force,
    queryPreview,
    persistSeen,
    reason: 'fly',
  };
}
