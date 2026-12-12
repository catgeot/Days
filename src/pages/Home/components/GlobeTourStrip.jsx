import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUp, BedDouble, ChevronRight, ExternalLink, Luggage, MapPin, Ticket, X } from 'lucide-react';
import GetYourGuideActivitiesWidget from '../../../components/PlaceCard/tabs/planner/components/GetYourGuideActivitiesWidget';
import MrtTnaActivitiesWidget from '../../../components/PlaceCard/tabs/planner/components/MrtTnaActivitiesWidget';
import { buildGygActivitiesSearchQuery } from '../../../components/PlaceCard/tabs/planner/locationRules';
import { resolveTourPlaceQuery } from '../../../shared/serviceRegion/tourHomonymGuard.js';
import ServiceRegionSearch from '../../../shared/serviceRegion/ServiceRegionSearch.jsx';
import {
  buildTourActivitiesWidgetQuery,
  confirmTourSearch,
  createTourRegionState,
  isTourRegionChanged,
  resetTourRegion,
  tourRegionLocation,
} from '../../../shared/serviceRegion/serviceRegionSearchModel.js';
import { resolveVisibleTourPackageMoreLink } from '../../../utils/mrtPackageLinks';
import { canShowMrtStayStrip } from '../../../utils/mrtStayQuery';
import { canShowMrtTnaStrip } from '../../../utils/mrtTnaQuery';
import { getLocalizedPlaceName } from '../../../components/PlaceCard/common/locationDisplay';
import Logo from './Logo';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import {
  PLACE_BOOKING_PLACEMENTS,
  trackPlaceBookingClick,
} from '../../../shared/analytics/placeBookingClick.js';
import { buildServiceModalOpenEvent } from '../../../shared/serviceRegion/serviceRegionSearchModel.js';
import { useServiceModalEscapeClose } from '../../../shared/serviceRegion/useServiceModalEscapeClose.js';

const LG_MQ = '(min-width: 1024px)';

function useIsLg() {
  const [isLg, setIsLg] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(LG_MQ).matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia(LG_MQ);
    const sync = () => setIsLg(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return isLg;
}

function TourPanelHeader({ placeName = '', onClose, density = 'desktop' }) {
  const { t } = useTranslation();
  const title = String(placeName || '').trim();
  const mobile = density === 'mobile';
  return (
    <header
      className={`shrink-0 border-b border-white/10 bg-black/90 backdrop-blur-md ${
        mobile
          ? 'px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top))]'
          : 'px-4 py-3'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Logo size="stay" className="shrink-0" />
        <span
          className="hidden h-5 w-px shrink-0 bg-white/20 sm:block"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            {title ? (
              <MapPin
                size={mobile ? 15 : 14}
                className="shrink-0 text-orange-200/85"
                aria-hidden="true"
              />
            ) : null}
            <p
              className={`min-w-0 truncate font-bold text-orange-50 ${
                mobile ? 'text-sm' : 'text-[15px]'
              }`}
            >
              {title
                ? t('home.tourStrip.panelTitlePlace', { name: title })
                : t('home.tourStrip.panelTitleDefault')}
            </p>
          </div>
        </div>
        {onClose ? (
          <button
            type="button"
            aria-label={t('home.tourStrip.closeListAria')}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white/70 bg-white/15 text-white hover:bg-white/25 hover:border-white active:scale-95 transition-all ${
              mobile ? 'h-10 w-10' : 'mr-10 h-9 w-9'
            }`}
          >
            <X size={mobile ? 20 : 16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </header>
  );
}

function TourPanelIntro() {
  const { t } = useTranslation();
  return (
    <p className="mb-3 text-center text-[12px] font-normal leading-snug text-white/55 break-keep">
      {t('home.tourStrip.intro')}
    </p>
  );
}

/** 투어 → 숙소 모달 전환 (인라인 목록 없음) */
function TourSwitchToStayFooter({ onSwitch }) {
  const { t } = useTranslation();
  if (typeof onSwitch !== 'function') return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSwitch();
      }}
      className="inline-flex max-w-full items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-amber-500/15 px-4 py-3 text-[13px] font-semibold text-amber-50 shadow-[0_2px_12px_rgba(245,158,11,0.12)] backdrop-blur-sm transition-colors hover:border-amber-200/55 hover:bg-amber-500/25 active:scale-[0.98]"
    >
      <BedDouble size={16} className="shrink-0 text-amber-200/90" strokeWidth={2.25} aria-hidden />
      <span className="break-keep">{t('home.tourStrip.switchToStay')}</span>
    </button>
  );
}

