import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { GATEO_ENV_FLAG_NAMES } from '../../src/shared/gateoFeatureFlags.js';
import { MONTHLY_PICKS } from '../../src/pages/Home/data/spotTraits.js';
import {
  GLOBE_INTRO_END_ZOOM,
  GLOBE_INTRO_FLY_MS,
  GLOBE_INTRO_MAX_MS,
  GLOBE_INTRO_QUIET_MS,
  GLOBE_INTRO_SAMPLE_MS,
  GLOBE_INTRO_SEEN_KEY,
  GLOBE_INTRO_SKIP_MIN_PX,
  GLOBE_INTRO_START_ZOOM,
  readGlobeIntroEnvOn,
  readGlobeIntroGate,
  writeGlobeIntroSeen,
  maybeWriteGlobeIntroSeen,
  isGlobeIntroQueryPreview,
} from '../../src/pages/Home/lib/globeFlytoIntroGate.js';
import {
  GLOBE_INTRO_FALLBACK_SLUG,
  globeIntroExcludedCountry,
  globeIntroFlightFrame,
  globeIntroFlightJapanCenterHits,
  globeIntroDestinationName,
  globeIntroResolveFlyStart,
  pickGlobeIntroFallbackDestination,
  pickMonthlyIntroDestination,
  resolveGlobeIntroStart,
  runGlobeIntro,
  seoulMonthKey,
} from '../../src/pages/Home/lib/globeFlytoIntro.js';

const FLAG = GATEO_ENV_FLAG_NAMES.GLOBE_INTRO;

function memoryStorage(seed = {}) {
  const data = { ...seed };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
    data,
  };
}

function createClock(start = 0) {
  let now = start;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, at: now + ms, interval: false });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, at: now + ms, interval: true, every: ms });
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    advance(ms) {
      const end = now + ms;
      let guard = 0;
      while (guard < 100000) {
        guard += 1;
        let next = null;
        for (const [id, timer] of timers) {
          if (timer.at > end) continue;
          if (!next || timer.at < next.at || (timer.at === next.at && id < next.id)) {
            next = { id, ...timer };
          }
        }
        if (!next) break;
        now = next.at;
        if (next.interval) {
          const current = timers.get(next.id);
          if (current) timers.set(next.id, { ...current, at: now + current.every });
        } else {
          timers.delete(next.id);
        }
        next.fn();
      }
      now = end;
    },
  };
}

function createFakeMap(clock, { emitMoveEnd = true } = {}) {
  const state = {
    lng: 0,
    lat: 20,
    zoom: GLOBE_INTRO_START_ZOOM,
    fly: null,
    moveend: null,
    stops: 0,
    flyCalls: [],
    jumpCalls: [],
  };
  const sync = () => {
    if (!state.fly || state.fly.done) return;
    const elapsed = clock.now() - state.fly.start;
    const frame = globeIntroFlightFrame({
      from: state.fly.from,
      to: {
        lng: state.fly.opts.center[0],
        lat: state.fly.opts.center[1],
        zoom: state.fly.opts.zoom,
      },
      durationMs: state.fly.opts.duration,
      elapsedMs: elapsed,
    });
    state.lng = frame.lng;
    state.lat = frame.lat;
    state.zoom = frame.zoom;
    if (emitMoveEnd && elapsed >= state.fly.opts.duration) {
      state.fly.done = true;
      const fn = state.moveend;
      state.moveend = null;
      fn?.();
    }
  };
  return {
    state,
    getCenter() {
      sync();
      return { lng: state.lng, lat: state.lat };
    },
    getZoom() {
      sync();
      return state.zoom;
    },
    flyTo(opts) {
      state.flyCalls.push(opts);
      state.fly = {
        opts,
        start: clock.now(),
        from: { lng: state.lng, lat: state.lat, zoom: state.zoom },
        done: false,
      };
    },
    jumpTo(opts) {
      state.jumpCalls.push(opts);
      state.fly = null;
      state.lng = opts.center[0];
      state.lat = opts.center[1];
      state.zoom = opts.zoom;
    },
    stop() {
      sync();
      state.stops += 1;
      state.fly = null;
    },
    once(event, fn) {
      if (event === 'moveend') state.moveend = fn;
    },
    off(event, fn) {
      if (event === 'moveend' && state.moveend === fn) state.moveend = null;
    },
  };
}

