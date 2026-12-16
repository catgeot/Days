import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER } from '../../src/pages/Korea/lib/festivalDetailBottomSectionOrder.js';
import { hiddenOrdinaryNearbySightKeys } from '../../src/pages/Korea/lib/festivalNearbySightsCollapse.js';
import {
  isFestivalOrEventSight,
  isFestivalVenueSight,
  mergeFestivalNearbySights,
  festivalNearbySightDuplicateCount,
  mergeNearbyTourAttractionSpots,
  nearbySightStableKey,
  nextNearbySightsBaseline,
  normalizeNearbySightName,
  rankMooniNearbySights,
  resolveFestivalNearbySightsPresentation,
  sortNearbyRestSpots,
  stabilizeFestivalNearbySightPresentation,
  stripTrailingHubName,
  stripTrailingRegionLabel,
} from '../../src/pages/Korea/lib/festivalNearbySights.js';
import {
  groupNearbySpotsWithLocalScenic,
  resolveLocalScenicHubId,
} from '../../src/pages/Home/lib/koreaLocalScenicLists.js';
import {
  mergeNearbyItemImages,
  missingNearbySightImageIds,
  nearbyRowThumbCandidateUrls,
  nearbySightIdsWithoutDisplayableThumb,
  nearbySightImagePending,
} from '../../src/pages/Korea/lib/nearbySightImages.js';
import {
  isNearbyTourAttractionCandidate,
  isNearbyTourAttractionTitle,
  isNonTouristFacilityCat3,
} from '../../src/pages/Home/lib/koreaTourAttractionNearbyFilter.js';
import {
  nearbyAttractionCacheKey,
  readNearbyAttractionCache,
  writeNearbyAttractionCache,
} from '../../src/pages/Korea/lib/nearbyAttractionCache.js';
import {
  readFestivalOpenDetail,
  slimFestivalOpenDetail,
  writeFestivalOpenDetail,
} from '../../src/pages/Korea/lib/festivalOpenDetailCache.js';
import {
  readTourApiProxyCache,
  tourApiProxyCacheKey,
  writeTourApiProxyCache,
} from '../../src/utils/tourApiProxyCache.js';
import { isConfirmedEmptyDetailImage } from '../../src/utils/fetchTourApiAttractionDetail.js';
import {
  captureNearbyListRowAnchorDelta,
  computeNearbyLoadMorePinnedScrollTop,
  correctNearbyLoadMoreScrollTopForHeightGrowth,
  nearbyListRowAnchorDrift,
  nearbyLoadMoreScrollWithinTolerance,
  resolveFestivalNearbyLoadMoreScrollTop,
  shouldEndNearbyLoadMoreScrollPin,
  isNearbyLoadMoreScrollPinInterruptKey,
} from '../../src/pages/Korea/lib/festivalSheetNearbyScroll.js';
import {
  nearbyLoadMoreScrollDeltaAcceptable,
  NEARBY_LOAD_MORE_SCROLL_TOLERANCE_PX,
} from '../lib/festival-nearby-load-more-qa.mjs';

const origin = { lat: 35.06, lng: 126.52 };

test('normalize nearby sight names', () => {
  assert.equal(normalizeNearbySightName('돌머리 해수욕장'), normalizeNearbySightName('돌머리해수욕장'));
});

test('daejeon 팔경 lists all members when festival is in hub without nearestHub hint', () => {
  const grouped = groupNearbySpotsWithLocalScenic([], {
    hubId: '',
    lat: 36.376,
    lng: 127.38,
    locale: 'ko',
    areaCode: '3',
  });
  const pal = grouped.groups.find((g) => g.listId === 'daejeon-palgyeong');
  assert.equal(pal?.items?.length, 8);
});

test('mergeNearbyTourAttractionSpots keeps order and drops duplicates', () => {
  const prior = [
    { contentId: '1', name: '아쿠아리움', distKm: 2 },
    { contentId: '2', name: '대전홍보관', distKm: 3 },
  ];
  const incoming = [
    { contentId: '2', name: '대전홍보관', distKm: 3.1 },
    { contentId: '3', name: '한밭수목원', distKm: 4 },
  ];
  const merged = mergeNearbyTourAttractionSpots(prior, incoming);
  assert.deepEqual(
    merged.map((row) => row.contentId),
    ['1', '2', '3'],
  );
});

test('festival nearby list disables scroll anchoring and restores load-more scroll', () => {
  const sheet = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../src/pages/Korea/FestivalDetailSheet.jsx'),
    'utf8',
  );
  assert.match(sheet, /data-nearby-list=""/);
  assert.match(sheet, /\[overflow-anchor:none\]/);
  assert.match(sheet, /nearbyLoadMoreScrollRestoreRef/);
  assert.match(sheet, /captureNearbyLoadMoreScrollAnchor/);
  assert.match(sheet, /data-nearby-row-key/);
  assert.match(sheet, /armNearbyLoadMoreScrollRestore/);
  assert.match(sheet, /onPointerDown=\{armNearbyLoadMoreScrollRestore\}/);
  assert.match(sheet, /onTouchStart=\{armNearbyLoadMoreScrollRestore\}/);
  assert.match(sheet, /flushSync/);
});

test('computeNearbyLoadMorePinnedScrollTop keeps viewport on anchor row after insert', () => {
  const planned = 1907;
  const anchorDelta = 120;
  assert.equal(computeNearbyLoadMorePinnedScrollTop(planned, anchorDelta, 926, 200), 2513);
  assert.equal(computeNearbyLoadMorePinnedScrollTop(planned, anchorDelta, 320, 200), planned);
  assert.equal(computeNearbyLoadMorePinnedScrollTop(planned, null, 926, 200), planned);
});

test('load-more scroll pin releases on navigation keys', () => {
  assert.equal(isNearbyLoadMoreScrollPinInterruptKey('PageDown'), true);
  assert.equal(isNearbyLoadMoreScrollPinInterruptKey(' '), true);
  assert.equal(isNearbyLoadMoreScrollPinInterruptKey('Enter'), false);
});

