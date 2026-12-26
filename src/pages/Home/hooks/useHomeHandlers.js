// src/pages/Home/hooks/useHomeHandlers.js
// 🚨 [Fix/New] 수정 이유:
// 1. [Fix/New] handleStartChat 로컬 부활 로직 유지: is_hidden이 true라면, false로 변경(부활) 후 채팅창 노출.
// 2. [Subtraction] handleClearChats의 분기 로직 제거 유지: 일괄적으로 'is_hidden: true' 처리.
// 3. [Subtraction] handleStartChat 내 불필요한 상태값(code: "CHAT") 전면 제거. 데이터의 실체(messages 배열)만을 Single Source of Truth로 삼음.
// 4. [Fix/Sync] handleGlobeClick 내 누락된 상태 동기화 추가: 지구본 클릭 시 생성된 마커(realPin)를 setSelectedLocation으로 현재 상태에 명시적으로 주입.
// 5. 🚨 [Fix/New] 바다 클릭 방어막 (Pessimistic First): 영문명을 얻지 못했거나 바다를 클릭한 경우 `loc-${lat}-${lng}` 포맷을 ID로 강제 할당하여 튕김 방지.

import { useCallback, useRef } from 'react';
import { getAddressFromCoordinates, getCoordinatesFromAddress, isFacilityQuery } from '../lib/geocoding';
import { isStreetishStayLabel, queryLooksLikeStayPoint, resolveKoUniversitySatelliteAlias, resolveUniversitySearchHits, syntheticUniversitySatellitePlace } from '../../../utils/mrtStayQuery.js';
import {
  isLikelyMoodQuery,
  shouldSkipGeocodeForMood as shouldSkipGeocodeForMoodIntent,
  isWeakGeocodeHitForMood,
} from '../lib/moodSearchIntent';
import {
  collectKoHomonymPlaceCandidates,
  isKoHomonymPlaceSearchQuery,
} from '../lib/koHomonymRiSearch';
import {
  collectKoreaHomonymDisambiguationCandidates,
  shouldOfferKoreaHomonymDisambiguation,
} from '../lib/detectHomonymLocation.js';
import { formatUrlName, pickUrlSafeEnglishName, isUrlSafeEnglishLabel, isEphemeralSlug, getPlaceUrlParam } from '../lib/formatUrlName';
import { applyCanonicalPlaceIdentity } from '../lib/resolveCanonicalPlace.js';
import { matchNearbyCatalogPlace } from '../lib/nearbyCatalogPlace.js';
import {
  AI_FEATURE_LIMIT_MESSAGE,
  isGeminiFeatureLimitError,
} from '../lib/geminiProxyError';
import { resolveGlobeLabelPinFields } from '../lib/resolveGlobeLabelPin';
import { reopenSavedPlaceLocation } from '../lib/placeRouteHydrate.js';
import { supabase } from '../../../shared/api/supabase';
import { TRAVEL_SPOTS } from '../data/travelSpots';
import { citiesData } from '../data/citiesData';
import { PERSONA_TYPES } from '../lib/prompts';
import { apiClient } from '../lib/apiClient';
import { enrichLocationWithRentalAirport } from '../../../utils/rentalAirportMatch.js';
import {
  mergeCanonicalTravelSpot,
  healPlaceholderCountry,
  isSameCanonicalPlace,
  isPlaceholderCountry,
  resolveTravelSpotFromCoords,
  resolveTravelSpotForUiPlaceRegion,
  resolveTravelSpotFromSearchQuery,
} from '../../../utils/travelSpotResolve.js';
import { enrichUiPlaceFromNearbySpot } from '../lib/travelRegionCountry.js';
import { tripHasPersistedDialogue, persistMooniFreshDraftSession, mooniLastChatScopeInput } from '../lib/tripChatUtils';
import { resolveMooniResumeTrip } from '../lib/mooniChatResume.js';
import { logCurationHandoff } from '../../../shared/cloudPreview/curationHandoffDebug';
import {
  resolveCityAttractionHub,
  resolveHubAttraction,
  attractionToPlacePin,
  makeDisambiguationResult,
} from '../lib/cityAttractionHubs.js';
import {
  firstPassHitToUiPlace,
  resolveKoreaDestinationFirstPass,
  resolveKoreaDestinationFirstPassSync,
} from '../lib/resolveKoreaDestinationFirstPass.js';
import { resolveSettlement, settlementToPlacePin } from '../lib/mapboxSettlementPlaces.js';
import {
  matchDomesticHubByLiquidChoseongTypo,
  resolveExploreCityHubExact,
} from '../lib/exploreHubResolve.js';
import {
  buildExploreSubmitParityBroadDisambiguation,
  buildExploreSubmitParityDisambiguation,
} from '../lib/exploreSearchSubmitParity.js';
import { isGateoExploreSearchSubmitParityEnabled } from '../../../shared/gateoFeatureFlags.js';
import { attachSearchTypoNoResults, buildSearchTypoNotice, isSearchTypoOriginalArmed } from '../lib/searchTypoSuggest.js';
import { pickSeaBasinCurationSpot } from '../lib/seaBasinResolve.js';
import { findCityBySearchQuery, cityToSuggestion } from '../lib/citiesSearch.js';
import {
  buildHubCandidatesForEnter,
  buildCuratedEnterDisambiguation,
  buildHybridSearchSuggestions,
  buildLocalSearchSuggestions,
  ensureDisambiguation,
  ensureDisambiguationForProvinceCityHub,
  locationToChoiceCandidate,
  prependLocalScenicToHubCandidates,
} from '../lib/searchSuggestions.js';
import { resolveExploreAliasTourPlaceParam } from '../lib/koreaPlaceMatchDictionary.js';
import { normalizeExploreSelectionPin } from '../lib/explorePlaceNav.js';
import {
  collectKoreaPoiTypeSearchCandidates,
} from '../lib/koreaPoiTypeSearch.js';
import {
  preferEnterSuggestion,
  preferEnterFestivalSuggestion,
  placeNameMatchesSearchQuery,
  pickEnterFestivalMatches,
  pickEnterSuggestionMatches,
} from '../lib/searchEnterMatch.js';
import { buildExploreSiteSearchHybridSuggestions } from '../lib/exploreSiteSearchHybrid.js';
import { normalizeSearchSuggestions } from '../lib/normalizeSearchSuggestions.js';
import {
  effectiveExploreSearchQuery,
  applyRegionalHubLabels,
  filterRegionalExploreHits,
  parseExploreSearchScope,
  regionalExploreMapboxOpts,
} from '../lib/exploreRegionalPlaceQuery.js';
import { searchBoxForward, searchBoxTypesForQuery } from '../lib/mapboxSearchBox.js';
import {
  overlayGeocodeLatinOnHits,
  samePlaceCenter,
} from '../lib/uiPlaceAssetQuery.js';
import {
  buildPlaceChatIntroAppliedPatch,
  ensurePlaceChatIntroForLocation,
  needsPlaceChatIntroHydration,
  resolvePlaceChatIntroLocationAfterCountryHeal,
  shouldEnsurePlaceChatIntroForLocation,
} from '../lib/placeChatIntro.js';
import { isDomesticKoreaLocation } from '../../../utils/tourApiMatch.js';
import { fetchDomesticTourOverview } from '../../../utils/tourKeywordPick.js';
import { lookupVisitedPlacesForSearch } from '../lib/visitedPlaceSearchLookup.js';
import {
  overlayGeoFieldsOnVisitedSpots,
  visitedSpotNeedsGeoCountry,
} from '../lib/visitedPlaceSearch.js';
import {
  isSiteSearchOpenEnabled,
  resolveSiteSearchEnterSinglePoi,
  siteSearchFallbackLinkHref,
} from '../lib/siteSearchOpen.js';

const prepareLocation = (loc) =>
  enrichLocationWithRentalAirport(healPlaceholderCountry(mergeCanonicalTravelSpot(loc)));
const prepareUiLocation = (loc) => enrichLocationWithRentalAirport(healPlaceholderCountry(loc));
const prepareResolvedLocation = (loc) => prepareLocation(loc);

/** 재진입 merge 시 Explore/Global/undefined가 실국가명을 덮어쓰지 않게 */
function coalesceLocationCountry(primary, fallback) {
  if (!isPlaceholderCountry(primary)) return primary;
  if (!isPlaceholderCountry(fallback)) return fallback;
  return primary || fallback || undefined;
}

const CURATED_PLACES = () => [...TRAVEL_SPOTS, ...(citiesData || [])];

/** Mapbox uiPlace — 지명·좌표 유지, country·갤러리 맥락만 근처 SSOT/cities에서 보강 */
function finalizeUiPlacePin(pin, lat, lng) {
  let nearby = resolveTravelSpotForUiPlaceRegion(lat, lng, TRAVEL_SPOTS);
  if (!nearby) {
    nearby = resolveTravelSpotForUiPlaceRegion(lat, lng, citiesData || []);
  }
  const enriched = enrichUiPlaceFromNearbySpot(
    pin,
    lat,
    lng,
    nearby ? { spot: nearby } : null,
  );
  return prepareUiLocation(enriched);
}

/** 좌표만 알 때 SSOT 연결 — URL 복원·바다/무지명 클릭 fallback 전용 */
function curatedLocationFromCoords(lat, lng, category) {
  const nearest = resolveTravelSpotFromCoords(lat, lng, CURATED_PLACES());
  if (!nearest) return null;

  const spot = TRAVEL_SPOTS.find((s) => s.slug === nearest.slug);
  if (spot) {
    return prepareLocation({
      ...spot,
      type: 'temp-base',
      category: spot.category || category,
    });
  }

  const city = (citiesData || []).find((c) => c.slug === nearest.slug);
  if (city) {
    return prepareLocation({
      id: `city-${city.lat}-${city.lng}`,
      slug: city.slug,
      name: city.name,
      name_en: city.name_en || city.name,
      country: city.country || 'Explore',
      country_en: city.country_en || 'Explore',
      lat: city.lat,
      lng: city.lng,
      category,
      desc: city.desc,
      type: 'temp-base',
    });
  }

  return null;
}

// Haversine 공식을 이용한 두 좌표 간의 거리 계산 (단위: km)
const getDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

const SMART_SEARCH_COORD_TOLERANCE_KM = 120;

