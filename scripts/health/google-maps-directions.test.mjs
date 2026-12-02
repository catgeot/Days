import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import {
  DIRECTIONS_PROVIDER_BY_COUNTRY,
  buildDirectionsUrl,
  buildGoogleDirectionsUrl,
  directionsInputFromLocation,
  hasDirectionsTarget,
  resolveDirectionsProvider,
} from '../../src/utils/placeDirectionsUrl.js';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoPlaceDirectionsEnabled,
  isPlaceDirectionsQueryEnabled,
} from '../../src/shared/gateoFeatureFlags.js';

test('buildDirectionsUrl uses lat,lng destination without origin (google)', () => {
  const url = buildDirectionsUrl({
    lat: 8.63312,
    lng: 98.24671,
    name: '카오락',
    country: '태국',
  });
  assert.match(url, /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('api'), '1');
  assert.equal(parsed.searchParams.get('destination'), '8.63312,98.24671');
  assert.equal(parsed.searchParams.get('origin'), null);
});

test('buildDirectionsUrl adds destination_place_id when provided with coords', () => {
  const url = buildDirectionsUrl({
    lat: 37.5,
    lng: 127,
    name: 'Test',
    country: '태국',
    placeId: 'ChIJabcd12345678',
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('destination_place_id'), 'ChIJabcd12345678');
});

test('buildGoogleDirectionsUrl encodes reliable address when coords missing', () => {
  const url = buildGoogleDirectionsUrl({
    address: 'Phang Nga, Thailand',
    name: 'Cafe',
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('destination'), 'Phang Nga, Thailand');
});

test('buildDirectionsUrl rejects null island coords', () => {
  assert.equal(
    buildDirectionsUrl({ lat: 0, lng: 0, name: 'X', country: '태국' }),
    '',
  );
});

test('hasDirectionsTarget is false without coords or reliable address', () => {
  assert.equal(hasDirectionsTarget({ name: '카오락', country: '태국' }), false);
  assert.equal(hasDirectionsTarget(null), false);
});

test('directionsInputFromLocation reads mapx/mapy on tour rows', () => {
  const input = directionsInputFromLocation({
    name: '장흥 고산사',
    country: '대한민국',
    mapy: '34.72',
    mapx: '126.85',
  });
  assert.equal(input.lat, 34.72);
  assert.equal(input.lng, 126.85);
  const url = buildDirectionsUrl(input);
  assert.match(url, /destination=34\.72%2C126\.85/);
});

test('resolveDirectionsProvider defaults to google for KR and non-KR', () => {
  assert.equal(resolveDirectionsProvider('대한민국'), 'google');
  assert.equal(resolveDirectionsProvider('Korea'), 'google');
  assert.equal(resolveDirectionsProvider('태국'), 'google');
  assert.equal(resolveDirectionsProvider('Thailand'), 'google');
});

test('DIRECTIONS_PROVIDER_BY_COUNTRY entry overrides provider resolution', () => {
  const previous = DIRECTIONS_PROVIDER_BY_COUNTRY.KR;
  try {
    DIRECTIONS_PROVIDER_BY_COUNTRY.KR = 'naver';
    assert.equal(resolveDirectionsProvider('대한민국'), 'naver');
    assert.equal(
      buildDirectionsUrl({
        lat: 35.0475,
        lng: 128.9655,
        name: '다대포해수욕장',
        country: '대한민국',
      }),
      '',
    );
  } finally {
    if (previous === undefined) delete DIRECTIONS_PROVIDER_BY_COUNTRY.KR;
    else DIRECTIONS_PROVIDER_BY_COUNTRY.KR = previous;
  }
});

test('buildDirectionsUrl sample hrefs — khao-lak and saha-dadaepo-beach', () => {
  const khaoLak = buildDirectionsUrl({
    lat: 8.6475,
    lng: 98.2483,
    name: '카오락',
    country: '태국',
  });
  assert.equal(khaoLak, 'https://www.google.com/maps/dir/?api=1&destination=8.6475%2C98.2483');
  const dadaepo = buildDirectionsUrl({
    lat: 35.0475,
    lng: 128.9655,
    name: '사하 다대포해수욕장',
    country: '대한민국',
  });
  assert.equal(dadaepo, 'https://www.google.com/maps/dir/?api=1&destination=35.0475%2C128.9655');
});

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://www.gateo.kr/',
});
const { window } = dom;

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
  });
}

