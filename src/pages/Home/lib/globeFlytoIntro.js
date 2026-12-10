import { MONTHLY_PICKS } from '../data/spotTraits.js';
import {
  GLOBE_INTRO_END_ZOOM,
  GLOBE_INTRO_FLY_MS,
  GLOBE_INTRO_MAX_MS,
  GLOBE_INTRO_QUIET_MS,
  GLOBE_INTRO_SAMPLE_MS,
  GLOBE_INTRO_START_ZOOM,
  writeGlobeIntroSeen,
} from './globeFlytoIntroGate.js';

export { writeGlobeIntroSeen };

const SEOUL_TZ = 'Asia/Seoul';

/** No eligible monthly pick — non-Japan, non-Korea hub from travelSpots SSOT. */
export const GLOBE_INTRO_FALLBACK_SLUG = 'vienna';

/** Home default globe center before intro flight (matches GLOBE_VIEW.default). */
export const GLOBE_INTRO_VIEW_DEFAULT = { lng: 0, lat: 20 };
/** Western Atlantic view when the default→dest ease would center Japan for too long. */
export const GLOBE_INTRO_VIEW_ATLANTIC = { lng: -62, lat: 14 };

const GLOBE_INTRO_JP_CENTER_BOX = { latMin: 24, latMax: 50, lngMin: 122, lngMax: 154 };

export function globeIntroExcludedCountry(spot) {
  if (!spot) return false;
  const en = String(spot.country_en || '').trim().toLowerCase();
  const ko = String(spot.country || '').trim();
  if (en === 'japan') return true;
  if (en === 'south korea' || en === 'korea') return true;
  if (ko === '일본') return true;
  if (ko === '한국' || ko === '대한민국' || ko === '남한') return true;
  return false;
}

export function globeIntroCenterInJapan(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= GLOBE_INTRO_JP_CENTER_BOX.latMin
    && lat <= GLOBE_INTRO_JP_CENTER_BOX.latMax
    && lng >= GLOBE_INTRO_JP_CENTER_BOX.lngMin
    && lng <= GLOBE_INTRO_JP_CENTER_BOX.lngMax
  );
}

/** Samples the intro ease curve; returns how many deciles center on Japan. */
export function globeIntroFlightJapanCenterHits(fromLng, fromLat, destination, flyMs = GLOBE_INTRO_FLY_MS) {
  const to = { lng: destination.lng, lat: destination.lat, zoom: GLOBE_INTRO_END_ZOOM };
  let hits = 0;
  for (let i = 0; i <= 10; i += 1) {
    const frame = globeIntroFlightFrame({
      from: { lng: fromLng, lat: fromLat, zoom: GLOBE_INTRO_START_ZOOM },
      to,
      durationMs: flyMs,
      elapsedMs: (flyMs * i) / 10,
    });
    if (globeIntroCenterInJapan(frame.lat, frame.lng)) hits += 1;
  }
  return hits;
}

export function globeIntroResolveFlyStart(destination, flyMs = GLOBE_INTRO_FLY_MS) {
  const defaultHits = globeIntroFlightJapanCenterHits(
    GLOBE_INTRO_VIEW_DEFAULT.lng,
    GLOBE_INTRO_VIEW_DEFAULT.lat,
    destination,
    flyMs,
  );
  if (defaultHits <= 1) return { ...GLOBE_INTRO_VIEW_DEFAULT };
  return { ...GLOBE_INTRO_VIEW_ATLANTIC };
}

/** Same rule as explore monthly cards (`monthlyPickDisplayName`). */
export function globeIntroDestinationName(spot, language = 'ko', slug = '') {
  const isEn = String(language || '').trim().toLowerCase().startsWith('en');
  if (isEn) {
    const en = String(spot?.name_en || '').trim();
    if (en) return en;
  }
  const ko = String(spot?.name || '').trim();
  if (ko) return ko;
  return String(slug || spot?.slug || '').trim();
}

