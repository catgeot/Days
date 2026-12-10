/**
 * 타이핑용 하이브리드 검색 제안: SSOT 여행지 + 도시 허브/명소 + 정착지 + Mapbox.
 * 우선순위: 여행지 → hub 도시 → hub 명소 → settlements(지역).
 * 명소 exact/단일허브 prefix → 부모 hub+형제 명소 역펼침 (정착지 제외).
 * 정착지 exact → 허브형 역펼침 (부모 hub + 히트 지역 + 명소 + 형제 지역).
 * 큐레이션·SSOT는 동기 즉시, Mapbox는 허브/명소/정착지 exact가 아닐 때만 보강.
 * 방문 place_stats 히트는 Mapbox 앞에 붙인다 (요약 카드·썸네일).
 */
import { TRAVEL_SPOTS } from '../data/travelSpots.js';
import { resolveTravelSpotFromSearchQuery } from '../../../utils/travelSpotResolve.js';
import { resolveSeaBasinFromQuery } from './seaBasinResolve.js';
import {
  matchCityAttractionHubsPrefix,
  resolveCityAttractionHub,
  resolveHubAttraction,
  listFusedRegionLandmarkChoices,
  isFusedRegionLandmark,
  hubToSuggestion,
  attractionToSuggestion,
  buildHubDisambiguationCandidates,
  makeDisambiguationResult,
} from './cityAttractionHubs';
import { resolveEnglishPlaceLabel } from '../../../components/PlaceCard/common/locationDisplay.js';
import { rankSiteSearchExploreCandidates } from './siteSearchOpen.js';
import { isHiddenHubScenicAttraction } from './koreaScenicSpotVisibility.js';
import { resolveExploreCityHubExact } from './exploreHubResolve.js';
import { buildProvinceCityHubMismatchEnterPin } from './koreaExploreProvincePlace.js';
import {
  getSettlementsForHub,
  settlementsForHubSuggestions,
  matchSettlementsPrefix,
  settlementToSuggestion,
  resolveSettlement,
} from './mapboxSettlementPlaces';
import {
  resolveLocalScenicListFromSearchQuery,
  buildLocalScenicListHubCluster,
  listsForHub,
  localScenicMemberToSuggestion,
  localScenicListDisplayTitle,
  enrichSearchCandidateScenicMedia,
} from './koreaLocalScenicLists';
import {
  findCityBySearchQuery,
  cityToSuggestion,
  matchCitiesPrefix,
} from './citiesSearch';
import { searchBoxForward, searchBoxTypesForQuery } from './mapboxSearchBox';
import { dropUnrelatedMapboxSuggestions } from './exploreRemoteHitMatch.js';
import { lookupVisitedPlacesForSearch } from './visitedPlaceSearchLookup.js';
import {
  dropFarHomonymBusinessHits,
  keepRegionMatchedRestaurantHits,
} from './searchHomonymRegion.js';
import { overlayGeoFieldsOnVisitedSpots } from './visitedPlaceSearch.js';
import {
  buildMapboxSearchQueries,
  canonicalizeExploreSearchQuery,
  exploreAliasListedContentId,
} from './exploreSearchAliases';
import { resolveExploreAliasTourPlaceParam } from './koreaPlaceMatchDictionary.js';
import {
  effectiveExploreSearchQuery,
  applyRegionalHubLabels,
  filterRegionalExploreHits,
  parseKoreaRegionalExploreQuery,
  parseExploreSearchScope,
  regionalExploreMapboxOpts,
} from './exploreRegionalPlaceQuery.js';
import {
  resolveKoreaDestinationFirstPassSync,
  firstPassHitToUiPlace,
} from './resolveKoreaDestinationFirstPass.js';
import {
  collectKnownTravelHomonyms,
  homonymIdentityKey,
  isDistinctTravelPlace,
  relabelHomonymDisplay,
} from './travelSearchHomonyms';
import { shouldSkipGeocodeForMood } from './moodSearchIntent';
import {
  collectKoreaHomonymDisambiguationCandidates,
  shouldOfferKoreaHomonymDisambiguation,
} from './detectHomonymLocation.js';
import {
  collectKoreaPoiTypeSearchCandidates,
  isUnescoKoreaSeowonQuery,
  parseKoreaPoiTypeQuery,
  shouldExpandKoreaPoiTypeSearch,
} from './koreaPoiTypeSearch.js';
import { buildExploreMonthlyPickSearchSuggestions } from './exploreMonthlyPickSearchSuggestions.js';
import {
  buildKoreaGetbolCollectiveSearchSuggestions,
  isKoreaGetbolCollectiveSearchQuery,
} from './exploreKoreaGetbolCollectiveSearch.js';
import { buildJoseonRoyalTombsCollectiveSearchSuggestions } from './exploreJoseonRoyalTombsCollectiveSearch.js';
import {
  buildKoreaTourTitleEnterDisambiguation,
  collectKoreaTourTitleSearchCandidates,
} from './exploreKoreaTourTitleCandidates.js';
import {
  isJoseonRoyalTombsCollectiveQuery,
  shouldDemoteJoseonManagementOfficeSearchHit,
} from './joseonRoyalTombsSearch.js';
import { stampExploreRestaurantSuggestion } from '../../../shared/search/exploreRestaurantStamp.js';
import { isExploreRestaurantItem } from '../../../shared/search/tourRestaurantDetect.js';
import {
  appendChoseongSuggestions,
  exploreTextIncludes,
  isExploreChoseongQuery,
  matchExploreChoseongSuggestions,
} from './exploreChoseongMatch.js';

