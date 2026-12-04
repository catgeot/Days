import assert from 'node:assert/strict';
import { test } from 'node:test';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };
import { normalizeReviewContentBlocks } from '../../src/utils/placeReviewContentBlocks.js';
import {
  buildReviewPlaceMapSearchUrl,
  formatReviewPlaceChipLabel,
  isBareMapSearchQuery,
  qualifyReviewMapQuery,
  reviewDestinationEnglishName,
  reviewMapQueryLikelyFails,
  rewriteReviewPlaceMapHref,
} from '../../src/utils/reviewPlaceMapSearchUrl.js';

const ZERMATT_HINTERDORF =
  'https://www.google.com/maps/search/?api=1&query=Hinterdorfstrasse+3920+Zermatt';

test('coords query uses lat,lng and query_place_id', () => {
  const url = buildReviewPlaceMapSearchUrl({
    lat: 46.020713,
    lng: 7.749117,
    placeId: 'ChIJhinterdorf',
    placeName: 'Hinterdorf',
    cityName: 'Zermatt',
  });
  assert.equal(
    url,
    'https://www.google.com/maps/search/?api=1&query=46.020713%2C7.749117&query_place_id=ChIJhinterdorf',
  );
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('query'), '46.020713,7.749117');
  assert.equal(isBareMapSearchQuery(parsed.searchParams.get('query')), false);
});

test('name plus city — Hinterdorf, Zermatt', () => {
  const url = buildReviewPlaceMapSearchUrl({
    placeName: 'Hinterdorf',
    cityName: 'Zermatt',
  });
  const query = new URL(url).searchParams.get('query');
  assert.equal(query, 'Hinterdorf, Zermatt');
  assert.equal(isBareMapSearchQuery(query), false);
});

test('builder refuses a bare single-word query', () => {
  assert.equal(buildReviewPlaceMapSearchUrl({ placeName: 'Hinterdorf' }), '');
  assert.equal(buildReviewPlaceMapSearchUrl({ placeName: 'Octave' }), '');
  assert.equal(isBareMapSearchQuery('Hinterdorf'), true);
  assert.equal(isBareMapSearchQuery('Hinterdorf, Zermatt'), false);
});

test('Zermatt chip drops the postal code read as a house number', () => {
  assert.equal(reviewDestinationEnglishName('zermatt'), 'Zermatt');
  const href = rewriteReviewPlaceMapHref(
    { kind: 'map', label: '힌터도르프 지도', url: ZERMATT_HINTERDORF },
    { cityName: 'Zermatt' },
  );
  const query = new URL(href).searchParams.get('query');
  assert.equal(query, 'Hinterdorfstrasse, Zermatt');
  assert.equal(query.includes('3920'), false);
  assert.equal(isBareMapSearchQuery(query), false);
  assert.equal(reviewMapQueryLikelyFails('Hinterdorfstrasse 3920 Zermatt'), true);
  assert.equal(reviewMapQueryLikelyFails(query), false);
});

test('city word inside a place name is not stripped', () => {
  assert.equal(qualifyReviewMapQuery('Prague Castle', 'Prague'), 'Prague Castle');
  assert.equal(qualifyReviewMapQuery('Kirchbrucke Zermatt', 'Zermatt'), 'Kirchbrucke, Zermatt');
});

test('naver map chips stay on naver', () => {
  const url = 'https://map.naver.com/p/search/%EB%B3%91%EC%82%B0%EC%84%9C%EC%9B%90';
  assert.equal(
    rewriteReviewPlaceMapHref({ kind: 'map', label: '병산서원 지도', url }, { cityName: 'Byeongsan Seowon' }),
    url,
  );
});

test('link blocks keep lat, lng, and place id for the map builder', () => {
  const [block] = normalizeReviewContentBlocks([{
    type: 'links',
    items: [{
      label: '힌터도르프 지도',
      url: ZERMATT_HINTERDORF,
      kind: 'map',
      lat: 46.021,
      lng: 7.748,
      google_place_id: 'ChIJhinterdorf',
    }],
  }]);
  assert.equal(block.items[0].lat, 46.021);
  assert.equal(block.items[0].lng, 7.748);
  assert.equal(block.items[0].google_place_id, 'ChIJhinterdorf');
  const href = rewriteReviewPlaceMapHref(block.items[0], { cityName: 'Zermatt' });
  assert.equal(
    href,
    'https://www.google.com/maps/search/?api=1&query=46.021%2C7.748&query_place_id=ChIJhinterdorf',
  );
});

test('review place chip label is the short place name in ko and en', () => {
  assert.equal(ko.place.reviewPlaceChip.label, '📍 {{name}}');
  assert.equal(en.place.reviewPlaceChip.label, '📍 {{name}}');
  assert.equal(ko.place.reviewPlaceLink.suffix, '영업시간·후기');
  assert.equal(en.place.reviewPlaceLink.suffix, 'Hours · reviews');
  const translate = (key, options) => {
    assert.equal(key, 'place.reviewPlaceChip.label');
    return `📍 ${options.name}`;
  };
  assert.equal(formatReviewPlaceChipLabel('힌터도르프 지도', translate), '📍 힌터도르프');
  assert.equal(formatReviewPlaceChipLabel('Hinterdorf map', translate), '📍 Hinterdorf');
  assert.equal(formatReviewPlaceChipLabel('지도에서 보기', translate), '지도에서 보기');
});
