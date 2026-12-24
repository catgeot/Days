import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveFestivalItemSidoCode } from '../../src/pages/Korea/koreaAreaFilter.js';
import {
  buildCityTags,
  buildSidoTags,
  filterByRegion,
  LIST_SIDO_CHIP_MIN_COUNT,
} from '../../src/pages/Korea/festivalRegionTags.js';
import {
  auditCityChipSumMatchesList,
  auditListHeadingMatchesSidoChip,
  festivalHubAggregationItems,
  festivalListHeadingCount,
} from '../../src/pages/Korea/festivalListChipGroupSync.js';
import { filterBySearchQuery } from '../../src/pages/Korea/festivalSearch.js';
import { resolveSocialPromoPresentation } from '../../src/pages/Korea/socialPromoFestivalsLogic.js';

const HWACHEON = {
  contentId: '507599',
  title: '얼음나라화천 산천어축제',
  addr1: '강원특별자치도 화천군 화천읍 산천어길 137',
  eventStartDate: '20270109',
  eventEndDate: '20270131',
};

const GANGWON_OTHERS = [
  { contentId: 'gw-gn', title: '강릉커피축제', addr1: '강원특별자치도 강릉시', eventStartDate: '20270110', eventEndDate: '20270112' },
  { contentId: 'gw-cw', title: '철원축제', addr1: '강원특별자치도 철원군', eventStartDate: '20270110', eventEndDate: '20270112' },
  { contentId: 'gw-pc', title: '평창송어축제', addr1: '강원특별자치도 평창군', eventStartDate: '20270110', eventEndDate: '20270112' },
  { contentId: 'gw-hc', title: '홍천축제', addr1: '강원특별자치도 홍천군', eventStartDate: '20270110', eventEndDate: '20270112' },
  { contentId: 'gw-hs', title: '횡성축제', addr1: '강원특별자치도 횡성군', eventStartDate: '20270110', eventEndDate: '20270112' },
  { contentId: 'gw-cc', title: '춘천축제', addr1: '강원특별자치도 춘천시', eventStartDate: '20270110', eventEndDate: '20270112' },
];

const BUSAN = {
  contentId: '2048902',
  title: '해운대 빛축제',
  addr1: '부산광역시 해운대구',
  eventStartDate: '20261201',
  eventEndDate: '20270131',
};

const PANEL = [...GANGWON_OTHERS, HWACHEON, BUSAN];

test('D1 promo presentation still shows on regional chips and hides only for search', () => {
  const row = {
    status: 'ready',
    cards: [{ item: HWACHEON }, { item: BUSAN }],
  };
  const gangwon = resolveSocialPromoPresentation(row, { searchActive: false });
  assert.equal(gangwon.show, true);
  assert.equal(gangwon.cards.length, 2);
  const search = resolveSocialPromoPresentation(row, { searchActive: true });
  assert.equal(search.show, false);
});

test('Gangwon city chips and list include 화천 산천어축제', () => {
  const gangwon = filterByRegion(PANEL, { areaCode: '32', cityName: 'all' });
  assert.equal(gangwon.some((row) => row.contentId === '507599'), true);
  assert.equal(gangwon.length, 7);
  const chips = buildCityTags(gangwon, { areaCode: '32' });
  assert.equal(chips.some((c) => c.label.includes('화천')), true);
  const hwacheon = chips.find((c) => c.label.includes('화천'));
  assert.equal(hwacheon?.count, 1);
  const audit = auditCityChipSumMatchesList(PANEL, '32');
  assert.equal(audit.ok, true, JSON.stringify(audit));
});

test('hub Gangwon sido count matches list heading including promo festival', () => {
  const pool = festivalHubAggregationItems({
    timedItems: PANEL,
    searchActive: false,
  });
  const gangwon = filterByRegion(pool, { areaCode: '32' });
  const chips = buildSidoTags(pool, { minCount: LIST_SIDO_CHIP_MIN_COUNT });
  const gangwonChip = chips.find((c) => c.id === '32');
  assert.equal(gangwonChip?.count, 7);
  assert.equal(festivalListHeadingCount(gangwon), 7);
  const audit = auditListHeadingMatchesSidoChip(gangwon, new Set(['507599']), pool, '32');
  assert.equal(audit.ok, true, JSON.stringify(audit));
});

test('search region aggregation uses the same sido SSOT as hub filter counts', () => {
  const searchItems = filterBySearchQuery(PANEL, '축제');
  const searchPool = festivalHubAggregationItems({
    timedItems: PANEL,
    searchActive: true,
    searchItems,
  });
  const hubPool = festivalHubAggregationItems({
    timedItems: PANEL,
    searchActive: false,
  });
  const searchChips = buildSidoTags(searchPool, { minCount: LIST_SIDO_CHIP_MIN_COUNT });
  const hubChips = buildSidoTags(hubPool, { minCount: LIST_SIDO_CHIP_MIN_COUNT });
  assert.deepEqual(
    searchChips.map((c) => [c.id, c.count]),
    hubChips.map((c) => [c.id, c.count]),
  );
  for (const item of searchPool) {
    assert.equal(Boolean(resolveFestivalItemSidoCode(item)), true);
  }
  const gangwonSearch = filterByRegion(searchPool, { areaCode: '32' });
  assert.equal(gangwonSearch.some((row) => row.contentId === '507599'), true);
  assert.equal(
    searchChips.find((c) => c.id === '32')?.count,
    gangwonSearch.length,
  );
});