/** 시설 검색이 시·군·구·시청으로 캐시·교정된 경우 거부 */
const isAdminRegionName = (name) => {
  const n = String(name || '').replace(/\s+/g, '');
  if (!n) return false;
  if (/시청|구청|도청|군청|청사$/.test(n)) return true;
  if (/[시군구]$/.test(n)) return true;
  return /(?:gun|si|gu|-gun|-si|city\s*hall|town\s*hall)$/i.test(n);
};
const MOOD_VARIANT_RECENT_COOLDOWN_HOURS = 24;
/** Explore Enter — AI 교정 대기 상한(초과 시 국내 후보 재시도) */
const EXPLORE_SEARCH_AI_TIMEOUT_MS = 5500;
const EXPLORE_SEARCH_HANGUL_RE = /[\uAC00-\uD7A3]/;

function shouldSkipOverseasAiTypoForQuery(query) {
  return (
    EXPLORE_SEARCH_HANGUL_RE.test(String(query || '')) &&
    !isFacilityQuery(query) &&
    !shouldSkipGeocodeForMoodIntent(query)
  );
}

const normalizeSearchKey = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

/** 너무 짧은·범용 키워드 — 문장 부분일치 오탐 방지 */
const THEME_KEYWORD_BLOCKLIST = new Set(
  ['아시아', '유럽', '아프리카', '휴양지', '가족여행', '신혼여행', '자연', '도시', '문화', '모험', '섬'].map(
    normalizeSearchKey
  )
);

/** 명소·지명 keywords — 테마 큐레이션 금지 (성산일출봉→제주 스냅 방지, Mapbox uiPlace로) */
const THEME_PLACE_NAME_KEYWORD_RE = /(?:산|봉|길|궁|폭포|해변|해수욕장|국립공원|박물관|타워|전망대)$/;

/**
 * SSOT keywords 테마 매칭 (반딧불→반딧불이, 「빙하를 보고 싶어」→빙하).
 * 예전 isConcept(return null)는 Explore를 닫고 홈만 열어 검색이 사라진 것처럼 보였음.
 */
function findThemeKeywordHits(query) {
  const q = normalizeSearchKey(query);
  if (q.length < 2) return [];
  // 성산일출봉·한라산 등 지명형 쿼리 — 테마(일출 부분일치 포함)로 상위 여행지 묶지 않음
  if (THEME_PLACE_NAME_KEYWORD_RE.test(q)) return [];

  const hits = [];
  for (const spot of TRAVEL_SPOTS) {
    for (const kw of spot.keywords || []) {
      const k = normalizeSearchKey(kw);
      if (k.length < 2) continue;
      if (THEME_KEYWORD_BLOCKLIST.has(k)) continue;
      // 한라산·성산일출봉·올레길 등은 자유 탐색(POI) — 상위 여행지 테마 연결 금지
      if (THEME_PLACE_NAME_KEYWORD_RE.test(k)) continue;

      let score = 0;
      if (k === q) score = 100 + k.length;
      else if (k.includes(q) && q.length >= 2) score = 80 + q.length;
      else if (q.includes(k) && k.length >= 2) score = 60 + k.length * 3;
      else continue;

      // 1글자만 문장 부분일치 금지. 한글 2글자 테마(빙하·온천)는 허용.
      if (k.length < 2) continue;

      hits.push({ spot, keyword: kw, score });
    }
  }

  hits.sort(
    (a, b) =>
      b.score - a.score ||
      (Number(b.spot.popularity) || 0) - (Number(a.spot.popularity) || 0)
  );
  return hits;
}

function pickThemeCurationSpot(query, category) {
  const seaSpot = pickSeaBasinCurationSpot(query, category);
  if (seaSpot) return seaSpot;

  const hits = findThemeKeywordHits(query);
  if (!hits.length) return null;

  const topScore = hits[0].score;
  const topHits = hits.filter((h) => h.score === topScore);
  const picked = topHits[Math.floor(Math.random() * topHits.length)];
  const entry = picked.spot;
  const curationSummary = `"${query.trim()}"에 어울리는 「${picked.keyword}」 테마로 ${entry.name}을(를) 연결했습니다.`;
  const fixed = typeof entry.desc === 'string' ? entry.desc.trim() : '';
  const desc =
    fixed && fixed !== curationSummary ? `${curationSummary}\n\n${fixed}` : curationSummary;

  return {
    id: entry.id ?? entry.slug,
    slug: entry.slug,
    canonical_slug: entry.slug,
    name: entry.name,
    name_en: entry.name_en ?? entry.name,
    country: entry.country,
    country_en: entry.country_en,
    lat: entry.lat,
    lng: entry.lng,
    category: entry.category ?? entry.primaryCategory ?? category,
    desc,
    curationSummary,
    keywords: entry.keywords,
    type: 'temp-base',
    isCorrected: true,
    originalQuery: query.trim(),
  };
}

