import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PlaceChatPanel from '../panels/PlaceChatPanel';
import PlaceMediaPanel from '../panels/PlaceMediaPanel';
import { useWikiData } from '../hooks/useWikiData';
import { usePlannerData } from '../hooks/usePlannerData';
import { useYouTubeSearch } from '../../../pages/Home/hooks/useYouTubeSearch';
import { getMatchedPackage } from '../../../utils/tripLinkMatcher';
import { TRIPLINK_PACKAGES_ENABLED } from '../../../pages/Home/data/tripLinkPackages';
import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName';
import { resetIosZoomAfterInput } from '../../../shared/lib/mobileViewport';
import TripLinkModal from '../modals/TripLinkModal';
import { getLocalizedCountryName, getLocalizedPlaceName } from '../common/locationDisplay';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve.js';
import {
  getLocalizedPlaceDesc,
  getLocalizedPlaceKeywords,
  isPlaceDescKoreanOnly,
} from '../../../pages/Home/lib/placeSeoText.js';
import { useLocale } from '../../../i18n/LocaleProvider';
import { decodeHtmlEntities } from '../../../utils/decodeHtmlEntities';
import { placePathSuffixForMediaMode, expandedMediaModesIncludingWorldEvents, mediaModeFromPathname } from '../common/placeMediaTabRoutes';
import {
  isGateoFloatingToolbarEnabled,
  isGateoPlaceWorldEventsTabEnabled,
} from '../../../shared/gateoFeatureFlags';
import PlaceFloatingToolbar from '../common/PlaceFloatingToolbar';
import { usePlaceOnepageLayout } from '../common/placeOnepageLayout';
import { isPlacePlannerEligible } from '../../../shared/place/placePlannerEligibility.js';
import { usePlaceTabView } from '../../../shared/analytics/placeTabView.js';

