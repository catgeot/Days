import assert from 'node:assert/strict';
import test from 'node:test';

import {
  attractionToPlacePin,
  listCityAttractionHubs,
  resolveHubPlaceFromSlug,
} from '../../src/pages/Home/lib/cityAttractionHubs.js';

const GONGSANSEONG_CONTENT_ID = '125949';

function gongjuGongsanseongAttraction() {
  const hub = listCityAttractionHubs().find((row) => row.hubId === 'gongju');
  assert.ok(hub, 'gongju hub');
  const attraction = hub.attractions.find((row) => row.name === '공산성');
  assert.ok(attraction, '공산성 attraction');
  return { hub, attraction };
}

test('gongju 공산성 hub contentId is main fortress TourAPI id (not 연지)', () => {
  const { hub, attraction } = gongjuGongsanseongAttraction();
  assert.equal(attraction.contentId, GONGSANSEONG_CONTENT_ID);
  assert.equal(attraction.name_en, 'Gongsanseong');

  const pin = attractionToPlacePin(hub, attraction);
  assert.equal(pin.contentId, GONGSANSEONG_CONTENT_ID);
  assert.equal(pin.slug, 'gongsanseong');

  const routed = resolveHubPlaceFromSlug('gongsanseong');
  assert.equal(routed?.contentId, GONGSANSEONG_CONTENT_ID);
  assert.equal(routed?.name, '공산성');
  assert.equal(routed?.parentCity, '공주');
});