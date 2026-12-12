import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Briefcase, MapPin, FileText, Train, Smartphone, Wifi, Plane, Bed, ShieldAlert, AlertCircle, Sparkles, Loader2, Car, Ship, ArrowUp } from 'lucide-react';
import { supabase } from '../../../shared/api/supabase';

import { LOADING_MESSAGES_NEW, LOADING_MESSAGES_UPDATE } from './planner/constants';
import { getLocalizedPlaceName } from '../common/locationDisplay';
import { useLocale } from '../../../i18n/LocaleProvider';
import { mobilePlaceHeaderScrollPadding, mobilePlaceHeaderSpacerClass, mobilePlaceFooterScrollPadding, mobileLandscapeChromeHidden } from '../common/mobilePlaceHeaderInset';
import PreTravelChecklist from './planner/components/PreTravelChecklist';
import JourneyTimeline from './planner/components/JourneyTimeline';
import ToolkitCard from './planner/components/ToolkitCard';
import { AiGeneratedBanner } from '../common/PlaceVerifiedFacts';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import AiraloBannerWidget from './planner/components/AiraloBannerWidget';
import HolaflyBannerWidget from './planner/components/HolaflyBannerWidget';
import RentalPickupBanner from './planner/components/RentalPickupBanner';
import FlightCinemaPlannerNotice from './planner/components/FlightCinemaPlannerNotice';
import { PlannerToolkitErrorNotice } from './planner/PlannerToolkitErrorNotice.jsx';
import {
    plannerToolkitErrorKey,
    plannerToolkitMapHref,
    plannerToolkitSafetyHref,
} from './planner/plannerToolkitError.js';

const TOOLKIT_ERROR_MESSAGE_KEY = {
    badRequest: 'place.planner.toolkit.errorBadRequest',
    forbidden: 'place.planner.toolkit.errorForbidden',
    rateLimit: 'place.planner.toolkit.errorRateLimit',
    generic: 'place.planner.toolkit.errorGeneric',
    network: 'place.planner.toolkit.errorNetwork',
};
import PlannerStageNav from './planner/components/PlannerStageNav';
import { TripcomFlightSearchProvider } from './planner/TripcomFlightSearchContext';
import {
  peekMooniChatPlannerReturn,
  requestMooniChatRestore,
} from '../../../shared/lib/mooniChatPlannerReturn.js';
import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName';
import RelatedTravelSpots from '../RelatedTravelSpots';
import TravelAgencyDirectory from '../../travelAgencies/TravelAgencyDirectory';
import { isToolkitLocationMismatch } from '../../../utils/toolkitPlaceIdResolve';
import { takePlacePlannerRun } from '../common/placePlannerLaunch.js';
import {
    hasStoredToolkitRow,
    resolvePlannerGuideForDisplay,
} from './planner/plannerGuideDisplay.js';
import { shouldShowFerryCard } from '../../../utils/ferryBookingMatch';
import { mergeCanonicalTravelSpot, getPlaceStableKey } from '../../../utils/travelSpotResolve';
import {
    plannerCaption,
    plannerMeta,
    plannerScrollSurfaceClass,
} from './planner/readableText';
import { usePlaceMediaScrollToTop } from '../common/usePlaceMediaScrollToTop';
import { resetIosZoomAfterInput } from '../../../shared/lib/mobileViewport';
import {
  parsePlannerFocusFromHash,
  scrollPlannerFocusIntoView,
  PLANNER_STAGE,
  resolvePlannerStageFromFocusId,
} from '../../../utils/placePlannerFocus';
import {
  clearFlightCinemaPlannerEntryParams,
  parseFlightCinemaPlannerEntry,
  parseEventPlannerEntry,
} from '../../../utils/placePlannerPath';
import {
  isPlacePlannerEligible,
  shouldInvokePlaceToolkitUpdate,
} from '../../../shared/place/placePlannerEligibility.js';
import {
  buildPlannerToolkitInvokeBody,
  getPlannerToolkitLocation,
  getPlannerTabCityTitleLabel,
} from '../../../shared/place/restaurantPlannerCity.js';
import { isExploreRestaurantItem } from '../../../shared/search/tourRestaurantDetect.js';

// Force Update Toolkit: 관리자 역할 검사가 없으므로 운영 빌드에서는 숨김 (로컬 `vite` 개발 서버에서만 표시)
const SHOW_TOOLKIT_FORCE_UPDATE = import.meta.env.DEV === true;

// 🆕 [Phase 8 Fix] 전역 요청 캐시 - API 중복 호출 방지 (React StrictMode 대응)
const pendingToolkitRequests = new Map(); // { placeId: Promise }