setGlobal('window', window);
setGlobal('document', window.document);
setGlobal('navigator', window.navigator);
setGlobal('HTMLElement', window.HTMLElement);
setGlobal('Element', window.Element);
setGlobal('Node', window.Node);
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const { i18n } = await import('../../src/i18n/config.js');
const { default: PlaceDirectionsLink } = await import(
  '../../src/components/PlaceCard/common/PlaceDirectionsLink.jsx'
);

const PLACE_DIRECTIONS_FLAG = GATEO_ENV_FLAG_NAMES.PLACE_DIRECTIONS;

async function withPlaceDirectionsFlag(enabled, fn) {
  const prev = globalThis.__VITE_ENV__[PLACE_DIRECTIONS_FLAG];
  if (enabled) globalThis.__VITE_ENV__[PLACE_DIRECTIONS_FLAG] = '1';
  else delete globalThis.__VITE_ENV__[PLACE_DIRECTIONS_FLAG];
  try {
    return await fn();
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[PLACE_DIRECTIONS_FLAG];
    else globalThis.__VITE_ENV__[PLACE_DIRECTIONS_FLAG] = prev;
  }
}

test('VITE_GATEO_PLACE_DIRECTIONS defaults off; query param preview', async () => {
  await withPlaceDirectionsFlag(false, async () => {
    assert.equal(isGateoPlaceDirectionsEnabled(''), false);
    assert.equal(isGateoPlaceDirectionsEnabled('?place_directions=1'), true);
    assert.equal(isPlaceDirectionsQueryEnabled('?place_directions=1'), true);
  });
  await withPlaceDirectionsFlag(true, async () => {
    assert.equal(isGateoPlaceDirectionsEnabled(''), true);
  });
});

test('PlaceDirectionsLink hidden when rollout flag off', async () => {
  await withPlaceDirectionsFlag(false, async () => {
    const container = window.document.getElementById('root');
    const root = createRoot(container);
    await i18n.changeLanguage('ko');
    await act(async () => {
      root.render(
        React.createElement(PlaceDirectionsLink, {
          target: { name: '카오락', country: '태국', lat: 8.63, lng: 98.24 },
        }),
      );
    });
    assert.equal(container.querySelector('[data-place-directions]'), null);
    await act(async () => {
      root.unmount();
    });
  });
});

test('PlaceDirectionsLink hidden without coords', async () => {
  await withPlaceDirectionsFlag(true, async () => {
    const container = window.document.getElementById('root');
    const root = createRoot(container);
    await i18n.changeLanguage('ko');
    await act(async () => {
      root.render(
        React.createElement(PlaceDirectionsLink, {
          target: { name: '카오락', country: '태국' },
        }),
      );
    });
    assert.equal(container.querySelector('[data-place-directions]'), null);
    await act(async () => {
      root.unmount();
    });
  });
});

test('PlaceDirectionsLink i18n text-only label and security attrs', async () => {
  await withPlaceDirectionsFlag(true, async () => {
    const container = window.document.getElementById('root');
    const root = createRoot(container);
    await i18n.changeLanguage('ko');
    await act(async () => {
      root.render(
        React.createElement(PlaceDirectionsLink, {
          target: { name: '카오락', country: '태국', lat: 8.63, lng: 98.24 },
        }),
      );
    });
    const link = container.querySelector('[data-place-directions]');
    assert.ok(link);
    assert.equal(link.getAttribute('target'), '_blank');
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
    assert.match(link.textContent, /길찾기 · 구글 지도/);
    assert.equal(link.querySelector('svg'), null);
    assert.match(link.getAttribute('aria-label') || '', /카오락 길찾기 \(구글 지도\)/);

    await i18n.changeLanguage('en');
    await act(async () => {
      root.render(
        React.createElement(PlaceDirectionsLink, {
          target: { name: 'Khao Lak', country: 'Thailand', lat: 8.63, lng: 98.24 },
          variant: 'compact',
        }),
      );
    });
    const linkEn = container.querySelector('[data-place-directions]');
    assert.match(linkEn.textContent, /Directions · Google Maps/);
    assert.equal(linkEn.querySelector('svg'), null);

    await act(async () => {
      root.unmount();
    });
  });
});