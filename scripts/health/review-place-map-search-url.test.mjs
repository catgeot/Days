import assert from 'node:assert/strict';
import { test } from 'node:test';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };
import { normalizeReviewContentBlocks } from '../../src/utils/placeReviewContentBlocks.js';
import {
  buildReviewPlaceMapSearchUrl,
  dedupeReviewMapLinkItems,
  extractGoogleMapsPlaceNameFromUrl,
  formatReviewPlaceChipLabel,
  isBareMapSearchQuery,
  isCoordinateLikeMapPlaceName,
  isGenericMapChipLabel,
  isGoogleMapsReviewUrl,
  prepareReviewMapLinkChipItems,
  qualifyReviewMapQuery,
  reviewDestinationEnglishName,
  reviewMapQueryLikelyFails,
  rewriteReviewPlaceMapHref,
  sanitizeReviewMapPlaceName,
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
  const aitutakiLagoonUrl =
    'https://www.google.com/maps/search/?api=1&query=Aitutaki%20Lagoon%20Cook%20Islands';
  assert.equal(
    formatReviewPlaceChipLabel('지도에서 보기', translate, { url: aitutakiLagoonUrl }),
    '📍 Aitutaki Lagoon Cook Islands',
  );
  assert.equal(
    extractGoogleMapsPlaceNameFromUrl(aitutakiLagoonUrl),
    'Aitutaki Lagoon Cook Islands',
  );
  assert.equal(
    formatReviewPlaceChipLabel('지도에서 보기', translate, {
      url: 'https://www.google.com/maps/search/?api=1&query=-18.857%2C-159.785',
    }),
    '',
  );
  const duplicates = prepareReviewMapLinkChipItems([
    {
      kind: 'map',
      label: '지도에서 보기',
      url: aitutakiLagoonUrl,
    },
    {
      kind: 'map',
      label: '지도에서 보기',
      url: 'https://www.google.com/maps/search/?api=1&query=Aitutaki+Lagoon+Cook+Islands',
    },
    {
      kind: 'map',
      label: 'One Foot Island 지도',
      url: 'https://www.google.com/maps/search/?api=1&query=One+Foot+Island+Aitutaki',
    },
  ], { destinationName: 'Aitutaki', translate });
  assert.equal(duplicates.length, 2);
  assert.equal(duplicates[0].url, aitutakiLagoonUrl);
  assert.equal(formatReviewPlaceChipLabel('마웅가 푸 지도', translate), '📍 마웅가 푸');
  assert.equal(
    formatReviewPlaceChipLabel('View on map', translate, {
      url: 'https://www.google.com/maps/search/?api=1&query=Tokyo+Tower',
    }),
    '📍 Tokyo Tower',
  );
});

test('every generic map chip label is generic (checked before suffix strip)', () => {
  const generics = [
    '지도에서 보기',
    '지도에서 열기',
    '지도 열기',
    '지도 보기',
    '지도',
    '구글 지도에서 보기',
    'View on map',
    'Open on map',
    'Open in map',
    'Open map',
    'Open in Google Maps',
    'Show on map',
    'Map',
  ];
  for (const label of generics) {
    assert.equal(isGenericMapChipLabel(label), true, label);
  }
});

test('Open on map and Korean open-labels use URL place name; named 지도 labels stay', () => {
  const translate = (key, options) => `📍 ${options.name}`;
  const towerUrl = 'https://www.google.com/maps/search/?api=1&query=Tokyo+Tower';
  assert.equal(
    formatReviewPlaceChipLabel('Open on map', translate, { url: towerUrl }),
    '📍 Tokyo Tower',
  );
  assert.equal(
    formatReviewPlaceChipLabel('Open in map', translate, { url: towerUrl }),
    '📍 Tokyo Tower',
  );
  assert.equal(
    formatReviewPlaceChipLabel('Open map', translate, { url: towerUrl }),
    '📍 Tokyo Tower',
  );
  assert.equal(
    formatReviewPlaceChipLabel('지도 열기', translate, { url: towerUrl }),
    '📍 Tokyo Tower',
  );
  assert.equal(
    formatReviewPlaceChipLabel('지도에서 열기', translate, { url: towerUrl }),
    '📍 Tokyo Tower',
  );
  assert.equal(isGenericMapChipLabel('두바이 분수 지도'), false);
  assert.equal(isGenericMapChipLabel('에비스바시 지도'), false);
  assert.equal(formatReviewPlaceChipLabel('두바이 분수 지도', translate), '📍 두바이 분수');
  assert.equal(formatReviewPlaceChipLabel('에비스바시 지도', translate), '📍 에비스바시');
});

