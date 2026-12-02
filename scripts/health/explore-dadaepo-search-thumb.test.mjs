#!/usr/bin/env node
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attractionToSuggestion,
  resolveCityAttractionHub,
  resolveHubPlaceFromSlug,
} from '../../src/pages/Home/lib/cityAttractionHubs.js';
import { enrichSearchCandidateScenicMedia } from '../../src/pages/Home/lib/koreaLocalScenicLists.js';
import {
  getPlaceOgImageUrl,
  isGenericPlaceOgImageUrl,
  resolveExploreSearchPlaceDetailParityThumbUrl,
} from '../../src/pages/Home/lib/placeSeoOg.js';
import { buildHybridSearchSuggestions } from '../../src/pages/Home/lib/searchSuggestions.js';
import { buildExploreSiteSearchHybridSuggestions } from '../../src/pages/Home/lib/exploreSiteSearchHybrid.js';
import { isExploreRestaurantItem } from '../../src/shared/search/tourRestaurantDetect.js';

const BEACH_SLUG = 'saha-dadaepo-beach';

test('다대포해수욕장 검색 카드 — place 상세와 같은 슬러그 대표 사진', () => {
  const hub = resolveCityAttractionHub('saha');
  const attraction = hub.attractions.find((row) => row.name.includes('다대포해수욕장'));
  assert.ok(attraction, 'hub attraction');
  const pin = resolveHubPlaceFromSlug(BEACH_SLUG);
  const placeHero = getPlaceOgImageUrl(pin);
  assert.ok(placeHero, 'place hero url');
  const parity = resolveExploreSearchPlaceDetailParityThumbUrl(
    attractionToSuggestion(hub, attraction),
  );
  assert.equal(parity, placeHero);
  const enriched = enrichSearchCandidateScenicMedia(attractionToSuggestion(hub, attraction));
  assert.equal(enriched.thumbUrl, placeHero);
  assert.equal(enriched.imageUrl, placeHero);
  assert.ok(isGenericPlaceOgImageUrl(placeHero), 'slug hash pool');
});

test('다대포 Enter·제안 — 먼 지역 식당 제외(§998), 썸네일 URL 유지', async () => {
  const remote = [
    { title: '다대포횟집', contentId: 'r1', addr1: '서울특별시 중구', mapy: 37.56, mapx: 126.97 },
    { title: '다대포칼국수', contentId: 'r2', addr1: '경기도 수원시', mapy: 37.26, mapx: 127.03 },
    { title: '다대포해물', contentId: 'r3', addr1: '충청북도 청주시', mapy: 36.64, mapx: 127.49 },
    { title: '다대포해변식당', contentId: 'r4', addr1: '부산광역시 사하구', mapy: 35.05, mapx: 128.96 },
  ].map((row) => ({
    title: row.title,
    contentId: row.contentId,
    contentTypeId: '39',
    cat1: 'A05',
    addr1: row.addr1,
    mapy: row.mapy,
    mapx: row.mapx,
  }));

  const suggest = await buildHybridSearchSuggestions('다대포', {
    includeMapbox: false,
    tourTitleLookupRows: async () => [],
    restaurantLookupItems: async () => remote,
  });
  const restaurants = suggest.filter((item) => isExploreRestaurantItem(item));
  assert.equal(restaurants.length, 1, restaurants.map((r) => r.name).join(' | '));
  const beach = suggest.find((item) => String(item.name).includes('다대포해수욕장'));
  assert.ok(beach?.thumbUrl, 'beach thumb');

  const enter = await buildExploreSiteSearchHybridSuggestions('다대포', {
    deadlineMs: 80,
    hybridOpts: {
      includeMapbox: false,
      tourTitleLookupRows: async () => [],
      restaurantLookupItems: async () => remote,
    },
  });
  const enterRestaurants = enter.filter((item) => isExploreRestaurantItem(item));
  assert.equal(enterRestaurants.length, 1, enterRestaurants.map((r) => r.name).join(' | '));
});

const COUNT_QUERIES = ['경복궁', '부산', '갯벌', 'Paris'];

async function localCount(query) {
  const items = await buildHybridSearchSuggestions(query, {
    includeMapbox: false,
    tourTitleLookupRows: async () => [],
    restaurantLookupItems: async () => [],
  });
  return items.length;
}

test('검색 결과 개수 회귀 — 원격 식당 mock 없음', async () => {
  const counts = {};
  for (const query of COUNT_QUERIES) {
    counts[query] = await localCount(query);
    assert.ok(counts[query] >= 1, query);
  }
  assert.ok(counts.경복궁 >= 3);
  assert.ok(counts.부산 >= 5);
  assert.ok(counts.갯벌 >= 3);
  assert.ok(counts.Paris >= 3);
});