test('nearby sights load-more does not widen TourAPI radius on expand', () => {
  const sheetSrc = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../src/pages/Korea/FestivalDetailSheet.jsx'),
    'utf8',
  );
  assert.match(sheetSrc, /NEARBY_SIGHTS_RADIUS_KM = 8/);
  assert.doesNotMatch(sheetSrc, /NEARBY_SIGHTS_RADIUS_EXPANDED_KM/);
  assert.match(
    sheetSrc,
    /fetchNearbyTourAttractions\([\s\S]*?\}\)\.then\([\s\S]*?\}, \[item\?\.contentId, item\?\.mapx, item\?\.mapy\]\);/,
  );
});

test('load-more pin does not fight user scroll via scroll listener', () => {
  const pinSrc = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../src/pages/Korea/lib/festivalSheetNearbyScroll.js'),
    'utf8',
  );
  assert.match(pinSrc, /attachNearbyLoadMoreScrollPinUserRelease/);
  assert.match(pinSrc, /graceMs/);
  assert.doesNotMatch(pinSrc, /addEventListener\('scroll'/);
});

test('load-more scroll pin tolerance and stable-frame gate', () => {
  assert.equal(nearbyLoadMoreScrollWithinTolerance(2000, 2015, 20), true);
  assert.equal(nearbyLoadMoreScrollWithinTolerance(2000, 2030, 20), false);
  assert.equal(shouldEndNearbyLoadMoreScrollPin(2513, 2512, 5), true);
  assert.equal(shouldEndNearbyLoadMoreScrollPin(2513, 2600, 5), false);
  assert.equal(shouldEndNearbyLoadMoreScrollPin(2513, 2512, 3), false);
});

test('nearby load-more QA scroll delta gate (Site QA ≤20px)', () => {
  assert.equal(NEARBY_LOAD_MORE_SCROLL_TOLERANCE_PX, 20);
  assert.equal(nearbyLoadMoreScrollDeltaAcceptable(1905, 1905), true);
  assert.equal(nearbyLoadMoreScrollDeltaAcceptable(1905, 1924), true);
  assert.equal(nearbyLoadMoreScrollDeltaAcceptable(1905, 2606), false);
});

test('correctNearbyLoadMoreScrollTopForHeightGrowth reverses WebKit append anchoring', () => {
  const planned = 1905;
  const heightBefore = 8000;
  const heightAfter = 8606;
  assert.equal(
    correctNearbyLoadMoreScrollTopForHeightGrowth(planned, heightBefore, heightAfter, 2511),
    planned,
  );
  assert.equal(
    correctNearbyLoadMoreScrollTopForHeightGrowth(planned, heightBefore, heightAfter, 2000),
    planned,
  );
});

test('nearby list row anchor drift corrects scroll after inserted rows', () => {
  const delta = captureNearbyListRowAnchorDelta(320, 200);
  assert.equal(delta, 120);
  assert.equal(nearbyListRowAnchorDrift(926, 200, delta), 606);
  assert.equal(nearbyListRowAnchorDrift(320, 200, delta), 0);
});

test('resolveFestivalNearbyLoadMoreScrollTop keeps planned scroll under StrictMode double layout', () => {
  const planned = 2000;
  let top = resolveFestivalNearbyLoadMoreScrollTop(planned, 2606);
  assert.equal(top, 2000);
  top = resolveFestivalNearbyLoadMoreScrollTop(planned, top);
  assert.equal(top, 2000);
  assert.equal(resolveFestivalNearbyLoadMoreScrollTop(null, 120), 120);
});

test('nextNearbySightsBaseline survives strict-mode double collapsed commit', () => {
  const collapsed = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '아쿠아리움', contentId: '1001', distKm: 0.7 },
        { name: '대전홍보관', contentId: '1002', distKm: 0.8 },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  let baseline = null;
  baseline = nextNearbySightsBaseline(false, collapsed, baseline);
  baseline = nextNearbySightsBaseline(false, collapsed, baseline);
  const expanded = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '한밭수목원', contentId: '2001', distKm: 1.4 },
        { name: '아쿠아리움', contentId: '1001', distKm: 0.7 },
        { name: '대전홍보관', contentId: '1002', distKm: 0.8 },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const shown = resolveFestivalNearbySightsPresentation(true, expanded, baseline);
  const priorNames = collapsed.blocks
    .filter((block) => block.kind === 'spot')
    .map((block) => block.spot.name);
  const names = shown.blocks
    .filter((block) => block.kind === 'spot')
    .map((block) => block.spot.name);
  assert.deepEqual(names.slice(0, priorNames.length), priorNames);
  assert.equal(names[names.length - 1], '한밭수목원');
  assert.deepEqual(
    shown.rest.map((spot) => spot.name),
    [...baseline.rest.map((spot) => spot.name), '한밭수목원'],
  );
});

test('tour row matching a representative 팔경 name stays out of the general list', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [
        {
          title: '대전 팔경',
          listId: 'daejeon-palgyeong',
          items: [
            {
              name: '유성온천',
              rankBlurb: '대전 1경',
              localScenicListId: 'daejeon-palgyeong',
              contentId: 'pal-1',
              lat: 36.362,
              lng: 127.345,
            },
            {
              name: '대전 구봉산',
              rankBlurb: '대전 2경',
              localScenicListId: 'daejeon-palgyeong',
              contentId: 'pal-2',
              lat: 36.365,
              lng: 127.35,
            },
          ],
        },
      ],
      rest: [
        {
          name: '유성온천',
          contentId: '999',
          contentTypeId: '12',
          lat: 36.362,
          lng: 127.345,
        },
        { name: '대전 엑스포 아쿠아리움', contentId: '100', lat: 36.38, lng: 127.36 },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  assert.equal(merged.rest.some((spot) => spot.name === '유성온천'), false);
  assert.equal(festivalNearbySightDuplicateCount(merged), 0);
});

