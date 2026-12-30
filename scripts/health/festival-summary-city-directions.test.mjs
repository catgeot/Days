import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildKakaoMapWebDirectionsUrl } from '../../src/utils/placeDirectionsUrl.js';
import { festivalLngLat } from '../../src/pages/Korea/koreaFestivalCorridors.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('festival summary card wires city place button and venue kakao directions', () => {
  const summary = readFileSync(
    join(root, 'src/pages/Korea/FestivalDetailFirstSummary.jsx'),
    'utf8',
  );
  const sheet = readFileSync(join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'), 'utf8');
  assert.match(summary, /data-festival-city-place/);
  assert.match(summary, /buildKakaoMapWebDirectionsUrl/);
  assert.match(summary, /data-festival-venue-directions/);
  assert.match(summary, /data-kakao-map-directions/);
  assert.doesNotMatch(
    sheet,
    /<p className="pt-1 text-sm leading-snug">[\s\S]*data-festival-city-place/,
  );
  assert.match(sheet, /cityPlaceButtonLabel/);
  assert.match(sheet, /festivalVenueDirectionsTarget/);
  assert.match(sheet, /venueDirectionsTarget=/);
  const officialIdx = summary.indexOf('data-festival-official-home');
  const cityIdx = summary.indexOf('data-festival-city-place');
  assert.ok(cityIdx > 0 && officialIdx > 0);
  assert.ok(cityIdx < officialIdx, 'city place button must render above official homepage');
});

test('festival venue kakao directions URL uses map.kakao.com/link/to', () => {
  const pt = festivalLngLat('126.978', '37.566');
  assert.ok(pt);
  const href = buildKakaoMapWebDirectionsUrl({
    lat: pt.lat,
    lng: pt.lng,
    name: '종로 테스트장',
  });
  assert.match(href, /^https:\/\/map\.kakao\.com\/link\/to\//);
  assert.equal(buildKakaoMapWebDirectionsUrl({ lat: null, lng: null, name: 'x' }), '');
});