/** 투어 모달 하단 — 패키지 /pkc 검색 (목록 API 없음 · 새 탭) */
function TourPackageMoreFooter({ href, label, onPartnerBookingClick = null }) {
  if (!href || !label) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      data-tour-package-more=""
      onClick={(e) => {
        e.stopPropagation();
        onPartnerBookingClick?.({
          provider: 'mrt',
          url: href,
          service: 'tour',
          priceShown: false,
        });
      }}
      className="inline-flex max-w-full items-center justify-center gap-2 rounded-xl border border-teal-300/40 bg-teal-500/15 px-4 py-3 text-[13px] font-semibold text-teal-50 shadow-[0_2px_12px_rgba(20,184,166,0.12)] backdrop-blur-sm transition-colors hover:border-teal-200/55 hover:bg-teal-500/25 active:scale-[0.98]"
    >
      <Luggage size={16} className="shrink-0 text-teal-200/90" strokeWidth={2.25} aria-hidden />
      <span className="break-keep">{label}</span>
      <ExternalLink size={14} className="shrink-0 opacity-80" aria-hidden />
    </a>
  );
}

/**
 * Summary 카드 좌측 「투어 찾기」탭 — 국내=MRT TNA · 해외=GYG q.
 * PC: 숙소와 동일 좌측 포털 · 모바일: fullscreen · 숙소와 상호 배타(peerOpen).
 */