const normalizeKey = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');

function spotToSuggestion(spot) {
  return {
    ...spot,
    id: `spot-${spot.slug || spot.id}`,
    kind: 'spot',
    badge: '여행지',
    name: spot.name,
    name_en: spot.name_en || spot.name,
    country: spot.country || 'Explore',
    country_en: spot.country_en || 'Explore',
    lat: spot.lat,
    lng: spot.lng,
    slug: spot.slug,
    source: 'ssot',
  };
}

function dedupeKey(item) {
  return normalizeKey(item?.name) || String(item?.id || '');
}

function numericContentId(item) {
  const id = String(item?.contentId || '').trim();
  return /^\d{1,32}$/.test(id) ? id : '';
}

function isTourApiSuggestion(item) {
  if (String(item?.source || '').toLowerCase() === 'tourapi') return true;
  const slug = String(item?.slug || item?.canonical_slug || '')
    .trim()
    .toLowerCase();
  return slug.startsWith('tour-');
}

const TOUR_MAPBOX_SHADOW_MAX_M = 300;

function tourShadowCore(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/유적지$/u, '')
    .replace(/유적$/u, '')
    .replace(/도(?=고인돌)/u, '');
}

function isMapboxSuggestion(item) {
  const source = String(item?.source || '');
  if (source === 'mapbox' || source === 'mapbox-geocode') return true;
  const id = String(item?.id || '');
  return id.startsWith('mapbox-') || id.startsWith('geocode-');
}

