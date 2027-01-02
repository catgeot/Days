import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Outlet, useNavigate, useLocation, useNavigationType, matchPath, Link } from 'react-router-dom';

import HomeGlobe from './components/HomeGlobeAdapter';
import HomeUI from './components/HomeUI';
import ChatModal from './components/ChatModal';
import MooniAgentFab from './components/MooniAgentFab';
import SearchDiscoveryModal from './components/SearchDiscoveryModal';
import LogoPanel from './components/LogoPanel';
import {
  consumeSitemapMenuLogoFocus,
  consumeSitemapMenuMooniOpen,
} from './lib/homeSitemapMenuAuthHandoff.js';
import { useHomeLogoPanelHistory } from './hooks/useHomeLogoPanelHistory.js';
import HomePlaceCardSummary from './components/HomePlaceCardSummary';
import HomeDocumentHead from './HomeDocumentHead';
import HomePlaceSummaryDocumentHead from './HomePlaceSummaryDocumentHead.jsx';
import { useLocale } from '../../i18n/LocaleProvider';
import { supabase } from '../../shared/api/supabase';
import { subscribeAuthUser } from '../../shared/Auth/sessionUser.js';
import { trackEvent, trackMooniOpenIfRising } from '../../shared/analytics/trackEvent.js';
import { consumePlaceOnepageSectionModalTracked } from '../../shared/analytics/placeOnepageEvents.js';
import { buildServiceModalOpenEvent } from '../../shared/serviceRegion/serviceRegionSearchModel.js';
import { logSeaExplore } from '../../shared/cloudPreview/seaExploreDebug.js';
import { logCurationHandoff } from '../../shared/cloudPreview/curationHandoffDebug';
import { TRAVEL_SPOTS } from './data/travelSpots';
import { citiesData } from './data/citiesData';

import { useGlobeLogic } from './hooks/useGlobeLogic';
import { useTravelData } from './hooks/useTravelData';
import { useSearchEngine } from './hooks/useSearchEngine';
import { useHomeHandlers } from './hooks/useHomeHandlers';
import { formatUrlName, getPlaceUrlParam, resolvePlaceUrlParamForPath } from './lib/formatUrlName';
import {
  buildPlacePathWithAppLocale,
  resolveExploreUiLocale,
  resolvePlaceCardHref,
} from './lib/placeCardHref.js';
import { cachePlaceLocation, mergeCachedPlaceIfCoordsMatch } from './lib/placeLocationCache';
import { enrichJoseonRoyalTombsPromoPin } from './lib/joseonRoyalTombsPromoCopy.js';
import { resolveJoseonRoyalTombsSearchSlugHydratePin } from './lib/joseonRoyalTombsSearch.js';
import {
  pushRecentVisited,
  pushKeywordVisit,
  resolveSearchResultSelect,
} from './lib/exploreRecentHistory';
import { siteSearchExploreEnterCommit } from './lib/siteSearchOpen.js';
import {
  hydrateLocationFromSavedTrip,
  overlaySessionCuration,
  resolvePlaceTargetFromSlug,
} from './lib/placeRouteHydrate';
import {
  fetchUiPlacePinFromPlaceStatsSlug,
  isHangulPlaceStatsSlug,
  isLatinPlaceStatsSlug,
} from './lib/placeStatsSlugHydrate.js';
import { inferInitialPlaceRouteResolve } from './lib/placeRouteResolvePolicy.js';
import { isHiddenKoreaScenicPlaceSlug } from './lib/koreaScenicSpotVisibility.js';
import { getSystemPrompt, PERSONA_TYPES } from './lib/prompts';
import { persistMooniLastChatId, persistMooniFreshDraftSession, mooniLastChatScopeInput } from './lib/tripChatUtils';
import {
  MOONI_CHAT_RESTORE_EVENT,
  peekMooniChatPlannerReturn,
  peekMooniChatDetailReturn,
  setMooniChatPlannerReturn,
  consumeMooniChatPlannerReturn,
  clearMooniChatPlannerReturn,
  requestMooniChatRestore,
} from '../../shared/lib/mooniChatPlannerReturn.js';
import {
  mooniChatDetailSurfaceMatches,
  mooniChatReturnPathMatches,
} from '../../shared/lib/mooniChatDetailHref.js';
import { enrichLocationWithRentalAirport } from '../../utils/rentalAirportMatch.js';
import {
  mergeCanonicalTravelSpot,
  healPlaceholderCountry,
  isPlaceholderCountry,
  isSameCanonicalPlace,
  resolveTravelSpotFromCoords,
} from '../../utils/travelSpotResolve.js';
import { resolveCoordinatePlaceIdentity } from './lib/coordinatePlaceIdentity.js';
import { getAddressFromCoordinates } from './lib/geocoding';
import { resolveSessionBoundSpot } from '../../utils/resolveDestinationFromChat';
import {
  buildMooniBoundSpotFromLocation,
  buildPlaceChatIntroAppliedPatch,
  ensurePlaceChatIntroForLocation,
  needsPlaceChatIntroHydration,
  resolvePlaceChatIntroLocationAfterCountryHeal,
  shouldEnsurePlaceChatIntroForLocation,
} from './lib/placeChatIntro';
import { isDomesticKoreaLocation } from '../../utils/tourApiMatch.js';
import { fetchDomesticTourOverview } from '../../utils/tourKeywordPick.js';
import { GLOBE_MODE, isTourMode } from './lib/globeMode';
import { FlightCinemaProvider } from './lib/FlightCinemaContext.jsx';
import { pickRandomGlobeCategory } from './lib/globeCategoryFocus';
import { getDefaultFaceSubregionId } from './lib/globeFaceSubregions.js';
import {
  buildHierarchicalSeaBasinRail,
  getSeaBasinById,
  resolveTopOceanForBasin,
  seaBasinToFlyRegion,
  topOceanToFlyRegion,
} from './lib/seaBasinRail.js';
import { syncHomeViewportAfterInput, syncHomeChromeAfterNavigation } from '../../shared/lib/mobileViewport';
import { shouldLockHomeGlobePageZoom } from './lib/homeGlobePageZoomLock';
import { buildHomeGlobeSleepScene, shouldSleepGlobe } from './lib/globeSleep.js';
import { useHomeGlobePageZoomLock } from './hooks/useHomeGlobePageZoomLock';
import {
  clearPlaceReturnTo,
  isLogbookPlaceReturnPath,
  peekPlaceReturnTo,
} from './lib/placeReturnTo';
import { navigatePlaceReturnToBlog } from '../../shared/navigation/logbookBlogReturnNavigate.js';
import { clearExploreReturn, peekExploreReturn } from './lib/exploreReturnSnapshot';
import {
  consumeHomeMonthlyPlaceNavigation,
  markHomeMonthlyPlaceNavigation,
  readHomeMonthlyPlaceNavigationKey,
  peekHomeMonthlyPlaceNavigation,
  placeSearchOpenedMonthlyCard,
  shouldRestoreHomeSummaryAfterPlaceBack,
} from './lib/homeSummaryRestore.js';
import { readPlaceMonthlyPickKey } from './lib/placeMonthlyReason.js';
import {
  claimCurationHomeHandoff,
  clearCurationPendingHomeSession,
  clearCurationGlobeSyncFlush,
  hasValidCurationCoords,
  isCurationHomeHandoffApplyScheduled,
  reclaimCurationHomeHandoff,
  releaseCurationHomeHandoffClaim,
  resolveCurationHomeHandoff,
  scheduleCurationHomeHandoffApply,
  cancelCurationHomeHandoffApply,
} from './lib/curationPlaceBridge';
import { getGlobeApi, subscribeGlobeApi } from './lib/globeApiRegistry.js';
import {
  buildPlacePathWithStrippedServiceModalDeeplink,
  claimPlaceServiceModalDeeplinkEmit,
  clearPlaceServiceModalSummaryRequest,
  hasRawPlaceServiceModalOpenQuery,
  initialDeeplinkStripSignals,
  initialServiceModalSummaryActive,
  parsePlaceServiceModalDeeplink,
  placeServiceModalSummaryShouldEnd,
  preserveServiceModalDeeplinkSearch,
  releasePlaceServiceModalDeeplinkEmit,
  rememberPlaceServiceModalSummary,
  readPlaceServiceModalSummaryRequest,
} from './lib/placeServiceModalDeeplink.js';

const DEFAULT_GLOBE_THEME = 'deep';

function hasValidCoords(loc) {
  return loc && Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lng));
}

/** /place/:slug 복귀 시 지구본 포커스용 — 연관 키워드 점프 후 ref/state race 대비 */
function resolveFocusLocationFromPlacePath(pathname, category, savedTrips = []) {
  let match = matchPath({ path: '/place/:slug' }, pathname);
  if (!match) {
    match = matchPath({ path: '/place/:slug/:tab' }, pathname);
  }
  if (!match?.params?.slug) return null;

  let slug = match.params.slug;
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // ignore malformed percent-encoding in slug
  }

  const target = resolvePlaceTargetFromSlug(slug, { savedTrips, category });
  if (target && hasValidCoords(target)) {
    return enrichJoseonRoyalTombsPromoPin(
      enrichLocationWithRentalAirport(
        healPlaceholderCountry(
          mergeCanonicalTravelSpot({
            ...target,
            id: target.id || `loc-${target.lat}-${target.lng}`,
            type: target.type || 'temp-base',
            category: target.category || category,
          }),
        ),
      ),
    );
  }

  const normalized = slug.toLowerCase();
  if (normalized.startsWith('label-') || normalized.startsWith('loc-') || normalized.startsWith('search-')) {
    const coordsMatch = slug.match(/-(-?\d+\.?\d*)-(-?\d+\.?\d*)$/);
    if (coordsMatch) {
      const parsedLat = parseFloat(coordsMatch[1]);
      const parsedLng = parseFloat(coordsMatch[2]);
      const rawSession = mergeCachedPlaceIfCoordsMatch(slug, parsedLat, parsedLng);
      if (rawSession && hasValidCoords(rawSession)) {
        return enrichJoseonRoyalTombsPromoPin(
          enrichLocationWithRentalAirport(mergeCanonicalTravelSpot(rawSession)),
        );
      }
    }
  }

  return null;
}