const DEST = { slug: 'sapporo', name: '삿포로', lat: 43.0618, lng: 141.3545, monthKey: '2026-12' };

function flyDecision(extra = {}) {
  return resolveGlobeIntroStart({
    gate: {
      run: true,
      startZoom: GLOBE_INTRO_START_ZOOM,
      reducedMotion: false,
      force: false,
      queryPreview: false,
      persistSeen: true,
      reason: 'fly',
    },
    destination: DEST,
    ...extra,
  });
}

test('flag off does not arm or move the camera', () => {
  const storage = memoryStorage();
  const gate = readGlobeIntroGate({ envOn: false, search: '', storage, saveData: false });
  assert.equal(gate.run, false);
  assert.equal(gate.reason, 'flag_off');
  assert.equal(gate.startZoom, null);
  const decision = resolveGlobeIntroStart({ gate, destination: DEST });
  assert.equal(decision.action, 'off');
  const clock = createClock();
  const map = createFakeMap(clock);
  const handle = runGlobeIntro(map, decision, { timers: clock });
  clock.advance(GLOBE_INTRO_MAX_MS + 500);
  assert.equal(handle.phase(), 'off');
  assert.equal(map.state.flyCalls.length, 0);
  assert.equal(map.state.jumpCalls.length, 0);
  assert.equal(map.state.stops, 0);
  assert.equal(storage.data[GLOBE_INTRO_SEEN_KEY], undefined);
});

test('intro runs once, then the seen flag blocks a second start', () => {
  const storage = memoryStorage();
  const first = readGlobeIntroGate({ envOn: true, search: '', storage });
  assert.equal(first.run, true);
  assert.equal(first.reason, 'fly');
  const clock = createClock();
  const map = createFakeMap(clock);
  let seenWrites = 0;
  runGlobeIntro(map, flyDecision(), {
    timers: clock,
    onSeen: () => {
      seenWrites += 1;
      writeGlobeIntroSeen(storage);
    },
  });
  clock.advance(GLOBE_INTRO_MAX_MS);
  assert.equal(storage.data[GLOBE_INTRO_SEEN_KEY], '1');
  assert.equal(seenWrites, 1);
  const second = readGlobeIntroGate({ envOn: true, search: '', storage });
  assert.equal(second.run, false);
  assert.equal(second.reason, 'seen');
  const again = resolveGlobeIntroStart({ gate: second, destination: DEST });
  assert.equal(again.action, 'off');
  const replay = readGlobeIntroGate({ envOn: false, search: '?globe_intro=1', storage });
  assert.equal(replay.run, true);
  assert.equal(replay.force, true);
  assert.equal(replay.queryPreview, true);
  assert.equal(replay.persistSeen, false);
});

test('?globe_intro=1 preview does not persist seen or call onSeen', () => {
  const storage = memoryStorage();
  const gate = readGlobeIntroGate({ envOn: false, search: '?globe_intro=1', storage });
  assert.equal(gate.persistSeen, false);
  const decision = resolveGlobeIntroStart({ gate, destination: DEST });
  assert.equal(decision.markSeen, false);
  const clock = createClock();
  const map = createFakeMap(clock);
  let seenHook = 0;
  runGlobeIntro(map, decision, {
    timers: clock,
    onSeen: () => {
      seenHook += 1;
      maybeWriteGlobeIntroSeen(storage, gate);
    },
  });
  clock.advance(GLOBE_INTRO_MAX_MS);
  assert.equal(seenHook, 0);
  assert.equal(storage.data[GLOBE_INTRO_SEEN_KEY], undefined);
  const sessionKeys = [];
  const sessionStorage = {
    setItem: (key) => sessionKeys.push(key),
  };
  assert.equal(isGlobeIntroQueryPreview('?globe_intro=1'), true);
  assert.equal(sessionKeys.length, 0);
});