test('identical coordinate search URL with different named labels dedupes to one chip', () => {
  const translate = (key, options) => `📍 ${options.name}`;
  const coordUrl = 'https://www.google.com/maps/search/?api=1&query=25.1972%2C55.2744';
  const prepared = prepareReviewMapLinkChipItems([
    { kind: 'map', label: '두바이 분수 지도', url: coordUrl },
    { kind: 'map', label: '에비스바시 지도', url: coordUrl },
  ], { destinationName: 'Dubai', translate });
  assert.equal(prepared.length, 1);
  assert.equal(prepared[0].label, '두바이 분수 지도');
});

test('coordinate-like map place names are rejected', () => {
  assert.equal(isCoordinateLikeMapPlaceName('37.5665,126.9780'), true);
  assert.equal(isCoordinateLikeMapPlaceName('37.5665+126.9780'), true);
  assert.equal(isCoordinateLikeMapPlaceName('37.5665, 126.9780'), true);
  assert.equal(isCoordinateLikeMapPlaceName('37°33\'58.0"N 126°58\'41.1"E'), true);
  assert.equal(sanitizeReviewMapPlaceName('Cafe@37.5665,126.9780,17z'), 'Cafe');
  assert.equal(
    extractGoogleMapsPlaceNameFromUrl('https://www.google.com/maps/place/37.5665,126.9780'),
    '',
  );
});

test('only Google Maps hosts yield names; regional hosts work', () => {
  assert.equal(extractGoogleMapsPlaceNameFromUrl('https://example.com/maps/place/Foo'), '');
  assert.equal(
    extractGoogleMapsPlaceNameFromUrl('https://google.co.kr/maps?q=%EB%82%A8%EC%82%B0%ED%83%80%EC%9B%8C'),
    '남산타워',
  );
  assert.equal(
    extractGoogleMapsPlaceNameFromUrl('https://maps.google.com/?q=Tokyo+Skytree'),
    'Tokyo Skytree',
  );
  assert.equal(isGoogleMapsReviewUrl(new URL('https://maps.app.goo.gl/abc')), true);
});

test('hide nameless chips before dedupe — named chip survives shared coords', () => {
  const translate = (key, options) => `📍 ${options.name}`;
  const prepared = prepareReviewMapLinkChipItems([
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
  ], { destinationName: 'Seoul', translate });
  assert.equal(prepared.length, 1);
  assert.equal(prepared[0].label, '마웅가 푸 지도');
});

test('same coordinates different names both remain', () => {
  const translate = (key, options) => `📍 ${options.name}`;
  const prepared = prepareReviewMapLinkChipItems([
    {
      kind: 'map',
      label: 'East pier 지도',
      url: 'https://www.google.com/maps/search/?api=1&query=East+Pier',
      lat: -18.857,
      lng: -159.785,
    },
    {
      kind: 'map',
      label: 'West bay 지도',
      url: 'https://www.google.com/maps/search/?api=1&query=West+Bay',
      lat: -18.857,
      lng: -159.785,
    },
  ], { destinationName: 'Aitutaki', translate });
  assert.equal(prepared.length, 2);
});

test('dedupeReviewMapLinkItems collapses identical visible map rows', () => {
  const urlA = 'https://www.google.com/maps/search/?api=1&query=Same+Place';
  const duped = dedupeReviewMapLinkItems([
    { kind: 'map', label: 'Same Place 지도', url: urlA },
    { kind: 'map', label: 'Same Place 지도', url: urlA },
  ], { destinationName: 'City' });
  assert.equal(duped.length, 1);
});
