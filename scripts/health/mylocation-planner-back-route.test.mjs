import assert from 'node:assert/strict';
import test from 'node:test';

import { isConfirmedMissingPlaceSlug } from '../../src/edge/publishedPlaceSlugs.js';
import { getPlaceUrlParam } from '../../src/pages/Home/lib/formatUrlName.js';
import { isReloadSafePlaceSlug } from '../../src/pages/Home/lib/uiPlaceReloadSafeSlug.js';
import {
  cachePlaceLocation,
  mergeCachedPlaceIfCoordsMatch,
  readLastCachedPlaceForSlug,
} from '../../src/pages/Home/lib/placeLocationCache.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import {
  inferInitialPlaceRouteResolve,
  isSyntheticCoordPlaceSlug,
} from '../../src/pages/Home/lib/placeRouteResolvePolicy.js';

function installSessionStorage() {
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(String(key), String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    key: (index) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
  return store;
}

const chuncheonSiPin = {
  id: 1797943034070,
  slug: 'chuncheon-si',
  lat: 37.8813,
  lng: 127.7298,
  name: '춘천시',
  name_en: 'Chuncheon-si',
  name_ko: '춘천시',
  country: '대한민국',
  country_en: 'South Korea',
  uiPlace: true,
  type: 'temp-base',
};

test('my-location Chuncheon-si pin uses the canonical chuncheon URL', () => {
  const param = getPlaceUrlParam(chuncheonSiPin);
  assert.equal(param, 'chuncheon');
  assert.equal(isReloadSafePlaceSlug('chuncheon-si'), true);
  assert.equal(isReloadSafePlaceSlug('chuncheon'), true);
  assert.equal(isConfirmedMissingPlaceSlug('chuncheon'), false);
});

test('unpublished uiPlace without a latin canon still keeps the #1144 coord fallback', () => {
  const pin = {
    ...chuncheonSiPin,
    slug: '',
    name: '이름없는핀',
    name_en: '',
    name_ko: '이름없는핀',
  };
  const param = getPlaceUrlParam(pin);
  assert.equal(param, 'search-37.8813-127.7298');
  assert.equal(isConfirmedMissingPlaceSlug(param), false);
  assert.equal(isSyntheticCoordPlaceSlug(param), true);
});

test('registered catalog slug stays on /place/:slug', () => {
  assert.equal(getPlaceUrlParam({ slug: 'chuncheon', lat: 37.8811, lng: 127.7298 }), 'chuncheon');
  assert.equal(getPlaceUrlParam({ slug: 'paris', lat: 48.8566, lng: 2.3522 }), 'paris');
  assert.equal(inferInitialPlaceRouteResolve('chuncheon', {}).status, 'found');
  assert.equal(inferInitialPlaceRouteResolve('paris', {}).status, 'found');
});

test('unknown slug direct entry stays missing', () => {
  const slug = 'not-a-real-slug';
  assert.equal(resolvePlaceTargetFromSlug(slug), null);
  assert.deepEqual(inferInitialPlaceRouteResolve(slug, {}), { slug, status: 'pending' });
  assert.equal(isConfirmedMissingPlaceSlug(slug), true);
});

test('legacy /place/chuncheon-si restores from same-tab cache after remount', () => {
  installSessionStorage();
  cachePlaceLocation(chuncheonSiPin);

  assert.equal(readLastCachedPlaceForSlug('chuncheon-si')?.name, '춘천시');
  const restored = resolvePlaceTargetFromSlug('chuncheon-si');
  assert.equal(restored?.slug, 'chuncheon');
  assert.equal(inferInitialPlaceRouteResolve('chuncheon-si', {}).status, 'found');

  const coordHit = mergeCachedPlaceIfCoordsMatch(
    'search-37.8813-127.7298',
    37.8813,
    127.7298,
  );
  assert.equal(coordHit?.name_en, 'Chuncheon-si');
});

test('legacy chuncheon-si slug resolves to the chuncheon hub', () => {
  installSessionStorage();
  assert.equal(resolvePlaceTargetFromSlug('chuncheon-si')?.slug, 'chuncheon');
  assert.equal(inferInitialPlaceRouteResolve('chuncheon-si', {}).status, 'found');
});