test('?globe_intro=1 with reduced motion still pins without flying', () => {
  const matchMedia = (query) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
  });
  const gate = readGlobeIntroGate({
    envOn: false,
    search: '?globe_intro=1',
    storage: memoryStorage(),
    matchMedia,
  });
  assert.equal(gate.run, true);
  assert.equal(gate.reducedMotion, true);
  assert.equal(gate.persistSeen, false);
  const decision = resolveGlobeIntroStart({ gate, destination: DEST });
  assert.equal(decision.action, 'pin');
  assert.equal(decision.markSeen, false);
  const clock = createClock();
  const map = createFakeMap(clock);
  runGlobeIntro(map, decision, { timers: clock, onSeen: () => {} });
  assert.equal(map.state.flyCalls.length, 0);
  assert.equal(map.state.jumpCalls.length, 1);
});

test('query preview gate never owns intro analytics hooks', () => {
  const globes = fs
    .readFileSync(new URL('../../src/pages/Home/lib/globeFlytoIntro.js', import.meta.url), 'utf8');
  const gate = fs
    .readFileSync(new URL('../../src/pages/Home/lib/globeFlytoIntroGate.js', import.meta.url), 'utf8');
  const mapbox = fs
    .readFileSync(new URL('../../src/pages/Home/components/HomeGlobeMapbox.jsx', import.meta.url), 'utf8');
  const joined = `${globes}\n${gate}\n${mapbox}`;
  assert.doesNotMatch(joined, /globe[_-]?intro.*(?:gtag|dataLayer|trackEvent|analytics)/i);
  assert.doesNotMatch(joined, /(?:gtag|trackEvent)\(.*intro/i);
});

test('pointer, wheel, and key interrupts stop the flight in place', () => {
  for (const via of ['pointer', 'wheel', 'key']) {
    const clock = createClock();
    const map = createFakeMap(clock);
    const handle = runGlobeIntro(map, flyDecision(), { timers: clock, onSeen: () => {} });
    clock.advance(GLOBE_INTRO_QUIET_MS + 1000);
    const zoomAtStop = map.getZoom();
    const centerAtStop = map.getCenter();
    assert.ok(zoomAtStop > GLOBE_INTRO_START_ZOOM);
    assert.ok(zoomAtStop < GLOBE_INTRO_END_ZOOM);
    assert.equal(handle.interrupt(via), true);
    const samplesAtStop = handle.getSamples();
    clock.advance(3000);
    assert.equal(map.getZoom(), zoomAtStop);
    assert.equal(map.getCenter().lat, centerAtStop.lat);
    assert.equal(map.getCenter().lng, centerAtStop.lng);
    assert.ok(map.state.stops >= 1);
    assert.notEqual(map.getZoom(), GLOBE_INTRO_END_ZOOM);
    assert.equal(handle.phase(), 'cancelled');
    assert.equal(samplesAtStop[samplesAtStop.length - 1].via, via);
    assert.equal(handle.interrupt(via), false);
  }
});

test('reduced motion jumps to the pin and does not fly', () => {
  const matchMedia = (query) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
  });
  const gate = readGlobeIntroGate({
    envOn: true,
    search: '',
    storage: memoryStorage(),
    matchMedia,
  });
  assert.equal(gate.run, true);
  assert.equal(gate.reducedMotion, true);
  assert.equal(gate.startZoom, null);
  const decision = resolveGlobeIntroStart({ gate, destination: DEST });
  assert.equal(decision.action, 'pin');
  const clock = createClock();
  const map = createFakeMap(clock);
  let pinned = null;
  const handle = runGlobeIntro(map, decision, {
    timers: clock,
    onPin: (dest) => {
      pinned = dest;
    },
    onSeen: () => {},
  });
  assert.equal(map.state.flyCalls.length, 0);
  assert.equal(map.state.jumpCalls.length, 1);
  assert.equal(map.state.jumpCalls[0].zoom, GLOBE_INTRO_END_ZOOM);
  assert.equal(map.state.jumpCalls[0].center[0], DEST.lng);
  assert.equal(map.state.jumpCalls[0].center[1], DEST.lat);
  assert.equal(pinned?.slug, DEST.slug);
  assert.equal(handle.phase(), 'done');
  const moving = handle.getSamples().filter((row) => row.phase === 'flying');
  assert.equal(moving.length, 0);
});

