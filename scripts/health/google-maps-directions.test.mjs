import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsDirectionsUrlFromLocation,
  hasGoogleMapsDirectionsTarget,
  resolveGoogleMapsDirectionsTarget,
} from '../../src/utils/googleMapsDirectionsUrl.js';

test('buildGoogleMapsDirectionsUrl uses lat,lng destination without origin', () => {
  const url = buildGoogleMapsDirectionsUrl({ coords: { lat: 8.63312, lng: 98.24671 } });
  assert.match(url, /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('api'), '1');
  assert.equal(parsed.searchParams.get('destination'), '8.63312,98.24671');
  assert.equal(parsed.searchParams.get('origin'), null);
});

test('buildGoogleMapsDirectionsUrl adds destination_place_id when provided with coords', () => {
  const url = buildGoogleMapsDirectionsUrl({
    coords: { lat: 37.5, lng: 127.0 },
    placeId: 'ChIJabcd12345678',
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('destination_place_id'), 'ChIJabcd12345678');
});

test('buildGoogleMapsDirectionsUrl encodes reliable address when coords missing', () => {
  const url = buildGoogleMapsDirectionsUrl({
    address: 'Phang Nga, Thailand',
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('destination'), 'Phang Nga, Thailand');
});

test('buildGoogleMapsDirectionsUrl rejects null island coords', () => {
  assert.equal(buildGoogleMapsDirectionsUrl({ coords: { lat: 0, lng: 0 } }), '');
});

test('hasGoogleMapsDirectionsTarget is false without coords or reliable address', () => {
  assert.equal(hasGoogleMapsDirectionsTarget({ name: '카오락' }), false);
  assert.equal(hasGoogleMapsDirectionsTarget(null), false);
});

test('resolveGoogleMapsDirectionsTarget reads mapx/mapy on tour rows', () => {
  const target = resolveGoogleMapsDirectionsTarget({
    name: '장흥 고산사',
    mapy: '34.72',
    mapx: '126.85',
  });
  assert.deepEqual(target.coords, { lat: 34.72, lng: 126.85 });
  const url = buildGoogleMapsDirectionsUrlFromLocation({
    mapy: '34.72',
    mapx: '126.85',
  });
  assert.match(url, /destination=34\.72%2C126\.85/);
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
const { default: GoogleMapsDirectionsLink } = await import(
  '../../src/components/PlaceCard/common/GoogleMapsDirectionsLink.jsx'
);

test('GoogleMapsDirectionsLink hidden without coords', async () => {
  const container = window.document.getElementById('root');
  const root = createRoot(container);
  await i18n.changeLanguage('ko');
  await act(async () => {
    root.render(React.createElement(GoogleMapsDirectionsLink, { location: { name: '카오락' } }));
  });
  assert.equal(container.querySelector('[data-google-maps-directions]'), null);
  await act(async () => {
    root.unmount();
  });
});

test('GoogleMapsDirectionsLink i18n label and security attrs', async () => {
  const container = window.document.getElementById('root');
  const root = createRoot(container);
  await i18n.changeLanguage('ko');
  await act(async () => {
    root.render(
      React.createElement(GoogleMapsDirectionsLink, {
        location: { name: '카오락', lat: 8.63, lng: 98.24 },
      }),
    );
  });
  const link = container.querySelector('[data-google-maps-directions]');
  assert.ok(link);
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
  assert.match(link.textContent, /길찾기 · 구글 지도/);
  assert.match(link.getAttribute('aria-label') || '', /구글 지도/);

  await i18n.changeLanguage('en');
  await act(async () => {
    root.render(
      React.createElement(GoogleMapsDirectionsLink, {
        location: { name: 'Khao Lak', lat: 8.63, lng: 98.24 },
      }),
    );
  });
  const linkEn = container.querySelector('[data-google-maps-directions]');
  assert.match(linkEn.textContent, /Directions · Google Maps/);

  await act(async () => {
    root.unmount();
  });
});