const PlannerTab = ({
    location,
    plannerData,
    isPlannerLoading,
    isActive,
    matchedPackage,
    mobileSecondaryNav = null,
}) => {
    const { t } = useTranslation();
    const { locale } = useLocale();
    const [loadingStep, setLoadingStep] = useState(0);
    const [isRemoteUpdating, setIsRemoteUpdating] = useState(false); // 수동 업데이트 로딩 상태 추가
    const [toolkitErrorKey, setToolkitErrorKey] = useState(null);

    // 🆕 [Phase 8 Fix] 스크롤 컨테이너 직접 제어용 ref
    const scrollContainerRef = useRef(null);
    const [showScrollToTop, setShowScrollToTop] = useState(false);
    const routeLocation = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const flightCinemaEntry = useMemo(
        () => parseFlightCinemaPlannerEntry(searchParams),
        [searchParams],
    );
    const eventPlannerEntry = useMemo(
        () => parseEventPlannerEntry(searchParams),
        [searchParams],
    );
    const eventTripWindow = useMemo(() => {
        if (!eventPlannerEntry) return null;
        return {
            checkIn: eventPlannerEntry.checkIn,
            checkOut: eventPlannerEntry.checkOut,
            eventId: eventPlannerEntry.eventId,
            departDate: eventPlannerEntry.checkIn,
            returnDate: eventPlannerEntry.checkOut,
        };
    }, [eventPlannerEntry]);
    const [cinemaNoticeDismissed, setCinemaNoticeDismissed] = useState(false);
    const [plannerStage, setPlannerStage] = useState(PLANNER_STAGE.ESSENTIAL);
    const plannerFocusId = parsePlannerFocusFromHash(routeLocation.hash);
    const lastScrolledFocusRef = useRef(null);

    const scrollPlannerToTop = usePlaceMediaScrollToTop('PLANNER', scrollContainerRef, isActive);

    const canonicalLocation = useMemo(() => mergeCanonicalTravelSpot(location), [location]);
    const toolkitLocation = useMemo(() => getPlannerToolkitLocation(canonicalLocation), [canonicalLocation]);
    const plannerEligible = isPlacePlannerEligible(canonicalLocation);
    const placeSlugKey = String(getPlaceUrlParam(canonicalLocation) || canonicalLocation?.slug || '')
      .trim()
      .toLowerCase();
    const mooniReturnPending = Boolean(peekMooniChatPlannerReturn(placeSlugKey));
    const plannerCityLabel = getPlannerTabCityTitleLabel(canonicalLocation, locale);

    const guideData = resolvePlannerGuideForDisplay(plannerData, canonicalLocation, locale);
    const storedToolkit = hasStoredToolkitRow(plannerData, canonicalLocation, locale);
    const showFerryCard = shouldShowFerryCard(toolkitLocation?.slug || canonicalLocation?.slug);
    const toolkitMismatch = isToolkitLocationMismatch(plannerData, toolkitLocation, locale);
    const showRunToolkitCta = !storedToolkit;
    const isUpdatingExisting = !!guideData;
    const localizedPlaceName =
        getLocalizedPlaceName(toolkitLocation, locale) ||
        toolkitLocation?.name ||
        getLocalizedPlaceName(canonicalLocation, locale) ||
        canonicalLocation?.name ||
        '';
    const loadingMessagesNew = t('place.planner.loading.new', { returnObjects: true });
    const loadingMessagesUpdate = t('place.planner.loading.update', { returnObjects: true });
    const currentMessages = isUpdatingExisting
        ? (Array.isArray(loadingMessagesUpdate) && loadingMessagesUpdate.length > 0
            ? loadingMessagesUpdate
            : LOADING_MESSAGES_UPDATE)
        : (Array.isArray(loadingMessagesNew) && loadingMessagesNew.length > 0
            ? loadingMessagesNew
            : LOADING_MESSAGES_NEW);

    const isFetchingStoredToolkit = isPlannerLoading && !isRemoteUpdating;
    const isGeneratingToolkit = isRemoteUpdating;
    const isLoading = isPlannerLoading || isRemoteUpdating;

    // 로딩 메시지 순차적 변경 (주기 4초로 변경) — AI 생성·갱신 중에만
    useEffect(() => {
        let interval;
        if (isGeneratingToolkit) {
            setLoadingStep(0);
            interval = setInterval(() => {
                setLoadingStep((prev) => (prev < currentMessages.length - 1 ? prev + 1 : prev));
            }, 4000); // 4초마다 다음 메시지로
        }
        return () => clearInterval(interval);
    }, [isGeneratingToolkit, currentMessages]);

    useEffect(() => {
        if (!isActive) return undefined;
        return () => {
            resetIosZoomAfterInput();
        };
    }, [isActive]);

    useEffect(() => {
        if (!isActive || isLoading || !plannerFocusId) return;
        if (lastScrolledFocusRef.current === plannerFocusId) return;

        const tryScroll = () => {
            const ok = scrollPlannerFocusIntoView(
                scrollContainerRef.current,
                plannerFocusId,
                { headerOffset: 96 }
            );
            if (ok) lastScrolledFocusRef.current = plannerFocusId;
            return ok;
        };

        tryScroll();
        const retry = window.setTimeout(tryScroll, 450);
        const retryLate = window.setTimeout(tryScroll, 1200);
        return () => {
            window.clearTimeout(retry);
            window.clearTimeout(retryLate);
        };
    }, [isActive, isLoading, plannerFocusId, guideData, plannerStage]);

    useEffect(() => {
        if (!plannerFocusId) lastScrolledFocusRef.current = null;
    }, [plannerFocusId]);

    useEffect(() => {
        setCinemaNoticeDismissed(false);
    }, [location?.slug, flightCinemaEntry?.cinemaOriginIata]);

    useEffect(() => {
        if (plannerFocusId) {
            setPlannerStage(resolvePlannerStageFromFocusId(plannerFocusId));
        } else {
            setPlannerStage(PLANNER_STAGE.ESSENTIAL);
        }
    }, [location?.slug, plannerFocusId]);

    const handlePlannerStageChange = useCallback((stage) => {
        setPlannerStage(stage);
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = 0;
        }
    }, []);

    const dismissFlightCinemaNotice = useCallback(() => {
        setCinemaNoticeDismissed(true);
        if (!flightCinemaEntry) return;
        const next = clearFlightCinemaPlannerEntryParams(searchParams);
        setSearchParams(next, { replace: true });
    }, [flightCinemaEntry, searchParams, setSearchParams]);

    const showFlightCinemaNotice = Boolean(flightCinemaEntry) && !cinemaNoticeDismissed;

    // 툴킷 전용 갱신 로직 (update-place-toolkit Edge Function 호출)
    const handleRequestToolkitInfo = useCallback(async (placeName, forceUpdate = false) => {
        const canonicalLoc = mergeCanonicalTravelSpot(location);
        if (
            !shouldInvokePlaceToolkitUpdate({
                location: canonicalLoc,
                userInitiated: true,
            })
        ) {
            setIsRemoteUpdating(false);
            return null;
        }
        const invokeBody = buildPlannerToolkitInvokeBody(canonicalLoc, locale);
        const canonicalPlaceId = invokeBody.canonicalPlaceId;
        if (!canonicalPlaceId) {
            setIsRemoteUpdating(false);
            return null;
        }

        // 🆕 [Phase 8 Fix] 중복 요청 방지 - 이미 요청 중이면 기존 Promise 재사용
        if (pendingToolkitRequests.has(canonicalPlaceId)) {
            console.log('[PlannerTab] [DEV] 중복 요청 방지 - 기존 요청 재사용 (StrictMode 이중 렌더링)');
            return pendingToolkitRequests.get(canonicalPlaceId);
        }

        setIsRemoteUpdating(true);
        setToolkitErrorKey(null);

        // 새 요청 생성 및 전역 캐시 등록
        const requestPromise = (async () => {
            try {
                console.log("[PlannerTab] Supabase Edge Function (update-place-toolkit) 호출 시작");
                const { data, error } = await supabase.functions.invoke('update-place-toolkit', {
                    body: {
                        ...invokeBody,
                        locationName:
                            invokeBody.locationName ||
                            localizedPlaceName ||
                            placeName ||
                            canonicalLoc?.name ||
                            location?.name,
                    },
                });

                if (error) {
                    console.error("[PlannerTab] Edge Function Error response:", error);
                    setToolkitErrorKey(plannerToolkitErrorKey(error, null));
                    setIsRemoteUpdating(false);
                    return null;
                }

                console.log("[PlannerTab] Edge Function 호출 완료 - 응답 데이터:", data);

                // 🆕 [Phase 8 Fix] 이벤트 기반 즉시 반영으로 Race Condition 해결
                if (data?.success) {
                    console.log(`[PlannerTab] 업데이트 완료. 이벤트 발생 (forceUpdate: ${forceUpdate})`);
                    window.dispatchEvent(new CustomEvent('toolkit-updated', {
                        detail: {
                            placeId: canonicalPlaceId,
                            essentialGuide: data.essentialGuide,
                            locale: data.locale || locale,
                        }
                    }));
                } else {
                    console.error("[PlannerTab] 백엔드 응답 에러 (success: false):", data);
                    setToolkitErrorKey(plannerToolkitErrorKey(null, data || { success: false }));
                }

                // 성공 여부와 상관없이 로딩 상태는 해제
                setIsRemoteUpdating(false);

                return data;
            } catch (err) {
                console.error('[PlannerTab] Request Error catch:', err);
                setToolkitErrorKey(plannerToolkitErrorKey(err, null));
                setIsRemoteUpdating(false);
                return null;
            } finally {
                // 요청 완료 후 캐시에서 제거 (메모리 누수 방지)
                pendingToolkitRequests.delete(canonicalPlaceId);
            }
        })();

        // 전역 캐시에 등록
        pendingToolkitRequests.set(canonicalPlaceId, requestPromise);
        return requestPromise;
    }, [plannerData, location, locale, localizedPlaceName]);

    useEffect(() => {
        if (!isActive || isPlannerLoading || guideData || storedToolkit) return undefined;
        if (!takePlacePlannerRun(canonicalLocation)) return undefined;
        handleRequestToolkitInfo(location?.name, false);
        return undefined;
    }, [
        isActive,
        isPlannerLoading,
        guideData,
        storedToolkit,
        canonicalLocation,
        location?.name,
        handleRequestToolkitInfo,
    ]);

    // 원격 업데이트 요청 이벤트 전송 (수동 직권 갱신 버튼 클릭 시)
    const handleRemoteUpdate = () => {
        console.log("[PlannerTab] 수동 직권 갱신 버튼 클릭됨 - 툴킷 강제 갱신 요청 발송");
        setIsRemoteUpdating(true);
        handleRequestToolkitInfo(location?.name, true);
    };

    // 🆕 [Phase 8 Fix] 툴킷 탭 재진입 시 및 데이터 갱신 시 스크롤 상단 리셋
    useEffect(() => {
        if (isActive && !isLoading && scrollContainerRef.current) {
            // 로딩이 끝나고 데이터가 표시될 때 스크롤을 강제로 상단(0)으로
            setTimeout(() => {
                if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTop = 0;
                    console.log('[PlannerTab] 스크롤 상단으로 리셋 완료');
                }
            }, 150); // DOM 렌더링 완료 대기
        }
    }, [isActive, isLoading]);

    // 긴 툴킷 스크롤 시 맨 위로 버튼
    useEffect(() => {
        if (!isActive || isLoading || !guideData) {
            setShowScrollToTop(false);
            return;
        }
        const el = scrollContainerRef.current;
        if (!el) return;
        const threshold = 280;
        const onScroll = () => setShowScrollToTop(el.scrollTop > threshold);
        el.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        return () => el.removeEventListener('scroll', onScroll);
    }, [isActive, isLoading, guideData]);
    const formatDate = (isoString) => {
        if (!isoString) return '';
        const date = new Date(isoString);
        return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
    };

    const targetDate = plannerData?.toolkit_updated_at;
    const lastUpdated = targetDate ? formatDate(targetDate) : '';

    const rentalPickupBanner = (
        <RentalPickupBanner
            location={toolkitLocation}
            essentialGuide={guideData}
            scrollContainerRef={scrollContainerRef}
            className="max-w-md"
        />
    );

    const renderHybridNotice = (className = 'mb-5') => (
        <div
            className={`flex items-start gap-2 bg-blue-50/50 p-4 rounded-xl border border-blue-100 shrink-0 ${className}`}
        >
            <AlertCircle size={16} className="text-blue-500 shrink-0 mt-0.5" aria-hidden />
            <p className={`${plannerCaption} md:text-sm text-gray-600`}>
                {t('place.planner.hybridNotice')}
            </p>
        </div>
    );

    const isEssentialStage = plannerStage === PLANNER_STAGE.ESSENTIAL;

    if (!plannerEligible) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#f8f9fa] p-6 text-center">
                <Briefcase size={40} className="text-gray-300 mb-3" aria-hidden />
                <p className="text-sm text-gray-600 max-w-sm">
                    {isExploreRestaurantItem(canonicalLocation)
                        ? t('place.planner.restaurant.noCity')
                        : t('place.planner.emptyBody')}
                </p>
            </div>
        );
    }

    if (isFetchingStoredToolkit) {
        return (
            <div
                className="w-full h-full flex flex-col bg-[#f8f9fa]"
                data-planner-stored-fetch-loading=""
            >
                {mobileSecondaryNav && (
                    <div className={`lg:hidden shrink-0 border-b border-gray-200/90 bg-[#f8f9fa] px-2 pb-2 ${mobilePlaceHeaderScrollPadding}`}>
                        {mobileSecondaryNav}
                    </div>
                )}
                <div className="flex flex-1 flex-col p-4 sm:p-6 min-h-0 overflow-y-auto">
                    <div className="w-full max-w-2xl mx-auto flex flex-col gap-5 animate-pulse">
                        <div className="flex items-center gap-2 text-sm text-gray-500 font-medium">
                            <Loader2 size={16} className="animate-spin text-blue-500 shrink-0" aria-hidden />
                            <span>{t('place.summary.preparing')}</span>
                        </div>
                        <div className="h-8 bg-gray-200/90 rounded-lg w-2/3 max-w-xs" />
                        <div className="h-4 bg-gray-200/70 rounded w-full max-w-md" />
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="h-32 bg-gray-200/80 rounded-2xl" />
                            <div className="h-32 bg-gray-200/80 rounded-2xl" />
                        </div>
                        <div className="h-24 bg-gray-200/75 rounded-2xl w-full" />
                        <div className="h-20 bg-gray-200/70 rounded-2xl w-full" />
                    </div>
                </div>
            </div>
        );
    }

    if (isGeneratingToolkit) {
        return (
            <div className="w-full h-full flex flex-col bg-[#f8f9fa]" data-planner-toolkit-generating="">
                {mobileSecondaryNav && (
                    <div className={`lg:hidden shrink-0 border-b border-gray-200/90 bg-[#f8f9fa] px-2 pb-2 ${mobilePlaceHeaderScrollPadding}`}>
                        {mobileSecondaryNav}
                    </div>
                )}
                <div className="flex flex-1 flex-col items-center justify-center p-6 min-h-0">
                <div className="flex flex-col items-center gap-6 max-w-sm w-full">
                    {isUpdatingExisting ? <div className="w-full">{rentalPickupBanner}</div> : null}
                    <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-2 shadow-inner">
                        <Briefcase size={28} className="animate-bounce" />
                    </div>

                    <div className="w-full space-y-3">
                        <div className="flex justify-between items-center px-1">
                            <span className="text-sm font-bold text-gray-700">{isUpdatingExisting ? t('place.planner.toolkitChecking') : t('place.planner.toolkitCreating')}</span>
                            <span className="text-xs font-bold text-blue-600">{Math.round((loadingStep / (currentMessages.length - 1)) * 100)}%</span>
                        </div>
                        <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-blue-600 transition-all duration-500 ease-out"
                                style={{ width: `${(loadingStep / (currentMessages.length - 1)) * 100}%` }}
                            ></div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-gray-600 font-medium h-6">
                        <Loader2 size={14} className="animate-spin text-blue-500" />
                        <span className="animate-pulse">{currentMessages[loadingStep]}</span>
                    </div>
                </div>
                </div>
            </div>
        );
    }

    const plannerBodyScrollClass = `flex-1 min-h-0 w-full block overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#f8f9fa] px-3 sm:px-4 ${mobilePlaceFooterScrollPadding} lg:p-6 lg:pt-10 lg:pb-8 ${plannerScrollSurfaceClass}`;
    const toolkitErrorNotice = (
        <PlannerToolkitErrorNotice
            message={toolkitErrorKey ? t(TOOLKIT_ERROR_MESSAGE_KEY[toolkitErrorKey] || TOOLKIT_ERROR_MESSAGE_KEY.generic) : ''}
            safetyHref={plannerToolkitSafetyHref()}
            safetyLabel={t('place.planner.toolkit.errorSafetyLink')}
            mapHref={plannerToolkitMapHref(location)}
            mapLabel={t('place.planner.toolkit.errorMapLink')}
        />
    );

    if (!guideData && !isLoading) {
        return (
            <div className="w-full h-full relative flex flex-col min-h-0 bg-[#f8f9fa]">
                <div className={mobilePlaceHeaderSpacerClass} aria-hidden="true" />
                <div
                    ref={scrollContainerRef}
                    data-planner-scroll-root=""
                    className={plannerBodyScrollClass}
                >
                {mobileSecondaryNav && (
                    <div className={`lg:hidden shrink-0 -mx-3 sm:-mx-4 px-2 pb-2 mb-1 border-b border-gray-200/90 bg-[#f8f9fa] ${mobileLandscapeChromeHidden}`}>
                        {mobileSecondaryNav}
                    </div>
                )}
                <div className="w-full max-w-lg mx-auto flex flex-col items-center text-center pt-6 lg:pt-0">
                <Briefcase size={48} className="text-gray-300 mb-4" />
                <h3 className="text-lg font-bold text-gray-800 mb-2">
                    {plannerCityLabel
                        ? t('place.planner.restaurant.emptyTitle', { city: plannerCityLabel })
                        : t('place.planner.emptyTitle')}
                </h3>
                <p className="text-sm text-gray-500 mb-2 max-w-sm">
                    {plannerCityLabel
                        ? t('place.planner.restaurant.emptyBody', { city: plannerCityLabel })
                        : t('place.planner.emptyBody')}
                </p>
                <p className="text-xs text-gray-400 mb-6 max-w-sm">
                    {t('place.planner.emptyHint')}
                    {toolkitMismatch && (
                        <span className="mt-2 block text-amber-800/95">
                            {t('place.planner.emptyMismatch', { name: localizedPlaceName })}
                        </span>
                    )}
                    {!toolkitMismatch && plannerData?.toolkit_updated_at && (
                        <span className="mt-2 block text-amber-700/90">
                            {t('place.planner.emptyStale')}
                        </span>
                    )}
                </p>
                <div className="mb-6 w-full max-w-sm">{rentalPickupBanner}</div>
                {showRunToolkitCta ? (
                <button
                    type="button"
                    onClick={() => handleRequestToolkitInfo(location?.name, false)}
                    className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-full font-bold shadow-lg transition-colors text-sm"
                >
                    <Sparkles size={16} />
                    <span>
                        {plannerCityLabel
                            ? t('place.planner.restaurant.runToolkit', { city: plannerCityLabel })
                            : t('place.planner.runToolkit')}
                    </span>
                </button>
                ) : null}
                {toolkitErrorNotice}
                <div className="mt-8 w-full text-left">
                    <TravelAgencyDirectory variant="planner" />
                </div>
                </div>
                </div>
            </div>
        );
    }

    return (
        <TripcomFlightSearchProvider>
        <div className="w-full h-full relative flex flex-col min-h-0">
            <div className={mobilePlaceHeaderSpacerClass} aria-hidden="true" />
            <div
                ref={scrollContainerRef}
                data-planner-scroll-root=""
                className={plannerBodyScrollClass}
            >
                {mobileSecondaryNav && (
                    <div className={`lg:hidden shrink-0 -mx-3 sm:-mx-4 px-2 pb-2 mb-1 border-b border-gray-200/90 bg-[#f8f9fa] ${mobileLandscapeChromeHidden}`}>
                        {mobileSecondaryNav}
                    </div>
                )}
                {mooniReturnPending ? (
                    <div className="w-full max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto shrink-0 px-0 pb-3">
                        <button
                            type="button"
                            data-testid="mooni-return-to-chat"
                            onClick={() => requestMooniChatRestore()}
                            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-cyan-800 bg-cyan-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-cyan-800 transition-colors"
                        >
                            {t('mooni.planner.backToChat')}
                        </button>
                    </div>
                ) : null}
                <div className="w-full max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto flex-1 flex flex-col mt-2 md:mt-0">
                    {showFlightCinemaNotice ? (
                        <FlightCinemaPlannerNotice
                            cinemaOriginIata={flightCinemaEntry?.cinemaOriginIata ?? null}
                            onDismiss={dismissFlightCinemaNotice}
                        />
                    ) : null}
                    <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4 shrink-0">
                        <div>
                            <h2 className="text-xl md:text-2xl font-black text-gray-900 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                                <span className="inline-flex items-center gap-2">
                                    <Briefcase className="text-blue-600" />
                                    {plannerCityLabel
                                        ? t('place.planner.restaurant.title', { city: plannerCityLabel })
                                        : t('place.planner.title')}
                                </span>
                                {guideData?.is_complex ? (
                                    <span className="text-base font-bold tabular-nums text-amber-800/90 md:text-lg md:font-black">
                                        ({t('place.planner.complexity')}{' '}
                                        {Number.isFinite(Number(guideData.complexity_score))
                                            ? Number(guideData.complexity_score)
                                            : 80}
                                        /100)
                                    </span>
                                ) : null}
                            </h2>
                            <p className={`${plannerCaption} mt-1 text-gray-600`}>
                                {plannerCityLabel
                                    ? t('place.planner.restaurant.subtitle', { city: plannerCityLabel })
                                    : t('place.planner.subtitle', { name: localizedPlaceName })}
                            </p>
                        </div>

                        {lastUpdated ? (
                            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                                <span className={`${plannerMeta} px-1`}>
                                    {t('place.planner.lastUpdated', { date: lastUpdated })}
                                </span>
                            </div>
                        ) : null}
                    </div>

                    {isEssentialStage ? renderHybridNotice() : null}

                    {isEssentialStage ? (
                        <RelatedTravelSpots location={toolkitLocation} className="mb-5 shrink-0" />
                    ) : null}

                    {isEssentialStage ? (
                        <TravelAgencyDirectory variant="planner" className="mb-5 shrink-0" />
                    ) : null}

                    <PlannerStageNav value={plannerStage} onChange={handlePlannerStageChange} />

                {plannerStage === PLANNER_STAGE.ESSENTIAL ? (
                <>
                {/* 체크리스트(항공·숙소·픽업) — 툴킷 있으면 상시 · 타임라인은 있을 때만 */}
                {guideData && (
                    <div
                        id="planner-pre-travel-checklist"
                        className={`grid grid-cols-1 gap-5 mb-5 scroll-mt-24 ${
                            (guideData?.journey_timeline?.length ?? 0) > 0 ? 'md:grid-cols-2' : ''
                        }`}
                    >
                        <PreTravelChecklist
                            items={guideData?.categories?.pre_travel || []}
                            locationName={localizedPlaceName}
                            location={location}
                            essentialGuide={guideData}
                            eventTripWindow={eventTripWindow}
                            scrollContainerRef={scrollContainerRef}
                        />
                        {(guideData?.journey_timeline?.length ?? 0) > 0 ? (
                            <JourneyTimeline
                                timeline={guideData.journey_timeline}
                                location={location}
                                essentialGuide={guideData}
                            />
                        ) : null}
                    </div>
                )}

                {/* 섹션 1: 출발 전 필수 준비 */}
                <div id="planner-prep" className="mb-8 scroll-mt-24">
                    {resolveVerifiedFacts(location) ? <AiGeneratedBanner light /> : null}
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-5 bg-blue-600 rounded-full"></div>
                        <h3 className="text-lg font-bold text-gray-800">{t('place.planner.sectionPrep')}</h3>
                    </div>
                    <div id="planner-rental-pickup" className="mb-5 w-full shrink-0 scroll-mt-24">
                        {rentalPickupBanner}
                    </div>
                    <div className="grid grid-cols-1 gap-5">
                        <div id="planner-prep-visa" className="scroll-mt-24">
                        <ToolkitCard icon={FileText} title={t('place.planner.toolkit.visa')} type="visa" data={guideData?.categories?.visa || guideData?.visa} isOfficial location={location} essentialGuide={guideData} themeColor="warning" />
                        </div>
                        <div id="planner-prep-flight" className="scroll-mt-24">
                        <ToolkitCard icon={Plane} title={t('place.planner.toolkit.flight')} type="flight" data={guideData?.categories?.flight || guideData?.flight} isSponsored location={location} essentialGuide={guideData} eventTripWindow={eventTripWindow} themeColor="default" />
                        </div>
                        <div id="planner-prep-accommodation" className="scroll-mt-24">
                        <ToolkitCard icon={Bed} title={t('place.planner.toolkit.accommodation')} type="accommodation" data={guideData?.categories?.accommodation || guideData?.accommodation} isSponsored location={location} essentialGuide={guideData} eventTripWindow={eventTripWindow} themeColor="default" />
                        </div>
                        <div id="planner-prep-safety" className="scroll-mt-24">
                        <ToolkitCard icon={ShieldAlert} title={t('place.planner.toolkit.safety')} type="safety" data={guideData?.categories?.safety || guideData?.safety} isOfficial location={location} essentialGuide={guideData} themeColor="danger" />
                        </div>
                    </div>
                </div>
                </>
                ) : null}

                {plannerStage === PLANNER_STAGE.TRANSFER ? (
                <div id="planner-arrival" className="mb-8 scroll-mt-24">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-5 bg-teal-500 rounded-full"></div>
                        <h3 className="text-lg font-bold text-gray-800">{t('place.planner.sectionArrival')}</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-5">
                        {(guideData?.categories?.airport_transfer) && (
                            <div id="planner-arrival-transfer" className="scroll-mt-24">
                            <ToolkitCard icon={Car} title={t('place.planner.toolkit.airportTransfer')} type="airport_transfer" data={guideData.categories.airport_transfer} isSponsored location={location} essentialGuide={guideData} themeColor="default" />
                            </div>
                        )}
                        {showFerryCard && (
                            <ToolkitCard icon={Ship} title={t('place.planner.toolkit.ferry')} type="ferry_booking" data={guideData?.categories?.ferry_booking} isSponsored location={location} essentialGuide={guideData} themeColor="default" />
                        )}
                        <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-b from-blue-50/45 via-white to-white p-3 shadow-sm ring-1 ring-blue-900/[0.06] md:p-4 flex flex-col gap-4">
                            <ToolkitCard
                                icon={Wifi}
                                title={t('place.planner.toolkit.connectivity')}
                                type="connectivity"
                                data={guideData?.categories?.connectivity || guideData?.connectivity}
                                isSponsored
                                location={location}
                                essentialGuide={guideData}
                                themeColor="default"
                                className="!border-0 shadow-none bg-transparent hover:!shadow-none hover:!border-transparent"
                            />
                            <div className="grid grid-cols-1 gap-3 border-t border-blue-100/90 pt-4 md:grid-cols-2 md:gap-3">
                                <AiraloBannerWidget />
                                <HolaflyBannerWidget />
                            </div>
                        </div>
                    </div>
                </div>
                ) : null}

                {plannerStage === PLANNER_STAGE.ENJOY ? (
                <div className="mb-8">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-5 bg-orange-500 rounded-full"></div>
                        <h3 className="text-lg font-bold text-gray-800">{t('place.planner.sectionEnjoy')}</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-5">
                        <ToolkitCard icon={MapPin} title={t('place.planner.toolkit.mapPoi')} type="map_poi" data={guideData?.categories?.map_poi || guideData?.map_poi} location={location} essentialGuide={guideData} themeColor="default" />
                        <div id="planner-local-transport" className="scroll-mt-24">
                        <ToolkitCard icon={Train} title={t('place.planner.toolkit.transport')} type="transport" data={guideData?.categories?.transport || guideData?.transport} isSponsored location={location} essentialGuide={guideData} themeColor="default" />
                        </div>
                        <ToolkitCard icon={Smartphone} title={t('place.planner.toolkit.apps')} type="apps" data={guideData?.categories?.apps || guideData?.apps} location={location} essentialGuide={guideData} themeColor="default" />
                    </div>
                </div>
                ) : null}

                    {!isEssentialStage ? renderHybridNotice('mt-2 mb-4') : null}

                    <PlannerStageNav
                        variant="footer"
                        value={plannerStage}
                        onChange={handlePlannerStageChange}
                    />

                {/* 관리자/테스트: AI 툴킷 강제 재실행 — 코드베이스에 관리자 역할 검사가 없어 로컬 개발 빌드에서만 노출 (운영·익명 사용자 비노출) */}
                {SHOW_TOOLKIT_FORCE_UPDATE ? (
                <div
                    id="planner-admin-force-update"
                    className="mt-2 flex shrink-0 justify-end pb-[max(0.25rem,env(safe-area-inset-bottom,0px))]"
                >
                    <button
                        type="button"
                        onClick={handleRemoteUpdate}
                        disabled={isRemoteUpdating}
                        className="text-[10px] font-medium text-gray-400 hover:text-gray-600 transition-colors opacity-40 hover:opacity-100 disabled:pointer-events-none disabled:opacity-30"
                        title={t('place.planner.toolkit.forceUpdate')}
                        aria-label={t('place.planner.toolkit.forceUpdate')}
                    >
                        {isRemoteUpdating ? t('place.planner.toolkit.forceUpdating') : t('place.planner.toolkit.forceUpdateShort')}
                    </button>
                    {toolkitErrorNotice}
                </div>
                ) : null}
            </div>
            </div>
            {showScrollToTop && createPortal(
                <button
                    type="button"
                    onClick={scrollPlannerToTop}
                    className={`fixed z-[170] flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-[0_4px_20px_rgba(37,99,235,0.55)] ring-2 ring-white transition-colors hover:bg-blue-500 active:scale-95 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] right-3 sm:right-4 md:bottom-8 md:right-8 md:h-auto md:w-auto md:gap-1.5 md:px-4 md:py-2.5 touch-manipulation ${mobileLandscapeChromeHidden}`}
                    aria-label={t('place.nav.plannerTop')}
                >
                    <ArrowUp size={22} className="shrink-0" strokeWidth={2.5} />
                    <span className="hidden lg:inline text-sm font-bold">{t('place.nav.scrollTopShort')}</span>
                </button>,
                document.body
            )}
        </div>
        </TripcomFlightSearchProvider>
    );
};

export default PlannerTab;