test('representative group and general list have zero duplicate keys (daejeon hub)', () => {
  const grouped = groupNearbySpotsWithLocalScenic(
    [
      { name: '대전 엑스포 아쿠아리움', contentId: '128759', distKm: 0.67 },
      { name: '꿀잼도시 대전홍보관', contentId: '250314', distKm: 0.68 },
    ],
    {
      hubId: 'daejeon',
      lat: 36.376,
      lng: 127.38,
      locale: 'ko',
      areaCode: '3',
    },
  );
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped,
    origin: { lat: 36.376, lng: 127.38 },
  });
  assert.equal(merged.groups.some((g) => g.listId === 'daejeon-palgyeong'), true);
  assert.equal(festivalNearbySightDuplicateCount(merged), 0);
});

test('stabilizeFestivalNearbySightPresentation keeps append-only rest for visible slice', () => {
  const collapsed = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '근처A', contentId: 'a', distKm: 2, lat: 36.377, lng: 127.381, contentTypeId: '12' },
        { name: '근처B', contentId: 'b', distKm: 4, lat: 36.378, lng: 127.382, contentTypeId: '12' },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const expanded = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '멀리C', contentId: 'c', distKm: 16, lat: 37.1, lng: 128.2, contentTypeId: '12' },
        { name: '근처A', contentId: 'a', distKm: 2, lat: 36.377, lng: 127.381, contentTypeId: '12' },
        { name: '근처B', contentId: 'b', distKm: 4, lat: 36.378, lng: 127.382, contentTypeId: '12' },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const farFirst = {
    ...expanded,
    rest: [expanded.rest.find((spot) => spot.name === '멀리C'), ...collapsed.rest],
  };
  assert.deepEqual(farFirst.rest.slice(0, 2).map((spot) => spot.name), ['멀리C', '근처A']);
  const stable = stabilizeFestivalNearbySightPresentation(collapsed, farFirst, {
    frozenPrefixCount: 2,
  });
  const visible = stable.rest.slice(0, 4).map((spot) => spot.name);
  assert.deepEqual(visible.slice(0, collapsed.rest.length), collapsed.rest.map((s) => s.name));
  assert.equal(visible[collapsed.rest.length], '멀리C');
});

test('stabilize merges expanded newcomers into distance order after frozen rest prefix', () => {
  const mk = (name, contentId, distKm) => ({
    name,
    contentId,
    distKm,
    lat: 36.376 + distKm / 111,
    lng: 127.38,
    contentTypeId: '12',
  });
  const collapsed = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [mk('A', 'a', 2), mk('B', 'b', 4), mk('C', 'c', 6), mk('D', 'd', 8), mk('E', 'e', 10), mk('F', 'f', 12), mk('G', 'g', 14)],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const expanded = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        mk('J', 'j', 3),
        mk('K', 'k', 5),
        mk('A', 'a', 2),
        mk('B', 'b', 4),
        mk('C', 'c', 6),
        mk('D', 'd', 8),
        mk('E', 'e', 10),
        mk('F', 'f', 12),
        mk('G', 'g', 14),
        mk('H', 'h', 16),
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const stable = resolveFestivalNearbySightsPresentation(true, expanded, collapsed, 5);
  assert.deepEqual(
    stable.rest.slice(5, 9).map((spot) => spot.name),
    ['J', 'K', 'F', 'G'],
  );
});

test('stabilizeFestivalNearbySightPresentation is append-only for load-more', () => {
  const collapsed = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '아쿠아리움', contentId: '1001', distKm: 2.1 },
        { name: '대전홍보관', contentId: '1002', distKm: 3.2 },
        { name: '발명교육센터', contentId: '1003', distKm: 4.1 },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const expanded = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '한밭수목원', contentId: '2001', distKm: 4.8 },
        { name: '아쿠아리움', contentId: '1001', distKm: 2.1 },
      ],
    },
    origin: { lat: 36.376, lng: 127.38 },
  });
  const stable = stabilizeFestivalNearbySightPresentation(collapsed, expanded);
  const priorNames = collapsed.blocks
    .filter((block) => block.kind === 'spot')
    .map((block) => block.spot.name);
  const names = stable.blocks
    .filter((block) => block.kind === 'spot')
    .map((block) => block.spot.name);
  assert.deepEqual(names.slice(0, priorNames.length), priorNames);
  assert.equal(names.length, priorNames.length + 1);
  assert.equal(names[names.length - 1], '한밭수목원');
  const keys = names.map((name) => nearbySightStableKey({ name }));
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(
    stable.rest.map((spot) => spot.name),
    [...collapsed.rest.map((spot) => spot.name), '한밭수목원'],
  );
});

test('dedupe by contentId then normalized name', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [
      { name: '용천사 함평', contentId: '129246', lat: 35.183, lng: 126.545 },
    ],
    grouped: {
      groups: [],
      rest: [
        { name: '용천사 함평', contentId: '129246', lat: 35.183, lng: 126.545 },
        { name: '용천사함평', contentId: '888', lat: 35.19, lng: 126.55 },
      ],
    },
    origin,
  });
  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].contentId, '129246');
});

test('exclude the festival venue', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [
      { name: '함평엑스포공원', contentId: '130864', lat: 35.0592, lng: 126.5222 },
      { name: '별관', contentId: '42', lat: 35.062, lng: 126.521 },
    ],
    grouped: { groups: [], rest: [] },
    origin: { lat: 35.0592, lng: 126.5222 },
    venue: {
      contentIds: ['130864'],
      eventPlace: '함평엑스포공원',
      addr: '전라남도 함평군 별관 일원',
    },
  });
  const names = merged.items.map((spot) => spot.name);
  assert.deepEqual(names, []);
  assert.equal(
    isFestivalVenueSight(
      { name: '함평엑스포공원', contentId: '1' },
      { ids: new Set(), eventPlace: '함평엑스포공원', addr: '' },
      3,
    ),
    true,
  );
});