export default function GlobeTourStrip({
  location,
  children,
  onExpandedChange,
  peerOpen = false,
  /** 외부에서 투어 모달 열기 (숙소→투어 CTA). 0 무시, 증가 시에만 */
  openSignal = 0,
  /** 숙소 스트립 가능 시 하단 전환 */
  onSwitchToStay = null,
  bookingPlacement = PLACE_BOOKING_PLACEMENTS.place_summary_modal,
  onExplicitClose = null,
  mobilePortalZClass = 'z-[80]',
  desktopPortalZClass = 'z-[61]',
}) {
  const { t, i18n } = useTranslation();
  const isLg = useIsLg();
  const [expanded, setExpanded] = useState(false);
  const [listFullscreen, setListFullscreen] = useState(false);
  const [showDesktopScrollTop, setShowDesktopScrollTop] = useState(false);
  const [showMobileScrollTop, setShowMobileScrollTop] = useState(false);
  const [regionState, setRegionState] = useState(() => createTourRegionState(location));
  const searchOpenedRef = useRef(false);
  const dismissedOpenSignalRef = useRef(0);
  const desktopListScrollRef = useRef(null);
  const mobileListScrollRef = useRef(null);

  const useMrtTna = useMemo(
    () => canShowMrtTnaStrip(location),
    [
      location?.slug,
      location?.name,
      location?.name_en,
      location?.name_ko,
      location?.country,
      location?.country_en,
      location?.parentCity,
      location?.isScanning,
    ]
  );
  const tourPlan = useMemo(
    () => resolveTourPlaceQuery(location),
    [
      location?.slug,
      location?.name,
      location?.name_ko,
      location?.name_en,
      location?.country,
      location?.country_en,
      location?.lat,
      location?.lng,
      location?.curation_data?.locationEn,
    ]
  );
  const gygQuery = useMemo(
    () => (useMrtTna ? null : buildGygActivitiesSearchQuery(location)),
    [
      useMrtTna,
      location?.slug,
      location?.name,
      location?.name_ko,
      location?.name_en,
      location?.country,
      location?.country_en,
      location?.lat,
      location?.lng,
      location?.curation_data?.locationEn,
    ]
  );
  const eligible =
    !location?.isScanning && (useMrtTna || Boolean(gygQuery) || Boolean(tourPlan?.liveEmpty));
  const peerStayEligible = useMemo(
    () => canShowMrtStayStrip(location) && !location?.isScanning,
    [
      location?.slug,
      location?.name,
      location?.country,
      location?.country_en,
      location?.isScanning,
      location?.lat,
      location?.lng,
    ]
  );
  const showPeerStayCta = Boolean(onSwitchToStay) && peerStayEligible;
  const name = getLocalizedPlaceName(location, i18n.language) || location?.name || '';
  const placeSlug = String(location?.slug || location?.canonical_slug || '')
    .trim()
    .toLowerCase();
  const placeKey = `${placeSlug}|${name}|${location?.lat}|${location?.lng}|${useMrtTna ? 'mrt' : 'gyg'}`;
  const placeSlugRef = useRef(placeSlug);
  const mobileOpen = !isLg && listFullscreen;
  const desktopOpen = Boolean(expanded && isLg);

  useEffect(() => {
    const slugChanged = placeSlugRef.current !== placeSlug;
    placeSlugRef.current = placeSlug;
    // 좌표·표시 이름이 늦게 오면 placeKey만 바뀐다. 그때 목록을 닫으면
    // 딥링크 신호가 그대로라 모달이 다시 열리지 않는다 (WebKit에서 다이얼로그 누락).
    if (!slugChanged) {
      if (!searchOpenedRef.current) setRegionState(createTourRegionState(location));
      return;
    }
    setExpanded(false);
    setListFullscreen(false);
    setRegionState(createTourRegionState(location));
    searchOpenedRef.current = false;
  }, [placeKey, placeSlug]);

  useEffect(() => {
    if (expanded) return;
    setRegionState(createTourRegionState(location));
    searchOpenedRef.current = false;
  }, [expanded, placeKey]);

  useEffect(() => {
    if (!expanded) setListFullscreen(false);
  }, [expanded]);

  useEffect(() => {
    if (!peerOpen) return;
    dismissedOpenSignalRef.current = openSignal || 0;
    setExpanded(false);
    setListFullscreen(false);
  }, [peerOpen, openSignal]);

  useEffect(() => {
    if (!openSignal || !eligible) return;
    if (dismissedOpenSignalRef.current === openSignal) return;
    if (!isLg) {
      setExpanded(true);
      setListFullscreen(true);
      return;
    }
    setExpanded(true);
  }, [openSignal, eligible, isLg, placeSlug]);

  useEffect(() => {
    onExpandedChange?.(Boolean(eligible && expanded));
  }, [eligible, expanded, onExpandedChange]);

  useEffect(() => {
    return () => {
      onExpandedChange?.(false);
    };
  }, [onExpandedChange]);

  useEffect(() => {
    if (!listFullscreen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [listFullscreen]);

  useEffect(() => {
    if (!desktopOpen) {
      setShowDesktopScrollTop(false);
      return undefined;
    }
    const el = desktopListScrollRef.current;
    if (!el) return undefined;
    const onScroll = () => setShowDesktopScrollTop(el.scrollTop > 180);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [desktopOpen, placeKey]);

  useEffect(() => {
    if (!mobileOpen) {
      setShowMobileScrollTop(false);
      return undefined;
    }
    const el = mobileListScrollRef.current;
    if (!el) return undefined;
    const onScroll = () => setShowMobileScrollTop(el.scrollTop > 180);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [mobileOpen, placeKey]);

  const close = useCallback(() => {
    dismissedOpenSignalRef.current = openSignal || 0;
    setRegionState(createTourRegionState(location));
    searchOpenedRef.current = false;
    setListFullscreen(false);
    setExpanded(false);
    onExplicitClose?.();
  }, [location, openSignal, onExplicitClose]);

  useServiceModalEscapeClose(Boolean(eligible && (expanded || listFullscreen)), close);

  const tourBookingUiLang = i18n.language?.startsWith('en') ? 'en' : 'ko';
  const trackTourPartnerBooking = useCallback(
    ({ provider, url, priceShown = false, service = 'tour' }) => {
      trackPlaceBookingClick({
        placeSlug,
        service,
        provider,
        placement: bookingPlacement,
        hasDates: false,
        priceShown,
        uiLang: tourBookingUiLang,
        url,
      });
    },
    [placeSlug, tourBookingUiLang, bookingPlacement],
  );

  if (!eligible) {
    if (typeof children === 'function') {
      return children({
        tourTab: null,
        eligible: false,
        expanded: false,
        close: () => {},
      });
    }
    return null;
  }

  const open = () => {
    const slug = location?.slug ? String(location.slug).trim().toLowerCase() : '';
    const { name, params } = buildServiceModalOpenEvent({ service: 'tour', from: 'button', slug });
    trackEvent(name, params);
    if (!isLg) {
      setExpanded(true);
      setListFullscreen(true);
      return;
    }
    setExpanded(true);
  };

  const toggleOpen = () => {
    if (expanded) close();
    else open();
  };

  /** PC 모달 열림: 써머리 쪽으로 접혀 모달 위에 보이며, 클릭 시 닫기 */
  const tourTabFolded = Boolean(expanded && isLg);

  const tourTab = (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls="globe-tour-strip-panel"
      aria-label={tourTabFolded ? t('place.summary.closeTourListAria') : t('place.summary.findToursAria')}
      onClick={(e) => {
        e.stopPropagation();
        toggleOpen();
      }}
      className={`absolute top-1/2 z-[2] flex h-[7.25rem] w-[2.15rem] -translate-y-1/2 flex-col items-center justify-center gap-1.5 border shadow-[0_4px_16px_rgba(249,115,22,0.28)] backdrop-blur-md transition-all duration-300 ${
        tourTabFolded
          ? '-left-[2.15rem] rounded-l-xl border-r-0 border-orange-100/80 bg-orange-500/55 text-orange-50 hover:bg-orange-500/65'
          : `-left-[2.15rem] rounded-l-xl border-r-0 ${
              expanded
                ? 'border-orange-200/70 bg-orange-500/42 text-orange-50'
                : 'border-orange-300/55 bg-orange-500/30 text-orange-50 hover:border-orange-200/70 hover:bg-orange-500/40'
            }`
      }`}
    >
      {tourTabFolded ? (
        <ChevronRight size={16} className="shrink-0" strokeWidth={2.5} aria-hidden="true" />
      ) : (
        <Ticket size={16} className="shrink-0" strokeWidth={2.25} aria-hidden="true" />
      )}
      <span
        className="text-[12px] font-bold tracking-wide"
        style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
      >
        {tourTabFolded ? t('place.summary.closeShort') : t('place.summary.findTours')}
      </span>
    </button>
  );

  const activeLocation = tourRegionLocation(regionState);
  const activeTarget = buildTourActivitiesWidgetQuery(
    activeLocation,
    regionState.activityKeyword,
  );
  const packageLink = resolveVisibleTourPackageMoreLink({
    original: location,
    active: activeLocation,
    changed: isTourRegionChanged(regionState),
    locale: i18n.language,
  });
  const showPackageMore = Boolean(packageLink);
  const showTourFooter = showPackageMore || showPeerStayCta;
  const activeName =
    getLocalizedPlaceName(activeLocation, i18n.language) || activeLocation?.name || name;
  const regionSearch = (
    <ServiceRegionSearch
      service="tour"
      tone="dark"
      layout="block"
      originalLocation={location}
      activeLocation={activeLocation}
      changed={isTourRegionChanged(regionState)}
      notice={regionState.notice}
      appliedSearchText={regionState.committedSearchText}
      onSearchClear={() =>
        setRegionState((prev) =>
          confirmTourSearch(prev, {
            activityKeyword: '',
            searchText: '',
            keywordSearchFallback: false,
          }),
        )
      }
      onCommit={(region, meta) =>
        setRegionState((prev) =>
          confirmTourSearch(prev, {
            region,
            activityKeyword: meta?.activityKeyword,
            searchText: meta?.searchText,
            keywordSearchFallback: meta?.keywordSearchFallback,
          }),
        )
      }
      onReset={() => setRegionState((prev) => resetTourRegion(prev))}
      onSearchOpen={() => {
        if (searchOpenedRef.current) return false;
        searchOpenedRef.current = true;
        return true;
      }}
    />
  );
  const showKeywordFallbackNotice =
    Boolean(regionState.activityKeyword) && Boolean(regionState.keywordSearchFallback);
  const tourRegionSearchBar = (
    <div className="relative z-20 shrink-0 border-b border-white/10 bg-black px-3 py-2.5">
      {regionSearch}
      {showKeywordFallbackNotice ? (
        <p
          data-tour-search-list-fallback=""
          className="mt-2 text-left text-[12px] leading-snug break-keep text-orange-100/75"
        >
          {t('home.serviceRegion.tour.listKeywordFallback', {
            keyword: regionState.activityKeyword,
            region: activeName,
          })}
        </p>
      ) : null}
    </div>
  );
  const widget =
    activeTarget.kind === 'mrt' ? (
      <MrtTnaActivitiesWidget
        key={`${placeKey}|${regionState.activityKeyword || ''}`}
        location={activeLocation}
        variant="open"
        showMoreLink
        linkSponsoredLabel
        activityKeyword={activeTarget.activityKeyword || regionState.activityKeyword}
        onActivityListingResolved={(meta) => {
          setRegionState((prev) => {
            if (!String(prev.activityKeyword || '').trim()) return prev;
            return {
              ...prev,
              keywordSearchFallback: Boolean(meta?.usedFallbackListing),
            };
          });
        }}
        partnerBookingPlacement={bookingPlacement}
      />
    ) : (
      <GetYourGuideActivitiesWidget
        key={`${placeKey}|${activeTarget.query || gygQuery || ''}`}
        location={activeLocation}
        query={activeTarget.query || gygQuery}
        variant="open"
        showMoreLink
        linkSponsoredLabel
        omitQueryChip
        partnerBookingPlacement={bookingPlacement}
      />
    );

  const tourScrollCss = `
      .globe-tour-strip-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(249, 115, 22, 0.45) rgba(255, 255, 255, 0.08);
      }
      .globe-tour-strip-scroll::-webkit-scrollbar {
        width: 6px;
      }
      .globe-tour-strip-scroll::-webkit-scrollbar-track {
        background: rgba(255, 255, 255, 0.06);
        border-radius: 9999px;
      }
      .globe-tour-strip-scroll::-webkit-scrollbar-thumb {
        background: rgba(249, 115, 22, 0.45);
        border-radius: 9999px;
      }
    `;

  const desktopPortal =
    desktopOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            id="globe-tour-strip-panel"
            role="region"
            aria-label={t('home.tourStrip.listRegionAria')}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`fixed ${desktopPortalZClass} left-0 top-0 bottom-0 right-[calc(2rem+400px+0.75rem)] xl:right-[calc(2rem+440px+0.75rem)] flex flex-col overflow-hidden border-2 border-orange-200/35 bg-black shadow-[0_0_28px_rgba(249,115,22,0.16)]`}
          >
            <TourPanelHeader placeName={activeName} onClose={close} density="desktop" />
            {tourRegionSearchBar}
            <div
              ref={desktopListScrollRef}
              className="globe-tour-strip-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain bg-black px-3 py-3 pb-16"
            >
              <style>{tourScrollCss}</style>
              {useMrtTna ? null : <TourPanelIntro />}
              {widget}
              {showTourFooter ? (
                <div className="mt-6 flex w-full flex-col items-center gap-3 border-t border-white/10 pt-5">
                  {showPackageMore ? (
                    <TourPackageMoreFooter
                      href={packageLink.href}
                      label={packageLink.label}
                      onPartnerBookingClick={trackTourPartnerBooking}
                    />
                  ) : null}
                  {showPeerStayCta ? (
                    <TourSwitchToStayFooter onSwitch={onSwitchToStay} />
                  ) : null}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={t('home.tourStrip.scrollTopAria')}
              onClick={() => {
                desktopListScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`absolute bottom-7 right-4 z-10 flex h-10 items-center gap-1 rounded-full border border-orange-300/50 bg-orange-500 px-3 text-black shadow-[0_4px_20px_rgba(249,115,22,0.45)] transition-all duration-300 hover:bg-orange-400 active:scale-95 ${
                showDesktopScrollTop
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-3 opacity-0'
              }`}
            >
              <ArrowUp size={16} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold">{t('home.tourStrip.scrollTop')}</span>
            </button>
          </div>,
          document.body
        )
      : null;

  const fullscreenPortal =
    mobileOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            id="globe-tour-strip-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t('home.tourStrip.listFullscreenAria')}
            className={`fixed inset-0 ${mobilePortalZClass} flex flex-col bg-black`}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <TourPanelHeader placeName={activeName} onClose={close} density="mobile" />
            {tourRegionSearchBar}
            <div
              ref={mobileListScrollRef}
              className="globe-tour-strip-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain bg-black px-3 py-3 pb-[max(5.5rem,calc(env(safe-area-inset-bottom)+3.75rem))]"
            >
              <style>{tourScrollCss}</style>
              {useMrtTna ? null : <TourPanelIntro />}
              {widget}
              {showTourFooter ? (
                <div className="mt-6 flex w-full flex-col items-center gap-3 border-t border-white/10 pt-5">
                  {showPackageMore ? (
                    <TourPackageMoreFooter
                      href={packageLink.href}
                      label={packageLink.label}
                      onPartnerBookingClick={trackTourPartnerBooking}
                    />
                  ) : null}
                  {showPeerStayCta ? (
                    <TourSwitchToStayFooter onSwitch={onSwitchToStay} />
                  ) : null}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={t('home.tourStrip.scrollTopAria')}
              onClick={() => {
                mobileListScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`absolute bottom-[max(2.25rem,calc(env(safe-area-inset-bottom)+1rem))] right-3 z-10 flex h-11 items-center gap-1 rounded-full border border-orange-300/50 bg-orange-500 px-3.5 text-black shadow-[0_4px_20px_rgba(249,115,22,0.45)] transition-all duration-300 active:scale-95 ${
                showMobileScrollTop
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-3 opacity-0'
              }`}
            >
              <ArrowUp size={18} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold">{t('home.tourStrip.scrollTop')}</span>
            </button>
          </div>,
          document.body
        )
      : null;

  if (typeof children === 'function') {
    return (
      <>
        {children({ tourTab, eligible: true, expanded, close })}
        {desktopPortal}
        {fullscreenPortal}
      </>
    );
  }

  return (
    <>
      {tourTab}
      {desktopPortal}
      {fullscreenPortal}
    </>
  );
}
