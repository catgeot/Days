import assert from 'node:assert/strict';
import test from 'node:test';

import { isConfirmedMissingPlaceSlug } from '../../src/edge/publishedPlaceSlugs.js';
import { getPlaceUrlParam } from '../../src/pages/Home/lib/formatUrlName.js';
import {
  cachePlaceLocation,
  mergeCachedPlaceIfCoordsMatch,
  readCachedPlaceBySlug,
} from '../../src/pages/Home/lib/placeLocationCache.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import {
  inferInitialPlaceRouteResolve,
  isSyntheticCoordPlaceSlug,
} from '../../src/pages/Home/lib/placeRouteResolvePolicy.js';
import { resolveCanonicalPlaceRedirectPath } from '../../src/edge/canonicalPlaceRedirect.js';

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
  assert.equal(param.startsWith('search-'), false);
  assert.equal(isConfirmedMissingPlaceSlug('chuncheon'), false);
  assert.equal(resolveCanonicalPlaceRedirectPath('/place/chuncheon-si/planner'), '/place/chuncheon/planner');
});

test('catalog, hub, and english-named cities do not expose search- coord URLs', () => {
  assert.equal(getPlaceUrlParam({ slug: 'chuncheon', lat: 37.8811, lng: 127.7298, uiPlace: true }), 'chuncheon');
  assert.equal(
    getPlaceUrlParam({
      slug: 'oulu',
      name: '오울루',
      name_en: 'Oulu',
      lat: 65.0121,
      lng: 25.4651,
      country_en: 'Finland',
      uiPlace: true,
    }),
    'oulu',
  );
  assert.equal(
    getPlaceUrlParam({
      slug: 'akureyri',
      name: '아퀴레이리',
      name_en: 'Akureyri',
      lat: 65.6835,
      lng: -18.0878,
      country_en: 'Iceland',
      uiPlace: true,
    }),
    'akureyri',
  );
  assert.equal(getPlaceUrlParam({ slug: 'paris', lat: 48.8566, lng: 2.3522 }), 'paris');
});

test('unnamed remote coord pin keeps the explicit search-lat-lng fallback', () => {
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

test('colliding domestic POI still uses a search- coord URL', () => {
  const param = getPlaceUrlParam({
    id: 'mapbox-joseon-tombs-office',
    name: '문화재청 궁능유적본부 조선왕릉중부지구관리소',
    name_en: 'Seoul',
    lat: 37.4768,
    lng: 127.0045,
    source: 'mapbox',
    country: '대한민국',
    country_en: 'South Korea',
    uiPlace: true,
    hubId: 'seoul',
    slug: 'seoul',
  });
  assert.equal(param, 'search-37.4768-127.0045');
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

test('chuncheon planner remount restores from canonical hub slug, not LAST_PLACE_KEY', () => {
  installSessionStorage();
  cachePlaceLocation({ ...chuncheonSiPin, slug: 'chuncheon', canonical_slug: 'chuncheon' });

  assert.equal(readCachedPlaceBySlug('chuncheon')?.name, '춘천시');
  const restored = resolvePlaceTargetFromSlug('chuncheon');
  assert.equal(restored?.slug, 'chuncheon');
  assert.equal(inferInitialPlaceRouteResolve('chuncheon', {}).status, 'found');
  assert.equal(resolvePlaceTargetFromSlug('chuncheon-si')?.slug, 'chuncheon');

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