test('a venue member excluded from a 팔경 group is noted beside the subheading', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [
        {
          title: '함평 팔경',
          listId: 'hampyeong-palgyeong',
          items: [
            {
              name: '함평엑스포공원',
              contentId: '130864',
              rankBlurb: '함평 2경',
              localScenicListId: 'hampyeong-palgyeong',
              lat: 35.0592,
              lng: 126.5222,
            },
            {
              name: '함평자연생태공원',
              rankBlurb: '함평 1경',
              localScenicListId: 'hampyeong-palgyeong',
              lat: 35.08,
              lng: 126.5,
            },
            {
              name: '돌머리해수욕장',
              rankBlurb: '함평 3경',
              localScenicListId: 'hampyeong-palgyeong',
              lat: 35.15,
              lng: 126.4,
            },
          ],
        },
      ],
      rest: [],
    },
    origin: { lat: 35.0592, lng: 126.5222 },
    venue: {
      contentIds: ['130864'],
      eventPlace: '함평엑스포공원',
      addr: '전라남도 함평군',
    },
  });
  assert.equal(merged.items.some((spot) => spot.name === '함평엑스포공원'), false);
  const heading = merged.blocks.find((block) => block.kind === 'heading');
  assert.equal(heading?.title, '함평 팔경');
  assert.equal(heading?.venueNote, '2경 함평엑스포공원은 축제장이에요');
  assert.equal(merged.groups[0].items.length, 2);
});

test('sort by distance and hide missing or fallback coordinates', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [
      { name: '먼곳', contentId: '2', lat: 35.2, lng: 126.6 },
      { name: '가까운곳', contentId: '3', lat: 35.07, lng: 126.53 },
      { name: '좌표없음', contentId: '4' },
    ],
    grouped: {
      groups: [],
      rest: [
        { name: '중심A', contentId: '5', lat: 35.0654, lng: 126.5166 },
        { name: '중심B', contentId: '6', lat: 35.0654, lng: 126.5166 },
      ],
    },
    origin,
    fallbackCenters: [{ lat: 35.0654, lng: 126.5166 }],
  });
  assert.deepEqual(
    merged.items.map((spot) => spot.name),
    ['가까운곳', '먼곳', '좌표없음', '중심A', '중심B'],
  );
  assert.ok(merged.items[0].distKm < merged.items[1].distKm);
  assert.equal(merged.items.find((spot) => spot.name === '좌표없음').distKm, null);
  assert.equal(merged.items.find((spot) => spot.name === '중심A').distKm, null);
  assert.equal(merged.items.find((spot) => spot.name === '중심B').distKm, null);
});

test('multi-member 팔경 sits under a subheading in number order', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [
        {
          title: '함평 팔경',
          listId: 'hampyeong-palgyeong',
          items: [
            { name: '청계산', rankBlurb: '함평 8경', lat: 35.1, lng: 126.48 },
            { name: '삼호천', rankBlurb: '함평 7경' },
            { name: '함평자연생태공원', rankBlurb: '함평 1경', lat: 35.08, lng: 126.5 },
          ],
        },
      ],
      rest: [{ name: '보광사', contentId: '77', lat: 35.09, lng: 126.5 }],
    },
    origin,
  });
  assert.equal(merged.groups.length, 1);
  assert.deepEqual(
    merged.rest.map((spot) => spot.name),
    ['보광사'],
  );
  assert.deepEqual(
    merged.groups[0].items.map((spot) => spot.rankBlurb),
    ['함평 1경', '함평 7경', '함평 8경'],
  );
  assert.deepEqual(
    merged.blocks.map((block) => (block.kind === 'heading' ? block.title : block.spot.name)),
    ['보광사', '함평 팔경', '함평자연생태공원', '삼호천', '청계산'],
  );
  assert.equal(merged.groups[0].items[1].distKm, null);
});

test('nearby list keeps only attractions and preserves haversine distance near a band boundary', () => {
  const lat = 35;
  const lng = 126;
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '공원', contentId: '1', contentTypeId: '12', lat: lat + 5 / 111.195, lng, cat3: 'A02020700' },
        { name: '전시관', contentId: '2', contentTypeId: '14', lat: lat + 0.01, lng },
        { name: '시장', contentId: '3', contentTypeId: '38', lat: lat + 0.02, lng },
      ],
    },
    origin: { lat, lng },
  });
  assert.deepEqual(merged.items.map((spot) => spot.name), ['공원']);
  assert.ok(merged.items[0].distKm > 4.99 && merged.items[0].distKm < 5.01);
});

test('a single foreign 팔경 item stays in the general list', () => {
  const merged = mergeFestivalNearbySights({
    scenicSpots: [{ name: '마산항', contentId: '1', lat: 35.19, lng: 128.57 }],
    grouped: {
      groups: [
        {
          title: '함안 구경',
          listId: 'haman-gugyeong',
          items: [
            {
              name: '연꽃테마파크의 아라홍련',
              rankBlurb: '함안 5경',
              localScenicListId: 'haman-gugyeong',
              lat: 35.29,
              lng: 128.42,
            },
          ],
        },
      ],
      rest: [],
    },
    origin: { lat: 35.1867, lng: 128.5639 },
  });
  assert.equal(merged.groups.length, 0);
  assert.equal(merged.blocks.some((block) => block.kind === 'heading'), false);
  assert.deepEqual(
    merged.rest.map((spot) => spot.name),
    ['마산항', '연꽃테마파크의 아라홍련'],
  );
  assert.equal(merged.rest[1].rankBlurb, '함안 5경');
});

test('strip a trailing hub name from a display title', () => {
  assert.equal(stripTrailingHubName('용천사 함평', '함평'), '용천사');
  assert.equal(stripTrailingHubName('법천사 무안', '무안'), '법천사');
  assert.equal(stripTrailingHubName('함안 연꽃테마파크', '함안'), '함안 연꽃테마파크');
  assert.equal(stripTrailingHubName('돌머리해수욕장', '함평'), '돌머리해수욕장');
  assert.equal(stripTrailingRegionLabel('용천사 함평', '함평군'), '용천사');
  assert.equal(stripTrailingRegionLabel('함안 연꽃테마파크', '함안군'), '함안 연꽃테마파크');
});