function Home() {
  const globeRef = useRef();
  const [user, setUser] = useState(null);

  const navigate = useNavigate();
  const routeLocation = useLocation();
  const navigationType = useNavigationType();
  const { locale } = useLocale();

  useEffect(() => {
    return subscribeAuthUser(setUser);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const syncMobileViewport = () => setIsMobileViewport(mq.matches);
    syncMobileViewport();
    mq.addEventListener('change', syncMobileViewport);
    return () => mq.removeEventListener('change', syncMobileViewport);
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem('gateo_reset_viewport') !== '1') return undefined;
    sessionStorage.removeItem('gateo_reset_viewport');
    syncHomeViewportAfterInput();
  }, []);

  const { scoutedPins, selectedLocation, setSelectedLocation, moveToLocation, addScoutPin, clearScouts } = useGlobeLogic(globeRef, user?.id);
  const { savedTrips, setSavedTrips, activeChatId, setActiveChatId, fetchData, saveNewTrip, updateMessages, updateTripDestination, toggleBookmark, deleteTrip } = useTravelData(user);
  const { relatedPlaces, isTagLoading, processSearchKeywords } = useSearchEngine();

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [mooniChatEntry, setMooniChatEntry] = useState(false);
  const [mooniPlaceContext, setMooniPlaceContext] = useState(null);
  const [mooniRestoreScrollTop, setMooniRestoreScrollTop] = useState(null);
  const [chatDraft, setChatDraft] = useState(null);
  const [isLogoPanelOpen, setIsLogoPanelOpen] = useState(false);
  const [logoPanelOpenFocus, setLogoPanelOpenFocus] = useState(null);

  const setIsPlaceCardOpen = (isOpen) => {
    if (!isOpen) {
      setSelectedLocation(null);
      navigate('/');
    }
  };

  const [initialQuery, setInitialQuery] = useState(null);
  const [draftInput, setDraftInput] = useState('');

  const [category, setCategory] = useState(() => pickRandomGlobeCategory());
  const [categoryFaceEpoch, setCategoryFaceEpoch] = useState(0);
  const [faceRegionsOpen, setFaceRegionsOpen] = useState(false);
  const [selectedFaceRegionId, setSelectedFaceRegionId] = useState(null);
  const [selectedFaceSubregionId, setSelectedFaceSubregionId] = useState(null);
  const [selectedSeaBasinId, setSelectedSeaBasinId] = useState(null);
  const [selectedTopOceanId, setSelectedTopOceanId] = useState(null);

  const selectedFaceSubregionIdRef = useRef(selectedFaceSubregionId);
  selectedFaceSubregionIdRef.current = selectedFaceSubregionId;
  const selectedTopOceanIdRef = useRef(selectedTopOceanId);
  selectedTopOceanIdRef.current = selectedTopOceanId;
  const selectedSeaBasinIdRef = useRef(selectedSeaBasinId);
  selectedSeaBasinIdRef.current = selectedSeaBasinId;
  const pendingSeaBasinFlyRef = useRef(null);
  const seaBasinFlyTimerRef = useRef(null);
  const pendingTopOceanFlyRef = useRef(null);
  const topOceanFlyTimerRef = useRef(null);

  const clearPendingRegionFlies = useCallback(() => {
    pendingSeaBasinFlyRef.current = null;
    pendingTopOceanFlyRef.current = null;
    if (seaBasinFlyTimerRef.current) {
      window.clearTimeout(seaBasinFlyTimerRef.current);
      seaBasinFlyTimerRef.current = null;
    }
    if (topOceanFlyTimerRef.current) {
      window.clearTimeout(topOceanFlyTimerRef.current);
      topOceanFlyTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearPendingRegionFlies();
  }, [clearPendingRegionFlies]);

  const revealRandomGlobeFace = useCallback(() => {
    const next = pickRandomGlobeCategory();
    setCategory(next);
    setCategoryFaceEpoch((epoch) => epoch + 1);
    setFaceRegionsOpen(false);
    setSelectedFaceRegionId(null);
    setSelectedFaceSubregionId(getDefaultFaceSubregionId(next));
    setSelectedSeaBasinId(null);
    setSelectedTopOceanId(null);
    globeRef.current?.clearRegionFocus?.();
  }, []);

  const closeFaceRegions = useCallback(() => {
    clearPendingRegionFlies();
    setFaceRegionsOpen(false);
    setSelectedFaceRegionId(null);
    setSelectedFaceSubregionId(null);
    setSelectedSeaBasinId(null);
    setSelectedTopOceanId(null);
    globeRef.current?.clearRegionFocus?.();
  }, [clearPendingRegionFlies]);

  const [isPinVisible, setIsPinVisible] = useState(true);
  const [globeTheme, setGlobeTheme] = useState(DEFAULT_GLOBE_THEME);
  const [isTickerExpanded, setIsTickerExpanded] = useState(false);
  const [isCardExpanded, setIsCardExpanded] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [globeRotatePaused, setGlobeRotatePaused] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      if (mq.matches) setGlobeRotatePaused(true);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [globeMode, setGlobeMode] = useState(GLOBE_MODE.GLOBE_2D);
  const [isMobileViewport, setIsMobileViewport] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 1023px)').matches;
  });
  const [viewportSize, setViewportSize] = useState(() => {
    if (typeof window === 'undefined') return { width: 1280, height: 800 };
    return { width: window.innerWidth, height: window.innerHeight };
  });
  useEffect(() => {
    const sync = () => {
      const next = { width: window.innerWidth, height: window.innerHeight };
      setViewportSize((prev) => (
        prev.width === next.width && prev.height === next.height ? prev : next
      ));
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  /** 모바일 숙소 패널 펼침 — 스크림·회전 정지·MOONi 숨김 */
  const [isStayStripExpanded, setIsStayStripExpanded] = useState(false);
  const [isPlaceImmersed, setIsPlaceImmersed] = useState(false);
  const [homeChromeEpoch, setHomeChromeEpoch] = useState(0);
  const bumpHomeChromeEpoch = useCallback(() => {
    setHomeChromeEpoch((n) => n + 1);
  }, []);
  const recalibrateHomeChromeAfterNav = useCallback(() => {
    bumpHomeChromeEpoch();
    syncHomeChromeAfterNavigation();
    if (isMobileViewport) {
      globeRef.current?.wakeAfterOverlay?.();
    }
  }, [bumpHomeChromeEpoch, isMobileViewport]);
  const prevChatOpenRef = useRef(false);
  const prevPathnameRef = useRef(routeLocation.pathname);

  useEffect(() => {
    if (prevChatOpenRef.current && !isChatOpen && isMobileViewport) {
      syncHomeViewportAfterInput();
      queueMicrotask(() => {
        globeRef.current?.wakeAfterOverlay?.();
      });
    }
    prevChatOpenRef.current = isChatOpen;
  }, [isChatOpen, isMobileViewport]);

  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    const wasExplore = prevPath.startsWith('/explore');
    const isExplore = routeLocation.pathname.startsWith('/explore');
    if (wasExplore && !isExplore && isMobileViewport) {
      syncHomeViewportAfterInput();
    }
    prevPathnameRef.current = routeLocation.pathname;
  }, [routeLocation.pathname, isMobileViewport]);

  const [isExploreFromPlace, setIsExploreFromPlace] = useState(false);
  const [tourPivoted, setTourPivoted] = useState(false);
  const [flightCinemaActive, setFlightCinemaActive] = useState(false);
  const [flightCinemaLaunchPending, setFlightCinemaLaunchPending] = useState(false);
  const [tourLaunchPending, setTourLaunchPending] = useState(false);
  const [serviceModalSummaryActive, setServiceModalSummaryActive] = useState(
    initialServiceModalSummaryActive,
  );
  const isTourActive = isTourMode(globeMode);
  /** 모바일 투어 UI — TourMobileBar·써머리 숨김 (globeMode 동기화 전 launch pending 포함) */
  const isTourCinema = isMobileViewport && (isTourActive || tourLaunchPending);
  const isPlaceCardSummaryVisible = Boolean(
    selectedLocation &&
      !isTourCinema &&
      !flightCinemaActive &&
      (routeLocation.pathname === '/' ||
        (serviceModalSummaryActive && routeLocation.pathname.startsWith('/place/'))),
  );
  const mobilePlaceScrim = isMobileViewport && isPlaceCardSummaryVisible && !isPlaceImmersed;
  const mobileStayScrimStrong = mobilePlaceScrim && isStayStripExpanded;
  /** 써머리 카드 닫힘·투어 X 탈출 후에도 마지막 방문 핀·지명 강조 유지 */
  const globeActivePinId = selectedLocation?.id ?? scoutedPins[0]?.id ?? null;
  const globeFocusSlug = selectedLocation?.slug ?? scoutedPins[0]?.slug ?? null;

  useEffect(() => {
    if (!isPlaceCardSummaryVisible) {
      setIsStayStripExpanded(false);
      setIsPlaceImmersed(false);
    }
  }, [isPlaceCardSummaryVisible, selectedLocation?.id]);

  useEffect(() => {
    if (!mobileStayScrimStrong) return undefined;
    globeRef.current?.pauseRotation?.();
    return () => {
      globeRef.current?.resumeRotation?.();
    };
  }, [mobileStayScrimStrong]);
  const tourReadyAnchorRef = useRef(null);
  const prevGlobeModeRef = useRef(globeMode);
  const isPlaceRoute = routeLocation.pathname.startsWith('/place/');
  useHomeGlobePageZoomLock(shouldLockHomeGlobePageZoom(routeLocation.pathname));
  const shouldPauseGlobe = useMemo(
    () => shouldSleepGlobe(buildHomeGlobeSleepScene({
      pathname: routeLocation.pathname,
      viewportWidth: viewportSize.width,
      viewportHeight: viewportSize.height,
      flightCinemaActive,
      summaryPlaceCardOpen: isPlaceCardSummaryVisible,
      placeDetailSuppressed: Boolean(serviceModalSummaryActive && isPlaceRoute),
      tourPlaybackActive: isTourActive || tourLaunchPending,
      chatOpen: isChatOpen,
      logoPanelOpen: isLogoPanelOpen,
      serviceSheetOpen: isStayStripExpanded,
    })),
    [
      routeLocation.pathname,
      viewportSize.width,
      viewportSize.height,
      flightCinemaActive,
      isPlaceCardSummaryVisible,
      serviceModalSummaryActive,
      isPlaceRoute,
      isTourActive,
      tourLaunchPending,
      isChatOpen,
      isLogoPanelOpen,
      isStayStripExpanded,
    ],
  );
  const globeWasAsleepRef = useRef(false);
  useEffect(() => {
    const wasAsleep = globeWasAsleepRef.current;
    globeWasAsleepRef.current = shouldPauseGlobe;
    if (wasAsleep && !shouldPauseGlobe) {
      globeRef.current?.wakeAfterOverlay?.();
    }
  }, [shouldPauseGlobe]);

  const {
    handleGlobeClick,
    handleLocationSelect,
    handleRelatedPlaceClick,
    handleStartChat,
    handleToggleBookmark,
    handleSmartSearch
  } = useHomeHandlers({
    globeRef, user, category, isPinVisible, selectedLocation, savedTrips,
    setSelectedLocation, addScoutPin, moveToLocation, processSearchKeywords,
    setIsPlaceCardOpen, setIsCardExpanded, setIsPinVisible, setDraftInput,
    setIsChatOpen, setInitialQuery, setActiveChatId, setChatDraft, setSavedTrips, setMooniChatEntry, setMooniPlaceContext, fetchData,
    toggleBookmark
  });

  const handleClearMooniPlaceBinding = useCallback(() => {
    if (activeChatId) {
      persistMooniLastChatId(activeChatId, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
    }
    setMooniPlaceContext(null);
    setSelectedLocation(null);
    setActiveChatId(null);
    setInitialQuery(null);
    setMooniChatEntry(true);
    setChatDraft({
      destination: 'MOONi',
      lat: 0,
      lng: 0,
      persona: PERSONA_TYPES.GENERAL,
      category,
    });
    if (routeLocation.pathname.startsWith('/place/')) {
      skipHomeSummaryRestoreRef.current = true;
      navigate('/');
    }
  }, [
    activeChatId,
    user?.id,
    mooniPlaceContext,
    category,
    routeLocation.pathname,
    navigate,
    setMooniPlaceContext,
    setSelectedLocation,
    setActiveChatId,
    setInitialQuery,
    setMooniChatEntry,
    setChatDraft,
  ]);

  const handleStartNewMooniChat = useCallback(() => {
    persistMooniFreshDraftSession(user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
    setActiveChatId(null);
    setInitialQuery(null);
    const label = String(mooniPlaceContext?.displayLabel || mooniPlaceContext?.name || '').trim();
    setChatDraft({
      destination: label || 'MOONi',
      lat: Number.isFinite(Number(mooniPlaceContext?.lat)) ? Number(mooniPlaceContext.lat) : 0,
      lng: Number.isFinite(Number(mooniPlaceContext?.lng)) ? Number(mooniPlaceContext.lng) : 0,
      persona: PERSONA_TYPES.GENERAL,
      category,
    });
  }, [
    user?.id,
    mooniPlaceContext,
    category,
    setActiveChatId,
    setInitialQuery,
    setChatDraft,
  ]);

  const handleCategorySelect = useCallback(async (nextCategory) => {
    if (flightCinemaActive) {
      globeRef.current?.closeFlightCinema?.();
    }
    const activeMode = globeRef.current?.getGlobeMode?.() ?? globeMode;
    if (isTourMode(activeMode)) {
      tourReadyAnchorRef.current = null;
      setTourPivoted(false);
      setTourLaunchPending(false);
      await globeRef.current?.endTour?.();
    }

    if (nextCategory === category && faceRegionsOpen) {
      clearPendingRegionFlies();
      setFaceRegionsOpen(false);
      setSelectedFaceRegionId(null);
      setSelectedFaceSubregionId(null);
      setSelectedSeaBasinId(null);
      setSelectedTopOceanId(null);
      globeRef.current?.clearRegionFocus?.();
      globeRef.current?.requestGateoMarkerReveal?.();
      return;
    }

    setCategory(nextCategory);
    setFaceRegionsOpen(true);
    setSelectedFaceRegionId(null);
    setSelectedFaceSubregionId(getDefaultFaceSubregionId(nextCategory));
    setSelectedSeaBasinId(null);
    setSelectedTopOceanId(null);
    globeRef.current?.clearRegionFocus?.();
    setCategoryFaceEpoch((epoch) => epoch + 1);
    window.requestAnimationFrame(() => {
      globeRef.current?.requestGateoMarkerReveal?.();
    });
  }, [category, faceRegionsOpen, clearPendingRegionFlies, flightCinemaActive, globeMode]);

  const handleFaceSubregionSelect = useCallback((subregionId) => {
    const next = subregionId || null;
    if (selectedFaceSubregionIdRef.current === next && !selectedTopOceanIdRef.current) return;
    selectedFaceSubregionIdRef.current = next;
    selectedTopOceanIdRef.current = null;
    setSelectedTopOceanId(null);
    setSelectedFaceSubregionId(next);
    setSelectedFaceRegionId(null);
    setSelectedSeaBasinId(null);
    globeRef.current?.clearRegionFocus?.();
  }, []);

  const seaBasinHierarchy = useMemo(() => {
    if (!selectedTopOceanId) return null;
    return buildHierarchicalSeaBasinRail({
      selectedTopOceanId,
      selectedSeaBasinId,
      category,
      omitTopOceans: true,
    });
  }, [selectedTopOceanId, selectedSeaBasinId, category]);

  const handleRelatedPlaceClickWithCinemaExit = useCallback((placeData, isBridge) => {
    if (flightCinemaActive) {
      globeRef.current?.closeFlightCinema?.();
    }
    handleRelatedPlaceClick(placeData, isBridge);
  }, [flightCinemaActive, handleRelatedPlaceClick]);

  const openMooniFromPlace = useCallback((payload = {}) => {
    const boundSpot = buildMooniBoundSpotFromLocation(selectedLocation);
    if (!boundSpot?.name) return;
    trackMooniOpenIfRising(isChatOpen, true, {
      placement: 'place',
      place_id: String(selectedLocation?.id || selectedLocation?.slug || ''),
      ui_lang: locale,
    });
    handleStartChat('MOONi', {
      ...payload,
      boundSpot,
    });
  }, [handleStartChat, isChatOpen, locale, selectedLocation]);

  const openMooniFromSitemapMenu = useCallback(() => {
    trackMooniOpenIfRising(isChatOpen, true, {
      placement: 'sitemap_menu',
      ui_lang: locale,
    });
    handleStartChat('MOONi', { entry: 'sitemap_menu' });
  }, [handleStartChat, isChatOpen, locale]);

  const openLogoPanelWithFocus = useCallback((focus = null) => {
    setLogoPanelOpenFocus(focus || null);
    setIsLogoPanelOpen(true);
  }, []);

  useEffect(() => {
    if (location.pathname !== '/') return;
    if (!user) return;
    const focus = consumeSitemapMenuLogoFocus();
    if (focus) openLogoPanelWithFocus(focus);
  }, [user, location.pathname, openLogoPanelWithFocus]);

  useEffect(() => {
    if (location.pathname !== '/') return;
    if (!consumeSitemapMenuMooniOpen()) return;
    openMooniFromSitemapMenu();
  }, [location.pathname, openMooniFromSitemapMenu]);

  const closeLogoPanel = useCallback(() => {
    setIsLogoPanelOpen(false);
    setLogoPanelOpenFocus(null);
  }, []);

  useHomeLogoPanelHistory(isLogoPanelOpen, closeLogoPanel);

  useEffect(() => {
    if (!isLogoPanelOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      closeLogoPanel();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [isLogoPanelOpen, closeLogoPanel]);

  const restoreMooniChatFromPlanner = useCallback(() => {
    const bundle = consumeMooniChatPlannerReturn();
    if (!bundle || bundle.activeChatId == null) return;
    if (bundle.mooniPlaceContext) {
      setMooniPlaceContext(bundle.mooniPlaceContext);
    }
    setMooniChatEntry(Boolean(bundle.mooniEntry));
    setChatDraft(null);
    setActiveChatId(bundle.activeChatId);
    setMooniRestoreScrollTop(bundle.scrollTop);
    setIsChatOpen(true);
  }, [setActiveChatId]);

  const restoreMooniChatFromDetail = useCallback(() => {
    const bundle = peekMooniChatDetailReturn();
    if (!bundle || bundle.host === 'bound') return false;
    if (!mooniChatReturnPathMatches(bundle.originPath, routeLocation.pathname, routeLocation.search)) {
      return false;
    }
    consumeMooniChatPlannerReturn();
    if (bundle.mooniPlaceContext) {
      setMooniPlaceContext(bundle.mooniPlaceContext);
    }
    setMooniChatEntry(Boolean(bundle.mooniEntry));
    setChatDraft(null);
    setActiveChatId(bundle.activeChatId === 'draft' ? null : bundle.activeChatId);
    setMooniRestoreScrollTop(bundle.scrollTop);
    setIsChatOpen(true);
    return true;
  }, [routeLocation.pathname, routeLocation.search, setActiveChatId]);

  const handleMooniPlannerHandoff = useCallback(
    ({ plannerPath, activeChatId: chatId, scrollTop, mooniPlaceContext: ctx, mooniEntry }) => {
      const slug = String(
        ctx?.slug || selectedLocation?.slug || getPlaceUrlParam(selectedLocation) || '',
      )
        .trim()
        .toLowerCase();
      if (slug && chatId != null) {
        setMooniChatPlannerReturn({
          slug,
          activeChatId: chatId,
          scrollTop,
          mooniPlaceContext: ctx,
          mooniEntry: Boolean(mooniEntry),
        });
      }
      setIsChatOpen(false);
      navigate(plannerPath);
    },
    [navigate, selectedLocation],
  );

  const handleMooniDetailHandoff = useCallback(
    ({
      detailPath,
      originPath,
      activeChatId: chatId,
      scrollTop,
      mooniPlaceContext: ctx,
      mooniEntry,
    }) => {
      setMooniChatPlannerReturn({
        kind: 'detail',
        host: 'home',
        originPath: originPath || `${routeLocation.pathname}${routeLocation.search || ''}`,
        slug: String(ctx?.slug || selectedLocation?.slug || 'detail'),
        detailPath,
        activeChatId: chatId,
        scrollTop,
        mooniPlaceContext: ctx,
        mooniEntry: Boolean(mooniEntry),
      });
      setIsChatOpen(false);
      navigate(detailPath);
    },
    [navigate, routeLocation.pathname, routeLocation.search, selectedLocation],
  );

  useEffect(() => {
    const onRestore = () => {
      if (restoreMooniChatFromDetail()) return;
      restoreMooniChatFromPlanner();
    };
    window.addEventListener(MOONI_CHAT_RESTORE_EVENT, onRestore);
    return () => window.removeEventListener(MOONI_CHAT_RESTORE_EVENT, onRestore);
  }, [restoreMooniChatFromPlanner, restoreMooniChatFromDetail]);

  useEffect(() => {
    restoreMooniChatFromDetail();
    if (!peekMooniChatDetailReturn()) {
      mooniDetailReturnNavRef.current = false;
    }
  }, [restoreMooniChatFromDetail]);

  const activePlaceSlug = useMemo(() => {
    const fromLoc = String(selectedLocation?.slug || getPlaceUrlParam(selectedLocation) || '')
      .trim()
      .toLowerCase();
    if (fromLoc) return fromLoc;
    const match = matchPath({ path: '/place/:slug/*' }, routeLocation.pathname);
    return String(match?.params?.slug || '').trim().toLowerCase();
  }, [selectedLocation, routeLocation.pathname]);

  useEffect(() => {
    const onPop = () => {
      if (routeLocation.pathname.includes('/planner')) return;
      if (peekMooniChatPlannerReturn(activePlaceSlug)) {
        restoreMooniChatFromPlanner();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [routeLocation.pathname, activePlaceSlug, restoreMooniChatFromPlanner]);

  useEffect(() => {
    const st = routeLocation.state;
    if (!st?.openMooni || !st?.boundSpot?.name) return;
    const boundSpot = st.boundSpot;
    navigate('.', { replace: true, state: {} });
    handleStartChat('MOONi', {
      persona: PERSONA_TYPES.GENERAL,
      boundSpot,
    });
  }, [routeLocation.state, navigate, handleStartChat]);

  /** 무니 인트로 → 장소카드/검색 desc 재사용 */
  const handlePlaceIntroReady = useCallback(({ summary, placeName }) => {
    if (!summary) return;
    setSelectedLocation((prev) => {
      if (!prev?.name) return prev;
      const prevName = String(prev.name).trim();
      const needle = String(placeName || '').trim();
      const needleCore = needle.replace(/^[^\s]+\s+/, ''); // 「일본 …」국가 접두
      if (
        needle &&
        prevName !== needle &&
        prevName !== needleCore &&
        !needle.includes(prevName) &&
        !prevName.includes(needleCore || needle)
      ) {
        return prev;
      }
      if (!needsPlaceChatIntroHydration(prev)) return prev;
      const next = {
        ...prev,
        ...buildPlaceChatIntroAppliedPatch(prev, summary),
      };
      selectedLocationRef.current = next;
      return next;
    });
  }, [setSelectedLocation]);

  const selectedLocationRef = useRef(selectedLocation);
  const lastGlobeFocusRef = useRef(null);
  /** 홈(지구본) 복귀 시 moveToLocation SSOT — navigateToPlace·goHomeFromPlace가 명시 설정 */
  const pendingGlobeHomeFocusRef = useRef(null);
  /** /place X 닫기 등 — 홈 복귀 시 써머리 재오픈 생략(핀 flyTo는 유지) */
  const skipHomeSummaryRestoreRef = useRef(false);
  const mooniDetailReturnNavRef = useRef(false);
  const [pendingServiceModalOpen, setPendingServiceModalOpen] = useState(null);
  const [deeplinkStripSignals, setDeeplinkStripSignals] = useState(initialDeeplinkStripSignals);
  const placeServiceModalDeeplinkConsumedRef = useRef(null);
  const placeServiceModalUiAppliedRef = useRef(null);
  const placeServiceModalDeeplinkNavKeyRef = useRef(null);
  const placeRouteSyncRef = useRef(0);
  const [placeRouteResolve, setPlaceRouteResolve] = useState(null);
  const [placeRouteRetryEpoch, setPlaceRouteRetryEpoch] = useState(0);
  const dismissRotateResumeTimerRef = useRef(null);

  const markPlaceRouteResolve = useCallback((slug, status) => {
    const normalized = String(slug ?? '').trim().toLowerCase();
    setPlaceRouteResolve((prev) => {
      if (prev?.slug && prev.slug !== normalized) return prev;
      return { slug: normalized, status };
    });
  }, []);

  const clearPendingServiceModalOpen = useCallback(() => {
    setPendingServiceModalOpen(null);
  }, []);

  const retryPlaceRouteHydration = useCallback(() => {
    let match = matchPath({ path: '/place/:slug' }, routeLocation.pathname);
    if (!match) {
      match = matchPath({ path: '/place/:slug/:tab' }, routeLocation.pathname);
    }
    if (!match?.params?.slug) return;
    let targetSlug = match.params.slug;
    try {
      targetSlug = decodeURIComponent(targetSlug);
    } catch {
      // ignore malformed percent-encoding in slug
    }
    markPlaceRouteResolve(targetSlug.toLowerCase(), 'pending');
    setPlaceRouteRetryEpoch((n) => n + 1);
  }, [routeLocation.pathname, markPlaceRouteResolve]);

  const clearDismissRotateResumeTimer = useCallback(() => {
    if (dismissRotateResumeTimerRef.current != null) {
      window.clearTimeout(dismissRotateResumeTimerRef.current);
      dismissRotateResumeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearDismissRotateResumeTimer(), [clearDismissRotateResumeTimer]);

  const rememberGlobeFocus = useCallback((loc) => {
    if (!hasValidCoords(loc)) return;
    lastGlobeFocusRef.current = loc;
  }, []);

  useEffect(() => {
    const pathname = routeLocation.pathname;
    if (!pathname.startsWith('/place/')) {
      placeServiceModalDeeplinkConsumedRef.current = null;
      placeServiceModalUiAppliedRef.current = null;
      placeServiceModalDeeplinkNavKeyRef.current = null;
      clearPlaceServiceModalSummaryRequest();
      setServiceModalSummaryActive(false);
      return;
    }

    let match = matchPath({ path: '/place/:slug' }, pathname);
    if (!match) {
      match = matchPath({ path: '/place/:slug/:tab' }, pathname);
    }
    const routeSlug = String(match?.params?.slug || '')
      .trim()
      .toLowerCase();
    if (!routeSlug) return;

    const searchParams = new URLSearchParams(routeLocation.search);
    const deeplink = parsePlaceServiceModalDeeplink(searchParams);
    if (!deeplink.open) {
      placeServiceModalUiAppliedRef.current = null;
      releasePlaceServiceModalDeeplinkEmit();
      const historyIdx = Number.isInteger(window.history.state?.idx)
        ? window.history.state.idx
        : null;
      if (placeServiceModalSummaryShouldEnd(pathname, routeSlug, historyIdx)) {
        clearPlaceServiceModalSummaryRequest();
        setServiceModalSummaryActive(false);
      }
      if (hasRawPlaceServiceModalOpenQuery(routeLocation.search)) {
        const consumeKey = `${routeSlug}|__invalid__|${searchParams.get('from') || ''}`;
        if (placeServiceModalDeeplinkConsumedRef.current !== consumeKey) {
          placeServiceModalDeeplinkConsumedRef.current = consumeKey;
          const strippedPath = buildPlacePathWithStrippedServiceModalDeeplink(routeSlug, {
            tab: match?.params?.tab,
            search: routeLocation.search,
          });
          if (strippedPath) navigate(strippedPath, { replace: true });
        }
      }
      return;
    }

    const resolveSlug = String(placeRouteResolve?.slug ?? '')
      .trim()
      .toLowerCase();
    if (resolveSlug && resolveSlug !== routeSlug) return;

    const routeStatus = placeRouteResolve?.status;
    const slugHydrateOptions = { savedTrips, category, selectedLocation };
    const syncPin = resolvePlaceTargetFromSlug(routeSlug, slugHydrateOptions);

    if (routeStatus === 'pending') {
      const slugForCompare = String(getPlaceUrlParam(selectedLocation) || selectedLocation?.slug || '')
        .trim()
        .toLowerCase();
      const alreadyHydrated =
        selectedLocation &&
        hasValidCoords(selectedLocation) &&
        (slugForCompare === routeSlug || isSameCanonicalPlace(selectedLocation, { slug: routeSlug }));
      if (!alreadyHydrated) return;
    }
    if (routeStatus !== 'found') {
      if (routeStatus === 'missing' || routeStatus === 'error') {
        if (!syncPin || !hasValidCoords(syncPin)) return;
      } else if (!syncPin || !hasValidCoords(syncPin)) {
        return;
      }
    }

    const consumeKey = `${routeSlug}|${deeplink.open}|${deeplink.from || ''}`;
    const navKey = routeLocation.key ?? '';
    const priorSummary = readPlaceServiceModalSummaryRequest();
    if (priorSummary?.slug === routeSlug && priorSummary?.service && priorSummary.service !== deeplink.open) {
      placeServiceModalUiAppliedRef.current = null;
      placeServiceModalDeeplinkNavKeyRef.current = null;
      releasePlaceServiceModalDeeplinkEmit();
    }
    if (
      placeServiceModalUiAppliedRef.current === consumeKey &&
      placeServiceModalDeeplinkNavKeyRef.current === navKey
    ) {
      return;
    }

    let focusTarget =
      selectedLocation && hasValidCoords(selectedLocation) ? selectedLocation : selectedLocationRef.current;
    if (!focusTarget || !hasValidCoords(focusTarget)) {
      focusTarget = syncPin;
    }
    if (!focusTarget || !hasValidCoords(focusTarget)) return;
    const slugKey = String(getPlaceUrlParam(focusTarget) || routeSlug || '')
      .trim()
      .toLowerCase();
    if (slugKey && slugKey !== routeSlug && !isSameCanonicalPlace(focusTarget, { slug: routeSlug })) {
      return;
    }

    placeServiceModalDeeplinkConsumedRef.current = consumeKey;
    placeServiceModalUiAppliedRef.current = consumeKey;
    placeServiceModalDeeplinkNavKeyRef.current = navKey;
    const pendingOpen = {
      service: deeplink.open,
      ref: deeplink.from,
      slug: slugKey || routeSlug,
    };
    const strippedPath = buildPlacePathWithStrippedServiceModalDeeplink(routeSlug, {
      tab: match?.params?.tab,
      search: routeLocation.search,
    });
    const summaryPath = (strippedPath || pathname).split('?')[0];
    rememberPlaceServiceModalSummary(
      routeSlug,
      deeplink.open,
      summaryPath,
      window.history.state?.idx,
      deeplink.from,
    );
    setServiceModalSummaryActive(true);
    setPendingServiceModalOpen(pendingOpen);
    pendingGlobeHomeFocusRef.current = focusTarget;
    rememberGlobeFocus(focusTarget);
    setSelectedLocation(focusTarget);
    setIsCardExpanded(false);
    if (strippedPath) navigate(strippedPath, { replace: true });
    globeRef.current?.wakeAfterOverlay?.();
    if (claimPlaceServiceModalDeeplinkEmit(consumeKey)) {
      const fromOnepage = pendingOpen.ref === 'onepage';
      const fromLocalInfo = pendingOpen.ref === 'local_info';
      const alreadyTracked =
        (fromOnepage || fromLocalInfo) && consumePlaceOnepageSectionModalTracked();
      if (!alreadyTracked) {
        const ga = buildServiceModalOpenEvent({
          service: pendingOpen.service,
          from: fromLocalInfo ? 'local_info' : fromOnepage ? 'section' : 'deeplink',
          ref: pendingOpen.ref,
          slug: pendingOpen.slug,
        });
        trackEvent(ga.name, ga.params);
      }
    }
    setDeeplinkStripSignals((prev) => ({
      ...prev,
      [deeplink.open]: prev[deeplink.open] + 1,
    }));
  }, [
    routeLocation.pathname,
    routeLocation.search,
    routeLocation.key,
    placeRouteResolve?.status,
    placeRouteResolve?.slug,
    selectedLocation,
    savedTrips,
    category,
    navigate,
    rememberGlobeFocus,
    setSelectedLocation,
  ]);

  const curationHandoffClaimRef = useRef(null);
  const curationHandoffSyncDoneRef = useRef(false);
  const routeLocationRef = useRef(routeLocation);
  routeLocationRef.current = routeLocation;
  const handleStartChatRef = useRef(handleStartChat);
  handleStartChatRef.current = handleStartChat;
  const moveToLocationRef = useRef(moveToLocation);
  moveToLocationRef.current = moveToLocation;
  const isMobileViewportRef = useRef(isMobileViewport);
  isMobileViewportRef.current = isMobileViewport;
  const categoryRef = useRef(category);
  categoryRef.current = category;
  const handleLocationSelectRef = useRef(handleLocationSelect);
  handleLocationSelectRef.current = handleLocationSelect;

  useEffect(() => {
    return () => {
      cancelCurationHomeHandoffApply();
      clearCurationGlobeSyncFlush();
      if (curationHandoffClaimRef.current && !curationHandoffSyncDoneRef.current) {
        releaseCurationHomeHandoffClaim(curationHandoffClaimRef.current);
        curationHandoffClaimRef.current = null;
      }
    };
  }, []);

  // 블로그 AI 큐레이션 → 홈 써머리(±무니) 핸드오프
  useEffect(() => {
    const pending = resolveCurationHomeHandoff(routeLocation.state);
    if (!pending?.location || !hasValidCurationCoords(pending.location)) return;

    if (curationHandoffSyncDoneRef.current) {
      logCurationHandoff('home.effect.skip', { reason: 'sync-done' });
      return;
    }

    if (isCurationHomeHandoffApplyScheduled(pending.at)) {
      logCurationHandoff('home.effect.skip', { reason: 'sync-scheduled', at: pending.at });
      return;
    }

    if (!claimCurationHomeHandoff(pending.at)) {
      if (!reclaimCurationHomeHandoff(pending.at)) {
        logCurationHandoff('home.effect.skip', { reason: 'session-claim', at: pending.at });
        return;
      }
      logCurationHandoff('home.effect.reclaim', { at: pending.at });
    }
    curationHandoffClaimRef.current = pending.at;

    logCurationHandoff('home.effect.start', {
      openMooni: pending.openMooni,
      mobile: isMobileViewport,
      source: pending.source,
      at: pending.at,
    });

    const pin = healPlaceholderCountry(
      mergeCanonicalTravelSpot({
        ...pending.location,
        type: pending.location.type || 'temp-base',
        category: pending.location.category || category,
      }),
    );

    pendingGlobeHomeFocusRef.current = pin;
    rememberGlobeFocus(pin);
    selectedLocationRef.current = pin;
    handleLocationSelectRef.current(pin, { deferGlobeFocus: true, refreshRelated: false });
    logCurationHandoff('home.select', { name: pin.name, openMooni: pending.openMooni });

    const boundSpotForMooni = pending.openMooni
      ? buildMooniBoundSpotFromLocation(pin)
      : null;
    logCurationHandoff('home.mooni.bound', {
      requested: pending.openMooni,
      hasBound: Boolean(boundSpotForMooni?.name),
      label: boundSpotForMooni?.name || null,
    });

    const finalizeHandoff = (routeNow) => {
      curationHandoffSyncDoneRef.current = true;
      pendingGlobeHomeFocusRef.current = null;
      clearCurationGlobeSyncFlush();
      if (routeNow.state?.curationHandoff) {
        navigate(`${routeNow.pathname}${routeNow.search}`, {
          replace: true,
          state: { fromSearch: true, fromCuration: true },
        });
      }
      clearCurationPendingHomeSession();
      releaseCurationHomeHandoffClaim(pending.at);
      if (curationHandoffClaimRef.current === pending.at) {
        curationHandoffClaimRef.current = null;
      }
    };

    const openMooniChat = () => {
      if (!boundSpotForMooni?.name) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          logCurationHandoff('home.mooni.open', { label: boundSpotForMooni.name });
          handleStartChatRef.current('MOONi', {
            boundSpot: boundSpotForMooni,
            persona: PERSONA_TYPES.INSPIRER,
          });
        });
      });
    };

    const resolveGlobeApi = () => getGlobeApi() || globeRef.current;
    const syncLoopActiveRef = { current: false };

    const runGlobeSync = (attempt = 0) => {
      const routeNow = routeLocationRef.current;
      if (routeNow.pathname !== '/') {
        logCurationHandoff('home.sync.abort', { reason: 'left-home', at: pending.at, attempt });
        releaseCurationHomeHandoffClaim(pending.at);
        clearCurationGlobeSyncFlush();
        syncLoopActiveRef.current = false;
        return;
      }

      const globe = resolveGlobeApi();
      if (!globe) {
        if (attempt < 60) {
          logCurationHandoff('home.sync.wait', { reason: 'no-globe-ref', attempt });
          window.setTimeout(() => runGlobeSync(attempt + 1), 100);
          return;
        }
        logCurationHandoff('home.sync.fail', { reason: 'no-globe-ref-timeout', attempt });
        syncHomeViewportAfterInput();
        if (pending.openMooni && boundSpotForMooni?.name) {
          window.setTimeout(openMooniChat, 200);
        }
        const lateFlyTo = (api) => {
          if (!hasValidCoords(pin)) return;
          api.wakeAfterOverlay?.();
          moveToLocationRef.current(
            pin.lat,
            pin.lng,
            pin.name,
            pin.category || categoryRef.current,
            { location: pin },
          );
          logCurationHandoff('home.flyTo.late', { name: pin.name });
        };
        const unsub = subscribeGlobeApi((api) => {
          unsub();
          lateFlyTo(api);
        });
        syncLoopActiveRef.current = false;
        finalizeHandoff(routeNow);
        return;
      }

      logCurationHandoff('home.sync.run', { globeReady: true, attempt });
      syncHomeViewportAfterInput();
      bumpHomeChromeEpoch();
      syncHomeChromeAfterNavigation();

      void (async () => {
        const mapReady = await globe.whenGlobeFocusReady?.({ timeoutMs: 3200, intervalMs: 80 });
        logCurationHandoff('home.sync.ready', {
          mapReady: Boolean(mapReady),
          attempt,
        });

        globe.wakeAfterOverlay?.();
        if (hasValidCoords(pin)) {
          moveToLocationRef.current(
            pin.lat,
            pin.lng,
            pin.name,
            pin.category || categoryRef.current,
            { location: pin },
          );
          logCurationHandoff('home.flyTo', { name: pin.name, mapReady: Boolean(mapReady) });
        }

        if (pending.openMooni && boundSpotForMooni?.name) {
          if (mapReady) {
            openMooniChat();
          } else {
            window.setTimeout(openMooniChat, 200);
          }
        } else if (pending.openMooni) {
          logCurationHandoff('home.mooni.skip', { reason: 'no-bound-spot' });
        }

        finalizeHandoff(routeLocationRef.current);
        syncLoopActiveRef.current = false;
      })();
    };

    const startGlobeSyncOnce = () => {
      if (curationHandoffSyncDoneRef.current || syncLoopActiveRef.current) return;
      syncLoopActiveRef.current = true;
      runGlobeSync(0);
    };

    const unsubGlobe = subscribeGlobeApi((api) => {
      if (curationHandoffSyncDoneRef.current) return;
      if (routeLocationRef.current.pathname !== '/') return;
      logCurationHandoff('home.globe.registered', {
        at: pending.at,
        hasWhenReady: Boolean(api?.whenGlobeFocusReady),
      });
      startGlobeSyncOnce();
    });

    if (resolveGlobeApi()) {
      logCurationHandoff('home.globe.present', { at: pending.at });
    }

    const syncDelayMs = 360;
    logCurationHandoff('home.sync.schedule', { delayMs: syncDelayMs });
    const scheduled = scheduleCurationHomeHandoffApply(pending.at, syncDelayMs, () => {
      startGlobeSyncOnce();
    });

    if (!scheduled) {
      logCurationHandoff('home.sync.schedule.skip', { at: pending.at });
    }

    return () => {
      unsubGlobe();
      const syncPending = isCurationHomeHandoffApplyScheduled(pending.at);
      logCurationHandoff('home.effect.cleanup', {
        reason: syncPending ? 'deps-change-sync-pending' : 'deps-change',
        at: pending.at,
      });
      if (!curationHandoffSyncDoneRef.current && !syncPending) {
        releaseCurationHomeHandoffClaim(pending.at);
        if (curationHandoffClaimRef.current === pending.at) {
          curationHandoffClaimRef.current = null;
        }
      }
    };
  }, [
    category,
    rememberGlobeFocus,
    bumpHomeChromeEpoch,
    navigate,
    routeLocation.pathname,
    routeLocation.search,
    routeLocation.state,
  ]);

  useEffect(() => {
    logCurationHandoff('home.ui', {
      isChatOpen,
      mooniChatEntry,
      summary: selectedLocation?.name || null,
      path: routeLocation.pathname,
    });
  }, [isChatOpen, mooniChatEntry, selectedLocation?.name, routeLocation.pathname]);

  useEffect(() => {
    if (!selectedLocation) {
      selectedLocationRef.current = null;
      return;
    }
    if (routeLocation.pathname.startsWith('/place/')) {
      const urlFocus = resolveFocusLocationFromPlacePath(routeLocation.pathname, category, savedTrips);
      if (urlFocus && !isSameCanonicalPlace(selectedLocation, urlFocus)) {
        return;
      }
    }
    selectedLocationRef.current = selectedLocation;
  }, [selectedLocation, routeLocation.pathname, category]);

  /** 연관 키워드 등 — URL 변경 전 selectedLocation을 먼저 맞춰 route-sync race 방지 */
  const navigateToPlace = useCallback((targetPlace, { tab, preserveRoute } = {}) => {
    if (!targetPlace) return;

    const prepared = enrichJoseonRoyalTombsPromoPin(
      enrichLocationWithRentalAirport(
        healPlaceholderCountry(
          mergeCanonicalTravelSpot({
            ...targetPlace,
            id:
              targetPlace.id ||
              (targetPlace.lat != null && targetPlace.lng != null
                ? `city-${targetPlace.lat}-${targetPlace.lng}`
                : undefined),
            type: targetPlace.type || 'temp-base',
            category: targetPlace.category || category,
          }),
        ),
      ),
    );

    const tabSuffix =
      typeof tab === 'string' && tab.trim()
        ? `/${tab.trim().toLowerCase()}`
        : '';

    const livePathForParam = typeof window !== 'undefined' ? window.location.pathname : routeLocation.pathname;
    const pathSlugForParam = livePathForParam.match(/\/place\/([^/?#]+)/)?.[1] || '';
    const param = resolvePlaceUrlParamForPath(prepared, pathSlugForParam);
    if (!param) {
      if (targetPlace.lat != null && targetPlace.lng != null) {
        navigate(`/place/city-${targetPlace.lat}-${targetPlace.lng}${tabSuffix}`);
      }
      return;
    }

    selectedLocationRef.current = prepared;
    pendingGlobeHomeFocusRef.current = prepared;
    rememberGlobeFocus(prepared);
    setSelectedLocation(prepared);
    addScoutPin(prepared);
    moveToLocation(prepared.lat, prepared.lng, prepared.name, prepared.category || category, { location: prepared });
    if (param.startsWith('tour-')) {
      prepared.slug = param;
      prepared.canonical_slug = param;
    }
    if (param.startsWith('search-') || param.startsWith('loc-')) {
      prepared.id = param;
      prepared.slug = param;
      prepared.canonical_slug = param;
      if (prepared.uiPlace == null) prepared.uiPlace = true;
    }
    cachePlaceLocation(prepared);
    const livePath = typeof window !== 'undefined' ? window.location.pathname : routeLocation.pathname;
    const liveSearch = typeof window !== 'undefined' ? window.location.search : routeLocation.search;
    let placeHref = resolvePlaceCardHref({
      param,
      tab,
      preserveRoute: Boolean(preserveRoute),
      pathname: livePath,
      search: liveSearch,
    });
    if (routeLocation.pathname.startsWith('/explore')) {
      const exploreUiLocale = resolveExploreUiLocale(
        routeLocation.pathname,
        liveSearch,
        locale,
      );
      const monthlyKey = readHomeMonthlyPlaceNavigationKey();
      placeHref = buildPlacePathWithAppLocale(placeHref, exploreUiLocale, {
        ...(monthlyKey ? { monthly: monthlyKey } : {}),
      });
      if (typeof window !== 'undefined') {
        window.location.assign(placeHref);
        return;
      }
    }
    if (preserveRoute && `${livePath}${liveSearch}` === placeHref) return;
    navigate(placeHref, preserveRoute ? { replace: true } : undefined);
  }, [
    category,
    navigate,
    addScoutPin,
    moveToLocation,
    rememberGlobeFocus,
    setSelectedLocation,
    routeLocation.pathname,
    routeLocation.search,
    locale,
  ]);

  /** 장소카드 헤더 지구본 — URL SSOT 포커스 고정 후 홈 (연관 키워드 점프 후 stale selectedLocation race 방지) */
  const goHomeFromPlace = useCallback(() => {
    const detailReturn = peekMooniChatDetailReturn();
    if (
      detailReturn &&
      mooniChatDetailSurfaceMatches(
        detailReturn.detailPath,
        routeLocation.pathname,
        routeLocation.search,
      )
    ) {
      clearMooniChatPlannerReturn();
    }
    clearPlaceReturnTo();
    clearExploreReturn();
    const focusLoc = routeLocation.pathname.startsWith('/place/')
      ? resolveFocusLocationFromPlacePath(routeLocation.pathname, category, savedTrips)
      : null;
    const target = focusLoc || lastGlobeFocusRef.current || selectedLocationRef.current;
    if (target && hasValidCoords(target)) {
      pendingGlobeHomeFocusRef.current = target;
      selectedLocationRef.current = target;
      rememberGlobeFocus(target);
      addScoutPin(target);
      setSelectedLocation(target);
    }
    navigate('/');
    recalibrateHomeChromeAfterNav();
  }, [routeLocation.pathname, routeLocation.search, category, navigate, rememberGlobeFocus, addScoutPin, setSelectedLocation, recalibrateHomeChromeAfterNav]);

  const leavePlaceCard = useCallback(() => {
    const detailReturn = peekMooniChatDetailReturn();
    if (
      detailReturn &&
      mooniChatDetailSurfaceMatches(
        detailReturn.detailPath,
        routeLocation.pathname,
        routeLocation.search,
      )
    ) {
      if (mooniDetailReturnNavRef.current) return;
      mooniDetailReturnNavRef.current = true;
      const origin = detailReturn.originPath || '/';
      navigate(origin);
      if (detailReturn.host !== 'bound') {
        requestMooniChatRestore();
      }
      return;
    }
    const returnTo = peekPlaceReturnTo(routeLocation.state);
    if (returnTo) {
      if (isLogbookPlaceReturnPath(returnTo)) {
        navigatePlaceReturnToBlog(navigate, returnTo);
        return;
      }
      clearPlaceReturnTo();
      navigate(returnTo);
      return;
    }
    // 써머리→/place 오탭 후 X: explore 루프 대신 홈으로. 써머리 재오픈은 skipHomeSummaryRestoreRef.
    // 탐색 검색에서 연 카드의 ← 는 leavePlaceCard까지 오지 않고 탐색 스냅샷으로 복귀.
    clearPlaceReturnTo();
    clearExploreReturn();
    skipHomeSummaryRestoreRef.current = true;
    pendingGlobeHomeFocusRef.current = null;
    setIsCardExpanded(false);
    setSelectedLocation(null);
    navigate('/');
    recalibrateHomeChromeAfterNav();
  }, [
    navigate,
    routeLocation.pathname,
    routeLocation.search,
    routeLocation.state,
    setSelectedLocation,
    recalibrateHomeChromeAfterNav,
  ]);

  const createTripOnFirstUserMessage = useCallback(async ({ destination, lat, lng, persona, firstUserText, mooniPromptText }) => {
    const systemPrompt = getSystemPrompt(persona, destination);
    const newTrip = {
      destination,
      lat: lat ?? 0,
      lng: lng ?? 0,
      date: new Date().toLocaleDateString(),
      prompt_summary: systemPrompt,
      messages: [{
        role: 'user',
        text: firstUserText,
        ...(mooniPromptText ? { mooniPromptText } : {}),
      }],
      is_bookmarked: false,
      is_hidden: false,
      persona,
      category: category
    };
    const created = await saveNewTrip(newTrip);
    if (created) {
      setChatDraft(null);
      setActiveChatId(created.id);
      if (mooniChatEntry || destination === 'MOONi') {
        persistMooniLastChatId(created.id, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
      }
    }
    return created;
  }, [category, saveNewTrip, mooniChatEntry, user?.id, mooniPlaceContext]);

  const updateChatDraftDestination = useCallback((patch) => {
    setChatDraft((prev) => (prev ? { ...prev, ...patch } : null));
  }, []);

  useEffect(() => {
    const searchParams = new URLSearchParams(routeLocation.search);
    const searchQuery = searchParams.get('search');

    if (searchQuery) {
      handleSmartSearch(searchQuery);
      navigate(routeLocation.pathname, { replace: true });
    }
  }, [routeLocation.search, routeLocation.pathname, handleSmartSearch, navigate]);

  useEffect(() => {
    cachePlaceLocation(selectedLocation);
  }, [selectedLocation]);

  useEffect(() => {
    let match = matchPath({ path: "/place/:slug" }, routeLocation.pathname);
    if (!match) {
      match = matchPath({ path: "/place/:slug/:tab" }, routeLocation.pathname);
    }

    if (match && match.params.slug) {
      let targetSlug = match.params.slug;
      try {
        targetSlug = decodeURIComponent(targetSlug);
      } catch {
        // ignore malformed percent-encoding in slug
      }

      const normalizedTargetSlug = targetSlug.toLowerCase();

      const initialResolve = inferInitialPlaceRouteResolve(targetSlug, {
        savedTrips,
        category,
        selectedLocation: selectedLocationRef.current,
      });
      setPlaceRouteResolve(initialResolve);

      if (isHiddenKoreaScenicPlaceSlug(normalizedTargetSlug)) {
        navigate('/korea/theme/scenic', { replace: true });
        return;
      }

      let target = resolvePlaceTargetFromSlug(targetSlug, {
        savedTrips,
        category,
        selectedLocation,
      });

      if (!target && (targetSlug.startsWith('city-') || targetSlug.startsWith('loc-') || targetSlug.startsWith('search-') || targetSlug.startsWith('label-'))) {
        const coordsMatch = targetSlug.match(/-(-?\d+\.?\d*)-(-?\d+\.?\d*)$/);
        if (coordsMatch) {
          const parsedLat = parseFloat(coordsMatch[1]);
          const parsedLng = parseFloat(coordsMatch[2]);

          const rawSession = mergeCachedPlaceIfCoordsMatch(targetSlug, parsedLat, parsedLng);
          const fromSession = rawSession
            ? enrichJoseonRoyalTombsPromoPin(
                enrichLocationWithRentalAirport(mergeCanonicalTravelSpot(rawSession)),
              )
            : null;
          if (fromSession) {
            target = fromSession;
          } else {
            const fromJoseonRegistry = resolveJoseonRoyalTombsSearchSlugHydratePin(
              targetSlug,
              parsedLat,
              parsedLng,
            );
            if (fromJoseonRegistry) {
              target = enrichJoseonRoyalTombsPromoPin(
                enrichLocationWithRentalAirport(mergeCanonicalTravelSpot(fromJoseonRegistry)),
              );
            } else {
              const matchedSpot = resolveTravelSpotFromCoords(parsedLat, parsedLng);
              if (matchedSpot && !targetSlug.startsWith('search-')) {
                target = matchedSpot;
              } else {
                const matchedCity = (citiesData || []).find(c =>
                  Math.abs(c.lat - parsedLat) < 0.001 && Math.abs(c.lng - parsedLng) < 0.001
                );
                const registeredPlace = targetSlug.startsWith('search-') ? resolveCoordinatePlaceIdentity(parsedLat, parsedLng) : null;

                target = {
                  id: targetSlug,
                  name: registeredPlace?.name || (matchedCity ? matchedCity.name : (targetSlug.split('-')[0] === 'city' ? "알 수 없는 도시" : "알 수 없는 지역")),
                  name_en: registeredPlace?.name_en || (matchedCity ? matchedCity.name_en : ""),
                  lat: parsedLat,
                  lng: parsedLng,
                  country: registeredPlace?.country || matchedCity?.country || undefined,
                  country_en: registeredPlace?.country_en || matchedCity?.country_en || undefined,
                  tags: matchedCity ? matchedCity.tags : [],
                  desc: registeredPlace?.desc || (matchedCity ? matchedCity.desc : ""),
                  ...(targetSlug.startsWith('search-') ? { uiPlace: true, source: 'mapbox' } : {}),
                };
              }
            }
          }
        }
      }

      const tourContentMatch = normalizedTargetSlug.match(/^tour-(\d{1,32})$/);
      if (!target && tourContentMatch) {
        let cancelled = false;
        markPlaceRouteResolve(normalizedTargetSlug, 'pending');
        (async () => {
          try {
            const { fetchKoreaTourAttractionByIdForPlaceRoute } = await import(
              './lib/koreaTourAttractions.js'
            );
            const { tourAttractionToPoiSuggestion } = await import('./lib/koreaPoiTypeSearch.js');
            const { runPlaceRouteHydrateWithRetry } = await import('./lib/placeRouteAsyncHydrate.js');
            const outcome = await runPlaceRouteHydrateWithRetry(() =>
              fetchKoreaTourAttractionByIdForPlaceRoute(tourContentMatch[1]),
            );
            if (cancelled) return;
            if (outcome.routeStatus === 'missing') {
              markPlaceRouteResolve(normalizedTargetSlug, 'missing');
              return;
            }
            if (outcome.routeStatus === 'error') {
              markPlaceRouteResolve(normalizedTargetSlug, 'error');
              return;
            }
            const row = outcome.payload?.row;
            const pin = row ? tourAttractionToPoiSuggestion(row) : null;
            if (!pin) {
              markPlaceRouteResolve(normalizedTargetSlug, 'missing');
              return;
            }
            if (pin.kind === 'restaurant' || pin.exploreRestaurant) {
              const prepared = {
                ...pin,
                slug: normalizedTargetSlug,
                canonical_slug: normalizedTargetSlug,
                contentId: tourContentMatch[1],
                skipScenicGateway: true,
              };
              cachePlaceLocation(prepared);
              markPlaceRouteResolve(normalizedTargetSlug, 'found');
              // tourContentMatch hydrate (fetchKoreaTourAttractionById) must keep /reviews, /planner, and ?open=tour.
              navigateToPlace(prepared, { preserveRoute: true });
              return;
            }
            if (!Number.isFinite(Number(pin.lat))) {
              markPlaceRouteResolve(normalizedTargetSlug, 'missing');
              return;
            }
            const prepared = enrichJoseonRoyalTombsPromoPin({
              ...pin,
              uiPlace: true,
              slug: normalizedTargetSlug,
              canonical_slug: normalizedTargetSlug,
            });
            cachePlaceLocation(prepared);
            markPlaceRouteResolve(normalizedTargetSlug, 'found');
            navigateToPlace(prepared, { preserveRoute: true });
          } catch {
            if (!cancelled) markPlaceRouteResolve(normalizedTargetSlug, 'error');
          }
        })();
        return () => {
          cancelled = true;
        };
      }

      if (target) {
        const hydratedTarget = { ...target };

        if (!hydratedTarget.name && hydratedTarget.destination) {
          hydratedTarget.name = hydratedTarget.destination;
        }

        if (hydratedTarget.curation_data) {
          hydratedTarget.name = hydratedTarget.name || hydratedTarget.curation_data.location;
          hydratedTarget.name_en = hydratedTarget.name_en || hydratedTarget.curation_data.locationEn || "";

          if (!hydratedTarget.ai_context) {
            hydratedTarget.ai_context = {
              summary: hydratedTarget.curation_data.description || "",
              tags: hydratedTarget.curation_data.searchKeyword ? hydratedTarget.curation_data.searchKeyword.split(" ") : []
            };
          }
        }

        const syncId = ++placeRouteSyncRef.current;

        queueMicrotask(() => {
          if (syncId !== placeRouteSyncRef.current) return;

          const focusTarget = overlaySessionCuration(
            enrichJoseonRoyalTombsPromoPin(
              enrichLocationWithRentalAirport(
                healPlaceholderCountry(
                  mergeCanonicalTravelSpot({
                    ...hydratedTarget,
                    id: hydratedTarget.id || `loc-${hydratedTarget.lat}-${hydratedTarget.lng}`,
                    type: hydratedTarget.type || 'temp-base',
                    category: hydratedTarget.category || category,
                  }),
                ),
              ),
            ),
            { selectedLocation: selectedLocationRef.current },
          );

          const canonicalParam = resolvePlaceUrlParamForPath(focusTarget, normalizedTargetSlug);
          if (
            canonicalParam &&
            canonicalParam.toLowerCase() !== normalizedTargetSlug &&
            (!isHangulPlaceStatsSlug(targetSlug) || !isHangulPlaceStatsSlug(canonicalParam))
          ) {
            const tabSuffix = match.params.tab ? `/${match.params.tab}` : '';
            const deeplinkSearch = preserveServiceModalDeeplinkSearch(routeLocation.search);
            navigate(`/place/${canonicalParam}${tabSuffix}${deeplinkSearch}`, { replace: true });
            return;
          }

          const alreadySynced =
            isSameCanonicalPlace(selectedLocationRef.current, focusTarget) &&
            canonicalParam?.toLowerCase() === normalizedTargetSlug;

          markPlaceRouteResolve(normalizedTargetSlug, 'found');

          if (!alreadySynced) {
            selectedLocationRef.current = focusTarget;
            pendingGlobeHomeFocusRef.current = focusTarget;
            rememberGlobeFocus(focusTarget);
            addScoutPin(focusTarget);
            moveToLocation(focusTarget.lat, focusTarget.lng, focusTarget.name, focusTarget.category);
          } else {
            rememberGlobeFocus(focusTarget);
            selectedLocationRef.current = focusTarget;
            pendingGlobeHomeFocusRef.current = focusTarget;
            setSelectedLocation(focusTarget);
          }

          // SSOT 미등록 uiPlace — URL 복원 시 Explore/빈 국가·좌표-only 표시명을 역지오로 복구
          const needsCountryHeal = isPlaceholderCountry(focusTarget.country);
          const needsNameHeal =
            !focusTarget.name ||
            focusTarget.name === '알 수 없는 지역' ||
            focusTarget.name === '알 수 없는 도시' ||
            focusTarget.name === '좌표 탐색';
          const canHealPlace =
            (needsCountryHeal || needsNameHeal) &&
            Number.isFinite(Number(focusTarget.lat)) &&
            Number.isFinite(Number(focusTarget.lng));
          const healDirectPlace = canHealPlace
            ? getAddressFromCoordinates(focusTarget.lat, focusTarget.lng).then((address) => {
                if (!address) return focusTarget;
                if (syncId !== placeRouteSyncRef.current) return focusTarget;
                const healedCountry =
                  address.country && !isPlaceholderCountry(address.country)
                    ? address.country
                    : null;
                const healedName =
                  address.name_ko || address.city || address.name_en || null;
                if (!healedCountry && !healedName) return focusTarget;
                let healedForIntro = focusTarget;
                setSelectedLocation((prev) => {
                  if (!prev || !isSameCanonicalPlace(prev, focusTarget)) return prev;
                  const countryStillBad =
                    isPlaceholderCountry(prev.country) && isPlaceholderCountry(prev.country_en);
                  const nameStillBad =
                    !prev.name ||
                    prev.name === '알 수 없는 지역' ||
                    prev.name === '알 수 없는 도시' ||
                    prev.name === '좌표 탐색';
                  if (!countryStillBad && !nameStillBad) return prev;
                  const healed = enrichLocationWithRentalAirport(
                    healPlaceholderCountry({
                      ...prev,
                      ...(countryStillBad && healedCountry
                        ? {
                            country: healedCountry,
                            country_en: address.country_en || healedCountry,
                          }
                        : {}),
                      ...(nameStillBad && healedName
                        ? {
                            name: healedName,
                            name_ko: healedName,
                            name_en: address.name_en || prev.name_en || healedName,
                          }
                        : {}),
                    }),
                  );
                  selectedLocationRef.current = healed;
                  addScoutPin(healed);
                  healedForIntro = healed;
                  return healed;
                });
                if (healedCountry || healedName) {
                  healedForIntro = enrichLocationWithRentalAirport(
                    healPlaceholderCountry({
                      ...focusTarget,
                      ...(needsCountryHeal && healedCountry
                        ? {
                            country: healedCountry,
                            country_en: address.country_en || healedCountry,
                          }
                        : {}),
                      ...(needsNameHeal && healedName
                        ? {
                            name: healedName,
                            name_ko: healedName,
                            name_en: address.name_en || focusTarget.name_en || healedName,
                          }
                        : {}),
                    }),
                  );
                }
                return healedForIntro;
              })
            : Promise.resolve(focusTarget);

          // place_chat_intro: 나라 보강 뒤 ensure. 보강 실패 때만 이름 키.
          const startDirectIntroEnsure = (introTarget) => {
            if (syncId !== placeRouteSyncRef.current) return;
            if (!shouldEnsurePlaceChatIntroForLocation(introTarget)) return;
            const pinId = introTarget?.id;
            const pinName = introTarget?.name;
            const overviewPromise = isDomesticKoreaLocation(introTarget)
              ? fetchDomesticTourOverview(pinName)
              : Promise.resolve('');
            const applySummary = (summary) => {
              if (!summary || syncId !== placeRouteSyncRef.current) return;
              setSelectedLocation((prev) => {
                if (!prev) return prev;
                const same =
                  (pinId && prev.id === pinId) ||
                  (pinName && prev.name === pinName) ||
                  isSameCanonicalPlace(prev, introTarget);
                if (!same || !needsPlaceChatIntroHydration(prev)) return prev;
                const next = {
                  ...prev,
                  ...buildPlaceChatIntroAppliedPatch(prev, summary),
                };
                selectedLocationRef.current = next;
                return next;
              });
            };
            ensurePlaceChatIntroForLocation(introTarget, { generateIfMissing: true })
              .then((summary) => {
                if (summary) {
                  applySummary(summary);
                  return;
                }
                return overviewPromise.then(applySummary);
              })
              .catch(() => {});
          };

          if (needsCountryHeal) {
            resolvePlaceChatIntroLocationAfterCountryHeal(focusTarget, () => healDirectPlace)
              .then((introTarget) => startDirectIntroEnsure(introTarget || focusTarget))
              .catch(() => startDirectIntroEnsure(focusTarget));
          } else {
            if (canHealPlace) healDirectPlace.catch(() => {});
            startDirectIntroEnsure(focusTarget);
          }

          setIsCardExpanded(true);
        });
      } else if (isHangulPlaceStatsSlug(targetSlug) || isLatinPlaceStatsSlug(targetSlug)) {
        markPlaceRouteResolve(normalizedTargetSlug, 'pending');
        const hangulSync = ++placeRouteSyncRef.current;
        (async () => {
          try {
            const { fetchUiPlacePinFromPlaceStatsSlugForPlaceRoute } = await import(
              './lib/placeStatsSlugHydrate.js'
            );
            const { runPlaceRouteHydrateWithRetry } = await import('./lib/placeRouteAsyncHydrate.js');
            const outcome = await runPlaceRouteHydrateWithRetry(() =>
              fetchUiPlacePinFromPlaceStatsSlugForPlaceRoute(targetSlug),
            );
            if (hangulSync !== placeRouteSyncRef.current) return;
            if (outcome.routeStatus === 'missing') {
              markPlaceRouteResolve(normalizedTargetSlug, 'missing');
              return;
            }
            if (outcome.routeStatus === 'error') {
              markPlaceRouteResolve(normalizedTargetSlug, 'error');
              return;
            }
            const pin = outcome.payload?.pin;
            if (!pin) {
              markPlaceRouteResolve(normalizedTargetSlug, 'missing');
              return;
            }
            const focusTarget = overlaySessionCuration(
              enrichJoseonRoyalTombsPromoPin(
                enrichLocationWithRentalAirport(
                  healPlaceholderCountry(
                    mergeCanonicalTravelSpot({
                      ...pin,
                      id: pin.id || pin.place_id || `loc-${pin.lat}-${pin.lng}`,
                      type: pin.type || 'temp-base',
                      category: pin.category || category,
                    }),
                  ),
                ),
              ),
              { selectedLocation: selectedLocationRef.current },
            );
            selectedLocationRef.current = focusTarget;
            pendingGlobeHomeFocusRef.current = focusTarget;
            rememberGlobeFocus(focusTarget);
            addScoutPin(focusTarget);
            moveToLocation(focusTarget.lat, focusTarget.lng, focusTarget.name, focusTarget.category);
            setSelectedLocation(focusTarget);
            markPlaceRouteResolve(normalizedTargetSlug, 'found');

            const needsCountryHeal = isPlaceholderCountry(focusTarget.country);
            const needsNameHeal =
              !focusTarget.name ||
              focusTarget.name === '알 수 없는 지역' ||
              focusTarget.name === '알 수 없는 도시' ||
              focusTarget.name === '좌표 탐색';
            const canHealPlace =
              (needsCountryHeal || needsNameHeal) &&
              Number.isFinite(Number(focusTarget.lat)) &&
              Number.isFinite(Number(focusTarget.lng));
            const healStatsPlace = canHealPlace
              ? getAddressFromCoordinates(focusTarget.lat, focusTarget.lng).then((address) => {
                  if (!address) return focusTarget;
                  if (hangulSync !== placeRouteSyncRef.current) return focusTarget;
                  const healedCountry =
                    address.country && !isPlaceholderCountry(address.country)
                      ? address.country
                      : null;
                  const healedName =
                    address.name_ko || address.city || address.name_en || null;
                  if (!healedCountry && !healedName) return focusTarget;
                  let healedForIntro = focusTarget;
                  setSelectedLocation((prev) => {
                    if (!prev || !isSameCanonicalPlace(prev, focusTarget)) return prev;
                    const countryStillBad =
                      isPlaceholderCountry(prev.country) && isPlaceholderCountry(prev.country_en);
                    const nameStillBad =
                      !prev.name ||
                      prev.name === '알 수 없는 지역' ||
                      prev.name === '알 수 없는 도시' ||
                      prev.name === '좌표 탐색';
                    if (!countryStillBad && !nameStillBad) return prev;
                    const healed = enrichLocationWithRentalAirport(
                      healPlaceholderCountry({
                        ...prev,
                        ...(countryStillBad && healedCountry
                          ? {
                              country: healedCountry,
                              country_en: address.country_en || healedCountry,
                            }
                          : {}),
                        ...(nameStillBad && healedName
                          ? {
                              name: healedName,
                              name_ko: healedName,
                              name_en: address.name_en || prev.name_en || healedName,
                            }
                          : {}),
                      }),
                    );
                    selectedLocationRef.current = healed;
                    addScoutPin(healed);
                    healedForIntro = healed;
                    return healed;
                  });
                  if (healedCountry || healedName) {
                    healedForIntro = enrichLocationWithRentalAirport(
                      healPlaceholderCountry({
                        ...focusTarget,
                        ...(needsCountryHeal && healedCountry
                          ? {
                              country: healedCountry,
                              country_en: address.country_en || healedCountry,
                            }
                          : {}),
                        ...(needsNameHeal && healedName
                          ? {
                              name: healedName,
                              name_ko: healedName,
                              name_en: address.name_en || focusTarget.name_en || healedName,
                            }
                          : {}),
                      }),
                    );
                  }
                  return healedForIntro;
                })
              : Promise.resolve(focusTarget);

            const startStatsIntroEnsure = (introTarget) => {
              if (hangulSync !== placeRouteSyncRef.current) return;
              if (!shouldEnsurePlaceChatIntroForLocation(introTarget)) return;
              const pinId = introTarget?.id;
              const pinName = introTarget?.name;
              const overviewPromise = isDomesticKoreaLocation(introTarget)
                ? fetchDomesticTourOverview(pinName)
                : Promise.resolve('');
              const applySummary = (summary) => {
                if (!summary || hangulSync !== placeRouteSyncRef.current) return;
                setSelectedLocation((prev) => {
                  if (!prev) return prev;
                  const same =
                    (pinId && prev.id === pinId) ||
                    (pinName && prev.name === pinName) ||
                    isSameCanonicalPlace(prev, introTarget);
                  if (!same || !needsPlaceChatIntroHydration(prev)) return prev;
                  const next = {
                    ...prev,
                    ...buildPlaceChatIntroAppliedPatch(prev, summary),
                  };
                  selectedLocationRef.current = next;
                  return next;
                });
              };
              ensurePlaceChatIntroForLocation(introTarget, { generateIfMissing: true })
                .then((summary) => {
                  if (summary) {
                    applySummary(summary);
                    return;
                  }
                  return overviewPromise.then(applySummary);
                })
                .catch(() => {});
            };

            if (needsCountryHeal) {
              resolvePlaceChatIntroLocationAfterCountryHeal(focusTarget, () => healStatsPlace)
                .then((introTarget) => startStatsIntroEnsure(introTarget || focusTarget))
                .catch(() => startStatsIntroEnsure(focusTarget));
            } else {
              if (canHealPlace) healStatsPlace.catch(() => {});
              startStatsIntroEnsure(focusTarget);
            }

            setIsCardExpanded(true);
          } catch {
            if (hangulSync === placeRouteSyncRef.current) {
              markPlaceRouteResolve(normalizedTargetSlug, 'error');
            }
          }
        })();
      } else {
        queueMicrotask(() => setIsCardExpanded(true));
      }
    } else {
      placeRouteSyncRef.current += 1;
      setPlaceRouteResolve(null);
      queueMicrotask(() => {
        setIsCardExpanded(false);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- /place/ URL sync: path+savedTrips; add selectedLocation/set/move would loop with microtask hydration
  }, [routeLocation.pathname, savedTrips, placeRouteRetryEpoch]);

  const prevPathRef = useRef(routeLocation.pathname);
  const prevSearchRef = useRef(routeLocation.search);
  /** Survives a canonical /place redirect that strips `?monthly=`. */
  const placeOpenedFromMonthlyCardRef = useRef(false);
  useEffect(() => () => {
    clearExploreReturn();
  }, []);
  useEffect(() => {
    const currentPath = routeLocation.pathname;
    const currentSearch = routeLocation.search;
    const prevPath = prevPathRef.current;
    const prevSearch = prevSearchRef.current;

    queueMicrotask(() => {
      if (currentPath.startsWith('/explore') && prevPath.startsWith('/place/')) {
        setIsExploreFromPlace(true);
      } else if (!currentPath.startsWith('/explore')) {
        setIsExploreFromPlace(false);
      }
    });

    if (currentPath.startsWith('/place/')) {
      const monthKey = readPlaceMonthlyPickKey(currentSearch);
      if (monthKey) {
        placeOpenedFromMonthlyCardRef.current = true;
        markHomeMonthlyPlaceNavigation(monthKey);
      } else if (!peekHomeMonthlyPlaceNavigation()) {
        placeOpenedFromMonthlyCardRef.current = false;
      }
    }
    const openedFromMonthlyCard =
      placeOpenedFromMonthlyCardRef.current
      || placeSearchOpenedMonthlyCard(prevSearch)
      || peekHomeMonthlyPlaceNavigation();

    const monthlyPlaceBackOnExplore =
      currentPath.startsWith('/explore')
      && !routeLocation.state?.fromSearch
      && (
        (prevPath.startsWith('/place/') && openedFromMonthlyCard)
        || (navigationType === 'POP' && peekHomeMonthlyPlaceNavigation())
      );

    if (monthlyPlaceBackOnExplore) {
      consumeHomeMonthlyPlaceNavigation();
      placeOpenedFromMonthlyCardRef.current = false;
      placeRouteSyncRef.current += 1;
      selectedLocationRef.current = null;
      queueMicrotask(() => {
        setSelectedLocation(null);
        setIsCardExpanded(false);
      });
    }

    if (!currentPath.startsWith('/place/')) {
      placeOpenedFromMonthlyCardRef.current = false;
    }

    prevPathRef.current = currentPath;
    prevSearchRef.current = currentSearch;

    if (currentPath === '/' && (prevPath.startsWith('/place/') || prevPath.startsWith('/explore'))) {
      if (prevPath.startsWith('/place/')) {
        recalibrateHomeChromeAfterNav();
      }
      const fromSearch = Boolean(routeLocation.state?.fromSearch);
      const skipSummary = skipHomeSummaryRestoreRef.current;
      skipHomeSummaryRestoreRef.current = false;
      const fromMonthlyCard = prevPath.startsWith('/place/') && openedFromMonthlyCard;
      const restoreSummary = shouldRestoreHomeSummaryAfterPlaceBack({
        fromMonthlyCard,
        fromSearch,
        skipSummary,
      });
      const fromPrevPlacePath =
        !fromSearch && prevPath.startsWith('/place/')
          ? resolveFocusLocationFromPlacePath(prevPath, category, savedTrips)
          : null;
      const focusForHome =
        pendingGlobeHomeFocusRef.current ||
        fromPrevPlacePath ||
        (hasValidCoords(selectedLocationRef.current) && selectedLocationRef.current) ||
        (hasValidCoords(lastGlobeFocusRef.current) && lastGlobeFocusRef.current);
      pendingGlobeHomeFocusRef.current = null;

      queueMicrotask(() => {
        setIsCardExpanded(false);
      });

      if (fromMonthlyCard && !fromSearch) {
        // addScoutPin already selected this place. Leaving that selection
        // mounts the summary on `/` and unmounts the monthly cards.
        consumeHomeMonthlyPlaceNavigation();
        placeRouteSyncRef.current += 1;
        selectedLocationRef.current = null;
        setSelectedLocation(null);
      }

      if (focusForHome) {
        rememberGlobeFocus(focusForHome);
        if (restoreSummary) {
          selectedLocationRef.current = focusForHome;
          setSelectedLocation(focusForHome);
        }
        const { lat, lng, name } = focusForHome;
        const focusCategory = focusForHome.category || category;
        // Explore pause 직후: resize·입력 복구 없이 flyTo가 씹히는 경우(hub·신규 지역) 방지
        window.setTimeout(() => {
          globeRef.current?.wakeAfterOverlay?.();
          moveToLocation(lat, lng, name, focusCategory, { location: focusForHome });
        }, 150);
        return;
      }

      if (!fromSearch) {
        revealRandomGlobeFace();
      }
    }
  }, [routeLocation.pathname, routeLocation.search, routeLocation.state?.fromSearch, navigationType, category, moveToLocation, rememberGlobeFocus, revealRandomGlobeFace, setSelectedLocation, recalibrateHomeChromeAfterNav]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) setIsZenMode(false);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleZenMode = async () => {
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        setIsZenMode(true);
      } catch (err) {
        console.error("Fullscreen API Error:", err);
      }
    } else {
      if (document.exitFullscreen) await document.exitFullscreen();
    }
  };

  const filteredSavedTrips = useMemo(() => savedTrips.filter(t => t.category === category), [savedTrips, category]);
  // Mapbox 지구본은 마커 겹침을 자연스럽게 처리하므로 카테고리와 무관하게 전체 여행지 노출
  // 해역 선택 = 지도 fill·라벨 하이라이트만. 핀은 뷰 기준 전체 유지(플랜 §4.6 하이라이트).
  const globeSpots = useMemo(() => TRAVEL_SPOTS, []);
  const bucketList = useMemo(() => savedTrips.filter(t => t.is_bookmarked), [savedTrips]);

  const globeRenderedTrips = useMemo(() => {
    return savedTrips.filter(t => {
      if (t.lat === 0 && t.lng === 0) return false;
      const isCurrentCategory = t.category === category;
      const isSelectedVIP = selectedLocation && (t.id === selectedLocation.id || t.destination === selectedLocation.name);
      return isCurrentCategory || isSelectedVIP;
    });
  }, [savedTrips, category, selectedLocation]);

  const handleThemeToggle = () => {
    const themes = ['neon', 'bright', 'deep'];
    const nextIndex = (themes.indexOf(globeTheme) + 1) % themes.length;
    setGlobeTheme(themes[nextIndex]);
  };

  useEffect(() => {
    const prev = prevGlobeModeRef.current;
    prevGlobeModeRef.current = globeMode;

    if (globeMode === GLOBE_MODE.GLOBE_2D) {
      tourReadyAnchorRef.current = null;
      setTourPivoted(false);
      return;
    }

    if (globeMode === GLOBE_MODE.TOUR_READY && prev !== GLOBE_MODE.TOUR_READY && selectedLocation) {
      tourReadyAnchorRef.current = selectedLocation;
      setTourPivoted(false);
    }
  }, [globeMode, selectedLocation]);

  useEffect(() => {
    if (globeMode === GLOBE_MODE.TOUR_READY && selectedLocation && !tourReadyAnchorRef.current) {
      tourReadyAnchorRef.current = selectedLocation;
    }
  }, [globeMode, selectedLocation]);

  useEffect(() => {
    if (globeMode !== GLOBE_MODE.TOUR_READY || !selectedLocation || !tourReadyAnchorRef.current) return;
    if (isSameCanonicalPlace(tourReadyAnchorRef.current, selectedLocation)) return;

    setTourPivoted(true);
    globeRef.current?.pivotTourExplore?.(selectedLocation);
  }, [globeMode, selectedLocation]);

  /** 써머리·투어 UI만 닫고 지구본 마지막 방문 핀은 유지 */
  const dismissPlaceSelectionKeepGlobePin = useCallback(() => {
    clearExploreReturn();
    const globeApi = globeRef.current || getGlobeApi();
    // Android Chrome: summary X unmounts on pointerdown, then a ghost click hits Mapbox.
    globeApi?.suppressOverlayClick?.();
    if (selectedLocation) {
      const lat = Number(selectedLocation.lat);
      const lng = Number(selectedLocation.lng);
      const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
      const immersed = isPlaceImmersed || globeRef.current?.isImmersed?.();

      if (immersed && hasCoords) {
        globeRef.current?.exitImmerse?.(lat, lng);
      } else {
        globeRef.current?.clearImmerseState?.();
      }

      addScoutPin(selectedLocation);
      rememberGlobeFocus(selectedLocation);

      if (hasCoords) {
        moveToLocation(lat, lng, selectedLocation.name, selectedLocation.category || category, {
          location: selectedLocation,
          placeCardOffset: false,
        });
      }
    }
    setIsCardExpanded(false);
    setSelectedLocation(null);
    setTourLaunchPending(false);
    tourReadyAnchorRef.current = null;
    setTourPivoted(false);
    if (globeRef.current?.getGlobeMode?.() !== GLOBE_MODE.GLOBE_2D) {
      globeRef.current?.endTour?.();
    }
    globeRef.current?.pauseRotation?.();
    clearDismissRotateResumeTimer();
    dismissRotateResumeTimerRef.current = window.setTimeout(() => {
      dismissRotateResumeTimerRef.current = null;
      globeRef.current?.resumeRotation?.();
    }, 3000);
    recalibrateHomeChromeAfterNav();
  }, [
    addScoutPin,
    category,
    clearDismissRotateResumeTimer,
    isPlaceImmersed,
    moveToLocation,
    rememberGlobeFocus,
    recalibrateHomeChromeAfterNav,
    selectedLocation,
    setSelectedLocation,
  ]);

  /** 나라 칩 포커스 시 써머리만 닫고 국가 단위 fitBounds — PC는 카드와 메뉴 동시 표시 */
  const handleFaceRegionSelect = useCallback((region) => {
    if (!region || !Number.isFinite(region.lat) || !Number.isFinite(region.lng)) return;
    if (flightCinemaActive) {
      globeRef.current?.closeFlightCinema?.();
    }
    if (selectedLocation && routeLocation.pathname === '/') {
      dismissPlaceSelectionKeepGlobePin();
    }
    setSelectedSeaBasinId(null);
    setSelectedTopOceanId(null);
    setSelectedFaceRegionId(region.id);
    globeRef.current?.flyToRegion?.(region);
  }, [
    dismissPlaceSelectionKeepGlobePin,
    flightCinemaActive,
    routeLocation.pathname,
    selectedLocation,
  ]);

  const handleTopOceanSelect = useCallback((ocean) => {
    if (!ocean?.id) return;
    if (selectedTopOceanIdRef.current === ocean.id && !selectedSeaBasinIdRef.current) return;
    const flyRegion = topOceanToFlyRegion(ocean.id);
    if (!flyRegion) return;
    if (flightCinemaActive) {
      globeRef.current?.closeFlightCinema?.();
    }
    if (selectedLocation && routeLocation.pathname === '/') {
      dismissPlaceSelectionKeepGlobePin();
    }
    selectedFaceSubregionIdRef.current = null;
    selectedTopOceanIdRef.current = ocean.id;
    selectedSeaBasinIdRef.current = null;
    setSelectedFaceRegionId(null);
    setSelectedFaceSubregionId(null);
    setSelectedTopOceanId(ocean.id);
    setSelectedSeaBasinId(null);
    const hadPendingSeaBasinFly = Boolean(seaBasinFlyTimerRef.current);
    if (seaBasinFlyTimerRef.current) {
      window.clearTimeout(seaBasinFlyTimerRef.current);
      seaBasinFlyTimerRef.current = null;
    }
    pendingSeaBasinFlyRef.current = null;
    const hadQueuedFly = Boolean(topOceanFlyTimerRef.current);
    const useImmediate = isMobileViewport || hadQueuedFly || hadPendingSeaBasinFly;
    logSeaExplore('ocean.tap', {
      id: ocean.id,
      immediate: useImmediate,
      queued: hadQueuedFly,
      mobile: isMobileViewport,
    });
    if (isMobileViewport && performance.memory) {
      logSeaExplore('mem.mb', Math.round(performance.memory.usedJSHeapSize / 1048576));
    }
    pendingTopOceanFlyRef.current = { ...flyRegion, immediate: useImmediate };
    if (topOceanFlyTimerRef.current) {
      window.clearTimeout(topOceanFlyTimerRef.current);
    }
    const delayMs = isMobileViewport
      ? (hadQueuedFly ? 32 : 72)
      : (hadQueuedFly ? 50 : 160);
    topOceanFlyTimerRef.current = window.setTimeout(() => {
      topOceanFlyTimerRef.current = null;
      const region = pendingTopOceanFlyRef.current;
      pendingTopOceanFlyRef.current = null;
      if (region) {
        logSeaExplore('ocean.fly', { id: ocean.id, immediate: region.immediate });
        globeRef.current?.flyToRegion?.(region);
      }
    }, delayMs);
  }, [
    dismissPlaceSelectionKeepGlobePin,
    flightCinemaActive,
    isMobileViewport,
    routeLocation.pathname,
    selectedLocation,
  ]);

  const handleSeaBasinSelect = useCallback((basin) => {
    if (!basin?.id) return;
    if (selectedSeaBasinIdRef.current === basin.id) return;
    const flyRegion = seaBasinToFlyRegion(basin);
    if (!flyRegion) return;
    if (flightCinemaActive) {
      globeRef.current?.closeFlightCinema?.();
    }
    if (selectedLocation && routeLocation.pathname === '/') {
      dismissPlaceSelectionKeepGlobePin();
    }
    const topOcean = resolveTopOceanForBasin(basin);
    selectedTopOceanIdRef.current = topOcean;
    selectedSeaBasinIdRef.current = basin.id;
    setSelectedFaceRegionId(null);
    setSelectedTopOceanId(topOcean);
    setSelectedSeaBasinId(basin.id);
    const hadPendingOceanFly = Boolean(topOceanFlyTimerRef.current);
    if (topOceanFlyTimerRef.current) {
      window.clearTimeout(topOceanFlyTimerRef.current);
      topOceanFlyTimerRef.current = null;
    }
    pendingTopOceanFlyRef.current = null;
    const hadQueuedFly = Boolean(seaBasinFlyTimerRef.current);
    const useImmediate = isMobileViewport || hadQueuedFly || hadPendingOceanFly;
    logSeaExplore('basin.tap', {
      id: basin.id,
      immediate: useImmediate,
      queued: hadQueuedFly,
      mobile: isMobileViewport,
    });
    if (isMobileViewport && performance.memory) {
      logSeaExplore('mem.mb', Math.round(performance.memory.usedJSHeapSize / 1048576));
    }
    pendingSeaBasinFlyRef.current = { ...flyRegion, immediate: useImmediate };
    if (seaBasinFlyTimerRef.current) {
      window.clearTimeout(seaBasinFlyTimerRef.current);
    }
    const delayMs = isMobileViewport
      ? (hadQueuedFly ? 32 : 72)
      : (hadQueuedFly ? 50 : 160);
    seaBasinFlyTimerRef.current = window.setTimeout(() => {
      seaBasinFlyTimerRef.current = null;
      const region = pendingSeaBasinFlyRef.current;
      pendingSeaBasinFlyRef.current = null;
      if (region) {
        logSeaExplore('basin.fly', { id: basin.id, immediate: region.immediate });
        globeRef.current?.flyToRegion?.(region);
      }
    }, delayMs);
  }, [
    dismissPlaceSelectionKeepGlobePin,
    flightCinemaActive,
    isMobileViewport,
    routeLocation.pathname,
    selectedLocation,
  ]);

  const handleTourBarClose = dismissPlaceSelectionKeepGlobePin;

  const handleGlobeModeChange = useCallback((mode) => {
    setGlobeMode(mode);
    if (!isTourMode(mode) || mode === GLOBE_MODE.TOUR_READY) {
      setTourLaunchPending(false);
    }
  }, []);

  /** 모바일 — Mapbox 엔진·index globeMode 불일치 시 TourMobileBar Skip 고착 방지 */
  useEffect(() => {
    if (!isMobileViewport || !isTourActive) return undefined;

    const syncEngineMode = () => {
      const engineMode = globeRef.current?.getGlobeMode?.();
      if (!engineMode || engineMode === globeMode) return;
      setGlobeMode(engineMode);
      if (engineMode === GLOBE_MODE.TOUR_READY || engineMode === GLOBE_MODE.GLOBE_2D) {
        setTourLaunchPending(false);
      }
    };

    syncEngineMode();
    const timer = window.setInterval(syncEngineMode, 400);
    return () => window.clearInterval(timer);
  }, [globeMode, isMobileViewport, isTourActive]);

  const beginGlobeTour = useCallback(async (location) => {
    if (!location) return;
    if (isMobileViewport) {
      setTourLaunchPending(true);
    }
    globeRef.current?.clearImmerseState?.();
    globeRef.current?.closeFlightCinema?.();
    globeRef.current?.pauseRotation?.();
    const ok = await globeRef.current?.startTour?.(location);
    const mode = globeRef.current?.getGlobeMode?.() ?? GLOBE_MODE.GLOBE_2D;
    if (isTourMode(mode)) {
      setGlobeMode(mode);
      return;
    }
    setTourLaunchPending(false);
    if (!ok && import.meta.env.DEV) {
      console.warn('[beginGlobeTour] startTour returned false');
    }
  }, [isMobileViewport]);

  const handleTourBarStartTour = useCallback(() => {
    if (!selectedLocation) return;
    void beginGlobeTour(selectedLocation);
  }, [beginGlobeTour, selectedLocation]);

  const endTourForFlightCinema = useCallback(async () => {
    await globeRef.current?.endTour?.();
  }, []);

  return (
    <FlightCinemaProvider
      globeRef={globeRef}
      isTourActive={isTourActive}
      endTourForCinema={endTourForFlightCinema}
      onActiveChange={setFlightCinemaActive}
      onPendingChange={setFlightCinemaLaunchPending}
    >
    <div className="relative w-full h-screen bg-black text-white overflow-hidden font-sans">
      <HomeDocumentHead />
      {isPlaceCardSummaryVisible && serviceModalSummaryActive && selectedLocation ? (
        <HomePlaceSummaryDocumentHead location={selectedLocation} />
      ) : null}
      <div className="gateo-home-globe-shell w-full h-full" data-testid="home-globe-shell">
        <HomeGlobe
          ref={globeRef}
          onGlobeClick={handleGlobeClick}
          onMarkerClick={handleLocationSelect}
          isChatOpen={isChatOpen}
          savedTrips={isPinVisible ? globeRenderedTrips : []}
          tempPinsData={isPinVisible ? scoutedPins : []}
          travelSpots={isPinVisible ? globeSpots : []}
          allTravelSpots={isPinVisible ? globeSpots : []}
          activePinId={globeActivePinId}
          pauseRender={shouldPauseGlobe}
          isFlightCinemaActive={flightCinemaActive}
          isFlightCinemaLaunchPending={flightCinemaLaunchPending}
          globeTheme={globeTheme}
          isZenMode={isZenMode}
          isPinVisible={isPinVisible}
          autoRotatePaused={globeRotatePaused}
          onGlobeModeChange={handleGlobeModeChange}
          hideTourControls={isTourCinema}
          hideMapChromeToolbar={isPlaceRoute || isPlaceCardSummaryVisible}
          highlightCategory={category}
          categoryFaceEpoch={categoryFaceEpoch}
          focusSlug={globeFocusSlug}
          placeCardOpen={isPlaceCardSummaryVisible}
          onReturnToSpace={closeFaceRegions}
        />
      </div>

      <div className={`relative z-10 transition-opacity duration-1000 ${isZenMode ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        <HomeUI
          homeChromeEpoch={homeChromeEpoch}
          onSearch={handleSmartSearch} onTickerClick={handleSmartSearch}
          onRelatedPlaceClick={handleRelatedPlaceClickWithCinemaExit}
          externalInput={draftInput}
          savedTrips={filteredSavedTrips}
          onTripClick={handleLocationSelect} onTripDelete={deleteTrip}
          onOpenChat={(p) => {
            if (selectedLocation?.name) {
              openMooniFromPlace(p);
              return;
            }
            handleStartChat('MOONi', p);
          }}
          onLogoClick={() => openLogoPanelWithFocus(null)}
          onOpenLogoPanelFocus={openLogoPanelWithFocus}
          onOpenMooniFromMenu={openMooniFromSitemapMenu}
          relatedPlaces={relatedPlaces} isTagLoading={isTagLoading}
          selectedCategory={category} onCategorySelect={handleCategorySelect}
          faceRegionsOpen={faceRegionsOpen}
          onFaceRegionsDismiss={closeFaceRegions}
          selectedFaceRegionId={selectedFaceRegionId}
          onFaceRegionSelect={handleFaceRegionSelect}
          selectedFaceSubregionId={selectedFaceSubregionId}
          onFaceSubregionSelect={handleFaceSubregionSelect}
          selectedTopOceanId={selectedTopOceanId}
          onTopOceanSelect={handleTopOceanSelect}
          seaBasinHierarchy={seaBasinHierarchy}
          selectedSeaBasinId={selectedSeaBasinId}
          onSeaBasinSelect={handleSeaBasinSelect}
          isTickerExpanded={isTickerExpanded} setIsTickerExpanded={setIsTickerExpanded}
          isPinVisible={isPinVisible} onTogglePinVisibility={() => setIsPinVisible(prev => !prev)}
          globeTheme={globeTheme} onThemeToggle={handleThemeToggle}
          isZenMode={isZenMode} onToggleZenMode={toggleZenMode}
          isTourCinema={isTourCinema}
          isFlightCinema={flightCinemaActive}
          isPlaceCardVisible={isPlaceCardSummaryVisible || isPlaceRoute}
          tourLocation={selectedLocation}
          tourPivoted={tourPivoted}
          globeMode={globeMode}
          onTourSkip={() => globeRef.current?.skipTour?.()}
          onTourEnd={() => globeRef.current?.endTour?.()}
          onTourBarClose={handleTourBarClose}
          onTourBarStartTour={handleTourBarStartTour}
          user={user} onLogout={() => supabase.auth.signOut()}
          onClearScouts={() => {
              if(window.confirm("임시 핀을 모두 삭제하시겠습니까?")) {
                  clearScouts(); setDraftInput(''); setSelectedLocation(null);
              }
          }}
        />

        <LogoPanel
          isOpen={isLogoPanelOpen}
          onClose={closeLogoPanel}
          openFocus={logoPanelOpenFocus}
          user={user}
          bucketList={bucketList}
          onLogout={() => supabase.auth.signOut()}
          onToggleBookmark={toggleBookmark}
          onTripSelect={(trip) => {
            setIsLogoPanelOpen(false);
            const hydrated = hydrateLocationFromSavedTrip(trip, category);
            if (!hydrated) return;
            // 확장 /place 가 아니라 홈 써머리 장소카드(숙소·투어·항공 등)
            if (routeLocation.pathname !== '/') {
              pendingGlobeHomeFocusRef.current = hydrated;
              selectedLocationRef.current = hydrated;
              rememberGlobeFocus(hydrated);
              navigate('/');
            }
            handleLocationSelect(hydrated);
          }}
        />

        {mobilePlaceScrim ? (
          <div
            aria-hidden="true"
            className={`fixed inset-0 z-[55] transition-colors duration-300 ${
              mobileStayScrimStrong ? 'bg-black/55' : 'bg-black/30'
            }`}
          />
        ) : null}

        {isPlaceCardSummaryVisible && (
          <HomePlaceCardSummary
            key={`summary-${homeChromeEpoch}-${selectedLocation.id ?? selectedLocation.slug ?? selectedLocation.name}`}
            globeRef={globeRef}
            location={selectedLocation}
            pendingServiceModalOpen={pendingServiceModalOpen}
            onPendingServiceModalOpenConsumed={clearPendingServiceModalOpen}
            deeplinkTourOpenSignal={deeplinkStripSignals.tour}
            deeplinkStayOpenSignal={deeplinkStripSignals.stay}
            isBookmarked={savedTrips.some(t => t.destination === selectedLocation.name && t.is_bookmarked)}
            onClose={() => {
              if (serviceModalSummaryActive) {
                clearPlaceServiceModalSummaryRequest();
                setServiceModalSummaryActive(false);
                return;
              }
              dismissPlaceSelectionKeepGlobePin();
            }}
            onExpand={() => {
              const fromSummary = serviceModalSummaryActive;
              if (fromSummary) {
                clearPlaceServiceModalSummaryRequest();
                setServiceModalSummaryActive(false);
              }
              const param = getPlaceUrlParam(selectedLocation);
              if (!param) return;
              setIsCardExpanded(true);
              if (fromSummary) return;
              const fromExplore = Boolean(peekExploreReturn()?.path);
              navigate(`/place/${param}`, fromExplore ? { replace: true } : undefined);
            }}
            onChat={openMooniFromPlace}
            onToggleBookmark={handleToggleBookmark}
            onStartTour={(location) => {
              void beginGlobeTour(location);
            }}
            onStayExpandedChange={setIsStayStripExpanded}
            onImmersedChange={setIsPlaceImmersed}
          />
        )}

        <div className={flightCinemaActive ? 'invisible pointer-events-none' : undefined}>
        <Outlet context={{
          location: selectedLocation,
          serviceModalSummaryActive,
          placeRouteResolve,
          onRetryPlaceRoute: retryPlaceRouteHydration,
          isBookmarked: selectedLocation ? savedTrips.some(t => t.destination === selectedLocation.name && t.is_bookmarked) : false,
          isMooniChatOpen: isChatOpen,
          onClose: leavePlaceCard,
          onOpenMooni: openMooniFromPlace,
          onNavigateToPlace: navigateToPlace,
          onGoHome: goHomeFromPlace,
          onToggleBookmark: handleToggleBookmark,
          onTicket: () => {
            navigate('/explore');
          },
          isTickerExpanded,
          initialExpanded: true,
          onExpandChange: setIsCardExpanded
        }} />
        </div>

        {!isPlaceRoute && !flightCinemaActive && (
          <MooniAgentFab
            isChatOpen={isChatOpen}
            isZenMode={isZenMode}
            isTourActive={isTourActive}
            hideForStayPanel={mobileStayScrimStrong}
            onOpenChat={(payload) => {
              if (selectedLocation?.name) {
                openMooniFromPlace(payload);
                return;
              }
              trackMooniOpenIfRising(isChatOpen, true, {
                placement: 'home',
                ui_lang: locale,
              });
              handleStartChat('MOONi', payload);
            }}
          />
        )}

        <ChatModal
          isOpen={isChatOpen}
          overlaySuppressed={flightCinemaActive}
          mooniEntry={mooniChatEntry}
          mooniPlaceContext={mooniPlaceContext}
          onPlannerHandoff={handleMooniPlannerHandoff}
          onDetailHandoff={handleMooniDetailHandoff}
          restoreScrollTop={mooniRestoreScrollTop}
          onScrollRestoreConsumed={() => setMooniRestoreScrollTop(null)}
          onPlaceIntroReady={handlePlaceIntroReady}
          onClose={() => {
            if (activeChatId && mooniChatEntry) {
              persistMooniLastChatId(activeChatId, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
            }
            setIsChatOpen(false);
            setChatDraft(null);
            setActiveChatId(null);
            setInitialQuery(null);
            setMooniPlaceContext(null);
            if (routeLocation.pathname.startsWith('/place/') && !selectedLocation) {
              skipHomeSummaryRestoreRef.current = true;
              navigate('/');
              recalibrateHomeChromeAfterNav();
            }
            globeRef.current?.resumeRotation();
            // 오버레이·viewport sync 직후 몰입 flyTo가 먹히도록 Mapbox 입력/리사이즈 복구
            queueMicrotask(() => {
              globeRef.current?.wakeAfterOverlay?.();
            });
          }}
          initialQuery={initialQuery}
          chatHistory={savedTrips}
          chatDraft={chatDraft}
          onCreateTripOnFirstUserMessage={createTripOnFirstUserMessage}
          onUpdateChat={updateMessages}
          onUpdateTripDestination={updateTripDestination}
          onUpdateChatDraft={updateChatDraftDestination}
          onToggleBookmark={toggleBookmark}
          activeChatId={activeChatId}
          onSwitchChat={(id) => {
            setChatDraft(null);
            setActiveChatId(id);
            const trip = savedTrips.find((t) => String(t.id) === String(id));
            const spot = trip
              ? resolveSessionBoundSpot(trip.destination, trip.messages || [])
              : null;
            if (spot) {
              setMooniPlaceContext(buildMooniBoundSpotFromLocation(spot));
            } else if (
              trip?.destination &&
              String(trip.destination).trim() !== 'MOONi'
            ) {
              setMooniPlaceContext({
                slug: null,
                name: String(trip.destination).trim(),
                displayLabel: String(trip.destination).trim(),
                country: trip.curation_data?.country ?? null,
                lat: trip.lat ?? null,
                lng: trip.lng ?? null,
              });
            } else {
              setMooniPlaceContext(null);
            }
          }}
          onDeleteChat={deleteTrip}
          onClearPlaceBinding={handleClearMooniPlaceBinding}
          onStartNewChat={handleStartNewMooniChat}
        />

        <SearchDiscoveryModal
          isOpen={routeLocation.pathname.startsWith('/explore')}
          isFromPlaceCard={isExploreFromPlace}
          onClose={() => navigate('/')}
          onAskMooni={(askQuery) => {
            const q = String(askQuery || '').trim();
            if (!q) return;
            handleStartChat('MOONi', {
              text: `${q} 여행지 추천해줘`,
              persona: PERSONA_TYPES.INSPIRER,
              freshSession: true,
            });
            navigate('/');
          }}
          onSelect={(spot) => {
            const decision = resolveSearchResultSelect(spot);
            if (!decision) return;
            if (decision.type === 'external') {
              const href = String(decision.href || '').trim();
              if (href) window.open(href, '_blank', 'noopener,noreferrer');
              return;
            }
            if (decision.type === 'place') {
              navigateToPlace(decision.spot);
              return;
            }
            const pin = decision.spot;
            // Explore→홈 race: path effect가 selectedLocation 반영 전에 돌 수 있어 동기 SSOT
            pendingGlobeHomeFocusRef.current = pin;
            rememberGlobeFocus(pin);
            selectedLocationRef.current = pin;
            handleLocationSelect(pin, { deferGlobeFocus: true });
            navigate('/', { state: { fromSearch: true } });
          }}
          onSearch={async (query) => {
            const selectedFromSearch = await handleSmartSearch(query, { requireChoice: true });

            // 선택 카드 유지 (홈으로 나가지 않음)
            if (selectedFromSearch?.__disambiguation === true) {
              return selectedFromSearch;
            }

            if (selectedFromSearch?.kind === 'festival' && selectedFromSearch?.festivalContentId) {
              return selectedFromSearch;
            }

            // 결과 없을 때 Explore를 닫고 홈만 열지 않음 (반딧불 isConcept null 회귀 방지)
            if (!selectedFromSearch?.name) return selectedFromSearch;

            try {
              pushRecentVisited(selectedFromSearch);
              pushKeywordVisit(query, selectedFromSearch);
            } catch {
              // Ignore localStorage errors in private mode, etc.
            }

            const enterCommit = siteSearchExploreEnterCommit(selectedFromSearch);
            const pinForHome = enterCommit.pin ?? selectedFromSearch;
            if (enterCommit.mode === 'place') {
              navigateToPlace(enterCommit.pin);
              return enterCommit.pin;
            }
            if (hasValidCoords(pinForHome)) {
              pendingGlobeHomeFocusRef.current = pinForHome;
              rememberGlobeFocus(pinForHome);
              selectedLocationRef.current = pinForHome;
              if (enterCommit.mode === 'home') {
                handleLocationSelect(pinForHome, { deferGlobeFocus: true });
              }
            }
            navigate('/', { state: { fromSearch: true } });
            return pinForHome;
          }}
        />
      </div>

      {/* SEO를 위한 숨겨진 내부 링크 */}
      <div style={{ display: 'none' }} aria-hidden="true">
        {/* 여행지 링크 */}
        {TRAVEL_SPOTS.map((spot, index) => (
          <Link key={`${spot.slug || spot.id}-${index}`} to={`/place/${getPlaceUrlParam(spot)}`}>
            {spot.name}
          </Link>
        ))}

        {/* Explore 링크 */}
        <Link to="/explore">여행지 탐색</Link>
        <Link to="/explore/paradise">낙원</Link>
        <Link to="/explore/island">섬여행</Link>
        <Link to="/explore/nature">자연</Link>
        <Link to="/explore/urban">도시</Link>
        <Link to="/explore/culture">문화</Link>
        <Link to="/explore/adventure">모험</Link>
        <Link to="/explore/asia">아시아</Link>
        <Link to="/explore/europe">유럽</Link>
        <Link to="/explore/americas">아메리카</Link>
        <Link to="/explore/oceania">오세아니아</Link>
        <Link to="/explore/africa">아프리카</Link>
        <Link to="/explore/middle-east">중동</Link>

        {/* 국내 축제·명승 투톱 */}
        <Link to="/korea">한국의 축제</Link>
        <Link to="/world-events">세계의 행사</Link>
        <Link to="/korea/theme/scenic">한국의 명승</Link>
      </div>
    </div>
    </FlightCinemaProvider>
  );
}
export default Home;