function distanceMeters(a, b) {
  const lat1 = Number(a?.lat);
  const lng1 = Number(a?.lng);
  const lat2 = Number(b?.lat);
  const lng2 = Number(b?.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const dy = (lat1 - lat2) * 111_320;
  const dx = (lng1 - lng2) * 111_320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

function mapboxShadowsTour(mapItem, tourItem) {
  const tour = tourShadowCore(tourItem?.name);
  const map = tourShadowCore(mapItem?.name);
  if (tour.length < 4 || map.length < 4) return false;
  if (!tour.includes(map) && !map.includes(tour)) return false;
  return distanceMeters(mapItem, tourItem) <= TOUR_MAPBOX_SHADOW_MAX_M;
}

/** Mapbox POI가 이미 있는 TourAPI 카드와 같은 자리·짧은 이름이면 뺀다. */
export function dropMapboxShadowsOfTourSuggestions(items) {
  const list = items || [];
  const tours = list.filter(
    (item) => String(item?.source || '') === 'tourapi' && String(item?.contentId || '').trim(),
  );
  if (!tours.length) return list;
  return list.filter((item) => {
    if (!isMapboxSuggestion(item)) return true;
    return !tours.some((tour) => mapboxShadowsTour(item, tour));
  });
}

export function mergeTourSuggestionsFirst(tourItems, rest) {
  const merged = [];
  const seen = new Set();
  const contentAt = new Map();
  const take = (item) => {
    if (!item?.name) return;
    const cid = numericContentId(item);
    if (cid && contentAt.has(cid)) {
      const at = contentAt.get(cid);
      const prev = merged[at];
      const incomingTour = isTourApiSuggestion(item);
      const prevTour = isTourApiSuggestion(prev);
      if (incomingTour && prevTour) return;
      if (incomingTour !== prevTour) {
        if (incomingTour) {
          const prevKey = dedupeKey(prev);
          if (prevKey) seen.delete(prevKey);
          const stamped = stampExploreRestaurantSuggestion(item);
          merged[at] = stamped;
          const nextKey = dedupeKey(stamped);
          if (nextKey) seen.add(nextKey);
        }
        return;
      }
    }
    const before = merged.length;
    pushUnique(merged, seen, item);
    if (merged.length > before) {
      const added = numericContentId(merged[before]);
      if (added) contentAt.set(added, before);
    }
  };
  for (const item of tourItems || []) take(item);
  for (const item of rest || []) take(item);
  return merged;
}

/**
 * titleOmitsQuery 별칭의 canonical은 공식 제목 대용이라 Mapbox에 넣지 않는다.
 * «강화 고인돌 유적»를 다시 지오코딩하면 같은 좌표의 «강화 고인돌» POI가 따로 붙는다.
 */
export function exploreHybridMapboxQueries(query, mapboxQuery, localCount) {
  const typed = String(mapboxQuery || query || '').trim();
  const base = (localCount < 3 ? buildMapboxSearchQueries(typed) : [typed]).filter(Boolean);
  if (!exploreAliasListedContentId(query)) return base;
  const allow = new Set([normalizeKey(query), normalizeKey(typed)].filter(Boolean));
  const kept = base.filter((mq) => allow.has(normalizeKey(mq)));
  return kept.length ? kept : [typed].filter(Boolean);
}

function pushUnique(out, seen, item) {
  if (!item?.name) return;
  const stamped = stampExploreRestaurantSuggestion(item);
  const k = dedupeKey(stamped);
  if (!k || seen.has(k)) return;
  seen.add(k);
  out.push(stamped);
}

function upsertRestaurantByName(out, seen, item) {
  const stamped = stampExploreRestaurantSuggestion(item);
  if (!stamped?.name || !isExploreRestaurantItem(stamped)) return;
  const k = dedupeKey(stamped);
  if (!k) return;
  const idx = out.findIndex((row) => dedupeKey(row) === k);
  if (idx >= 0) {
    out[idx] = stamped;
    return;
  }
  if (seen.has(k)) return;
  seen.add(k);
  out.push(stamped);
}

async function prependKoreaTourTitleCandidates(query, regional, list, matchOpts) {
  const titleQ = regional
    ? String(regional.placeQuery || '').trim()
    : canonicalizeExploreSearchQuery(effectiveExploreSearchQuery(query));
  if (isKoreaGetbolCollectiveSearchQuery(titleQ) || isKoreaGetbolCollectiveSearchQuery(query)) {
    return list;
  }
  if (!titleQ || !/[\uAC00-\uD7A3]/.test(titleQ)) return list;
  const typed = String(query || '').trim();
  if (/\s/.test(typed) && !regional?.placeQuery && !exploreAliasListedContentId(typed)) return list;
  try {
    const tourItems = await collectKoreaTourTitleSearchCandidates(
      regional ? `${regional.regionQuery} ${regional.placeQuery}`.trim() : typed,
      {
        lookupRows: matchOpts?.tourTitleLookupRows,
        lookupByContentId: matchOpts?.tourTitleLookupByContentId,
        onPartialTourItems: matchOpts?.onPartialTourItems,
      },
    );
    if (!tourItems.length) return list;
    const merged = [];
    const seen = new Set();
    for (const item of tourItems) pushUnique(merged, seen, item);
    for (const item of list) pushUnique(merged, seen, item);
    return merged;
  } catch {
    return list;
  }
}

function applyExploreAliasTourSuggestionPolicy(query, list) {
  const q = String(query || '').trim();
  const tourParam = resolveExploreAliasTourPlaceParam(q);
  if (!tourParam) return list;
  const contentId = tourParam.slice('tour-'.length);
  const stamped = (list || []).map((item) => ({
    ...item,
    originalQuery: item?.originalQuery || q,
  }));
  return stamped.filter((item) => {
    if (item?.source === 'tourapi' && String(item.contentId || '') === contentId) return true;
    if (String(item.contentId || '') === contentId && item?.slug !== tourParam) return false;
    return true;
  });
}

async function appendExploreRestaurantMatches(query, list, matchOpts) {
  const q = String(query || '').trim();
  if (q.length < 2) return list;
  try {
    const { collectExploreRestaurantKeywordMatches } = await import('./exploreRestaurantSearchCandidates.js');
    const restaurants = await collectExploreRestaurantKeywordMatches(q, {
      lookupItems: matchOpts?.restaurantLookupItems,
      max: matchOpts?.restaurantMax,
    });
    if (!restaurants.length) return list;
    const merged = [];
    const seen = new Set();
    for (const item of list || []) pushUnique(merged, seen, item);
    for (const item of restaurants) upsertRestaurantByName(merged, seen, item);
    return merged;
  } catch {
    return list;
  }
}

async function finalizeHybridSuggestions(query, regional, list, max = 24, matchOpts) {
  const withRestaurants = await appendExploreRestaurantMatches(query, list, matchOpts);
  const tourItems = matchOpts?.tourItemsPromise
    ? await matchOpts.tourItemsPromise
    : await prependKoreaTourTitleCandidates(query, regional, [], matchOpts);
  const withTour = mergeTourSuggestionsFirst(tourItems, withRestaurants);
  const policy = applyExploreAliasTourSuggestionPolicy(
    query,
    dropMapboxShadowsOfTourSuggestions(withTour),
  );
  const regioned = keepRegionMatchedRestaurantHits(query, policy);
  const enriched = regioned
    .slice(0, max)
    .map(stampExploreRestaurantSuggestion)
    .map(enrichSearchCandidateScenicMedia);
  return rankSiteSearchExploreCandidates(query, enriched);
}

/**
 * SSOT 여행지 Enter 카드에, 멀리 떨어진 동명을 붙인다 (사바↔카리브 사바).
 * 고정 동명이 먼저 — Mapbox ko 표기가 SSOT와 같은 한글명이면 둘째 카드가 사라진다.
 * @param {string} query
 * @param {object[]} ssotCandidates
 */
export async function collectDistinctMapboxHomonyms(query, ssotCandidates) {
  const anchors = (ssotCandidates || []).filter(Boolean);
  if (!anchors.length) return [];

  const extras = collectKnownTravelHomonyms(query, anchors).map((item) =>
    relabelHomonymDisplay(item, anchors),
  );
  const distinctAnchors = [...anchors, ...extras];
  const seenIds = new Set(distinctAnchors.map(homonymIdentityKey).filter(Boolean));
  const seenNames = new Set(
    distinctAnchors.map((item) => normalizeKey(item?.name)).filter(Boolean),
  );

  try {
    const queries = buildMapboxSearchQueries(query);
    const searchBoxTypes = searchBoxTypesForQuery(query);
    for (const mq of queries) {
      const remote = await searchBoxForward(mq, {
        limit: 5,
        types: searchBoxTypes,
      });
      for (const item of remote || []) {
        const idKey = homonymIdentityKey(item);
        if (!idKey || seenIds.has(idKey)) continue;
        if (!isDistinctTravelPlace(item, distinctAnchors)) continue;
        const labeled = relabelHomonymDisplay(item, distinctAnchors);
        const nameKey = normalizeKey(labeled.name);
        if (nameKey && seenNames.has(nameKey)) continue;
        seenIds.add(idKey);
        if (nameKey) seenNames.add(nameKey);
        extras.push(labeled);
        distinctAnchors.push(labeled);
      }
    }
  } catch {
    return extras.slice(0, 3);
  }
  return extras.slice(0, 3);
}

/**
 * hub + 명소 클러스터.
 * - hub exact: includeSettlements → 명소 뒤 정착지 ≤3
 * - 정착지 exact(허브형): preferSettlement → hub → 히트 지역 → 명소 → 형제 지역(전부, 히트 강제)
 * - 명소 exact: preferAttraction. 도시명이 붙은 붙여쓴 명소만 허브보다 앞
 * @param {object} hub
 * @param {object[]} out
 * @param {Set<string>} seen
 * @param {{ preferAttraction?: object, preferSettlement?: object, includeSettlements?: boolean, skipHub?: boolean, leadWithAttraction?: boolean }} [opts]
 */
function pushHubAttractionCluster(hub, out, seen, opts = {}) {
  if (!hub) return;
  const rowStub = { hubId: hub.hubId };
  const preferSettlement = opts.preferSettlement;
  const preferAttraction = opts.preferAttraction;
  const preferVisible =
    preferAttraction &&
    !isHiddenHubScenicAttraction(hub.hubId, preferAttraction.name);
  const leadWithAttraction = Boolean(opts.leadWithAttraction && preferVisible && !preferSettlement);

  if (leadWithAttraction) {
    pushUnique(out, seen, attractionToSuggestion(hub, preferAttraction));
  }
  if (preferSettlement) {
    pushUnique(out, seen, settlementToSuggestion(rowStub, preferSettlement));
    if (!opts.skipHub) {
      pushUnique(out, seen, hubToSuggestion(hub));
    }
  } else if (!opts.skipHub && !leadWithAttraction) {
    pushUnique(out, seen, hubToSuggestion(hub));
  }

  if (preferVisible && !leadWithAttraction) {
    pushUnique(out, seen, attractionToSuggestion(hub, preferAttraction));
  }

  for (const attraction of hub.attractions || []) {
    if (isHiddenHubScenicAttraction(hub.hubId, attraction.name)) continue;
    pushUnique(out, seen, attractionToSuggestion(hub, attraction));
  }

  if (leadWithAttraction && !opts.skipHub && !preferSettlement) {
    pushUnique(out, seen, hubToSuggestion(hub));
  }

  if (opts.includeSettlements) {
    // 정착지 reverse-expand: 히트 강제 + 형제 전부. hub exact: ≤3
    const list = preferSettlement
      ? getSettlementsForHub(hub.hubId)
      : settlementsForHubSuggestions(hub.hubId);
    for (const settlement of list) {
      pushUnique(out, seen, settlementToSuggestion(rowStub, settlement));
    }
  }
}

/**
 * 정착지 허브형 클러스터 (드롭다운·Enter 공통).
 * @param {object} hub
 * @param {object} preferSettlement
 */
function buildSettlementHubCluster(hub, preferSettlement) {
  const out = [];
  const seen = new Set();
  pushHubAttractionCluster(hub, out, seen, {
    preferSettlement,
    includeSettlements: true,
  });
  return out;
}

/**
 * 명소 히트가 한 hub로만 모이면 역펼침 (다중 hub면 나열만).
 * 부분일치(송암→송암스페이스센터)는 형제 명소(일산호수공원)를 펼치지 않음.
 * @param {{ hub: object, attraction: object }[]} attractionHits
 * @param {string} [query]
 */
function attractionHitIsExactQuery(query, attraction) {
  const key = normalizeKey(query);
  if (!key) return false;
  const names = [attraction?.name, attraction?.name_en, ...(attraction?.aliases || [])];
  return names.some((n) => normalizeKey(n) === key);
}

function uniqueHubFromAttractionHits(attractionHits, query) {
  if (!attractionHits?.length) return null;
  const byId = new Map();
  for (const { hub, attraction } of attractionHits) {
    if (!hub?.hubId) continue;
    if (isHiddenHubScenicAttraction(hub.hubId, attraction.name)) continue;
    if (!byId.has(hub.hubId)) byId.set(hub.hubId, { hub, prefers: [] });
    byId.get(hub.hubId).prefers.push(attraction);
  }
  if (byId.size !== 1) return null;
  const single = [...byId.values()][0];
  if (query && !single.prefers.some((a) => attractionHitIsExactQuery(query, a))) return null;
  return single;
}

/**
 * hub 클러스터 앞에 팔경 멤버(소제목 groupTitle). 멤버명은 seen으로 일반 명소와 중복 제거.
 * @param {object} hub
 * @param {object[]} out
 * @param {Set<string>} seen
 * @param {object[]} [lists]
 */
function pushLocalScenicMembersFirst(hub, out, seen, lists) {
  const rows = lists || (hub?.hubId ? listsForHub(hub.hubId) : []);
  for (const list of rows) {
    for (const member of list.members || []) {
      const item = localScenicMemberToSuggestion(list, hub, member);
      if (item) pushUnique(out, seen, item);
    }
  }
}

/**
 * 로컬만 (SSOT + 큐레이션 허브) — 동기·즉시.
 * @param {string} query
 * @param {{ spotLimit?: number }} [opts]
 */
export function buildLocalSearchSuggestions(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) return [];

  const regional = opts.regional ?? parseExploreSearchScope(q);
  const innerQuery = regional ? regional.placeQuery : q;
  if (regional && !opts._regionalInner) {
    const inner = buildLocalSearchSuggestions(innerQuery, {
      ...opts,
      regional,
      _regionalInner: true,
    });
    return applyRegionalHubLabels(regional, filterRegionalExploreHits(regional, inner))
      .slice(0, 24)
      .map(enrichSearchCandidateScenicMedia);
  }

  const spotLimit = opts.spotLimit ?? 5;
  const lower = innerQuery.toLowerCase();
  const key = normalizeKey(innerQuery);
  const out = [];
  const seen = new Set();

  if (shouldOfferKoreaHomonymDisambiguation(innerQuery)) {
    for (const item of collectKoreaHomonymDisambiguationCandidates(innerQuery)) {
      pushUnique(out, seen, item);
    }
    return out.slice(0, 24).map(enrichSearchCandidateScenicMedia);
  }

  if (isKoreaGetbolCollectiveSearchQuery(innerQuery)) {
    const getbolCollective = buildKoreaGetbolCollectiveSearchSuggestions(innerQuery);
    for (const item of getbolCollective) pushUnique(out, seen, item);
    return out.slice(0, 24).map(enrichSearchCandidateScenicMedia);
  }

  const joseonCollective = buildJoseonRoyalTombsCollectiveSearchSuggestions(innerQuery);
  if (joseonCollective.length) {
    for (const item of joseonCollective) pushUnique(out, seen, item);
    return out.slice(0, 24).map(enrichSearchCandidateScenicMedia);
  }

  for (const item of buildExploreMonthlyPickSearchSuggestions(innerQuery)) {
    pushUnique(out, seen, item);
  }

  const exactListHit = resolveLocalScenicListFromSearchQuery(innerQuery);
  const exactHub = exactListHit
    ? exactListHit.hub || resolveCityAttractionHub(exactListHit.list.hubId)
    : resolveExploreCityHubExact(innerQuery);
  const exactHubCityQuery =
    Boolean(exactHub) &&
    !exactListHit &&
    (normalizeKey(innerQuery) === normalizeKey(exactHub.name) ||
      normalizeKey(innerQuery) === normalizeKey(exactHub.hubId) ||
      (exactHub.aliases || []).some((alias) => normalizeKey(alias) === normalizeKey(innerQuery)));
  const scenicLists = exactListHit
    ? [exactListHit.list]
    : exactHub
      ? listsForHub(exactHub.hubId)
      : [];
  const exactAttraction =
    exactHub || exactListHit ? null : resolveHubAttraction(innerQuery);
  const exactSettlement =
    exactHub || exactListHit || exactAttraction ? null : resolveSettlement(innerQuery);
  const poiType = parseKoreaPoiTypeQuery(innerQuery);
  const { hubs, attractions } = matchCityAttractionHubsPrefix(innerQuery, {
    limit: poiType ? 40 : 6,
  });

  if (exactHub && !exactHubCityQuery) {
    pushLocalScenicMembersFirst(exactHub, out, seen, scenicLists);
  } else if (!exactHub && scenicLists.length) {
    for (const list of scenicLists) {
      const h = resolveCityAttractionHub(list.hubId);
      pushLocalScenicMembersFirst(h, out, seen, [list]);
    }
  }

  const officialSpot = poiType ? null : resolveTravelSpotFromSearchQuery(innerQuery);
  if (officialSpot) pushUnique(out, seen, spotToSuggestion(officialSpot));
  if (!poiType) {
    for (const extra of collectKnownTravelHomonyms(innerQuery, officialSpot ? [officialSpot] : [])) {
      pushUnique(out, seen, extra);
    }
  }

  const spotHits = poiType
    ? []
    : TRAVEL_SPOTS.filter((spot) => {
    const keyed = key
      ? normalizeKey(spot?.name).startsWith(key) || normalizeKey(spot?.name_en).startsWith(key)
      : false;
    return (
      exploreTextIncludes(spot?.name, lower) ||
      exploreTextIncludes(spot?.name_en, lower) ||
      exploreTextIncludes(spot?.country, lower) ||
      keyed
    );
  })
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, spotLimit);

  for (const spot of spotHits) pushUnique(out, seen, spotToSuggestion(spot));

  if (!poiType) {
    const exactCity = findCityBySearchQuery(innerQuery);
    if (exactCity) pushUnique(out, seen, cityToSuggestion(exactCity));
    for (const city of matchCitiesPrefix(innerQuery, { limit: 4 })) {
      pushUnique(out, seen, cityToSuggestion(city));
    }
  }

  if (exactHub) {
    if (exactHubCityQuery) {
      pushUnique(out, seen, hubToSuggestion(exactHub));
      for (const fused of listFusedRegionLandmarkChoices(innerQuery)) {
        pushUnique(out, seen, attractionToSuggestion(fused.hub, fused.attraction));
      }
      pushLocalScenicMembersFirst(exactHub, out, seen, scenicLists);
      pushHubAttractionCluster(exactHub, out, seen, {
        includeSettlements: true,
        skipHub: true,
      });
    } else {
      pushHubAttractionCluster(exactHub, out, seen, { includeSettlements: true });
    }
  } else if (exactListHit) {
    for (const item of buildLocalScenicListHubCluster(
      exactListHit.list,
      exactListHit.hub,
    )) {
      pushUnique(out, seen, item);
    }
  } else if (exactAttraction) {
    pushHubAttractionCluster(exactAttraction.hub, out, seen, {
      preferAttraction: exactAttraction.attraction,
      includeSettlements: false,
      leadWithAttraction: isFusedRegionLandmark(
        exactAttraction.hub,
        exactAttraction.attraction,
      ),
    });
  } else if (exactSettlement) {
    const parentHub = resolveCityAttractionHub(exactSettlement.row.hubId);
    if (parentHub) {
      pushLocalScenicMembersFirst(parentHub, out, seen);
      pushHubAttractionCluster(parentHub, out, seen, {
        preferSettlement: exactSettlement.settlement,
        includeSettlements: true,
      });
    } else {
      pushUnique(
        out,
        seen,
        settlementToSuggestion(exactSettlement.row, exactSettlement.settlement),
      );
    }
  } else {
    const singleHubHit = uniqueHubFromAttractionHits(attractions, innerQuery);
    if (!poiType && singleHubHit && hubs.length === 0) {
      pushHubAttractionCluster(singleHubHit.hub, out, seen, {
        preferAttraction: singleHubHit.prefers[0],
        includeSettlements: false,
      });
    } else {
      if (!poiType) {
        for (const hub of hubs) pushUnique(out, seen, hubToSuggestion(hub));
      }
      for (const { hub, attraction } of attractions) {
        if (isHiddenHubScenicAttraction(hub.hubId, attraction.name)) continue;
        pushUnique(out, seen, attractionToSuggestion(hub, attraction));
      }
    }
    if (!poiType) {
      for (const { row, settlement } of matchSettlementsPrefix(innerQuery, { limit: 4 })) {
        pushUnique(out, seen, settlementToSuggestion(row, settlement));
      }
    }
  }

  const withChoseong = isExploreChoseongQuery(innerQuery)
    ? appendChoseongSuggestions(out, matchExploreChoseongSuggestions(innerQuery))
    : out;

  return rankSiteSearchExploreCandidates(
    innerQuery,
    withChoseong.slice(0, poiType ? 180 : 24).map(enrichSearchCandidateScenicMedia),
  );
}