export function useHomeHandlers({
  globeRef,
  user,
  category,
  isPinVisible,
  selectedLocation,
  savedTrips,
  setSelectedLocation,
  addScoutPin,
  moveToLocation,
  processSearchKeywords,
  setIsPlaceCardOpen,
  setIsCardExpanded,
  setIsPinVisible,
  setDraftInput,
  setIsChatOpen,
  setInitialQuery,
  setActiveChatId,
  setChatDraft,
  setSavedTrips,
  setMooniChatEntry,
  setMooniPlaceContext,
  fetchData: _fetchData,
  toggleBookmark
}) {

  const isTogglingRef = useRef(false);
  const isProcessingRef = useRef(false);

  const handleGlobeClick = useCallback(async ({ lat, lng, source, label, labelEn }) => {
    if (isProcessingRef.current) return;
    if (!lat || !lng) return;

    if (globeRef.current) globeRef.current.pauseRotation();

    isProcessingRef.current = true;

    try {
      // 🚨 시각적 피드백: 물방울 이펙트만 먼저 발생시킴 (카메라 비행은 최종 목적지에서만 1회 실행)
      if (globeRef.current && typeof globeRef.current.triggerRipple === 'function') {
          globeRef.current.triggerRipple(lat, lng);
      }

      const fallbackId = `loc-${lat}-${lng}`;
      const scanPin = {
          id: fallbackId,
          lat,
          lng,
          name: "위치 탐색 중...",
          country: "SEARCHING",
          isScanning: true,
          type: 'temp-base',
          category: category
      };

      addScoutPin(scanPin);
      setSelectedLocation(scanPin);
      setIsPlaceCardOpen(true);
      setIsCardExpanded(false);
      if (!isPinVisible) setIsPinVisible(true);
      // 🚨 여기서 미리 moveToLocation을 호출하지 않음으로써 모바일 GPU 과부하(리플 겹침/WebGL 마비) 방지

      const clickedLabel = typeof label === 'string' ? label.trim() : '';
      if (source === 'label' && clickedLabel) {
        const addressFromLabelPoint = await getAddressFromCoordinates(lat, lng);
        const fields = resolveGlobeLabelPinFields({
          clickedLabel,
          clickedLabelEn: typeof labelEn === 'string' ? labelEn : '',
          address: addressFromLabelPoint,
          lat,
          lng,
        });

        const labelPin = finalizeUiPlacePin(applyCanonicalPlaceIdentity({
          id: `label-${lat}-${lng}`,
          slug: fields.slug,
          lat,
          lng,
          name: fields.name,
          name_en: fields.name_en,
          name_ko: fields.name_ko,
          type: 'temp-base',
          category: category,
          country: fields.country,
          country_en: fields.country_en,
          display_name: fields.display_name,
          source: 'label',
          uiPlace: true,
          ...(addressFromLabelPoint?.stayAdmin
            ? { stayAdmin: addressFromLabelPoint.stayAdmin }
            : {}),
        }), lat, lng);

        addScoutPin(labelPin);
        setSelectedLocation(labelPin);
        moveToLocation(lat, lng, clickedLabel, category, { focus: false });
        processSearchKeywords(labelPin);
        return;
      }

      const addressData = await getAddressFromCoordinates(lat, lng);
      const isOcean = !addressData || (!addressData.city && !addressData.country);

      if (!isOcean) {
        const name_en = pickUrlSafeEnglishName({
          name_en: addressData?.name_en,
          country_en: addressData?.country_en,
        });
        const display_name = addressData.city || addressData.country;
        const name_ko = String(addressData?.name_ko || '').trim();
        const domesticKo =
          isDomesticKoreaLocation({ country: addressData?.country, lat, lng }) && name_ko;
        const cardName = domesticKo || display_name;
        const nearbyCatalog = matchNearbyCatalogPlace({
          lat,
          lng,
          label: cardName,
          nameKo: name_ko,
          nameEn: name_en,
        });
        const slug = nearbyCatalog?.pin?.slug || formatUrlName(name_en) || fallbackId;

        const realPin = finalizeUiPlacePin(applyCanonicalPlaceIdentity({
          id: !name_en ? fallbackId : Date.now(),
          slug,
          lat,
          lng,
          name: nearbyCatalog?.pin?.name || cardName,
          name_en: nearbyCatalog?.pin?.name_en || name_en,
          name_ko: nearbyCatalog?.pin?.name_ko || addressData?.name_ko || '',
          type: 'temp-base',
          category: category,
          country: nearbyCatalog?.pin?.country || addressData?.country || 'Explore',
          country_en: nearbyCatalog?.pin?.country_en || addressData?.country_en || 'Explore',
          display_name: nearbyCatalog?.pin?.name || display_name,
          uiPlace: true,
          ...(nearbyCatalog?.pin?.hubId ? { hubId: nearbyCatalog.pin.hubId, source: 'hub' } : {}),
          ...(addressData?.stayAdmin ? { stayAdmin: addressData.stayAdmin } : {}),
        }), lat, lng);

        addScoutPin(realPin);
        setSelectedLocation(realPin);
        moveToLocation(lat, lng, cardName, category, { focus: source === 'geolocation' ? false : false });
        processSearchKeywords(realPin);
        return;
      }

      // 바다·무지명: tier km 이내 curated만. 전역 nearest 스냅 금지 — 클릭 좌표 uiPlace 유지
      const curatedFromClick = curatedLocationFromCoords(lat, lng, category);
      if (curatedFromClick) {
        addScoutPin(curatedFromClick);
        setSelectedLocation(curatedFromClick);
        moveToLocation(curatedFromClick.lat, curatedFromClick.lng, curatedFromClick.name, curatedFromClick.category, { focus: false });
        processSearchKeywords(curatedFromClick);
        return;
      }

      const explorePin = finalizeUiPlacePin({
        id: fallbackId,
        slug: fallbackId,
        lat,
        lng,
        name: '좌표 탐색',
        name_en: `Explore ${lat.toFixed(2)}, ${lng.toFixed(2)}`,
        name_ko: '좌표 탐색',
        type: 'temp-base',
        category,
        country: 'Explore',
        country_en: 'Explore',
        display_name: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        uiPlace: true,
      }, lat, lng);

      addScoutPin(explorePin);
      setSelectedLocation(explorePin);
      moveToLocation(lat, lng, explorePin.name, category, { focus: false });
      processSearchKeywords(explorePin);
    } catch (error) {
      console.error("Geocoding Error:", error);
      setSelectedLocation(null);
      setIsPlaceCardOpen(false);
    } finally {
      isProcessingRef.current = false;
    }
  }, [globeRef, category, isPinVisible, addScoutPin, setSelectedLocation, setIsPlaceCardOpen, setIsCardExpanded, setIsPinVisible, moveToLocation, processSearchKeywords]);

  const handleLocationSelect = useCallback((rawLoc, options = {}) => {
    const loc = reopenSavedPlaceLocation(rawLoc);
    if (!loc) return;

    // 지구본은 과거 onMarkerClick(loc, 'globe') 호출 — 문자열이면 옵션 무시
    const { refreshRelated = true, deferGlobeFocus = false } =
      typeof options === 'object' && options ? options : {};

    const name = loc.name || "Selected";
    const finalLoc = prepareResolvedLocation({
      ...loc,
      type: loc.type || 'temp-base',
      id: loc.id || `loc-${loc.lat}-${loc.lng}`,
      name: name,
      category: loc.category || category
    });

    /** SSOT 미등록(살타·자킨토스 등) — 역지오로 국가·라틴 name_en 자가치유 */
    const scheduleUiPlaceHeal = (pin) => {
      const needsCountry =
        isPlaceholderCountry(pin?.country) || isPlaceholderCountry(pin?.country_en);
      const needsLatinName = !isUrlSafeEnglishLabel(pin?.name_en) && !isUrlSafeEnglishLabel(pin?.name);
      if (!needsCountry && !needsLatinName) return Promise.resolve(pin);
      const lat = Number(pin?.lat);
      const lng = Number(pin?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Promise.resolve(pin);

      return getAddressFromCoordinates(lat, lng).then((address) => {
        if (!address) return pin;
        const healedCountry = address.country && !isPlaceholderCountry(address.country);
        const healedNameEn = isUrlSafeEnglishLabel(address.name_en) ? String(address.name_en).trim() : '';
        if (!healedCountry && !healedNameEn) return pin;
        const next = { ...pin };
        if (needsCountry && healedCountry) {
          next.country = address.country;
          next.country_en = address.country_en || address.country;
        }
        const poiNameLocked = Boolean(
          pin.poiAttraction ||
          pin.parentCity ||
          pin.kind === 'attraction' ||
          pin.kind === 'poi' ||
          pin.badge === '명소',
        );
        if (!isUrlSafeEnglishLabel(pin.name_en) && healedNameEn && !poiNameLocked) {
          next.name_en = healedNameEn;
          if (!next.slug || isEphemeralSlug(next.slug)) {
            next.slug = formatUrlName(healedNameEn) || next.slug;
          }
        }
        const healedForIntro = prepareResolvedLocation(next);
        setSelectedLocation((prev) => {
          if (!prev) return prev;
          const samePlace =
            isSameCanonicalPlace(prev, pin) ||
            (Number(prev.lat) === lat && Number(prev.lng) === lng);
          if (!samePlace) return prev;
          const stillNeedsCountry =
            isPlaceholderCountry(prev.country) || isPlaceholderCountry(prev.country_en);
          const stillNeedsName = !isUrlSafeEnglishLabel(prev.name_en);
          if (!stillNeedsCountry && !stillNeedsName) return prev;
          const merged = { ...prev };
          if (stillNeedsCountry && healedCountry) {
            merged.country = address.country;
            merged.country_en = address.country_en || address.country;
          }
          const prevPoiLocked = Boolean(
            prev.poiAttraction ||
            prev.parentCity ||
            prev.kind === 'attraction' ||
            prev.kind === 'poi' ||
            prev.badge === '명소',
          );
          if (stillNeedsName && healedNameEn && !prevPoiLocked) {
            merged.name_en = healedNameEn;
            if (!merged.slug || isEphemeralSlug(merged.slug)) {
              merged.slug = formatUrlName(healedNameEn) || merged.slug;
            }
          }
          const healed = prepareResolvedLocation(merged);
          addScoutPin(healed);
          return healed;
        });
        return healedForIntro;
      }).catch(() => pin);
    };

    /**
     * place_chat_intro hydrate (SSOT 하드코딩 desc 포함 — 무니 인트로 통일).
     * 캐시 hit면 AI skip · miss면 생성·저장 후 반영 (무니 클릭 불필요).
     */
    const applyPlaceIntro = (pin, pinId, pinName, summary) => {
      if (!summary) return;
      setSelectedLocation((prev) => {
        if (!prev) return prev;
        const same =
          (pinId && prev.id === pinId) ||
          (pinName && prev.name === pinName) ||
          isSameCanonicalPlace(prev, pin);
        if (!same) return prev;
        if (!needsPlaceChatIntroHydration(prev)) return prev;
        return prepareResolvedLocation({
          ...prev,
          ...buildPlaceChatIntroAppliedPatch(prev, summary),
        });
      });
    };

    const scheduleIntroHydrate = (pin) => {
      if (!shouldEnsurePlaceChatIntroForLocation(pin)) return;
      const pinId = pin?.id;
      const pinName = pin?.name;
      const overviewPromise = isDomesticKoreaLocation(pin)
        ? fetchDomesticTourOverview(pinName)
        : Promise.resolve('');
      ensurePlaceChatIntroForLocation(pin, { generateIfMissing: true })
        .then((summary) => {
          if (summary) {
            applyPlaceIntro(pin, pinId, pinName, summary);
            return;
          }
          return overviewPromise.then((overview) => {
            applyPlaceIntro(pin, pinId, pinName, overview);
          });
        })
        .catch(() => {});
    };

    const scheduleHealThenIntro = (pin) => {
      const healPromise = scheduleUiPlaceHeal(pin);
      const needsCountry =
        isPlaceholderCountry(pin?.country) || isPlaceholderCountry(pin?.country_en);
      if (!needsCountry) {
        scheduleIntroHydrate(pin);
        return;
      }
      resolvePlaceChatIntroLocationAfterCountryHeal(pin, () => healPromise)
        .then((ready) => scheduleIntroHydrate(ready || pin))
        .catch(() => scheduleIntroHydrate(pin));
    };

    if (
      selectedLocation &&
      (isSameCanonicalPlace(selectedLocation, finalLoc) ||
        (selectedLocation.lat === loc.lat && selectedLocation.lng === loc.lng))
    ) {
      const unified = prepareLocation({
        ...selectedLocation,
        ...finalLoc,
        country: coalesceLocationCountry(finalLoc.country, selectedLocation.country),
        country_en: coalesceLocationCountry(finalLoc.country_en, selectedLocation.country_en),
      });
      addScoutPin(unified);
      setSelectedLocation(unified);
      setIsPlaceCardOpen(true);
      setIsCardExpanded(false);
      scheduleHealThenIntro(unified);
      return;
    }

    if (!deferGlobeFocus) {
      moveToLocation(loc.lat, loc.lng, name, loc.category || category, { location: finalLoc });
    }
    addScoutPin(finalLoc);
    if (refreshRelated) {
      processSearchKeywords(finalLoc);
    }

    setSelectedLocation(finalLoc);
    setIsPlaceCardOpen(true);
    setIsCardExpanded(false);
    scheduleHealThenIntro(finalLoc);
  }, [selectedLocation, category, moveToLocation, addScoutPin, processSearchKeywords, setSelectedLocation, setIsPlaceCardOpen, setIsCardExpanded]);

  /** 좌측 꼬꼬무 — 연관 4곳은 목록 유지, 교두보(푸시아)만 새 목록 생성 */
  const handleRelatedPlaceClick = useCallback((placeData, isBridge = false) => {
    handleLocationSelect(placeData, { refreshRelated: isBridge });
  }, [handleLocationSelect]);

  const handleStartChat = useCallback(async (dest, initPayload, existingId = null) => {
    if (globeRef.current) globeRef.current.pauseRotation();

    const isMooniRequest = String(dest ?? '').trim() === 'MOONi';
    const boundSpot = initPayload?.boundSpot ?? null;
    const freshSession = initPayload?.freshSession === true;
    const boundPlaceLabel =
      String(boundSpot?.displayLabel || boundSpot?.name || '').trim() || null;
    logCurationHandoff('chat.start', {
      dest,
      isMooniRequest,
      boundPlaceLabel,
      existingId,
    });
    const locationName = isMooniRequest
      ? (boundPlaceLabel || 'MOONi')
      : (dest || selectedLocation?.name || 'New Session');
    const persona = initPayload?.persona || (selectedLocation ? PERSONA_TYPES.INSPIRER : PERSONA_TYPES.GENERAL);

    if (isMooniRequest) {
      setMooniChatEntry?.(true);
      setMooniPlaceContext?.(boundSpot ?? null);

      if (freshSession) {
        persistMooniFreshDraftSession(user?.id ?? null, mooniLastChatScopeInput(boundSpot));
        setChatDraft({
          destination: 'MOONi',
          lat: 0,
          lng: 0,
          persona,
          category,
        });
        setActiveChatId(null);
        setInitialQuery(initPayload?.text ? { text: initPayload.text, persona } : null);
        logCurationHandoff('chat.open.fresh', { destination: 'MOONi' });
        setIsChatOpen(true);
        return;
      }

      if (!existingId) {
        const resumedTrip = await resolveMooniResumeTrip({
          savedTrips,
          userId: user?.id ?? null,
          scopeOrContext: mooniLastChatScopeInput(boundPlaceLabel ? boundSpot : 'general'),
        });
        if (resumedTrip) {
          logCurationHandoff(
            boundPlaceLabel ? 'chat.resume.placeTrip' : 'chat.resume.mooniTrip',
            { id: resumedTrip.id },
          );
          if (!savedTrips.some((t) => String(t.id) === String(resumedTrip.id))) {
            setSavedTrips((prev) => [resumedTrip, ...prev]);
          }
          setChatDraft(null);
          setActiveChatId(resumedTrip.id);
          setInitialQuery(initPayload?.text ? { text: initPayload.text, persona } : null);
          setIsChatOpen(true);
          return;
        }
      }

      const isSameLocation =
        selectedLocation &&
        (selectedLocation.name === locationName ||
          selectedLocation.display_name === locationName ||
          selectedLocation.name === boundSpot?.name ||
          Boolean(boundSpot?.name));
      const targetLat = Number.isFinite(Number(boundSpot?.lat))
        ? Number(boundSpot.lat)
        : isSameLocation
          ? selectedLocation.lat || 0
          : 0;
      const targetLng = Number.isFinite(Number(boundSpot?.lng))
        ? Number(boundSpot.lng)
        : isSameLocation
          ? selectedLocation.lng || 0
          : 0;

      setChatDraft({
        destination: locationName,
        lat: targetLat,
        lng: targetLng,
        persona,
        category,
      });
      setActiveChatId(null);
      setInitialQuery(initPayload?.text ? { text: initPayload.text, persona } : null);
      logCurationHandoff('chat.open.draft', { destination: locationName, isMooniRequest: true });
      setIsChatOpen(true);
      return;
    } else {
      setMooniChatEntry?.(false);
      setMooniPlaceContext?.(null);
    }

    // 🚨 1. 프론트엔드 상태(savedTrips)에서 탐색
    let targetTrip = savedTrips.find(t =>
      (existingId && t.id === existingId) ||
      (t.destination === locationName)
    );

    // 🚨 1-2. 로컬 부활 로직
    if (targetTrip && targetTrip.is_hidden) {
        targetTrip = { ...targetTrip, is_hidden: false };
        setSavedTrips(prev => prev.map(t => t.id === targetTrip.id ? targetTrip : t));

        if (!String(targetTrip.id).startsWith('temp_')) {
            supabase.from('saved_trips').update({ is_hidden: false }).eq('id', targetTrip.id).then(({error}) => {
                if(error) console.warn("🚨 [DB Error] Local Resurrection:", error);
            });
        }
    }

    // 🚨 2. DB에 숨겨져(is_hidden: true) 있는지 비관적 탐색 (부활 로직)
    if (!targetTrip) {
        const { data } = await supabase
            .from('saved_trips')
            .select('*')
            .eq('destination', locationName)
            .order('created_at', { ascending: false })
            .limit(1);

        if (data && data.length > 0) {
            targetTrip = data[0];
            if (targetTrip.is_hidden) {
                await supabase.from('saved_trips').update({ is_hidden: false }).eq('id', targetTrip.id);
                targetTrip.is_hidden = false;
            }

            setSavedTrips(prev => {
                if (!prev.find(p => p.id === targetTrip.id)) return [targetTrip, ...prev];
                return prev.map(p => p.id === targetTrip.id ? targetTrip : p);
            });
        }
    }

    // 🚨 3. 찾았거나 부활시켰다면 해당 방으로 입장
    if (targetTrip) {
      logCurationHandoff('chat.open.trip', { id: targetTrip.id, destination: targetTrip.destination });
      setChatDraft(null);
      setActiveChatId(targetTrip.id);
      setInitialQuery(initPayload?.text ? { text: initPayload.text, persona } : null);
      setIsChatOpen(true);
      return;
    }

    // 4. DB에 행이 없으면: 빈 saved_trips 를 만들지 않고, 첫 메시지 전송 시 insert (setChatDraft + 모달만 오픈)
    const isSameLocation =
      selectedLocation &&
      (selectedLocation.name === locationName ||
        selectedLocation.display_name === locationName ||
        selectedLocation.name === boundSpot?.name ||
        Boolean(boundSpot?.name));
    const targetLat = Number.isFinite(Number(boundSpot?.lat))
      ? Number(boundSpot.lat)
      : isSameLocation
        ? selectedLocation.lat || 0
        : 0;
    const targetLng = Number.isFinite(Number(boundSpot?.lng))
      ? Number(boundSpot.lng)
      : isSameLocation
        ? selectedLocation.lng || 0
        : 0;

    setChatDraft({
      destination: locationName,
      lat: targetLat,
      lng: targetLng,
      persona,
      category: category,
    });
    setActiveChatId(null);
    setInitialQuery(initPayload?.text ? { text: initPayload.text, persona } : null);
    logCurationHandoff('chat.open.draft', { destination: locationName, isMooniRequest });
    setIsChatOpen(true);
  }, [globeRef, savedTrips, selectedLocation, category, user, setActiveChatId, setInitialQuery, setIsChatOpen, setSavedTrips, setChatDraft, setMooniChatEntry, setMooniPlaceContext]);

  const handleToggleBookmark = useCallback(async (loc) => {
    if (!loc || !loc.name || isTogglingRef.current) return;

    isTogglingRef.current = true;
    try {
      await toggleBookmark(loc);
    } catch (error) {
      console.error("Bookmark Error:", error);
    } finally {
      isTogglingRef.current = false;
    }
  }, [toggleBookmark]);

  const handleSmartSearch = useCallback(async (input, opts = {}) => {
    if (!input) return;

    const requireChoice = opts?.requireChoice === true;
    // requireChoice Enter: 지명·지도 후보 소진 후 Smart Search 폴백(무드·오타)으로 이어감
    let requireChoiceEnterNoPlaceHits = false;
    let requireChoiceHybridSuggestions = [];
    let searchIntentInvokedThisEnter = false;

    if (typeof input === 'object' && input.lat !== undefined && input.lng !== undefined) {
      handleLocationSelect(input);
      return input;
    }

    const query = input.trim();
    const skipTypoCorrection = opts?.skipTypoCorrection === true || isSearchTypoOriginalArmed(query);
    setDraftInput(query);
    processSearchKeywords(query);

    /** requireChoice: 자동 점프 금지 → 선택 카드 1장이라도 반환 */
    const commitLocation = (loc, title) => {
      if (!loc) return null;
      if (!requireChoice) {
        handleLocationSelect(loc);
        return loc;
      }
      return ensureDisambiguation(query, [locationToChoiceCandidate(loc)], title);
    };

    const satelliteAlias = resolveKoUniversitySatelliteAlias(query);
    if (satelliteAlias) {
      const pin = syntheticUniversitySatellitePlace(query, satelliteAlias);
      handleLocationSelect(pin);
      return pin;
    }

    let koHomonymPlaceTried = false;

    const dictHomonymResult = () => {
      if (isFacilityQuery(query) || !shouldOfferKoreaHomonymDisambiguation(query)) return null;
      const dictCandidates = collectKoreaHomonymDisambiguationCandidates(query);
      if (dictCandidates.length < 2) return null;
      return makeDisambiguationResult(query, dictCandidates, {
        title: `'${query}' → 지역을 선택하세요`,
      });
    };

    const skipEnterDirectForQa =
      import.meta.env?.DEV &&
      typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem('gateo-qa-site-search-ai-limit') === '1';

    if (requireChoice && !skipEnterDirectForQa) {
      const provinceChoice = ensureDisambiguationForProvinceCityHub(query);
      if (provinceChoice) return provinceChoice;

      if (resolveExploreAliasTourPlaceParam(query)) {
        const sync = resolveKoreaDestinationFirstPassSync(query);
        if (sync) {
          return normalizeExploreSelectionPin(firstPassHitToUiPlace(sync, query));
        }
      }

      const dictChoice = dictHomonymResult();
      if (dictChoice) return dictChoice;

      if (isGateoExploreSearchSubmitParityEnabled()) {
        if (resolveExploreCityHubExact(query)) {
          const parityChoice = await buildExploreSubmitParityDisambiguation(query);
          if (parityChoice) return parityChoice;
        }
      }

      const curated = await buildCuratedEnterDisambiguation(query);
      if (curated) return curated;

      // 강능처럼 두음(ㄴ↔ㄹ)이 한 곳뿐이면 Mapbox·Tour 대기 전에 그 허브 선택 카드로 끝낸다.
      const liquidHub = matchDomesticHubByLiquidChoseongTypo(query);
      if (liquidHub?.name) {
        if (isGateoExploreSearchSubmitParityEnabled() && resolveExploreCityHubExact(liquidHub.name)) {
          const liquidParity = await buildExploreSubmitParityDisambiguation(liquidHub.name);
          if (liquidParity) return liquidParity;
        }
        const liquidChoice = await buildCuratedEnterDisambiguation(liquidHub.name);
        if (liquidChoice) return liquidChoice;
      }

      if (isGateoExploreSearchSubmitParityEnabled()) {
        if (!resolveExploreCityHubExact(query)) {
          const broadParity = await buildExploreSubmitParityBroadDisambiguation(query);
          if (broadParity) return broadParity;
        }
      }

      let hybridEnterSuggestions = [];
      try {
        hybridEnterSuggestions = await buildExploreSiteSearchHybridSuggestions(query);
      } catch {
        hybridEnterSuggestions = [];
      }
      const festDirect = preferEnterFestivalSuggestion(query, hybridEnterSuggestions);
      if (festDirect) return festDirect;

      const festMatches = pickEnterFestivalMatches(query, hybridEnterSuggestions);
      if (festMatches.length >= 1 && hybridEnterSuggestions.length >= 2) {
        const normalized = normalizeSearchSuggestions(query, hybridEnterSuggestions);
        if (normalized.length >= 2) {
          return makeDisambiguationResult(query, normalized, {
            title: `'${query}' → 도시·명소·여행지`,
            submitParity: true,
            showMooni: true,
          });
        }
      }

      try {
        const koreaFirstAsync = await resolveKoreaDestinationFirstPass(query);
        if (koreaFirstAsync) {
          return commitLocation(firstPassHitToUiPlace(koreaFirstAsync, query), `'${query}' → 원하는 장소를 선택하세요`);
        }
      } catch {
        // TourAPI 실패 시 기존 경로
      }

      const poiTypeChoices = await collectKoreaPoiTypeSearchCandidates(query);
      if (poiTypeChoices.length >= 1) {
        return ensureDisambiguation(
          query,
          poiTypeChoices,
          `'${query}' → 원하는 장소를 선택하세요`,
        );
      }

      // 동명 리/읍/면/동·bare 화이트리스트 — prefix 스냅(남양→남양주)보다 우선
      if (!isFacilityQuery(query) && isKoHomonymPlaceSearchQuery(query)) {
        koHomonymPlaceTried = true;
        const placeCandidates = await collectKoHomonymPlaceCandidates(query);
        if (placeCandidates.length >= 2) {
          return makeDisambiguationResult(query, placeCandidates, {
            title: `'${query}' → 지역을 선택하세요`,
          });
        }
        if (placeCandidates.length === 1) {
          return commitLocation({
            ...placeCandidates[0],
            category,
          });
        }
      } else {
        const localChoices = buildLocalSearchSuggestions(query);
        if (localChoices.length >= 1) {
          return ensureDisambiguation(query, localChoices, `'${query}' → 원하는 장소를 선택하세요`);
        }
      }

      const citySpotChoice =
        findCityBySearchQuery(query) ||
        citiesData.find(
          (c) =>
            (c.country && c.country.toLowerCase() === query.toLowerCase()) ||
            (c.country_en && c.country_en.toLowerCase() === query.toLowerCase()),
        );
      if (citySpotChoice) {
        return commitLocation({
          ...cityToSuggestion(citySpotChoice),
          category,
        });
      }

      try {
        const hybridMatches = pickEnterSuggestionMatches(
          query,
          hybridEnterSuggestions.length
            ? hybridEnterSuggestions
            : await buildHybridSearchSuggestions(query),
        ).slice(0, 8);
        if (hybridMatches.length >= 1) {
          return ensureDisambiguation(
            query,
            hybridMatches,
            `'${query}' → 원하는 장소를 선택하세요`,
          );
        }
      } catch {
        // hybrid 실패 — 무드·오타 Smart Search 폴백
      }
      requireChoiceEnterNoPlaceHits = true;
      requireChoiceHybridSuggestions = hybridEnterSuggestions;
    } else {
      const querySpot = resolveTravelSpotFromSearchQuery(query);
      if (querySpot) {
        handleLocationSelect(querySpot);
        return querySpot;
      }

      const seaSpot = pickSeaBasinCurationSpot(query, category);
      if (seaSpot) {
        handleLocationSelect(seaSpot);
        return seaSpot;
      }

      const dictChoice = dictHomonymResult();
      if (dictChoice) return dictChoice;

      // 국내 First-Pass (광천선굴·종각역) — Mapbox 전 hub·역 좌표
      const koreaFirst = resolveKoreaDestinationFirstPassSync(query);
      if (koreaFirst) {
        const pin = firstPassHitToUiPlace(koreaFirst, query);
        handleLocationSelect(pin);
        return pin;
      }

      // 큐레이션 명소 exact (낙산사·에펠탑) → 바로 핀
      const hubAttractionHit = resolveHubAttraction(query);
      if (hubAttractionHit) {
        const pin = attractionToPlacePin(hubAttractionHit.hub, hubAttractionHit.attraction);
        handleLocationSelect(pin);
        return pin;
      }

      // 정착지 exact (설악동·베르사유) → uiPlace 핀 (명소·hub보다 뒤, POI 아님)
      const settlementHit = resolveSettlement(query);
      if (settlementHit) {
        const pin = settlementToPlacePin(settlementHit.row, settlementHit.settlement);
        handleLocationSelect(pin);
        return pin;
      }

      // 도시 허브 exact (속초·파리) → 선택 카드 (임의 1곳 점프 금지)
      const hubHit = resolveExploreCityHubExact(query);
      if (hubHit) {
        let candidates = await buildHubCandidatesForEnter(hubHit);
        const spot =
          resolveTravelSpotFromSearchQuery(query) ||
          TRAVEL_SPOTS.find((s) => s.slug === hubHit.hubId);
        const spotDesc = String(spot?.desc || '').trim();
        if (spotDesc && candidates[0]) {
          candidates = [{ ...candidates[0], desc: spotDesc, badge: '여행지', kind: 'spot', slug: spot.slug || candidates[0].slug }, ...candidates.slice(1)];
        }
        candidates = prependLocalScenicToHubCandidates(hubHit, candidates);
        return makeDisambiguationResult(query, candidates, {
          title: `'${hubHit.name}' → 도시와 명소를 골라주세요`,
        });
      }

      const localSpot = TRAVEL_SPOTS.find(s =>
        s.name.toLowerCase() === query.toLowerCase() ||
        (s.name_en && s.name_en.toLowerCase() === query.toLowerCase())
      ) || TRAVEL_SPOTS.find(s =>
        s.country.toLowerCase() === query.toLowerCase() ||
        (s.country_en && s.country_en.toLowerCase() === query.toLowerCase())
      );
      if (localSpot) {
        handleLocationSelect(localSpot);
        return localSpot;
      }

      const citySpot =
        findCityBySearchQuery(query) ||
        citiesData.find(
          (c) =>
            (c.country && c.country.toLowerCase() === query.toLowerCase()) ||
            (c.country_en && c.country_en.toLowerCase() === query.toLowerCase()),
        );

      if (citySpot) {
        const normalizedCity = {
          ...cityToSuggestion(citySpot),
          category,
        };
        handleLocationSelect(normalizedCity);
        return normalizedCity;
      }
    }

    // 테마 키워드(반딧불·빙하 등)는 지오코딩 실패 후에만 — 성산일출봉 등 명소가 제주 SSOT로 먼저 묶이지 않게.

    const shouldSkipGeocodeForMood = (text) =>
      shouldSkipGeocodeForMoodIntent(text, {
        hasThemeHits: findThemeKeywordHits(text).length > 0,
      });

    const pickMoodVariant = (variants = []) => {
      if (!Array.isArray(variants) || variants.length === 0) return null;
      const now = Date.now();
      const weighted = variants.map((variant, index) => {
        const servedCount = Number(variant?.served_count || 0);
        const lastServedAt = variant?.last_served_at ? new Date(variant.last_served_at).getTime() : null;
        const cooledDown = !lastServedAt || (now - lastServedAt) > (MOOD_VARIANT_RECENT_COOLDOWN_HOURS * 60 * 60 * 1000);
        const recencyWeight = cooledDown ? 1 : 0.25;
        const countWeight = 1 / (1 + servedCount);
        const randomWeight = 0.8 + Math.random() * 0.4;
        const score = recencyWeight * countWeight * randomWeight;
        return { index, variant, score };
      });

      weighted.sort((a, b) => b.score - a.score);
      return weighted[0];
    };

    // 이름 일치만 SSOT 연결. 좌표 근접 스냅은 시설·세부 검색을 상위 여행지로 끌어올림 → 금지.
    const matchCuratedLocation = (verifiedLat, verifiedLng, nameEn, nameKo = '') => {
      const normalizedEn = String(nameEn ?? '').trim().toLowerCase();
      const normalizedKo = String(nameKo ?? '').replace(/\s+/g, '').toLowerCase();

      if (normalizedEn) {
        const spotByName = TRAVEL_SPOTS.find(
          (s) => s.name_en?.trim().toLowerCase() === normalizedEn
        );
        if (spotByName) return { type: 'spot', data: spotByName };

        const cityByName = citiesData.find(
          (c) => c.name_en?.trim().toLowerCase() === normalizedEn
        );
        if (cityByName) return { type: 'city', data: cityByName };
      }

      if (normalizedKo) {
        const spotByKo = TRAVEL_SPOTS.find(
          (s) => String(s.name || '').replace(/\s+/g, '').toLowerCase() === normalizedKo
        );
        if (spotByKo) return { type: 'spot', data: spotByKo };

        const cityByKo = citiesData.find(
          (c) => String(c.name || '').replace(/\s+/g, '').toLowerCase() === normalizedKo
        );
        if (cityByKo) return { type: 'city', data: cityByKo };
      }

      return null;
    };

    const verifyAndNormalizeCandidate = async (candidate, originalQuery, sourceLabel = "AI") => {
      const rawLat = Number(candidate?.lat);
      const rawLng = Number(candidate?.lng);
      const hasRawCoords =
        Number.isFinite(rawLat) &&
        Number.isFinite(rawLng) &&
        Math.abs(rawLat) <= 90 &&
        Math.abs(rawLng) <= 180;

      if (!hasRawCoords) return null;

      const nameForLookup = candidate?.name_en || candidate?.name || "";
      if (!nameForLookup) return null;

      // 사전 적중(Cache)만 해외 한글 지명 막음을 건너뛴다. AI 교정은 그대로 막는다.
      if (
        sourceLabel !== "Cache" &&
        shouldSkipOverseasAiTypoForQuery(originalQuery) &&
        !isDomesticKoreaLocation({
          country: candidate?.country,
          country_en: candidate?.country_en,
          lat: rawLat,
          lng: rawLng,
        })
      ) {
        return null;
      }

      const countryForLookup = candidate?.country_en || candidate?.country || "";
      const verifiedByNameCountry = await getCoordinatesFromAddress(
        countryForLookup ? `${nameForLookup}, ${countryForLookup}` : nameForLookup
      );
      let verifiedByNameOnly = verifiedByNameCountry || await getCoordinatesFromAddress(nameForLookup);

      if (verifiedByNameOnly) {
        const distanceKm = getDistanceKm(rawLat, rawLng, verifiedByNameOnly.lat, verifiedByNameOnly.lng);
        if (distanceKm > SMART_SEARCH_COORD_TOLERANCE_KM) {
          console.warn(
            `[Smart Search ${sourceLabel}] 지명-좌표 불일치 → AI 좌표 폴백: "${nameForLookup}" (${distanceKm.toFixed(1)}km)`
          );
          verifiedByNameOnly = null;
        }
      }

      // Nominatim에 없는 국내 저수지·댐 등: AI 좌표 + 역지오로 국가 보강 (횡성호 등)
      let resolvedLat = verifiedByNameOnly?.lat;
      let resolvedLng = verifiedByNameOnly?.lng;
      let geoCountry = verifiedByNameOnly?.country;
      let geoCountryEn = verifiedByNameOnly?.country_en;
      let geoNameEn = verifiedByNameOnly?.name_en || verifiedByNameOnly?.name;

      if (!verifiedByNameOnly) {
        const reverse = await getAddressFromCoordinates(rawLat, rawLng);
        if (!reverse || (!reverse.city && !reverse.country)) {
          console.warn(`[Smart Search ${sourceLabel}] 지명 forward·역지오 모두 실패: "${nameForLookup}"`);
          return null;
        }
        resolvedLat = rawLat;
        resolvedLng = rawLng;
        geoCountry = reverse.country || candidate?.country;
        geoCountryEn = reverse.country_en || candidate?.country_en;
        geoNameEn = candidate?.name_en || reverse.name_en || nameForLookup;
        console.log(
          `[Smart Search ${sourceLabel}] AI 좌표 신뢰 (Nominatim 미매칭): "${nameForLookup}" @ ${rawLat}, ${rawLng}`
        );
      }

      const reasonText = typeof candidate?.reason === 'string' ? candidate.reason.trim() : '';
      const isMoodSource = /Mood/i.test(sourceLabel);
      const placeLabel = candidate?.name || nameForLookup;
      const baseDesc = isMoodSource
        ? `"${originalQuery}"의 분위기를 "${placeLabel}" 여정으로 연결해 탐색합니다.`
        : `"${originalQuery}" 검색을 "${placeLabel}"(으)로 연결해 탐색합니다.`;
      const enrichedDesc = reasonText ? `${baseDesc} ${reasonText}` : baseDesc;

      /** 고정 SSOT desc가 있어도 큐레이션 설명을 앞에 유지 (갤러리 써머리 몰입) */
      const composeCurationDesc = (fixedDesc) => {
        const fixed = typeof fixedDesc === 'string' ? fixedDesc.trim() : '';
        if (!fixed) return enrichedDesc;
        if (fixed === enrichedDesc || fixed.includes(enrichedDesc)) return fixed;
        return `${enrichedDesc}\n\n${fixed}`;
      };

      const verifiedNameEn = geoNameEn || candidate?.name_en || nameForLookup;
      const curated = matchCuratedLocation(
        resolvedLat,
        resolvedLng,
        verifiedNameEn,
        candidate?.name || originalQuery
      );

      if (curated?.type === 'spot') {
        const entry = curated.data;

        return {
          id: entry.id ?? entry.slug,
          slug: entry.slug,
          canonical_slug: entry.slug,
          name: entry.name,
          name_en: entry.name_en ?? entry.name,
          country: entry.country ?? geoCountry ?? candidate?.country ?? "Explore",
          country_en: entry.country_en ?? geoCountryEn ?? candidate?.country_en ?? "Explore",
          lat: entry.lat ?? resolvedLat,
          lng: entry.lng ?? resolvedLng,
          category: entry.category ?? entry.primaryCategory ?? category,
          desc: composeCurationDesc(entry.desc),
          curationSummary: enrichedDesc,
          type: 'temp-base',
          isCorrected: true,
          originalQuery: originalQuery
        };
      }

      if (curated?.type === 'city') {
        const entry = curated.data;

        return {
          id: `city-${entry.lat}-${entry.lng}`,
          slug: entry.slug,
          name: entry.name,
          name_en: entry.name_en || entry.name,
          country: entry.country || geoCountry || candidate?.country || "Explore",
          country_en: entry.country_en || geoCountryEn || candidate?.country_en || "Explore",
          lat: entry.lat ?? resolvedLat,
          lng: entry.lng ?? resolvedLng,
          category: category,
          desc: composeCurationDesc(entry.desc),
          curationSummary: enrichedDesc,
          type: 'temp-base',
          isCorrected: true,
          originalQuery: originalQuery
        };
      }

      return finalizeUiPlacePin({
        id: `search-${resolvedLat}-${resolvedLng}`,
        slug: formatUrlName(verifiedNameEn || nameForLookup),
        name: candidate?.name || nameForLookup,
        name_en: verifiedNameEn || candidate?.name_en || candidate?.name || nameForLookup,
        name_ko: candidate?.name || '',
        country: geoCountry || candidate?.country || "Explore",
        country_en: geoCountryEn || candidate?.country_en || "Explore",
        lat: resolvedLat,
        lng: resolvedLng,
        category: category,
        desc: enrichedDesc,
        curationSummary: enrichedDesc,
        type: 'temp-base',
        isCorrected: true,
        originalQuery: originalQuery,
        uiPlace: true,
      }, resolvedLat, resolvedLng);
    };

    // 국내 동명 리/읍/면/동·비허브 bare 화이트리스트 — 지역 명시 다후보 (단독 자동 진입 금지 · hub exact보다 뒤)
    // requireChoice에서 이미 시도했으면 재조회 금지
    if (!koHomonymPlaceTried && !isFacilityQuery(query) && isKoHomonymPlaceSearchQuery(query)) {
      const placeCandidates = await collectKoHomonymPlaceCandidates(query);
      if (placeCandidates.length >= 2) {
        return makeDisambiguationResult(query, placeCandidates, {
          title: `'${query}' → 지역을 선택하세요`,
        });
      }
      if (placeCandidates.length === 1) {
        return commitLocation({
          ...placeCandidates[0],
          category,
        });
      }
    }

    // 감정 키워드(번아웃·설렘 등)·문장부호는 지오코딩 스킵 → AI 무드 큐레이션 유지
    // (Mapbox가 "힐링" 등을 임의 POI로 잡는 회귀 방지). 시설·일반 지명은 기존처럼 geocode.
    const seaSpotBeforeGeocode = pickSeaBasinCurationSpot(query, category);
    if (seaSpotBeforeGeocode) {
      return commitLocation(seaSpotBeforeGeocode);
    }

    if (!requireChoiceEnterNoPlaceHits && !skipEnterDirectForQa && !shouldSkipGeocodeForMood(query)) {
      try {
        const visitedHits = await lookupVisitedPlacesForSearch(query);
        if (visitedHits.length >= 1) {
          let mergedVisited = visitedHits;
          try {
            const remoteHits = await searchBoxForward(query, {
              limit: 5,
              types: searchBoxTypesForQuery(query),
            });
            mergedVisited = overlayGeoFieldsOnVisitedSpots(visitedHits, remoteHits);
          } catch {
            mergedVisited = visitedHits;
          }
          if (mergedVisited.some(visitedSpotNeedsGeoCountry)) {
            try {
              const coords = await getCoordinatesFromAddress(query);
              if (coords) {
                mergedVisited = overlayGeoFieldsOnVisitedSpots(mergedVisited, [coords]);
              }
            } catch {
              // keep visited names
            }
          }
          const readyVisited = resolveUniversitySearchHits(
            query,
            mergedVisited.filter((spot) => !visitedSpotNeedsGeoCountry(spot)),
          );
          if (readyVisited.length >= 1) {
            return requireChoice || readyVisited.length >= 2
              ? makeDisambiguationResult(query, readyVisited, {
                  title: `'${query}' → 원하는 장소를 선택하세요`,
                })
              : commitLocation(readyVisited[0]);
          }
        }
      } catch {
        // 방문 DB 실패 시 지오코딩으로 진행
      }
    }

    let coords = requireChoiceEnterNoPlaceHits
      ? null
      : skipEnterDirectForQa
        ? null
        : shouldSkipGeocodeForMood(query)
          ? null
          : await getCoordinatesFromAddress(effectiveExploreSearchQuery(query));
    if (isWeakGeocodeHitForMood(query, coords)) {
      coords = null;
    }

    if (coords) {
      // 검색어가 SSOT 공식명·별칭과 일치할 때만 큐레이션 여행지로 연결.
      // 좌표 근접 스냅 금지 — 홍천 휴게소 → 홍천군 같은 상위 지명 끌어올림 방지 (지구본 POI 클릭과 동일).
      const hintedSpot = resolveTravelSpotFromSearchQuery(query);
      if (hintedSpot) {
        return commitLocation(hintedSpot);
      }

      // 타이핑 제안(Search Box)에 같은 이름이 있으면 행정동·오탐 geocode보다 우선
      if (!placeNameMatchesSearchQuery(query, coords) && !shouldSkipGeocodeForMood(query)) {
        try {
          const namedHit = preferEnterSuggestion(query, await buildHybridSearchSuggestions(query));
          if (namedHit) {
            return commitLocation(namedHit, `'${query}' → 원하는 장소를 선택하세요`);
          }
        } catch {
          // Search Box 실패 시 기존 geocode 경로
        }
      }

      // 시설·유명 명소 단건이 아니면, 동명·다국가 등 모호할 때만 선택 카드
      // requireChoice면 Mapbox 후보가 있으면 항상 선택 카드
      if (!isFacilityQuery(query)) {
        try {
            const remoteHits = await searchBoxForward(effectiveExploreSearchQuery(query), {
            limit: 5,
            types: searchBoxTypesForQuery(effectiveExploreSearchQuery(query)),
            ...regionalExploreMapboxOpts(parseExploreSearchScope(query)),
          });
          const regionalScope = parseExploreSearchScope(query);
          const filteredRemote = regionalScope
            ? applyRegionalHubLabels(
                regionalScope,
                filterRegionalExploreHits(regionalScope, remoteHits),
              )
            : remoteHits;
          const seenNames = new Set();
          const distinct = [];
          for (const hit of filteredRemote) {
            const key = String(hit.name || '')
              .trim()
              .toLowerCase()
              .replace(/\s+/g, '');
            if (!key || seenNames.has(key)) continue;
            seenNames.add(key);
            distinct.push(hit);
          }
          if (distinct.length >= 1) {
            const countries = new Set(
              distinct.map((d) => String(d.country || '').trim()).filter(Boolean),
            );
            const placeLike = distinct.filter(
              (d) => d.kind === 'city' || d.kind === 'attraction' || d.kind === 'poi',
            );
            const compactQuery = query.replace(/\s+/g, '');
            const ambiguous =
              countries.size >= 2 ||
              (placeLike.length >= 2 && compactQuery.length <= 8 && !/[?!.]/.test(query));

            if (requireChoice || (distinct.length >= 2 && ambiguous)) {
              const geoName = String(coords.name || query).trim();
              const geoKey = geoName.toLowerCase().replace(/\s+/g, '');
              const withLatin = resolveUniversitySearchHits(
                query,
                overlayGeocodeLatinOnHits(distinct, coords),
              );
              const sameAsGeocode = withLatin.some(
                (hit) =>
                  samePlaceCenter(hit, coords) ||
                  String(hit?.name || '')
                    .trim()
                    .toLowerCase()
                    .replace(/\s+/g, '') === geoKey,
              );
              if (!sameAsGeocode && !seenNames.has(geoKey)) {
                const geoCard = {
                  id: `geocode-${coords.lat}-${coords.lng}`,
                  kind: 'city',
                  badge: '도시',
                  name: geoName,
                  name_en: coords.name_en || geoName,
                  country: coords.country || 'Explore',
                  country_en: coords.country_en || 'Explore',
                  lat: coords.lat,
                  lng: coords.lng,
                  source: 'geocode',
                  uiPlace: true,
                  desc: `${geoName} (${coords.country || 'Explore'})`,
                };
                if (
                  queryLooksLikeStayPoint(query) &&
                  isStreetishStayLabel(geoCard.name_en || geoCard.name)
                ) {
                  withLatin.push(geoCard);
                } else {
                  withLatin.unshift(geoCard);
                }
              }
              return makeDisambiguationResult(query, withLatin.slice(0, 8), {
                title: `'${query}' → 원하는 장소를 선택하세요`,
              });
            }
          }
        } catch {
          // Search Box 실패 시 단일 geocode 결과로 진행
        }
      }

      const displayName = queryLooksLikeStayPoint(query) ? query : (coords.name || query);
      const normalizedLoc = finalizeUiPlacePin({
        id: `search-${coords.lat}-${coords.lng}`,
        slug: formatUrlName(coords.name_en || coords.name || query),
        name: displayName,
        name_en: coords.name_en || coords.name || query,
        name_ko: displayName,
        lat: coords.lat,
        lng: coords.lng,
        category: category,
        desc: `${displayName} (${coords.country || "Explore"}) 지역을 탐색합니다.`,
        type: 'temp-base',
        originalQuery: query,
        uiPlace: true,
        country: coords.country || "Explore",
        country_en: coords.country_en || "Explore",
        ...(coords.stayAdmin ? { stayAdmin: coords.stayAdmin } : {}),
        ...(coords.contentId ? { contentId: coords.contentId } : {}),
        ...(coords.tourCategory
          ? { tourCategory: coords.tourCategory, placeCategory: coords.placeCategory || coords.tourCategory }
          : {}),
        ...(coords.hubId ? { hubId: coords.hubId } : {}),
        ...(coords.parentCity ? { parentCity: coords.parentCity } : {}),
      }, coords.lat, coords.lng);
      return commitLocation(normalizedLoc);
    } else {
      if (!skipEnterDirectForQa) {
        // 지오코딩 실패여도 타이핑과 같은 Search Box 히트가 있으면 AI 교정(화암동굴)보다 우선
        if (!shouldSkipGeocodeForMood(query)) {
          try {
            const namedHit = preferEnterSuggestion(query, await buildHybridSearchSuggestions(query));
            if (namedHit) {
              return commitLocation(namedHit, `'${query}' → 원하는 장소를 선택하세요`);
            }
          } catch {
            // 로컬·Search Box 없으면 테마·AI
          }
        }

        // 지오코딩 실패 시에만 테마 큐레이션 (반딧불·빙하 문장 등).
        // 무드 결합(따뜻한 휴양지)은 테마 스냅 없이 AI 큐레이션으로.
        if (!shouldSkipGeocodeForMood(query)) {
          const themeSpot = pickThemeCurationSpot(query, category);
          if (themeSpot) {
            if (!requireChoice) {
              setDraftInput(themeSpot.name);
              processSearchKeywords(themeSpot);
            }
            return commitLocation(themeSpot);
          }
        }
      }

      // 🚨 [New] Smart Search Fallback (AI 자동 교정 엔진)
      let isCorrected = false;
      let aiLimitHit = false;
      try {
        const lowerQuery = query.toLowerCase();
        // Public RLS is SELECT-only. New keys insert via upsert_search_dictionary.
        // Existing rows are not client-overwritable; mood serves call bump_search_dictionary_served.
        const upsertSearchDictionary = (correctedQuery, locationData, warnLabel) => {
          supabase
            .rpc('upsert_search_dictionary', {
              p_original_query: lowerQuery,
              p_corrected_query: correctedQuery,
              p_location_data: locationData,
            })
            .then(({ error }) => {
              if (error) console.warn(warnLabel, error);
            }, (error) => {
              console.warn(warnLabel, error);
            });
        };
        const bumpSearchDictionaryServed = (variantIndex, warnLabel) => {
          supabase
            .rpc('bump_search_dictionary_served', {
              p_original_query: lowerQuery,
              p_variant_index: variantIndex,
            })
            .then(({ error }) => {
              if (error) console.warn(warnLabel, error);
            }, (error) => {
              console.warn(warnLabel, error);
            });
        };
        const treatAsMoodQuery = isLikelyMoodQuery(query);
        // 1. 먼저 DB에서 캐시된 교정 결과가 있는지 확인 (Phase 1.5)
        // maybeSingle: 0건일 때 .single()이 406을 내던 문제 방지
        const { data: cachedDict } = await supabase
          .from('search_dictionary')
          .select('*')
          .eq('original_query', lowerQuery)
          .maybeSingle();

        const cacheLooksLikeAdminCollapse =
          isFacilityQuery(query) &&
          isAdminRegionName(cachedDict?.corrected_query || cachedDict?.location_data?.name);

        if (cacheLooksLikeAdminCollapse) {
          console.warn(
            `[Smart Search] 시설 검색의 행정구역 캐시 무시: "${query}" → "${cachedDict?.corrected_query}"`
          );
        }

        if (
          !skipTypoCorrection &&
          cachedDict &&
          cachedDict.location_data &&
          !cacheLooksLikeAdminCollapse &&
          !queryLooksLikeStayPoint(query) &&
          !resolveKoUniversitySatelliteAlias(query)
        ) {
          console.log(`[Smart Search DB Cache] "${query}" -> "${cachedDict.corrected_query}" (캐시 적중)`);
          const parsedData = cachedDict.location_data;
          const isMoodCache = parsedData?.intent_type === 'mood' && Array.isArray(parsedData?.variants);

          if (isMoodCache) {
            const moodVariants = Array.isArray(parsedData.variants) ? parsedData.variants : [];
            if (moodVariants.length >= 2) {
              const cards = [];
              for (const variant of moodVariants) {
                const verified = await verifyAndNormalizeCandidate(variant, query, 'CacheMood');
                if (!verified) continue;
                cards.push({
                  id: `mood-cache-${verified.lat}-${verified.lng}`,
                  kind: 'city',
                  badge: '추천',
                  name: verified.name,
                  name_en: verified.name_en,
                  country: verified.country,
                  country_en: verified.country_en,
                  lat: verified.lat,
                  lng: verified.lng,
                  source: 'mood',
                  uiPlace: true,
                  desc: variant?.reason || verified.desc || '',
                });
              }
              if (cards.length >= 2 || (requireChoice && cards.length >= 1)) {
                return makeDisambiguationResult(query, cards, {
                  title: `'${query}'에 어울리는 여행지 → 골라주세요`,
                });
              }
              if (cards.length === 1) {
                setDraftInput(cards[0].name);
                processSearchKeywords(cards[0]);
                isCorrected = true;
                return commitLocation(cards[0], `'${query}'에 어울리는 여행지 → 골라주세요`);
              }
            }

            if (!requireChoice) {
              const picked = pickMoodVariant(moodVariants);
              if (picked?.variant) {
                const verifiedMoodLoc = await verifyAndNormalizeCandidate(picked.variant, query, "CacheMood");
                if (verifiedMoodLoc) {
                  handleLocationSelect(verifiedMoodLoc);
                  setDraftInput(verifiedMoodLoc.name);
                  processSearchKeywords(verifiedMoodLoc);
                  isCorrected = true;

                  bumpSearchDictionaryServed(
                    picked.index,
                    "[Smart Search Mood Cache Update Error]"
                  );

                  return verifiedMoodLoc;
                }
              }
            }
          } else {
            const cachedPlace = {
              name: cachedDict.corrected_query || parsedData?.name,
              name_en: parsedData?.name_en,
            };
            if (cachedPlace.name && !placeNameMatchesSearchQuery(query, cachedPlace)) {
              console.warn(
                `[Smart Search] 이름 불일치 교정 캐시 무시: "${query}" → "${cachedPlace.name}"`,
              );
            } else {
            const verifiedCachedLoc = await verifyAndNormalizeCandidate(parsedData, query, "Cache");
            if (verifiedCachedLoc) {
              verifiedCachedLoc.desc = `"${query}" 검색에 실패하여 "${verifiedCachedLoc.name}"(으)로 교정하여 탐색합니다. (캐시 기반)`;
              const searchTypoNotice = buildSearchTypoNotice(query, verifiedCachedLoc);
              if (searchTypoNotice) verifiedCachedLoc.searchTypoNotice = searchTypoNotice;
              if (!requireChoice) {
                setDraftInput(verifiedCachedLoc.name);
                processSearchKeywords(verifiedCachedLoc);
              }
              isCorrected = true;
              if (requireChoice) return verifiedCachedLoc;
              return commitLocation(
                verifiedCachedLoc,
                `'${query}' → 원하는 장소를 선택하세요`,
              );
            }
            }
          }
        }

        if (!isCorrected) {
          const allowAiTypo =
            treatAsMoodQuery ||
            isFacilityQuery(query) ||
            !shouldSkipOverseasAiTypoForQuery(query);
          if (allowAiTypo) {
          // 2. 캐시가 없으면 Proxy를 통해 AI 호출
          try {
            const searchMode = treatAsMoodQuery ? 'mood' : isFacilityQuery(query) ? 'facility' : 'typo';
            searchIntentInvokedThisEnter = true;
            const aiResponse = await Promise.race([
              apiClient.invokeGeminiTask('search_intent', {
                mode: searchMode,
                query,
              }),
              new Promise((_, reject) => {
                setTimeout(() => reject(new Error('explore-search-ai-timeout')), EXPLORE_SEARCH_AI_TIMEOUT_MS);
              }),
            ]);

            const cleanJsonString = String(aiResponse?.text ?? '')
              .replace(/```json/g, '')
              .replace(/```/g, '')
              .trim();
            const parsedData = JSON.parse(cleanJsonString);
            if (treatAsMoodQuery) {
              const rawCandidates = Array.isArray(parsedData?.candidates) ? parsedData.candidates : [];
              const verifiedCandidates = [];
              for (const candidate of rawCandidates) {
                const verified = await verifyAndNormalizeCandidate(candidate, query, "AIMood");
                if (verified && !verifiedCandidates.find((v) => v.name_en === verified.name_en)) {
                  verifiedCandidates.push({
                    name: verified.name,
                    name_en: verified.name_en,
                    country: verified.country,
                    country_en: verified.country_en,
                    lat: verified.lat,
                    lng: verified.lng,
                    reason: candidate?.reason || '',
                    served_count: 0,
                    last_served_at: null
                  });
                }
              }

              if (verifiedCandidates.length >= 2) {
                const cards = verifiedCandidates.map((variant) => ({
                  id: `mood-ai-${variant.lat}-${variant.lng}`,
                  kind: 'city',
                  badge: '추천',
                  name: variant.name,
                  name_en: variant.name_en,
                  country: variant.country,
                  country_en: variant.country_en,
                  lat: variant.lat,
                  lng: variant.lng,
                  source: 'mood',
                  uiPlace: true,
                  desc: variant.reason || '',
                }));

                const cachePayload = {
                  corrected_query: cards[0].name,
                  location_data: {
                    intent_type: 'mood',
                    source: 'ai',
                    variants: verifiedCandidates,
                    last_pick_at: new Date().toISOString()
                  }
                };
                if (!cachedDict) {
                  upsertSearchDictionary(
                    cachePayload.corrected_query,
                    cachePayload.location_data,
                    "[Smart Search Mood Cache Upsert Error]"
                  );
                }

                return makeDisambiguationResult(query, cards, {
                  title: `'${query}'에 어울리는 여행지 → 골라주세요`,
                });
              }

              if (requireChoice && verifiedCandidates.length >= 1) {
                const choiceCards = verifiedCandidates.map((variant) => ({
                  id: `mood-ai-${variant.lat}-${variant.lng}`,
                  kind: 'city',
                  badge: '추천',
                  name: variant.name,
                  name_en: variant.name_en,
                  country: variant.country,
                  country_en: variant.country_en,
                  lat: variant.lat,
                  lng: variant.lng,
                  source: 'mood',
                  uiPlace: true,
                  desc: variant.reason || '',
                }));
                return makeDisambiguationResult(query, choiceCards, {
                  title: `'${query}'에 어울리는 여행지 → 골라주세요`,
                });
              }

              const picked = pickMoodVariant(verifiedCandidates);
              if (picked?.variant) {
                const chosen = picked.variant;
                const chosenLoc = await verifyAndNormalizeCandidate(chosen, query, "AIMoodPicked");
                if (chosenLoc) {
                  setDraftInput(chosenLoc.name);
                  processSearchKeywords(chosenLoc);
                  isCorrected = true;

                  const variantsForCache = verifiedCandidates.map((variant, idx) => ({
                    ...variant,
                    served_count: idx === picked.index ? 1 : 0,
                    last_served_at: idx === picked.index ? new Date().toISOString() : null
                  }));

                  const cachePayload = {
                    corrected_query: chosenLoc.name,
                    location_data: {
                      intent_type: 'mood',
                      source: 'ai',
                      variants: variantsForCache,
                      last_pick_at: new Date().toISOString()
                    }
                  };

                  if (!cachedDict) {
                    upsertSearchDictionary(
                      cachePayload.corrected_query,
                      cachePayload.location_data,
                      "[Smart Search Mood Cache Upsert Error]"
                    );
                  }

                  return commitLocation(chosenLoc, `'${query}'에 어울리는 여행지 → 골라주세요`);
                }
              }
            } else {
              const cleanName = parsedData.name;
              const facilityCollapsedToAdmin =
                isFacilityQuery(query) && isAdminRegionName(cleanName);
              if (facilityCollapsedToAdmin) {
                console.warn(
                  `[Smart Search AI] 시설 검색이 행정구역으로 축소되어 거부: "${query}" → "${cleanName}"`
                );
              } else if (cleanName && cleanName.length > 0 && cleanName.length < 40) {
                console.log(`[Smart Search AI] AI가 "${query}"를 "${cleanName}"(으)로 교정 및 좌표를 파싱했습니다.`, parsedData);
                // 시설 검색은 원문 유지 가능 — 이름 불일치여도 좌표가 맞으면 uiPlace로 연결
                const candidateForVerify = isFacilityQuery(query)
                  ? { ...parsedData, name: cleanName || query }
                  : parsedData;
                const verifiedAiLoc = await verifyAndNormalizeCandidate(candidateForVerify, query, "AI");

                if (verifiedAiLoc) {
                  // 3. AI 교정 성공 + 실재 검증 성공 시에만 새 키를 저장. 기존 행은 덮어쓰지 않는다.
                  if (!cachedDict) {
                    upsertSearchDictionary(
                      verifiedAiLoc.name,
                      {
                        intent_type: 'typo',
                        name: verifiedAiLoc.name,
                        name_en: verifiedAiLoc.name_en,
                        country: verifiedAiLoc.country,
                        country_en: verifiedAiLoc.country_en,
                        lat: verifiedAiLoc.lat,
                        lng: verifiedAiLoc.lng,
                        reason: parsedData.reason || ""
                      },
                      "[Smart Search Cache Insert Error]"
                    );
                  }

                  if (!requireChoice) {
                    setDraftInput(verifiedAiLoc.name);
                    processSearchKeywords(verifiedAiLoc);
                  }
                  isCorrected = true;
                  return commitLocation(verifiedAiLoc);
                }
              }
            }
          } catch (aiErr) {
            console.warn("Smart Search AI Proxy Error:", aiErr);
            if (isGeminiFeatureLimitError(aiErr)) aiLimitHit = true;
          }
          }
        }
      } catch (err) {
        console.warn("Smart Search Fallback Error:", err);
      }

      if (!isCorrected && aiLimitHit) {
        const local = buildLocalSearchSuggestions(query).slice(0, 8);
        let linkItems = local;
        if (isSiteSearchOpenEnabled()) {
          let hybridMatches = [];
          try {
            hybridMatches = pickEnterSuggestionMatches(query, await buildHybridSearchSuggestions(query)).slice(
              0,
              8,
            );
          } catch {
            hybridMatches = [];
          }
          const merged = [];
          const seenNames = new Set();
          for (const item of [...local, ...hybridMatches]) {
            const name = String(item?.name || '').trim();
            if (!name || seenNames.has(name)) continue;
            seenNames.add(name);
            merged.push(item);
          }
          const directPoi = resolveSiteSearchEnterSinglePoi(query, merged);
          if (directPoi && !seenNames.has(String(directPoi.name || '').trim())) {
            merged.unshift(directPoi);
          }
          linkItems = merged;
        }
        const links = [];
        const seen = new Set();
        for (const item of linkItems) {
          const href = siteSearchFallbackLinkHref(item, query);
          if (seen.has(href)) continue;
          seen.add(href);
          links.push({ href, label: item.name || query });
        }
        const searchHref = `/explore?q=${encodeURIComponent(query)}`;
        if (!seen.has(searchHref)) {
          links.push({ href: searchHref, label: `'${query}' 검색 결과` });
        }
        if (!requireChoice) window.alert(AI_FEATURE_LIMIT_MESSAGE);
        if (linkItems.length) {
          return {
            ...makeDisambiguationResult(query, linkItems, { title: `'${query}' 검색 결과` }),
            __aiLimit: true,
            limitMessage: AI_FEATURE_LIMIT_MESSAGE,
            links,
          };
        }
        return {
          __aiLimit: true,
          limitMessage: AI_FEATURE_LIMIT_MESSAGE,
          links,
          query,
        };
      }

      if (!isCorrected) {
        if (requireChoice) {
          try {
            const hybridMatches = pickEnterSuggestionMatches(
              query,
              await buildHybridSearchSuggestions(query),
            ).slice(0, 8);
            if (hybridMatches.length >= 1) {
              return ensureDisambiguation(
                query,
                hybridMatches,
                `'${query}' → 원하는 장소를 선택하세요`,
              );
            }
          } catch {
            // hybrid 실패 시 local·first-pass
          }
          const localChoices = buildLocalSearchSuggestions(query);
          if (localChoices.length >= 1) {
            return ensureDisambiguation(
              query,
              localChoices,
              `'${query}' → 원하는 장소를 선택하세요`,
            );
          }
          try {
            const koreaRetry = await resolveKoreaDestinationFirstPass(query);
            if (koreaRetry) {
              return commitLocation(
                firstPassHitToUiPlace(koreaRetry, query),
                `'${query}' → 원하는 장소를 선택하세요`,
              );
            }
          } catch {
            // TourAPI 실패
          }
          if (skipTypoCorrection) {
            return { __noResults: true, query };
          }
          return attachSearchTypoNoResults(
            { __noResults: true, query },
            requireChoiceEnterNoPlaceHits ? requireChoiceHybridSuggestions : [],
            { searchIntentInvokedThisEnter },
          );
        }
        const wantsAiChat = window.confirm(`정확한 지도 위치를 찾을 수 없습니다.\n대신 AI 가이드에게 '${query}'에 대해 물어보시겠습니까?`);
        if (wantsAiChat) {
          setSelectedLocation(null);
          handleStartChat(query, { text: query, persona: PERSONA_TYPES.GENERAL });
          setDraftInput('');
        }
        return null;
      }
    }
    return null;
  }, [category, processSearchKeywords, setDraftInput, handleLocationSelect, setSelectedLocation, handleStartChat]);

  const handleClearChats = useCallback(async () => {
    const isConfirm = window.confirm("채팅 목록을 모두 비우시겠습니까? (기록은 보존되며 동일 장소 채팅 시 복구됩니다.)");
    if (isConfirm) {
      await supabase.from('saved_trips').update({ is_hidden: true }).eq('category', category);

      setSavedTrips(prev => prev.map(t => {
        if (t.category === category) return { ...t, is_hidden: true };
        return t;
      }));

      setActiveChatId(null);
      setIsChatOpen(false);
    }
  }, [category, setActiveChatId, setIsChatOpen, setSavedTrips]);

  return {
    handleGlobeClick,
    handleLocationSelect,
    handleRelatedPlaceClick,
    handleStartChat,
    handleToggleBookmark,
    handleSmartSearch,
    handleClearChats
  };
}