test('flight samples stay inside 8s and end on the destination pin', () => {
  assert.ok(GLOBE_INTRO_FLY_MS <= GLOBE_INTRO_MAX_MS);
  assert.equal(GLOBE_INTRO_MAX_MS, 8000);
  assert.equal(GLOBE_INTRO_SAMPLE_MS, 250);
  const clock = createClock();
  const map = createFakeMap(clock);
  let pinned = null;
  let elapsed = null;
  const handle = runGlobeIntro(map, flyDecision(), {
    timers: clock,
    onPin: (dest) => {
      pinned = dest;
    },
    onSeen: () => {},
    onDone: ({ elapsedMs }) => {
      elapsed = elapsedMs;
    },
  });
  const series = [];
  const budget = GLOBE_INTRO_QUIET_MS + GLOBE_INTRO_MAX_MS + GLOBE_INTRO_SAMPLE_MS;
  for (let t = 0; t <= budget; t += GLOBE_INTRO_SAMPLE_MS) {
    clock.advance(GLOBE_INTRO_SAMPLE_MS);
    series.push({ t: clock.now(), ...map.getCenter(), zoom: map.getZoom(), phase: handle.phase() });
    if (handle.phase() === 'done') break;
  }
  assert.equal(handle.phase(), 'done');
  assert.equal(map.state.flyCalls.length, 1);
  assert.equal(map.state.flyCalls[0].essential, false);
  assert.equal(map.state.flyCalls[0].duration, GLOBE_INTRO_FLY_MS);
  assert.ok(series.length >= 3);
  assert.ok(series[1].zoom > GLOBE_INTRO_START_ZOOM);
  assert.ok(series[1].zoom < series.at(-1).zoom);
  const end = series.at(-1);
  const flightDoneBy = Math.max(0, end.t - GLOBE_INTRO_QUIET_MS);
  assert.ok(flightDoneBy <= GLOBE_INTRO_MAX_MS, `flight ended at ${flightDoneBy}ms`);
  assert.ok(elapsed <= GLOBE_INTRO_QUIET_MS + GLOBE_INTRO_MAX_MS + 50);
  assert.ok(Math.abs(end.lat - DEST.lat) < 0.02);
  assert.ok(Math.abs(end.lng - DEST.lng) < 0.02);
  assert.ok(Math.abs(end.zoom - GLOBE_INTRO_END_ZOOM) < 0.02);
  assert.equal(pinned.slug, DEST.slug);
  const logged = handle.getSamples().filter((_, index) => index % 4 === 0 || index === handle.getSamples().length - 1);
  console.log(`globe-intro-samples ${JSON.stringify(logged.map((row) => ({
    t: Math.round(row.t),
    lat: row.lat == null ? null : Number(row.lat.toFixed(3)),
    lng: row.lng == null ? null : Number(row.lng.toFixed(3)),
    zoom: row.zoom == null ? null : Number(row.zoom.toFixed(3)),
    phase: row.phase,
  })))}`);
});

test('a missed moveend still pins by the 8s cap from flight start', () => {
  const clock = createClock();
  const map = createFakeMap(clock, { emitMoveEnd: false });
  let pinned = false;
  let capAt = null;
  runGlobeIntro(map, flyDecision(), {
    timers: clock,
    onPin: () => {
      pinned = true;
    },
    onSeen: () => {},
    onDone: ({ reason, elapsedMs }) => {
      if (reason === 'cap') capAt = elapsedMs;
    },
  });
  clock.advance(GLOBE_INTRO_QUIET_MS + GLOBE_INTRO_MAX_MS - 1);
  assert.equal(pinned, false);
  clock.advance(1);
  assert.equal(pinned, true);
  assert.equal(map.getZoom(), GLOBE_INTRO_END_ZOOM);
  assert.ok(Math.abs(map.getCenter().lat - DEST.lat) < 0.001);
  assert.ok(capAt != null);
  assert.ok(capAt - GLOBE_INTRO_QUIET_MS <= GLOBE_INTRO_MAX_MS + 5);
});