/**
 * @param {string} query
 * @param {{ mapboxLimit?: number, spotLimit?: number, includeMapbox?: boolean }} [opts]
 * @returns {Promise<object[]>}
 */
function startKoreaTourSuggestionFetch(query, regional, opts) {
  const fetchOpts = {
    tourTitleLookupRows: opts.tourTitleLookupRows,
    tourTitleLookupByContentId: opts.tourTitleLookupByContentId,
    onPartialTourItems: opts.onTourReady,
  };
  const promise = prependKoreaTourTitleCandidates(query, regional, [], fetchOpts);
  void promise.then((items) => {
    if (!items?.length || typeof opts.onTourReady !== 'function') return;
    try {
      opts.onTourReady(items);
    } catch {
      // 첫 페인트 실패가 최종 목록을 막지 않음
    }
  });
  return promise;
}

export async function buildHybridSearchSuggestions(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) return [];

  const regional = parseExploreSearchScope(q);
  const tourItemsPromise = startKoreaTourSuggestionFetch(q, regional, opts);
  const matchOpts = { ...opts, tourItemsPromise };
  const mapboxQuery = effectiveExploreSearchQuery(q);
  const regionalMapbox = regionalExploreMapboxOpts(regional);
  const local = buildLocalSearchSuggestions(q, { spotLimit: opts.spotLimit ?? 5 });
  const includeMapbox = opts.includeMapbox !== false;
  const exactListHit = resolveLocalScenicListFromSearchQuery(mapboxQuery);
  const exactHub = exactListHit
    ? exactListHit.hub || resolveCityAttractionHub(exactListHit.list.hubId)
    : resolveExploreCityHubExact(mapboxQuery);
  const exactAttraction =
    exactHub || exactListHit ? null : resolveHubAttraction(mapboxQuery);
  const exactSettlement =
    exactHub || exactListHit || exactAttraction ? null : resolveSettlement(mapboxQuery);

  const applyScope = (list) => {
    if (!regional?.anchor) return list;
    return applyRegionalHubLabels(regional, filterRegionalExploreHits(regional, list));
  };

  const prependScopeSync = (list) => {
    if (!regional) return list;
    const sync = resolveKoreaDestinationFirstPassSync(q);
    if (!sync) return list;
    const pin = firstPassHitToUiPlace(sync, q);
    const merged = [];
    const seenMerge = new Set();
    pushUnique(merged, seenMerge, pin);
    for (const item of list) pushUnique(merged, seenMerge, item);
    return merged;
  };

  if (shouldExpandKoreaPoiTypeSearch(q)) {
    const poi = await collectKoreaPoiTypeSearchCandidates(
      q,
      typeof opts.lookupTourAttractions === 'function'
        ? { lookupTourAttractions: opts.lookupTourAttractions }
        : {},
    );
    const seenPoi = new Set();
    const merged = [];
    for (const item of [...poi, ...prependScopeSync(local)]) {
      pushUnique(merged, seenPoi, enrichSearchCandidateScenicMedia(item));
    }
    if (merged.length >= 1) {
      const parsed = parseKoreaPoiTypeQuery(q);
      const seowonFull =
        parsed?.type === '서원' && (parsed.isTypeOnly || isUnescoKoreaSeowonQuery(q));
      return finalizeHybridSuggestions(
        q,
        regional,
        applyScope(merged),
        seowonFull ? Math.max(merged.length, 1) : 180,
        seowonFull ? { ...matchOpts, tourItemsPromise: Promise.resolve([]) } : matchOpts,
      );
    }
  }

  // 허브/명소/정착지/지자체리스트 exact는 큐레이션만 — Mapbox 대기로 지연시키지 않음
  // 무드 결합(quiet beaches)은 도로·상호 오탐을 막기 위해 Mapbox 보강도 생략
  if (
    !includeMapbox ||
    exactHub ||
    exactListHit ||
    exactAttraction ||
    exactSettlement ||
    isKoreaGetbolCollectiveSearchQuery(q) ||
    local.some((item) => item?.source === 'monthly-pick') ||
    isJoseonRoyalTombsCollectiveQuery(q) ||
    shouldSkipGeocodeForMood(q) ||
    shouldOfferKoreaHomonymDisambiguation(q) ||
    isExploreChoseongQuery(q)
  ) {
    return finalizeHybridSuggestions(q, regional, applyScope(prependScopeSync(local)), 24, matchOpts);
  }

  const mergedLocal = prependScopeSync(local);
  const out = [...mergedLocal];
  const seen = new Set(mergedLocal.map(dedupeKey).filter(Boolean));
  const mapboxLimit = opts.mapboxLimit ?? 6;
  const mapboxQueries = exploreHybridMapboxQueries(q, mapboxQuery, local.length);
  const searchBoxTypes = searchBoxTypesForQuery(mapboxQuery);
  const forward = opts.searchBoxForward || searchBoxForward;

  const visitedPromise = lookupVisitedPlacesForSearch(
    canonicalizeExploreSearchQuery(mapboxQuery),
  );
  try {
    for (const mq of mapboxQueries) {
      const remote = await forward(mq, {
        limit: mapboxLimit,
        types: searchBoxTypes,
        language: /[\uAC00-\uD7A3]/.test(mq) ? 'ko' : 'en',
        ...regionalMapbox,
      });
      for (const item of dropUnrelatedMapboxSuggestions(q, remote || [])) {
        pushUnique(out, seen, item);
      }
      if (out.length >= 8) break;
    }
  } catch {
    // degrade: local only
  }
  let regionChecked = dropFarHomonymBusinessHits(mapboxQuery, out, { anchors: mergedLocal });
  regionChecked = regionChecked.filter((item) => !shouldDemoteJoseonManagementOfficeSearchHit(q, item));
  regionChecked = applyScope(regionChecked);

  try {
    const visited = await visitedPromise;
    const overlaid = overlayGeoFieldsOnVisitedSpots(visited || [], regionChecked);
    const localKeys = new Set(local.map(dedupeKey).filter(Boolean));
    const withVisited = [];
    const visitedSeen = new Set();
    for (const item of overlaid) {
      if (localKeys.has(dedupeKey(item))) continue;
      pushUnique(withVisited, visitedSeen, item);
    }
    for (const item of regionChecked) pushUnique(withVisited, visitedSeen, item);
    return finalizeHybridSuggestions(q, regional, withVisited, 24, matchOpts);
  } catch {
    return finalizeHybridSuggestions(q, regional, regionChecked, 24, matchOpts);
  }
}

