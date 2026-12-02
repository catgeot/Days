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
  DEFAULT_OG_IMAGE,
  getPlaceOgImageUrl,
  isGenericPlaceOgImageUrl,
  resolveExploreSearchPlaceDetailParityThumbUrl,
} from '../../src/pages/Home/lib/placeSeoOg.js';
import { buildHybridSearchSuggestions } from '../../src/pages/Home/lib/searchSuggestions.js';
import { buildExploreSiteSearchHybridSuggestions } from '../../src/pages/Home/lib/exploreSiteSearchHybrid.js';
import { isExploreRestaurantItem } from '../../src/shared/search/tourRestaurantDetect.js';

const BEACH_SLUG = 'saha-dadaepo-beach';
const DADAEPO_HERO_THUMB =
  'https://tong.visitkorea.or.kr/cms/resource/08/3497108_image2_1.jpg';
const GENERIC_POOL_BAD =
  'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&h=630&q=80';

test('다대포 slug-only getPlaceOgImageUrl은 해시 Unsplash 풀(도시 야경) — parity에 쓰지 않음', () => {
  const pool = getPlaceOgImageUrl({ slug: BEACH_SLUG, name: '사하 다대포해수욕장' });
  assert.equal(pool, GENERIC_POOL_BAD);
  assert.equal(isGenericPlaceOgImageUrl(pool), true);
  assert.equal(
    resolveExploreSearchPlaceDetailParityThumbUrl({
      kind: 'attraction',
      source: 'hub',
      slug: BEACH_SLUG,
      country: '대한민국',
    }),
    null,
  );
  const pin = resolveHubPlaceFromSlug(BEACH_SLUG);
  assert.equal(String(pin?.contentId || ''), '126079');
});

test('다대포해수욕장 검색 카드 — Tour 갤러리 히어로와 동일 SSOT(visitkorea), generic OG 금지', () => {
  const hub = resolveCityAttractionHub('saha');
  const attraction = hub.attractions.find((row) => row.name.includes('다대포해수욕장'));
  assert.ok(attraction, 'hub attraction');
  assert.equal(attraction.contentId, '126079');
  const sug = attractionToSuggestion(hub, attraction);
  const enriched = enrichSearchCandidateScenicMedia(sug);
  const thumb = String(enriched.thumbUrl || enriched.imageUrl || '').trim();
  assert.equal(thumb, DADAEPO_HERO_THUMB);
  assert.equal(isGenericPlaceOgImageUrl(thumb), false);
  assert.notEqual(thumb, DEFAULT_OG_IMAGE);
  assert.notEqual(thumb, GENERIC_POOL_BAD);
});

test('탐색 카드 썸네일에 DEFAULT/해시 풀 OG를 쓰지 않음 (saha hub 명소)', () => {
  const hub = resolveCityAttractionHub('saha');
  for (const attraction of hub.attractions) {
    const enriched = enrichSearchCandidateScenicMedia(attractionToSuggestion(hub, attraction));
    const thumb = String(enriched.thumbUrl || enriched.imageUrl || '').trim();
    if (!thumb) continue;
    assert.equal(isGenericPlaceOgImageUrl(thumb), false, `${attraction.name} thumb generic`);
  }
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
  assert.equal(beach?.thumbUrl, DADAEPO_HERO_THUMB);
  assert.equal(isGenericPlaceOgImageUrl(beach?.thumbUrl), false);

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