/** Seoul calendar month, matching the explore monthly-pick key (`YYYY-MM`). */
export function seoulMonthKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SEOUL_TZ,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  if (!year || !month) return '';
  return `${year}-${month}`;
}

function buildIntroDestination(slug, spot, language, monthKey) {
  const lat = Number(spot?.lat);
  const lng = Number(spot?.lng);
  const displayName = globeIntroDestinationName(spot, language, slug);
  return { slug, name: displayName, displayName, lat, lng, monthKey };
}

function spotsBySlug(spots) {
  const bySlug = new Map();
  for (const spot of spots) {
    const slug = String(spot?.slug || '').toLowerCase();
    if (slug && !bySlug.has(slug)) bySlug.set(slug, spot);
  }
  return bySlug;
}

/**
 * Fixed hub when every monthly pick is Japan/Korea or lacks coordinates.
 * Uses `GLOBE_INTRO_FALLBACK_SLUG` (Vienna) then Paris from the spot catalog.
 */
export function pickGlobeIntroFallbackDestination({ spots = [], language = 'ko', monthKey = '' } = {}) {
  const bySlug = spotsBySlug(spots);
  for (const slug of [GLOBE_INTRO_FALLBACK_SLUG, 'paris']) {
    const spot = bySlug.get(slug);
    if (!spot || globeIntroExcludedCountry(spot)) continue;
    const lat = Number(spot?.lat);
    const lng = Number(spot?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    return buildIntroDestination(slug, spot, language, monthKey || 'fallback');
  }
  return null;
}

/**
 * First featured spot of this month that has coordinates.
 * Skips Japan and South Korea (list order). Falls back to Vienna/Paris hub.
 */
export function pickMonthlyIntroDestination({
  now = new Date(),
  picks = MONTHLY_PICKS,
  spots = [],
  language = 'ko',
} = {}) {
  const monthKey = seoulMonthKey(now);
  const entries = picks?.[monthKey];
  if (!monthKey || !Array.isArray(entries)) return null;
  const bySlug = spotsBySlug(spots);
  for (const entry of entries) {
    const slug = String(entry?.slug || '').toLowerCase();
    const spot = bySlug.get(slug);
    const lat = Number(spot?.lat);
    const lng = Number(spot?.lng);
    if (!slug || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (globeIntroExcludedCountry(spot)) continue;
    return buildIntroDestination(slug, spot, language, monthKey);
  }
  return pickGlobeIntroFallbackDestination({ spots, language, monthKey });
}

/**
 * @returns {{ action: 'off'|'fly'|'pin', reason?: string, markSeen?: boolean, restoreView?: boolean, destination?: object }}
 */
export function resolveGlobeIntroStart({
  gate,
  preempted = false,
  blockedUi = false,
  destination = null,
} = {}) {
  if (!gate?.run) {
    return { action: 'off', reason: gate?.reason || 'flag_off', markSeen: false, restoreView: false };
  }
  if (preempted) {
    return {
      action: 'off',
      reason: 'preempted',
      markSeen: gate.persistSeen !== false,
      restoreView: false,
    };
  }
  if (blockedUi) {
    return { action: 'off', reason: 'blocked_ui', markSeen: false, restoreView: Boolean(gate.startZoom != null) };
  }
  if (!destination) {
    return { action: 'off', reason: 'no_destination', markSeen: false, restoreView: Boolean(gate.startZoom != null) };
  }
  if (gate.reducedMotion) {
    return {
      action: 'pin',
      reason: 'reduced_motion',
      destination,
      markSeen: gate.persistSeen !== false,
      restoreView: false,
    };
  }
  const startCenter = globeIntroResolveFlyStart(destination);
  return {
    action: 'fly',
    reason: 'fly',
    destination,
    markSeen: gate.persistSeen !== false,
    restoreView: false,
    startZoom: GLOBE_INTRO_START_ZOOM,
    startCenter,
    endZoom: GLOBE_INTRO_END_ZOOM,
    quietMs: GLOBE_INTRO_QUIET_MS,
    flyMs: GLOBE_INTRO_FLY_MS,
    maxMs: GLOBE_INTRO_MAX_MS,
    // Decorative camera move. Leave it non-essential so reduced motion can drop it.
    essential: false,
  };
}

/** Ease-in-out zoom/center. Tests sample this; Mapbox's own curve can bow the real flight. */
export function globeIntroFlightFrame({ from, to, durationMs, elapsedMs }) {
  const duration = Number(durationMs) > 0 ? Number(durationMs) : 1;
  const u = Math.min(1, Math.max(0, Number(elapsedMs) / duration));
  const e = u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2;
  return {
    u: e,
    lng: from.lng + (to.lng - from.lng) * e,
    lat: from.lat + (to.lat - from.lat) * e,
    zoom: from.zoom + (to.zoom - from.zoom) * e,
  };
}

function browserTimers() {
  return {
    now: () => (typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now()),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: (fn, ms) => setInterval(fn, ms),
    clearInterval: (id) => clearInterval(id),
  };
}

function cameraOf(destination, zoom) {
  return {
    center: [destination.lng, destination.lat],
    zoom,
    pitch: 0,
    bearing: 0,
  };
}

/**
 * Runs one intro. `hooks.timers` is injectable. `release` cancels without marking seen
 * (StrictMode remount). `interrupt` stops in place and marks seen.
 */
export function runGlobeIntro(map, decision, hooks = {}) {
  const timers = hooks.timers || browserTimers();
  const samples = [];
  let phase = 'idle';
  let stopped = false;
  let sampleId = 0;
  let quietId = 0;
  let capId = 0;
  let flightT0 = 0;
  let moveEnd = null;
  const t0 = timers.now();

  const clearTimers = () => {
    if (quietId) timers.clearTimeout(quietId);
    if (capId) timers.clearTimeout(capId);
    if (sampleId) timers.clearInterval(sampleId);
    quietId = 0;
    capId = 0;
    sampleId = 0;
  };

  const unhookMove = () => {
    if (!moveEnd) return;
    try {
      map.off?.('moveend', moveEnd);
    } catch {
      // Map already removed.
    }
    moveEnd = null;
  };

  const sample = () => {
    let lng = null;
    let lat = null;
    let zoom = null;
    try {
      const center = map.getCenter?.();
      lng = center?.lng ?? null;
      lat = center?.lat ?? null;
      zoom = map.getZoom?.() ?? null;
    } catch {
      // Map already removed.
    }
    const row = { t: Math.max(0, timers.now() - t0), lng, lat, zoom, phase };
    samples.push(row);
    return row;
  };

  const shouldMarkSeen = decision.markSeen !== false;

  const finish = (reason) => {
    if (stopped) return;
    stopped = true;
    phase = reason === 'interrupt' ? 'cancelled' : 'done';
    clearTimers();
    unhookMove();
    try {
      hooks.onCameraLock?.(false);
    } catch (err) {
      console.error('[globe-intro] camera unlock failed', err);
    }
    sample();
    if (reason === 'interrupt') {
      if (shouldMarkSeen) {
        try {
          hooks.onSeen?.();
        } catch (err) {
          console.error('[globe-intro] seen flag failed', err);
        }
      }
      try {
        hooks.onInterrupt?.({ reason, samples });
      } catch (err) {
        console.error('[globe-intro] interrupt hook failed', err);
      }
      return;
    }
    if (shouldMarkSeen) {
      try {
        hooks.onSeen?.();
      } catch (err) {
        console.error('[globe-intro] seen flag failed', err);
      }
    }
    try {
      hooks.onPin?.(decision.destination);
    } catch (err) {
      console.error('[globe-intro] pin hook failed', err);
    }
    try {
      hooks.onDone?.({ reason, samples, elapsedMs: timers.now() - t0 });
    } catch (err) {
      console.error('[globe-intro] done hook failed', err);
    }
  };

  const jumpToPin = () => {
    map.jumpTo?.(cameraOf(decision.destination, decision.endZoom || GLOBE_INTRO_END_ZOOM));
  };

  if (!decision || decision.action === 'off') {
    return {
      phase: () => 'off',
      getSamples: () => samples,
      interrupt() { return false; },
      skip() { return false; },
      release() {},
    };
  }

  if (decision.action === 'pin') {
    phase = 'pin';
    try {
      jumpToPin();
    } catch (err) {
      console.error('[globe-intro] reduced-motion jump failed', err);
    }
    finish('reduced_motion');
    return {
      phase: () => phase,
      getSamples: () => samples.slice(),
      interrupt() { return false; },
      skip() { return false; },
      release() {},
    };
  }

  phase = 'quiet';
  sample();
  sampleId = timers.setInterval(sample, GLOBE_INTRO_SAMPLE_MS);

  const armFlightCap = () => {
    const capMs = decision.maxMs ?? GLOBE_INTRO_MAX_MS;
    if (capId) timers.clearTimeout(capId);
    capId = timers.setTimeout(() => {
      if (stopped) return;
      unhookMove();
      try {
        map.stop?.();
      } catch {
        // Map already removed.
      }
      try {
        jumpToPin();
      } catch (err) {
        console.error('[globe-intro] cap jump failed', err);
      }
      finish('cap');
    }, capMs);
  };

  const beginFly = () => {
    if (stopped) return;
    phase = 'flying';
    flightT0 = timers.now();
    try {
      hooks.onCameraLock?.(true);
    } catch (err) {
      console.error('[globe-intro] camera lock failed', err);
    }
    moveEnd = () => {
      if (stopped) return;
      const sinceFlight = flightT0 > 0 ? timers.now() - flightT0 : 0;
      if (sinceFlight > (decision.maxMs ?? GLOBE_INTRO_MAX_MS)) {
        try {
          jumpToPin();
        } catch (err) {
          console.error('[globe-intro] late moveend jump failed', err);
        }
        finish('cap');
        return;
      }
      finish('moveend');
    };
    try {
      map.once?.('moveend', moveEnd);
      map.flyTo?.({
        ...cameraOf(decision.destination, decision.endZoom || GLOBE_INTRO_END_ZOOM),
        duration: decision.flyMs || GLOBE_INTRO_FLY_MS,
        essential: false,
        curve: 1.15,
        padding: { top: 0, bottom: 0, left: 0, right: 0 },
      });
    } catch (err) {
      console.error('[globe-intro] flyTo failed', err);
      try {
        jumpToPin();
      } catch (jumpErr) {
        console.error('[globe-intro] fallback jump failed', jumpErr);
      }
      finish('fly_error');
      return;
    }
    armFlightCap();
  };

  quietId = timers.setTimeout(beginFly, decision.quietMs ?? GLOBE_INTRO_QUIET_MS);

  return {
    phase: () => phase,
    getSamples: () => samples.slice(),
    interrupt(via = 'pointer') {
      if (stopped) return false;
      phase = 'cancelled';
      unhookMove();
      try {
        map.stop?.();
      } catch {
        // Map already removed.
      }
      finish('interrupt');
      if (samples.length) samples[samples.length - 1].via = via;
      return true;
    },
    skip() {
      if (stopped) return false;
      unhookMove();
      try {
        map.stop?.();
      } catch {
        // Map already removed.
      }
      try {
        jumpToPin();
      } catch (err) {
        console.error('[globe-intro] skip jump failed', err);
      }
      finish('skip');
      return true;
    },
    release() {
      if (stopped) return;
      stopped = true;
      phase = 'released';
      clearTimers();
      unhookMove();
      try {
        hooks.onCameraLock?.(false);
      } catch {
        // Unmount path.
      }
    },
  };
}