/**
 * Enter용 허브 후보 — 큐레이션만 (즉시).
 * @param {object} hub
 */
export async function buildHubCandidatesForEnter(hub) {
  return buildHubDisambiguationCandidates(hub, []).map(enrichSearchCandidateScenicMedia);
}

/**
 * 선택 카드·Enter 후보 앞에 팔경 멤버.
 * @param {object} hub
 * @param {object[]} candidates
 * @param {object[]} [lists]
 */
export function prependLocalScenicToHubCandidates(hub, candidates, lists) {
  const out = [];
  const seen = new Set();
  const hubKey = normalizeKey(hub?.name);
  pushUnique(out, seen, enrichSearchCandidateScenicMedia(hubToSuggestion(hub)));
  pushLocalScenicMembersFirst(hub, out, seen, lists);
  for (const item of candidates || []) {
    if (
      hubKey &&
      item?.kind === 'city' &&
      normalizeKey(item.name) === hubKey
    ) {
      continue;
    }
    pushUnique(out, seen, enrichSearchCandidateScenicMedia(item));
  }
  return out;
}

/** 선택 카드용 — 여행지 SSOT */
export function travelSpotToChoiceCandidate(spot) {
  return spotToSuggestion(spot);
}

/**
 * 임의 장소 객체 → 선택 카드 candidate.
 * @param {object} loc
 */
