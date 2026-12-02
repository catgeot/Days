import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { hubToPlacePin, listCityAttractionHubs } from '../../src/pages/Home/lib/cityAttractionHubs.js';
import {
  findCitiesDataRowForHubLocation,
  resolveCitiesDataGalleryIntroForHub,
} from '../../src/pages/Home/lib/hubCitiesDataGalleryIntro.js';
import {
  hydratePlaceGalleryOverview,
  resetPlaceGalleryOverviewCacheForTests,
} from '../../src/pages/Home/lib/hydratePlaceGalleryOverview.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('santiago hub — DB miss uses citiesData Korean intro', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const hub = listCityAttractionHubs().find((h) => h.hubId === 'santiago');
  assert.ok(hub, 'santiago hub');
  const pin = hubToPlacePin(hub);
  const row = findCitiesDataRowForHubLocation(pin);
  assert.ok(row?.desc?.includes('칠레'), 'matched Chile Santiago row');

  const summary = await hydratePlaceGalleryOverview(pin, {
    lng: 'ko',
    readIntro: async () => '',
    readTour: async () => 'tour-should-not-run',
  });
  assert.equal(summary, row.desc.trim());
  resetPlaceGalleryOverviewCacheForTests();
});

test('lima hub — DB row wins over citiesData', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const pin = resolvePlaceTargetFromSlug('lima');
  assert.ok(pin);
  const dbText = 'Lima DB place_chat_intro paragraph stays authoritative.';
  const summary = await hydratePlaceGalleryOverview(pin, {
    lng: 'ko',
    readIntro: async () => dbText,
    readTour: async () => 'tour-should-not-run',
  });
  assert.equal(summary, dbText);
  resetPlaceGalleryOverviewCacheForTests();
});

test('EN — no English citiesData intro stays empty (no Korean leak)', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const hub = listCityAttractionHubs().find((h) => h.hubId === 'santiago');
  const pin = hubToPlacePin(hub);
  const direct = resolveCitiesDataGalleryIntroForHub(pin, 'en');
  assert.equal(direct, '');

  const summary = await hydratePlaceGalleryOverview(pin, {
    lng: 'en',
    readIntro: async () => '',
    readTour: async () => '',
  });
  assert.equal(summary, '');
  resetPlaceGalleryOverviewCacheForTests();
});

test('santiago-de-compostela does not inherit Chile Santiago citiesData text', async () => {
  const pin = {
    id: 'hub-santiago-de-compostela',
    slug: 'santiago-de-compostela',
    hubId: 'santiago-de-compostela',
    name: '산티아고 데 콤포스텔라',
    name_en: 'Santiago de Compostela',
    country: '스페인',
    country_en: 'Spain',
    uiPlace: true,
    desc: '산티아고 데 콤포스텔라 (스페인) 지역을 탐색합니다.',
  };
  assert.equal(findCitiesDataRowForHubLocation(pin), null);
  assert.equal(resolveCitiesDataGalleryIntroForHub(pin, 'ko'), '');
});

test('domestic hub city still prefers Tour API after DB miss', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const hub = listCityAttractionHubs().find((h) => h.hubId === 'seoul');
  assert.ok(hub);
  const pin = hubToPlacePin(hub);
  let citiesFallbackUsed = false;
  const fakeCities = resolveCitiesDataGalleryIntroForHub(pin, 'ko');
  if (fakeCities) citiesFallbackUsed = true;

  const tourText = '서울 Tour API overview text.';
  const summary = await hydratePlaceGalleryOverview(pin, {
    lng: 'ko',
    readIntro: async () => '',
    readTour: async () => tourText,
  });
  assert.equal(citiesFallbackUsed, false, 'domestic hub is not overseas fallback target');
  assert.equal(summary, tourText);
  resetPlaceGalleryOverviewCacheForTests();
});