test('this month uses the first featured destination that has coordinates', () => {
  const now = new Date('2026-12-02T12:00:00+09:00');
  assert.equal(seoulMonthKey(now), '2026-12');
  const month = MONTHLY_PICKS['2026-12'];
  assert.ok(Array.isArray(month) && month.length > 0);
  const dest = pickMonthlyIntroDestination({
    now,
    spots: [
      {
        slug: month[0].slug,
        name: '삿포로',
        lat: 43.0618,
        lng: 141.3545,
        country: '일본',
        country_en: 'Japan',
      },
      {
        slug: month[1].slug,
        name: '빈',
        name_en: 'Vienna',
        lat: 48.2082,
        lng: 16.3738,
        country: '오스트리아',
        country_en: 'Austria',
      },
    ],
  });
  assert.equal(dest.slug, month[1].slug);
  assert.equal(dest.monthKey, '2026-12');
  const skipped = pickMonthlyIntroDestination({
    now,
    spots: [{ slug: month[1].slug, name: '다음', lat: 1, lng: 2, country: '오스트리아', country_en: 'Austria' }],
  });
  assert.equal(skipped.slug, month[1].slug);
});

test('monthly intro skips Japan and South Korea by country on spots', () => {
  assert.equal(globeIntroExcludedCountry({ country_en: 'Japan' }), true);
  assert.equal(globeIntroExcludedCountry({ country: '일본' }), true);
  assert.equal(globeIntroExcludedCountry({ country_en: 'South Korea' }), true);
  assert.equal(globeIntroExcludedCountry({ country: '한국' }), true);
  assert.equal(globeIntroExcludedCountry({ country_en: 'Austria' }), false);
  const now = new Date('2026-12-02T12:00:00+09:00');
  const month = MONTHLY_PICKS['2026-12'];
  const dest = pickMonthlyIntroDestination({
    now,
    spots: month.map((entry) => {
      const slug = entry.slug;
      if (slug === 'sapporo') {
        return { slug, name: '삿포로', lat: 43.06, lng: 141.35, country: '일본', country_en: 'Japan' };
      }
      if (slug === 'vienna') {
        return { slug, name: '빈', lat: 48.2082, lng: 16.3738, country: '오스트리아', country_en: 'Austria' };
      }
      if (slug === 'seoul') {
        return { slug, name: '서울', lat: 37.56, lng: 126.97, country: '한국', country_en: 'South Korea' };
      }
      return { slug, name: slug, lat: 10, lng: 10, country: '프랑스', country_en: 'France' };
    }),
  });
  assert.equal(dest.slug, 'vienna');
});

test('fallback hub is Vienna then Paris when monthly list has no eligible pick', () => {
  const spots = [
    { slug: 'vienna', name: '빈', lat: 48.2082, lng: 16.3738, country: '오스트리아', country_en: 'Austria' },
    { slug: 'paris', name: '파리', lat: 48.8566, lng: 2.3522, country: '프랑스', country_en: 'France' },
  ];
  const hit = pickGlobeIntroFallbackDestination({ spots, monthKey: '2026-12' });
  assert.equal(hit.slug, GLOBE_INTRO_FALLBACK_SLUG);
  assert.equal(hit.monthKey, '2026-12');
  const parisOnly = pickGlobeIntroFallbackDestination({
    spots: [{ slug: 'paris', name: '파리', lat: 48.8566, lng: 2.3522, country: '프랑스', country_en: 'France' }],
  });
  assert.equal(parisOnly.slug, 'paris');
  const none = pickGlobeIntroFallbackDestination({
    spots: [{ slug: 'sapporo', name: '삿포로', lat: 43, lng: 141, country: '일본', country_en: 'Japan' }],
  });
  assert.equal(none, null);
});

test('intro fly start avoids dwelling on Japan for December Vienna target', () => {
  const vienna = { slug: 'vienna', lat: 48.2082, lng: 16.3738 };
  const sapporo = { slug: 'sapporo', lat: 43.0618, lng: 141.3545 };
  assert.ok(globeIntroFlightJapanCenterHits(0, 20, sapporo) > 1);
  assert.ok(globeIntroFlightJapanCenterHits(0, 20, vienna) <= 1);
  const start = globeIntroResolveFlyStart(vienna);
  assert.ok(globeIntroFlightJapanCenterHits(start.lng, start.lat, vienna) <= 1);
  const gate = readGlobeIntroGate({ envOn: true, search: '', storage: memoryStorage() });
  const decision = resolveGlobeIntroStart({ gate, destination: vienna });
  assert.equal(decision.action, 'fly');
  assert.ok(decision.startCenter);
  assert.ok(globeIntroFlightJapanCenterHits(decision.startCenter.lng, decision.startCenter.lat, vienna) <= 1);
});