export function locationToChoiceCandidate(loc) {
  if (!loc?.name) return null;
  if (loc.source === 'tourapi' && loc.contentId) {
    return enrichSearchCandidateScenicMedia({
      ...loc,
      kind: 'poi',
      badge: '명소',
      uiPlace: true,
    });
  }
  if (loc.kind && loc.badge && Number.isFinite(Number(loc.lat))) {
    return loc;
  }
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  return {
    ...loc,
    id: loc.id || `choice-${lat}-${lng}-${normalizeKey(loc.name)}`,
    kind: loc.kind || (loc.uiPlace ? 'city' : 'spot'),
    badge: loc.badge || (loc.uiPlace ? '장소' : '여행지'),
    name: loc.name,
    name_en: resolveEnglishPlaceLabel(loc) || String(loc.name_en || '').trim(),
    country: loc.country || 'Explore',
    country_en: loc.country_en || 'Explore',
    lat,
    lng,
    slug: loc.slug,
    source: loc.source || (String(loc.id || '').startsWith('mapbox-') ? 'mapbox' : 'search'),
    uiPlace: loc.uiPlace,
    desc: loc.desc,
    parentCity: loc.parentCity,
  };
}

/**
 * @param {string} query
 * @param {object[]} candidates
 * @param {string} [title]
 */
