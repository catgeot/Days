import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { ensureI18n } from '../../src/i18n/config.js';
import { ReviewLinkChips } from '../../src/components/PlaceCard/tabs/ReviewLinkChips.jsx';

function renderChips(props) {
  const i18n = ensureI18n('ko');
  return renderToStaticMarkup(
    React.createElement(I18nextProvider, { i18n }, React.createElement(ReviewLinkChips, props)),
  );
}

test('ReviewLinkChips renders nothing when every map chip is nameless', () => {
  const html = renderChips({
    destinationName: 'Seoul',
    items: [
      {
        kind: 'map',
        label: '지도에서 보기',
        url: 'https://www.google.com/maps/search/?api=1&query=37.5665%2C126.9780',
        lat: 37.5665,
        lng: 126.978,
      },
      {
        kind: 'map',
        label: 'View on map',
        url: 'https://www.google.com/maps/place/37.5665,126.9780',
      },
    ],
  });
  assert.equal(html, '');
});

test('ReviewLinkChips keeps a named chip after a hidden coord-only row', () => {
  const html = renderChips({
    destinationName: 'Seoul',
    items: [
      {
        kind: 'map',
        label: '지도에서 보기',
        url: 'https://www.google.com/maps/search/?api=1&query=37.5665%2C126.9780',
        lat: 37.5665,
        lng: 126.978,
      },
      {
        kind: 'map',
        label: '마웅가 푸 지도',
        url: 'https://www.google.com/maps/search/?api=1&query=Myeongdong',
        lat: 37.5665,
        lng: 126.978,
      },
    ],
  });
  assert.match(html, /마웅가 푸/);
  assert.equal((html.match(/data-review-map-chip/g) || []).length, 1);
});