test('explicit view, save-data, and query off keep the current camera', () => {
  const storage = memoryStorage();
  assert.equal(readGlobeIntroGate({ envOn: true, search: '?lat=35&lng=139', storage }).reason, 'explicit_view');
  assert.equal(readGlobeIntroGate({ envOn: true, search: '', storage, saveData: true }).reason, 'save_data');
  assert.equal(readGlobeIntroGate({ envOn: true, search: '?globe_intro=0', storage }).reason, 'flag_off');
  const preempted = resolveGlobeIntroStart({
    gate: { run: true, startZoom: GLOBE_INTRO_START_ZOOM, reducedMotion: false },
    preempted: true,
    destination: DEST,
  });
  assert.equal(preempted.action, 'off');
  assert.equal(preempted.markSeen, true);
  assert.equal(preempted.restoreView, false);
});

test('skip control copy is i18n Korean 해요체, English label, 44px min', () => {
  const ko = JSON.parse(
    fs.readFileSync(new URL('../../src/i18n/locales/ko.json', import.meta.url), 'utf8'),
  );
  const en = JSON.parse(
    fs.readFileSync(new URL('../../src/i18n/locales/en.json', import.meta.url), 'utf8'),
  );
  assert.match(String(ko.home.globeIntro.skip), /요$/);
  assert.match(String(ko.home.globeIntro.skipAria), /요$/);
  assert.equal(String(en.home.globeIntro.skip), 'Skip intro');
  assert.equal(String(en.home.globeIntro.skipAria), 'Skip the globe intro');
  assert.ok(GLOBE_INTRO_SKIP_MIN_PX >= 44);
});

test('English locale uses the same display name as monthly cards', () => {
  const spot = { slug: 'sapporo', name: '삿포로', name_en: 'Sapporo', lat: 43.0618, lng: 141.3545 };
  assert.equal(globeIntroDestinationName(spot, 'ko', 'sapporo'), '삿포로');
  assert.equal(globeIntroDestinationName(spot, 'en', 'sapporo'), 'Sapporo');
  const ko = pickMonthlyIntroDestination({
    now: new Date('2026-12-02T12:00:00+09:00'),
    spots: [spot],
    language: 'ko',
  });
  const en = pickMonthlyIntroDestination({
    now: new Date('2026-12-02T12:00:00+09:00'),
    spots: [spot],
    language: 'en',
  });
  assert.equal(ko.name, '삿포로');
  assert.equal(en.name, 'Sapporo');
});

test('intro flyTo stays non-essential while existing globe flights keep essential: true', () => {
  const intro = fs.readFileSync(new URL('../../src/pages/Home/lib/globeFlytoIntro.js', import.meta.url), 'utf8');
  const flyCall = intro.slice(intro.indexOf('map.flyTo?.('));
  assert.match(flyCall, /essential:\s*false/);
  assert.doesNotMatch(flyCall.slice(0, flyCall.indexOf('padding:')), /essential:\s*true/);
  const globe = fs.readFileSync(new URL('../../src/pages/Home/components/HomeGlobeMapbox.jsx', import.meta.url), 'utf8');
  const essentialTrue = globe.match(/essential:\s*true/g) || [];
  assert.ok(essentialTrue.length >= 7, `expected existing essential: true calls, saw ${essentialTrue.length}`);
});

test('unset env flag reads as off', () => {
  globalThis.__VITE_ENV__ = globalThis.__VITE_ENV__ || {};
  const prev = globalThis.__VITE_ENV__[FLAG];
  globalThis.__VITE_ENV__[FLAG] = '';
  assert.equal(readGlobeIntroEnvOn(), false);
  globalThis.__VITE_ENV__[FLAG] = '1';
  assert.equal(readGlobeIntroEnvOn(), true);
  globalThis.__VITE_ENV__[FLAG] = '0';
  assert.equal(readGlobeIntroEnvOn(), false);
  if (prev === undefined) delete globalThis.__VITE_ENV__[FLAG];
  else globalThis.__VITE_ENV__[FLAG] = prev;
});