export function ensureDisambiguation(query, candidates, title) {
  const list = (candidates || [])
    .map(locationToChoiceCandidate)
    .filter(Boolean)
    .map(enrichSearchCandidateScenicMedia);
  if (!list.length) return null;
  const seen = new Set();
  const deduped = [];
  for (const item of list) {
    const k = dedupeKey(item);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    deduped.push(item);
  }
  if (!deduped.length) return null;
  return makeDisambiguationResult(query, deduped, {
    title: title || `'${query}' → 원하는 장소를 선택하세요`,
  });
}

/**
 * 도 이름인데 허브 표기가 시(제주시)면 Enter 카드를 바로 만든다.
 * contentId를 지우지 않으면 scenic enrich가 tour 경로로 보낸다.
 * @param {string} query
 */
export function ensureDisambiguationForProvinceCityHub(query) {
  const pin = buildProvinceCityHubMismatchEnterPin(query);
  if (!pin) return null;
  const choice = ensureDisambiguation(
    query,
    [pin],
    `'${query}' → 원하는 장소를 선택하세요`,
  );
  if (!choice?.candidates?.length) return null;
  choice.candidates = choice.candidates.map((item) => {
    const next = { ...item, source: 'visited' };
    delete next.contentId;
    delete next.exploreTourAttached;
    return next;
  });
  return choice;
}