test('merge same place within 300m and borrow coords onto the 팔경 row', () => {
  const near = mergeFestivalNearbySights({
    scenicSpots: [
      { name: '함안 연꽃테마파크', contentId: '2754745', lat: 35.29, lng: 128.42 },
    ],
    grouped: {
      groups: [
        {
          title: '함안 구경',
          listId: 'haman-gugyeong',
          items: [
            {
              name: '연꽃테마파크의 아라홍련',
              rankBlurb: '함안 5경',
              localScenicListId: 'haman-gugyeong',
              lat: 35.2902,
              lng: 128.4202,
            },
          ],
        },
      ],
      rest: [],
    },
    origin: { lat: 35.1867, lng: 128.5639 },
  });
  assert.equal(near.items.length, 1);
  assert.equal(near.items[0].rankBlurb, '함안 5경');
  assert.ok(near.items[0].distKm > 10);

  const borrowed = mergeFestivalNearbySights({
    scenicSpots: [
      { name: '함안 연꽃테마파크', contentId: '2754745', lat: 35.29, lng: 128.42 },
    ],
    grouped: {
      groups: [
        {
          title: '함안 구경',
          listId: 'haman-gugyeong',
          items: [
            {
              name: '연꽃테마파크의 아라홍련',
              rankBlurb: '함안 5경',
              localScenicListId: 'haman-gugyeong',
            },
          ],
        },
      ],
      rest: [],
    },
    origin: { lat: 35.1867, lng: 128.5639 },
  });
  assert.equal(borrowed.items.length, 1);
  assert.equal(borrowed.items[0].name, '연꽃테마파크의 아라홍련');
  assert.equal(borrowed.items[0].rankBlurb, '함안 5경');
  assert.equal(borrowed.items[0].contentId, '2754745');
  assert.ok(borrowed.items[0].distKm > 10);

  const neighbors = mergeFestivalNearbySights({
    scenicSpots: [
      {
        name: '돌머리해수욕장',
        contentId: '126291',
        lat: 35.0865542912,
        lng: 126.4419067904,
        rankBlurb: '함평 4경',
        localScenicListId: 'hampyeong-palgyeong',
      },
    ],
    grouped: {
      groups: [],
      rest: [
        {
          name: '돌머리어촌체험마을',
          contentId: '129113',
          lat: 35.0864514985,
          lng: 126.4402986018,
        },
      ],
    },
    origin,
  });
  assert.deepEqual(
    neighbors.items.map((spot) => spot.name).sort(),
    ['돌머리어촌체험마을', '돌머리해수욕장'],
  );
  assert.equal(neighbors.items.find((spot) => spot.name === '돌머리해수욕장').rankBlurb, '함평 4경');
  assert.equal(neighbors.items.find((spot) => spot.name === '돌머리어촌체험마을').rankBlurb, '');
});

test('exclude festival and event sights', () => {
  assert.equal(isFestivalOrEventSight({ name: '창원 진해군항제' }), true);
  assert.equal(
    isFestivalOrEventSight({
      name: '낙동강유채축제와 남지개비리',
      localScenicListId: 'changnyeong-gugyeong',
    }),
    false,
  );
  const merged = mergeFestivalNearbySights({
    scenicSpots: [
      {
        name: '창원 진해군항제',
        blurb: '진해군항제 — 창원 벚꽃 축제',
        lat: 35.149,
        lng: 128.66,
      },
      { name: '제황산공원', contentId: '1', lat: 35.15, lng: 128.66 },
    ],
    grouped: {
      groups: [],
      rest: [{ name: '봄꽃축제', contentTypeId: '15', contentId: '2', lat: 35.16, lng: 128.67 }],
    },
    origin: { lat: 35.1867, lng: 128.5639 },
  });
  assert.deepEqual(
    merged.items.map((spot) => spot.name),
    ['제황산공원'],
  );
});

test('MOONi prefers 팔경 and tourist sights over commercial venues', () => {
  const ranked = rankMooniNearbySights([
    { name: '리고엠', distKm: 2, cat2: 'A0204', cat3: 'A02040600' },
    { name: '수상한마법학교', distKm: 3.2, cat2: 'A0203' },
    { name: '경포대', distKm: 4.4, cat2: 'A0201' },
    { name: '안목해변', distKm: 4.8, cat1: 'A01', cat2: 'A0101' },
    {
      name: '돌머리해수욕장',
      distKm: 8,
      rankBlurb: '함평 4경',
      localScenicListId: 'hampyeong-palgyeong',
    },
  ]);
  assert.deepEqual(
    ranked.map((spot) => spot.name),
    ['돌머리해수욕장', '경포대', '안목해변', '리고엠', '수상한마법학교'],
  );
});

test('drop non-tourist facilities from nearby sights', () => {
  assert.equal(isNearbyTourAttractionTitle('기린사우나'), false);
  assert.equal(isNearbyTourAttractionTitle('대한노인회 강릉지회'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉종합사회복지관'), false);
  assert.equal(isNearbyTourAttractionTitle('임당생활문화센터'), false);
  assert.equal(isNearbyTourAttractionTitle('경포해변'), true);
  assert.equal(isNearbyTourAttractionTitle('해수목욕장'), true);
  assert.equal(isNearbyTourAttractionTitle('헌릉'), true);
  assert.equal(isNearbyTourAttractionTitle('강릉향교'), true);
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '기린사우나', contentId: '11', lat: 35.07, lng: 126.53 },
        { name: '임당생활문화센터', contentId: '12', lat: 35.08, lng: 126.54, cat3: 'A02050600' },
        { name: '이색찜질', contentId: '13', lat: 35.08, lng: 126.55, cat3: 'A02020400' },
        { name: '경포대', contentId: '14', lat: 35.08, lng: 126.56 },
      ],
    },
    origin,
  });
  assert.deepEqual(
    merged.items.map((spot) => spot.name),
    ['경포대'],
  );
});