const PlaceCardExpanded = React.memo(({ location, isBookmarked, onClose, onOpenMooni, onNavigateToPlace, onGoHome, isMooniChatOpen = false, galleryData, onToggleBookmark, initialTab = 'GALLERY' }) => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { t } = useTranslation();
  const { locale } = useLocale();
  const displayName = getLocalizedPlaceName(location, locale) || location.name;

  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showUI, setShowUI] = useState(true);
  const [tripLinkModalPkg, setTripLinkModalPkg] = useState(null);

  // 상위(PlaceCard)에서 전달받은 initialTab을 상태로 관리
  const [mediaMode, setMediaModeState] = useState(initialTab);

  // 탭 변경 시 URL 업데이트 — SSOT slug 기준 · push로 히스토리 쌓아 ← 복귀 가능
  const setMediaMode = useCallback((newMode) => {
      const slug = getPlaceUrlParam(location);
      const tabPath = placePathSuffixForMediaMode(newMode);
      const nextPath = `/place/${slug}${tabPath}`;
      if (window.location.pathname !== nextPath) {
          navigate(nextPath);
      }
      setMediaModeState(newMode);
  }, [navigate, location]);

  const worldEventsTabFlagOn = isGateoPlaceWorldEventsTabEnabled();

  useLayoutEffect(() => {
      // Back can update the address bar before React Router's match. Prefer the real path.
      const fromWindow = mediaModeFromPathname(window.location.pathname);
      let tab = fromWindow && fromWindow !== initialTab ? fromWindow : initialTab;
      if (tab === 'PLANNER' && !isPlacePlannerEligible(location)) {
        tab = 'GALLERY';
      }
      if (expandedMediaModesIncludingWorldEvents(worldEventsTabFlagOn).includes(tab)) {
          setMediaModeState(tab);
      }
      if (tab !== initialTab && initialTab === 'PLANNER') {
        const slug = getPlaceUrlParam(location);
        navigate(`/place/${slug}`, { replace: true });
      }
  }, [initialTab, worldEventsTabFlagOn, location, navigate]);

  useLayoutEffect(() => {
      const syncFromPop = () => {
          const mode = mediaModeFromPathname(window.location.pathname);
          if (!mode) return;
          setMediaModeState(mode);
      };
      window.addEventListener('popstate', syncFromPop);
      return () => window.removeEventListener('popstate', syncFromPop);
  }, []);

  useLayoutEffect(() => {
    if (!worldEventsTabFlagOn) return;
    const path = routeLocation.pathname || '';
    if (path.endsWith('/events')) {
      setMediaModeState('WORLD_EVENTS');
    }
  }, [worldEventsTabFlagOn, routeLocation.pathname]);

  const [selectedVideoId, setSelectedVideoId] = useState(null);

  const [isAiMode, setIsAiMode] = useState(false);

  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const prevMediaModeRef = useRef(mediaMode);

  const handleClose = useCallback(() => {
    resetIosZoomAfterInput();
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (prevMediaModeRef.current === 'PLANNER' && mediaMode !== 'PLANNER') {
      resetIosZoomAfterInput();
    }
    prevMediaModeRef.current = mediaMode;
  }, [mediaMode]);

  const {
    videos: spotVideos,
    isLoading: isVideoLoading,
    error: videoFetchError,
    isEmpty: isVideoEmptyResult,
    retry: retryVideoFetch,
    retryUnplayable: retryUnplayableVideos,
    loadMore: loadMoreVideos,
    canLoadMore: canLoadMoreVideos,
    isLoadingMore: isLoadingMoreVideos,
    loadMoreError: loadMoreVideoError,
    loadMoreLimitCode: loadMoreVideoLimitCode,
    fetchLimitCode: videoFetchLimitCode,
    externalYouTubeUrl,
    placeYouTubeUrl,
    suppressVideoRetry,
    loadMoreNoNew: loadMoreVideoNoNew,
    markUnplayable: markVideoUnplayable,
    googleFormUrl,
  } = useYouTubeSearch(location, mediaMode);

  const formatVideoPublishedAt = (publishedAt) => {
    if (!publishedAt) return null;
    const d = new Date(publishedAt);
    if (Number.isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}.${m}.${day}`;
  };

  const activeVideoId = selectedVideoId || (spotVideos.length > 0 ? spotVideos[0].id : null);
  const activeVideoData = useMemo(() => spotVideos.find(v => v.id === activeVideoId) || (spotVideos.length > 0 ? spotVideos[0] : null), [spotVideos, activeVideoId]);

  const { wikiData: currentWikiData, isWikiLoading } = useWikiData(location, mediaMode, locale);
  const {
    plannerData: currentPlannerData,
    isPlannerLoading,
    refetchPlannerFromDb,
    isPlannerRefreshing,
  } = usePlannerData(location, mediaMode);

  const matchedPackage = useMemo(() => getMatchedPackage(location), [location]);

  const activeInfo = useMemo(() => {
    if (mediaMode === 'GALLERY' && galleryData.selectedImg) {
        return {
            mode: 'PHOTO',
            title: t('place.fallback.galleryDetail'),
            summary: galleryData.selectedImg.alt_description || galleryData.selectedImg.description || t('place.fallback.infoUpdating'),
            tags: galleryData.selectedImg.tags ? galleryData.selectedImg.tags.map(t => t.title) : ['Photo'],
            ai_context: null
        };
    }

    if (mediaMode === 'VIDEO') {
        const isVideoEmpty = !isVideoLoading && !videoFetchError && spotVideos.length === 0;
        const publishedLabel = formatVideoPublishedAt(activeVideoData?.publishedAt);
        const channelTitle = activeVideoData?.channelTitle;
        let channelLine = null;
        if (channelTitle && publishedLabel) channelLine = `${channelTitle} · ${publishedLabel}`;
        else if (channelTitle) channelLine = channelTitle;
        else if (publishedLabel) channelLine = publishedLabel;

        return {
            mode: 'VIDEO',
            title: decodeHtmlEntities(activeVideoData?.title || '').trim() || t('place.fallback.youtubeVideo'),
            summary: null,
            channelLine,
            tags: activeVideoData?.ai_context?.tags || ['Travel', 'Video'],
            ai_context: activeVideoData?.ai_context || null,
            isLoading: isVideoLoading,
            isEmpty: isVideoEmpty,
            error: videoFetchError,
            googleFormUrl: googleFormUrl
        };
    }

    const localizedDesc = getLocalizedPlaceDesc(location, locale).trim();
    return {
        mode: 'LOCATION',
        title: displayName,
        summary: localizedDesc || t('place.fallback.reviewEmpty'),
        tags: [
            t('place.fallback.travelTag'),
            ...(() => {
              const countryTag = getLocalizedCountryName(location, locale);
              return countryTag && !isPlaceholderCountry(countryTag) ? [countryTag] : [];
            })(),
            ...getLocalizedPlaceKeywords(location, locale),
        ],
        koreanGuideNotice: locale === 'en' && isPlaceDescKoreanOnly(location),
        ai_context: null
    };
  }, [mediaMode, galleryData.selectedImg, isVideoLoading, spotVideos.length, activeVideoData, videoFetchError, googleFormUrl, location, displayName, locale, t]);

  const handleSeekTime = useCallback((timeValue) => {
    if (!playerRef.current) return;
    setMediaMode('VIDEO');

    let seconds = 0;
    if (typeof timeValue === 'number') {
        seconds = timeValue;
    } else if (typeof timeValue === 'string') {
        const parts = timeValue.split(':').map(Number);
        if (parts.length === 2) seconds = parts[0] * 60 + parts[1];
        else if (parts.length === 3) seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
    }

    playerRef.current.seekTo(seconds, true);

    if (playerRef.current.playVideo && typeof playerRef.current.playVideo === 'function') {
        playerRef.current.playVideo();
    }
  }, [setMediaMode]);

  const toggleFullScreen = useCallback(() => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen();
      setIsFullScreen(true);
      setShowUI(true);
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      setIsFullScreen(false);
    }
  }, []);

  useEffect(() => {
    const handleChange = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  useEffect(() => {
    queueMicrotask(() => setIsAiMode(false));
  }, [galleryData.selectedImg]);

  usePlaceTabView(location, mediaMode);

  const floatingToolbarOn = isGateoFloatingToolbarEnabled();
  const { enabled: onepageEnabled } = usePlaceOnepageLayout();
  const showFloatingToolbar =
    floatingToolbarOn &&
    !galleryData.selectedImg &&
    !isFullScreen &&
    !isMooniChatOpen &&
    (!onepageEnabled || mediaMode === 'PLANNER');

  const handleGoHome = useCallback(() => {
    if (onGoHome) {
      onGoHome();
      return;
    }
    navigate('/');
  }, [navigate, onGoHome]);

  const placeId = getPlaceUrlParam(location);
  const floatingPageType = mediaMode === 'PLANNER' ? 'planner' : 'place';

  return (
    <div ref={containerRef} className="fixed inset-0 z-[100] bg-black/95 flex flex-col lg:flex-row p-0 lg:p-6 gap-0 lg:gap-6 animate-fade-in overflow-hidden font-sans overscroll-none">
      <PlaceChatPanel
        location={location}
        isBookmarked={isBookmarked}
        onClose={handleClose}
        onOpenMooni={onOpenMooni}
        onNavigateToPlace={onNavigateToPlace}
        onGoHome={onGoHome}
        isMooniChatOpen={isMooniChatOpen}
        activeInfo={activeInfo}
        isFullScreen={isFullScreen}
        mediaMode={mediaMode}
        setMediaMode={setMediaMode}
        onSeekTime={handleSeekTime}
        isAiMode={isAiMode}
        selectedImg={galleryData.selectedImg}
        onToggleBookmark={onToggleBookmark}
        wikiData={currentWikiData}
        isWikiLoading={isWikiLoading}
        matchedPackage={matchedPackage}
        onOpenPackage={() => setTripLinkModalPkg(matchedPackage)}
      />

      <div className={`flex-1 w-full min-w-0 h-full transition-all duration-500 z-10 ${isFullScreen ? 'fixed inset-0 z-[200]' : 'relative'}`}>
        <PlaceMediaPanel
            location={location}
            displayPlaceName={displayName}
            galleryData={galleryData}
            isFullScreen={isFullScreen}
            toggleFullScreen={toggleFullScreen}
            showUI={showUI}
            mediaMode={mediaMode}
            setMediaMode={setMediaMode}
            videoId={activeVideoId}
            videos={spotVideos}
            onVideoSelect={setSelectedVideoId}
            playerRef={playerRef}
            onAiModeChange={setIsAiMode}
            wikiData={currentWikiData}
            isWikiLoading={isWikiLoading}
            plannerData={currentPlannerData}
            isPlannerLoading={isPlannerLoading}
            refetchPlannerFromDb={refetchPlannerFromDb}
            isPlannerRefreshing={isPlannerRefreshing}
            isVideoLoading={isVideoLoading}
            videoFetchError={videoFetchError}
            isVideoEmptyResult={isVideoEmptyResult}
            onRetryVideoFetch={suppressVideoRetry ? undefined : retryVideoFetch}
            onRetryUnplayableVideos={retryUnplayableVideos}
            onLoadMoreVideos={loadMoreVideos}
            canLoadMoreVideos={canLoadMoreVideos}
            isLoadingMoreVideos={isLoadingMoreVideos}
            loadMoreVideoError={loadMoreVideoError}
            loadMoreVideoLimitCode={loadMoreVideoLimitCode}
            videoFetchLimitCode={videoFetchLimitCode}
            externalYouTubeUrl={externalYouTubeUrl}
            placeYouTubeUrl={placeYouTubeUrl}
            loadMoreVideoNoNew={loadMoreVideoNoNew}
            onVideoUnplayable={markVideoUnplayable}
            googleFormUrl={googleFormUrl}
            matchedPackage={matchedPackage}
            onOpenPackage={() => setTripLinkModalPkg(matchedPackage)}
            onNavigateToPlace={onNavigateToPlace}
        />
      </div>

      {TRIPLINK_PACKAGES_ENABLED && tripLinkModalPkg && (
        <TripLinkModal
          pkg={tripLinkModalPkg}
          onClose={() => setTripLinkModalPkg(null)}
        />
      )}

      {showFloatingToolbar &&
        typeof document !== 'undefined' &&
        createPortal(
          <PlaceFloatingToolbar
            location={location}
            placeId={placeId}
            pageType={floatingPageType}
            mediaMode={mediaMode}
            onGoHome={handleGoHome}
            isMooniChatOpen={isMooniChatOpen}
          />,
          document.body,
        )}
    </div>
  );
});

export default PlaceCardExpanded;