/**
 * Enter + requireChoice용 큐레이션 선택 카드.
 * hub → 명소 → 정착지 → 여행지 순. 없으면 null.
 * @param {string} query
 */
export async function buildCuratedEnterDisambiguation(query) {
  const q = String(query || '').trim();
  if (!q) return null;
  if (resolveExploreAliasTourPlaceParam(q)) return null;
  if (shouldExpandKoreaPoiTypeSearch(q)) return null;

  const searchQ = effectiveExploreSearchQuery(q);

  const listHit = resolveLocalScenicListFromSearchQuery(searchQ);
  const hubHit = listHit?.hub || resolveExploreCityHubExact(searchQ);
  if (hubHit) {
    let candidates = await buildHubCandidatesForEnter(hubHit);
    const spot =
      resolveTravelSpotFromSearchQuery(q) ||
      TRAVEL_SPOTS.find((s) => s.slug === hubHit.hubId);
    if (spot) {
      const spotDesc = String(spot.desc || '').trim();
      if (spotDesc && candidates[0] && normalizeKey(candidates[0].name) === normalizeKey(hubHit.name)) {
        candidates = [{ ...candidates[0], desc: spotDesc, badge: '여행지', kind: 'spot', slug: spot.slug || candidates[0].slug }, ...candidates.slice(1)];
      } else {
        candidates = [spotToSuggestion(spot), ...candidates];
      }
    }
    candidates = prependLocalScenicToHubCandidates(
      hubHit,
      candidates,
      listHit ? [listHit.list] : undefined,
    );
    const fusedLandmarks = listFusedRegionLandmarkChoices(searchQ).map(({ hub, attraction }) =>
      attractionToSuggestion(hub, attraction),
    );
    if (fusedLandmarks.length && candidates.length) {
      candidates = [candidates[0], ...fusedLandmarks, ...candidates.slice(1)];
    }
    const titleName = listHit
      ? localScenicListDisplayTitle(listHit.list, hubHit)
      : hubHit.name;
    return ensureDisambiguation(q, candidates, `'${titleName}' → 도시와 명소를 골라주세요`);
  }

  if (shouldOfferKoreaHomonymDisambiguation(q)) {
    const dictCandidates = collectKoreaHomonymDisambiguationCandidates(q);
    if (dictCandidates.length >= 2) {
      return ensureDisambiguation(q, dictCandidates, `'${q}' → 지역을 선택하세요`);
    }
  }

  const attractionHit = resolveHubAttraction(searchQ);
  if (attractionHit) {
    const { hub, attraction } = attractionHit;
    const raw = buildHubDisambiguationCandidates(hub, []);
    const preferKey = normalizeKey(attraction.name);
    const hubCard = raw[0];
    const rest = raw.slice(1);
    const prefer = rest.find((c) => normalizeKey(c.name) === preferKey);
    const others = rest.filter((c) => normalizeKey(c.name) !== preferKey);
    return ensureDisambiguation(
      q,
      [prefer, hubCard, ...others],
      `'${attraction.name}' → 원하는 장소를 선택하세요`,
    );
  }

  const settlementHit = resolveSettlement(searchQ);
  if (settlementHit) {
    const { row, settlement } = settlementHit;
    const parentHub = resolveCityAttractionHub(row.hubId);
    if (parentHub) {
      const candidates = buildSettlementHubCluster(parentHub, settlement);
      return ensureDisambiguation(
        q,
        candidates,
        `'${settlement.name}' → 도시·명소·지역을 골라주세요`,
      );
    }
    return ensureDisambiguation(
      q,
      [settlementToSuggestion(row, settlement)],
      `'${settlement.name}' → 원하는 장소를 선택하세요`,
    );
  }

  const querySpot = resolveTravelSpotFromSearchQuery(searchQ);
  if (querySpot) {
    const ssot = [spotToSuggestion(querySpot)];
    const extras = await collectDistinctMapboxHomonyms(q, ssot);
    if (extras.length) {
      return ensureDisambiguation(
        q,
        [...ssot, ...extras],
        `'${q}' → 원하는 장소를 선택하세요`,
      );
    }
    return ensureDisambiguation(q, ssot, `'${querySpot.name}' → 이 여행지로 갈까요?`);
  }

  const seaHit = resolveSeaBasinFromQuery(q);
  if (seaHit?.spots?.length) {
    return ensureDisambiguation(
      q,
      seaHit.spots.map((spot) => spotToSuggestion(spot)),
      `'${seaHit.basin.name}' 해역 — 여행지를 골라주세요`,
    );
  }

  try {
    const tourChoice = await buildKoreaTourTitleEnterDisambiguation(q);
    if (tourChoice) return tourChoice;
  } catch {
    // TourAPI offline
  }

  return null;
}