test('drop terminals, stations, and offices but keep heritage landmarks', () => {
  assert.equal(isNearbyTourAttractionTitle('강릉항여객터미널'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉교회'), false);
  assert.equal(isNearbyTourAttractionTitle('역사문화공원'), true);
  assert.equal(isNearbyTourAttractionTitle('화랑대역'), true);
  assert.equal(isNearbyTourAttractionTitle('구 서울역'), true);
  assert.equal(isNearbyTourAttractionTitle('서울역'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉역'), false);
  assert.equal(isNearbyTourAttractionTitle('기차역'), false);
  assert.equal(isNearbyTourAttractionTitle('역사'), true);
  assert.equal(isNearbyTourAttractionTitle('지역'), true);
  assert.equal(isNearbyTourAttractionTitle('역사공원'), true);
  assert.equal(isNearbyTourAttractionTitle('강원지역'), true);
  assert.equal(isNearbyTourAttractionTitle('강릉시청'), false);
  assert.equal(isNearbyTourAttractionTitle('평창군청'), false);
  assert.equal(isNearbyTourAttractionTitle('중구청'), false);
  assert.equal(isNearbyTourAttractionTitle('강원도청'), false);
  assert.equal(isNearbyTourAttractionTitle('주문진읍사무소'), false);
  assert.equal(isNearbyTourAttractionTitle('연곡면사무소'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉행정복지센터'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉경찰서'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉소방서'), false);
  assert.equal(isNearbyTourAttractionTitle('강릉우체국'), false);
  assert.equal(isNearbyTourAttractionTitle('춘천지방법원'), false);
  assert.equal(isNearbyTourAttractionTitle('파주 법원리'), true);
  assert.equal(isNearbyTourAttractionTitle('강릉세무서'), false);
  assert.equal(isNearbyTourAttractionTitle('주식회사감천아울'), false);
  assert.equal(isNearbyTourAttractionTitle('(주)감천아울'), false);
  assert.equal(isNearbyTourAttractionTitle('㈜감천아울'), false);
  assert.equal(isNearbyTourAttractionTitle('제물포고등학교 강당'), false);
  assert.equal(isNearbyTourAttractionTitle('송도초등학교'), false);
  assert.equal(isNearbyTourAttractionTitle('시흥시청소년수련관'), true);
  assert.equal(isNearbyTourAttractionTitle('여객터미널 전망대'), true);
  assert.equal(isNearbyTourAttractionTitle('낙산사'), true);
  assert.equal(isNearbyTourAttractionTitle('구 철원제일교회'), true);
  assert.equal(isNearbyTourAttractionTitle('서귀포유람선'), true);
  assert.equal(isNonTouristFacilityCat3('A02020800'), false);
  assert.equal(isNonTouristFacilityCat3('A02020400'), true);
  assert.equal(
    isNearbyTourAttractionCandidate({ name: '강릉항여객터미널', cat3: 'A02020800' }),
    false,
  );
  assert.equal(
    isNearbyTourAttractionCandidate({ name: '서귀포유람선', cat3: 'A02020800' }),
    true,
  );
  const merged = mergeFestivalNearbySights({
    scenicSpots: [],
    grouped: {
      groups: [],
      rest: [
        { name: '강릉항여객터미널', contentId: '21', lat: 37.772, lng: 128.948, cat3: 'A02020800' },
        { name: '역사문화공원', contentId: '22', lat: 37.78, lng: 128.95 },
        { name: '화랑대역', contentId: '23', lat: 37.79, lng: 128.96 },
        { name: '강릉교회', contentId: '24', lat: 37.8, lng: 128.97 },
        { name: '낙산사', contentId: '25', lat: 37.81, lng: 128.98 },
      ],
    },
    origin: { lat: 37.77, lng: 128.94 },
  });
  assert.deepEqual(
    merged.items.map((spot) => spot.name),
    ['역사문화공원', '화랑대역', '낙산사'],
  );
});

test('nearby sights render without waiting for festival detail', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const sheet = readFileSync(join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'), 'utf8');
  assert.equal(sheet.includes('!detailLoading && activeTab === TAB_INFO'), false);
  assert.equal(sheet.includes('!detailLoading && showTabs'), false);
  assert.match(sheet, /data-festival-detail-skeleton/);
  assert.match(sheet, /data-festival-photo-reserve/);
  assert.match(sheet, /prev.length > urls.length && urls.length <= 1/);
  const infoAt = sheet.indexOf('{activeTab === TAB_INFO && (');
  const lodgingAt = sheet.indexOf('data-festival-section="lodging"');
  const nearbyAt = sheet.indexOf('data-festival-section="nearAttractions"');
  const nearFoodAt = sheet.indexOf('data-festival-section="nearFood"');
  assert.ok(infoAt >= 0 && lodgingAt > infoAt && nearbyAt > lodgingAt);
  for (let i = 1; i < FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER.length; i += 1) {
    const prev = sheet.indexOf(
      `data-festival-section="${FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER[i - 1]}"`,
    );
    const next = sheet.indexOf(
      `data-festival-section="${FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER[i]}"`,
    );
    assert.ok(prev > 0 && next > prev, `12/7 section order: ${FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER[i - 1]} before ${FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER[i]}`);
  }
  const tabInfoBeforeLodging = sheet.slice(infoAt, lodgingAt);
  assert.match(tabInfoBeforeLodging, /detailLoading \?/);
  assert.equal(tabInfoBeforeLodging.includes('heroReady'), false);
  const sectionEnd = nearFoodAt > nearbyAt ? nearFoodAt : sheet.length;
  const section = sheet.slice(nearbyAt, sectionEnd);
  assert.match(section, /nearbyPending &&/);
  assert.match(section, /!nearbyPending[\s\S]*?nearbySights\.items\.length > 0/);
  assert.match(section, /data-nearby-bundle-collapsed/);
  assert.match(section, /nearbyBundleCollapsed/);
  assert.match(section, /hiddenOrdinaryNearbyKeys/);
  assert.match(sheet, /fetchNearbyTourAttractions\(/);
  assert.match(sheet, /readNearbyAttractionCache\(/);
  const cachedBlock = sheet.slice(sheet.indexOf('const cachedSpots = readNearbyAttractionCache'));
  assert.match(cachedBlock, /if \(cachedSpots\)/);
  assert.ok(
    cachedBlock.indexOf('if (cachedSpots)') < cachedBlock.indexOf('fetchNearbyTourAttractions({'),
  );
  const sightsEffectEnd = sheet.indexOf('nearbySectionsWaitForSights');
  const sightsEffect = sheet.slice(
    sheet.indexOf('const cachedSpots = readNearbyAttractionCache'),
    sightsEffectEnd,
  );
  assert.equal(sightsEffect.includes('fetchNearbyTourRestaurants'), false);
  assert.equal(sightsEffect.includes('fetchNearbyTourLeports'), false);
  assert.equal(sightsEffect.includes('fetchNearbyTourCulture'), false);
  const restaurantsAt = sheet.indexOf('fetchNearbyTourRestaurants({');
  assert.ok(sightsEffectEnd >= 0 && restaurantsAt > sightsEffectEnd);
  const coursesAt = sheet.indexOf('fetchNearbyTourCourses({');
  const coursesGate = sheet.lastIndexOf(
    "nearbyStatus === 'loading' || nearbyStatus === 'idle'",
    coursesAt,
  );
  assert.ok(coursesGate >= 0 && coursesGate < coursesAt);
  const lodgingBlock = sheet.slice(lodgingAt, nearbyAt);
  assert.match(lodgingBlock, /data-festival-section="lodging"/);
  assert.match(sheet, /data-festival-lodging-reserve/);
  assert.match(sheet, /mergeNearbyItemImages\(/);
  assert.match(sheet, /missingNearbySightImageIds\(nearbySights\.items\)/);
  const imageKeyAt = sheet.indexOf('const nearbyMissingImageKey');
  assert.match(
    sheet.slice(imageKeyAt, imageKeyAt + 280),
    /nearbyStatus === 'loading' \|\| nearbyStatus === 'idle'/,
  );
  assert.match(sheet, /fetchTourApiFirstImage\(/);
  assert.match(sheet, /onConfirmedEmpty/);
  assert.match(sheet, /data-festival-below-loading/);
  assert.match(sheet, /nearSectionsLoading/);
  assert.equal(sheet.includes('nearFoodLoading'), false);
  assert.equal(sheet.includes('nearLeportsLoading'), false);
  assert.equal(sheet.includes('nearCultureLoading'), false);
  assert.equal(sheet.includes('nearCoursesLoading'), false);
  const thumbSrc = readFileSync(join(root, 'src/utils/fetchTourApiAttractionDetail.js'), 'utf8');
  const thumbFn = thumbSrc.slice(thumbSrc.indexOf('export async function fetchTourApiFirstImage'));
  assert.ok(thumbFn.indexOf('onConfirmedEmpty') >= 0);
  assert.ok(thumbFn.indexOf('onConfirmedEmpty') < thumbFn.indexOf("invokeTourApi('searchPhoto'"));
  assert.match(sheet, /data-nearby-thumb-pending/);
  const rowThumbBlock = sheet.slice(
    sheet.indexOf('function NearbyRowThumb'),
    sheet.indexOf('function nearbySightTitle'),
  );
  assert.match(rowThumbBlock, /if \(!urls\.length\)[\s\S]*if \(imagePending\) return <NearbyThumbSkeleton/);
  assert.match(
    rowThumbBlock,
    /thumbIndex >= urls\.length[\s\S]*if \(imagePending\) return <NearbyThumbSkeleton/,
  );
  assert.match(rowThumbBlock, /FestivalPhotoFrame/);
  assert.match(rowThumbBlock, /referrerPolicy="no-referrer"/);
  const skeletonFn = sheet.slice(
    sheet.indexOf('function NearbyThumbSkeleton'),
    sheet.indexOf('function NearbyRowThumb'),
  );
  assert.equal(skeletonFn.includes('Landmark'), false);
  const lodgingGate = sheet.slice(Math.max(0, lodgingAt - 420), lodgingAt);
  assert.match(lodgingGate, /showFestivalStayStrip && !nearbyPending/);
  const lodgingToStay = sheet.slice(lodgingAt, nearbyAt);
  assert.match(lodgingToStay, /<FestivalStayStrip/);
});

test('empty detailImage is confirmed only when the gallery response has no photo', () => {
  assert.equal(isConfirmedEmptyDetailImage({ items: [] }), true);
  assert.equal(isConfirmedEmptyDetailImage({ items: [{ originimgurl: '' }] }), true);
  assert.equal(isConfirmedEmptyDetailImage({ items: [{ originimgurl: 'https://cdn.example/a.jpg' }] }), false);
  assert.equal(isConfirmedEmptyDetailImage(null), false);
});

test('settled no-photo nearby ids use landmark icon not grey pending', () => {
  const rigo = { contentId: '128772', name: '리고엠', firstImage: '' };
  const heo = { contentId: '128773', name: '허균·허난설헌 기념공원', imageUrl: '' };
  const ids = missingNearbySightImageIds([rigo, heo]);
  assert.deepEqual(ids.sort(), ['128772', '128773']);
  assert.equal(nearbySightImagePending(rigo, new Set()), true);
  assert.equal(nearbySightImagePending(rigo, new Set(['128772'])), false);
  const spotById = new Map([
    ['128772', rigo],
    ['128773', heo],
  ]);
  const settled = nearbySightIdsWithoutDisplayableThumb(ids, spotById, new Map());
  assert.deepEqual(settled.sort(), ['128772', '128773']);
  assert.equal(nearbyRowThumbCandidateUrls(rigo).length, 0);
  const sheet = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../src/pages/Korea/FestivalDetailSheet.jsx'),
    'utf8',
  );
  assert.match(sheet, /rememberKoreaTourAttractionFirstImageMiss/);
  assert.match(sheet, /nearbySightIdsWithoutDisplayableThumb/);
  assert.doesNotMatch(sheet, /NEARBY_SIGHTS_RADIUS_EXPANDED_KM = 50/);
  assert.match(sheet, /NEARBY_SIGHTS_INITIAL_VISIBLE = FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE/);
  assert.match(sheet, /data-festival-nearby-sights-expand/);
  assert.doesNotMatch(sheet, /nearbySightsViewAll/);
  assert.match(sheet, /data-festival-near-scenic-more/);
  assert.match(sheet, /expandedNearbyBundleIds/);
  assert.match(sheet, /NEARBY_SIGHTS_VISIBLE_STEP = FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP/);
  assert.match(sheet, /nearbySightsRemainMore/);
  assert.match(sheet, /loadMoreNearbySights/);
  assert.match(sheet, /data-nearby-distance-band/);
  assert.match(sheet, /nearbyAttractionTypeLabel/);
  assert.match(sheet, /text-amber-700/);
  assert.doesNotMatch(sheet, /onClick=\{openScenicPage\}/);
  const rowThumb = sheet.slice(
    sheet.indexOf('function NearbyRowThumb'),
    sheet.indexOf('function nearbySightTitle'),
  );
  assert.match(rowThumb, /h-\[72px\] w-\[72px\]/);
  assert.match(
    rowThumb,
    /thumbIndex >= urls\.length[\s\S]*if \(imagePending\) return <NearbyThumbSkeleton/,
  );
  assert.match(rowThumb, /return <NearbyThumbPlaceholder \/>/);
  assert.match(rowThumb, /FestivalPhotoFrame/);
  assert.match(rowThumb, /onFailed/);
  const placeholderFn = sheet.slice(
    sheet.indexOf('function NearbyThumbPlaceholder'),
    sheet.indexOf('function NearbyThumbSkeleton'),
  );
  assert.match(placeholderFn, /data-nearby-thumb="empty"/);
  assert.match(placeholderFn, /FestivalDetailPhotoFallback/);
});

test('early nearby rows pick up images without reordering', () => {
  const early = [
    { contentId: '1', name: '임항선 그린웨이', firstImage: null },
    { contentId: '2', name: '창동예술촌', firstImage: 'https://already.example/a.jpg' },
    { contentId: '', name: '좌표만' },
  ];
  const merged = mergeNearbyItemImages(
    early,
    new Map([
      ['1', 'https://later.example/b.jpg'],
      ['2', 'https://ignored.example/c.jpg'],
    ]),
  );
  assert.equal(merged[0].name, '임항선 그린웨이');
  assert.equal(merged[0].firstImage, 'https://later.example/b.jpg');
  assert.equal(merged[1], early[1]);
  assert.equal(merged[1].firstImage, 'https://already.example/a.jpg');
  assert.equal(merged[2], early[2]);
  assert.deepEqual(missingNearbySightImageIds(early), ['1']);
  assert.equal(nearbySightImagePending(early[0], new Set()), true);
  assert.equal(nearbySightImagePending(early[0], new Set(['1'])), false);
  assert.equal(nearbySightImagePending(merged[0], new Set()), false);
  assert.equal(nearbySightImagePending({ name: '좌표만' }, new Set()), false);
});

test('nearby attraction cache round-trips in the given store', () => {
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, value),
  };
  const opts = { lat: 35.198, lng: 128.567, radiusKm: 8, limit: 8 };
  assert.equal(readNearbyAttractionCache(opts, [storage]), null);
  writeNearbyAttractionCache(opts, [{ name: '임항선 그린웨이', distKm: 0.29 }], [storage]);
  const hit = readNearbyAttractionCache(opts, [storage]);
  assert.equal(hit[0].name, '임항선 그린웨이');
  assert.equal(
    nearbyAttractionCacheKey({ ...opts, lat: 35.1984 }),
    nearbyAttractionCacheKey(opts),
  );
});

test('out-of-window festival detail opens again from the client cache', () => {
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, value),
  };
  const detail = {
    ok: true,
    contentId: '2930716',
    common: { contentid: '2930716', title: '강릉단오제', mapx: '128.9', mapy: '37.8', firstimage: 'https://img.example/a.jpg' },
    intro: { eventstartdate: '20260505', eventenddate: '20260508' },
  };
  assert.equal(readFestivalOpenDetail('2930716', [storage]), null);
  writeFestivalOpenDetail('2930716', detail, [storage]);
  const slim = slimFestivalOpenDetail(detail);
  const hit = readFestivalOpenDetail('2930716', [storage]);
  assert.equal(hit.contentId, '2930716');
  assert.equal(hit.common.mapx, slim.common.mapx);
  assert.equal(hit.common.mapy, '37.8');
});

test('locationBasedList for the same coords reopens from the client cache', () => {
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, value),
  };
  const body = {
    action: 'locationBasedList',
    locale: 'ko',
    contentTypeId: '39',
    mapX: 128.5674,
    mapY: 35.1981,
    radius: 3000,
    numOfRows: 8,
    pageNo: 1,
    arrange: 'E',
  };
  assert.equal(readTourApiProxyCache(body, [storage]), null);
  writeTourApiProxyCache(body, { ok: false, items: [] }, [storage]);
  assert.equal(readTourApiProxyCache(body, [storage]), null);
  writeTourApiProxyCache(body, { ok: true, items: [{ contentId: '1' }] }, [storage]);
  const hit = readTourApiProxyCache(
    { ...body, mapX: 128.5671, mapY: 35.1984 },
    [storage],
  );
  assert.equal(hit.ok, true);
  assert.equal(hit.items[0].contentId, '1');
  assert.equal(
    tourApiProxyCacheKey(body),
    tourApiProxyCacheKey({ ...body, mapX: 128.5671, mapY: 35.1984 }),
  );
  assert.notEqual(
    tourApiProxyCacheKey(body),
    tourApiProxyCacheKey({ ...body, contentTypeId: '28' }),
  );
});

test('resolveLocalScenicHubId — 서울 청계천 좌표에 의정부 팔경 hub 오탐 없음', () => {
  const hubId = resolveLocalScenicHubId({
    hubId: 'junggu',
    lat: 37.569204,
    lng: 126.977633,
    areaCode: '1',
  });
  assert.notEqual(hubId, 'uijeongbu');
  const grouped = groupNearbySpotsWithLocalScenic([], {
    hubId: 'junggu',
    lat: 37.569204,
    lng: 126.977633,
    locale: 'ko',
    areaCode: '1',
  });
  const names = grouped.groups.flatMap((g) => g.items.map((i) => i.name));
  assert.ok(!names.includes('회룡사'), names.join(', '));
});
