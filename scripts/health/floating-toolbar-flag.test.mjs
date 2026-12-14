import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { floatingToolbarBuildFlag } from '../lib/gateo-vercel-build-env.mjs';
import { distanceKmToPlace, formatPlaceDistanceKm } from '../../src/utils/placeDistanceKm.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('floatingToolbarBuildFlag — production/preview on unless explicit off; local explicit', () => {
  assert.equal(floatingToolbarBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(
    floatingToolbarBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_FLOATING_TOOLBAR: '1' }),
    '1',
  );
  assert.equal(
    floatingToolbarBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_FLOATING_TOOLBAR: '0' }),
    '',
  );
  assert.equal(
    floatingToolbarBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_FLOATING_TOOLBAR: '0' }),
    '',
  );
  assert.equal(floatingToolbarBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(floatingToolbarBuildFlag({ VITE_GATEO_FLOATING_TOOLBAR: '1' }), '1');
  assert.equal(floatingToolbarBuildFlag({}), '');
});

test('distanceKmToPlace and formatPlaceDistanceKm', () => {
  const seoul = { lat: 37.5665, lng: 126.978 };
  const busan = { lat: 35.1796, lng: 129.0756 };
  const km = distanceKmToPlace(seoul.lat, seoul.lng, busan.lat, busan.lng);
  assert.ok(km > 300 && km < 350);
  assert.equal(formatPlaceDistanceKm(km), Math.round(km).toLocaleString('en-US'));
  assert.equal(formatPlaceDistanceKm(8777.2), '8,777');
  assert.equal(formatPlaceDistanceKm(4.56), '4.6');
  assert.equal(distanceKmToPlace(NaN, 1, 2, 3), null);
});

test('vite and register-src bake floating toolbar flag', () => {
  const vite = read('vite.config.js');
  assert.match(vite, /floatingToolbarBuildFlag\(\)/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_FLOATING_TOOLBAR/);
  const register = read('scripts/register-src-esm.mjs');
  assert.match(register, /VITE_GATEO_FLOATING_TOOLBAR/);
  const flags = read('src/shared/gateoFeatureFlags.js');
  assert.match(flags, /FLOATING_TOOLBAR/);
  assert.match(flags, /isGateoFloatingToolbarEnabled/);
});

test('PlaceChatPanel hides header globe when floating toolbar flag wired', () => {
  const panel = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  assert.match(panel, /floatingToolbarOn/);
  assert.match(panel, /!floatingToolbarOn/);
});