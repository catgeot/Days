import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { tripWindowPersistBuildFlag } from '../lib/gateo-vercel-build-env.mjs';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoTripWindowPersistEnabled,
} from '../../src/shared/gateoFeatureFlags.js';
import {
  TRIP_WINDOW_STORAGE_KEY,
  clearTripWindow,
  readTripWindow,
  writeTripWindow,
} from '../../src/shared/tripWindowStore.js';
import { defaultMrtStayDates } from '../../src/utils/fetchMrtStays.js';
import { todayYmdKst } from '../../src/shared/tripWindow.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

function makeMemStorage() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function addDaysYmd(ymd, days) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

test('trip-window flag is off in production even when env is 1', () => {
  assert.equal(
    tripWindowPersistBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_TRIP_WINDOW_PERSIST: '1' }),
    '',
  );
  assert.equal(tripWindowPersistBuildFlag({ VERCEL_ENV: 'production' }), '');
  assert.equal(
    tripWindowPersistBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_TRIP_WINDOW_PERSIST: '0' }),
    '',
  );
  assert.equal(tripWindowPersistBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(tripWindowPersistBuildFlag({ VITE_GATEO_TRIP_WINDOW_PERSIST: '1' }), '1');
  assert.equal(tripWindowPersistBuildFlag({}), '');
  assert.equal(tripWindowPersistBuildFlag({ VITE_GATEO_TRIP_WINDOW_PERSIST: 'false' }), '');
});

test('runtime flag follows baked env and defaults off', () => {
  const key = GATEO_ENV_FLAG_NAMES.TRIP_WINDOW_PERSIST;
  const prev = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '';
  assert.equal(isGateoTripWindowPersistEnabled(), false);
  globalThis.__VITE_ENV__[key] = '1';
  assert.equal(isGateoTripWindowPersistEnabled(), true);
  globalThis.__VITE_ENV__[key] = prev ?? '';
});

test('trip window store read/write and validation', () => {
  const key = GATEO_ENV_FLAG_NAMES.TRIP_WINDOW_PERSIST;
  const prevFlag = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '1';

  const storage = makeMemStorage();
  const now = Date.now();
  const today = todayYmdKst(new Date(now));
  const checkIn = addDaysYmd(today, 10);
  const checkOut = addDaysYmd(checkIn, 3);

  assert.equal(readTripWindow(storage, now), null);
  writeTripWindow(
    { checkIn, checkOut, adults: 3, children: 1 },
    storage,
    now,
  );
  const stored = readTripWindow(storage, now);
  assert.ok(stored);
  assert.equal(stored.checkIn, checkIn);
  assert.equal(stored.checkOut, checkOut);
  assert.equal(stored.adults, 3);
  assert.equal(stored.children, 1);

  writeTripWindow({ adults: 2 }, storage, now + 1000);
  const merged = readTripWindow(storage, now + 1000);
  assert.equal(merged.adults, 2);
  assert.equal(merged.checkIn, checkIn);

  clearTripWindow(storage);
  assert.equal(storage.getItem(TRIP_WINDOW_STORAGE_KEY), null);

  storage.setItem(
    TRIP_WINDOW_STORAGE_KEY,
    JSON.stringify({
      checkIn,
      checkOut,
      adults: 2,
      children: 0,
      updatedAt: now - 25 * 60 * 60 * 1000,
    }),
  );
  assert.equal(readTripWindow(storage, now), null);

  storage.setItem(
    TRIP_WINDOW_STORAGE_KEY,
    JSON.stringify({
      checkIn: addDaysYmd(today, -2),
      checkOut: addDaysYmd(today, 2),
      adults: 2,
      children: 0,
      updatedAt: now,
    }),
  );
  assert.equal(readTripWindow(storage, now), null);

  storage.setItem(TRIP_WINDOW_STORAGE_KEY, '{not json');
  assert.equal(readTripWindow(storage, now), null);

  storage.setItem(
    TRIP_WINDOW_STORAGE_KEY,
    JSON.stringify({
      checkIn,
      checkOut: checkIn,
      adults: 2,
      children: 0,
      updatedAt: now,
    }),
  );
  assert.equal(readTripWindow(storage, now), null);

  const beforeFlagOff = storage.getItem(TRIP_WINDOW_STORAGE_KEY);
  globalThis.__VITE_ENV__[key] = '';
  writeTripWindow({ checkIn, checkOut }, storage, now);
  assert.equal(storage.getItem(TRIP_WINDOW_STORAGE_KEY), beforeFlagOff);
  assert.equal(readTripWindow(storage, now), null);

  globalThis.__VITE_ENV__[key] = prevFlag ?? '';
});

test('flag off uses default stay dates path unchanged', () => {
  const key = GATEO_ENV_FLAG_NAMES.TRIP_WINDOW_PERSIST;
  const prevFlag = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '';
  const defaults = defaultMrtStayDates();
  assert.match(defaults.checkIn, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(defaults.checkOut > defaults.checkIn);
  globalThis.__VITE_ENV__[key] = prevFlag ?? '';
});

test('vite and register-src bake trip window persist flag', () => {
  const vite = read('vite.config.js');
  assert.match(vite, /tripWindowPersistBuildFlag\(\)/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_TRIP_WINDOW_PERSIST/);
  const register = read('scripts/register-src-esm.mjs');
  assert.match(register, /VITE_GATEO_TRIP_WINDOW_PERSIST/);
});