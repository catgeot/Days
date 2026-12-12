import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowUp,
  ArrowUpDown,
  BedDouble,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  LayoutGrid,
  Loader2,
  MapPin,
  Plane,
  Ticket,
  Luggage,
  Users,
  X,
} from 'lucide-react';
import { getLocalizedPlaceName } from '../../../components/PlaceCard/common/locationDisplay';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import {
  PLACE_BOOKING_PLACEMENTS,
  trackPlaceBookingClick,
} from '../../../shared/analytics/placeBookingClick.js';
import { isGateoTripWindowPersistEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  readStaySortMode,
  readTripWindow,
  writeStaySortMode,
  writeTripWindow,
} from '../../../shared/tripWindowStore.js';
import { buildServiceModalOpenEvent } from '../../../shared/serviceRegion/serviceRegionSearchModel.js';
import { useServiceModalEscapeClose } from '../../../shared/serviceRegion/useServiceModalEscapeClose.js';
import { getPlaceStayLodgingGuidance } from '../../../data/placeStayLodgingGuidance.js';
import { buildGygActivitiesSearchQuery } from '../../../components/PlaceCard/tabs/planner/locationRules';
import {
  MRT_STAY_PAGE_SIZE,
  buildMrtStayListUrl,
  canShowMrtStayStrip,
  defaultMrtStayDates,
  fetchMrtStaysForLocation,
  isMrtDomesticLocation,
  isMrtStayPriced,
  mrtStayNights,
  normalizeMrtGuestCounts,
  normalizeMrtStayDates,
} from '../../../utils/fetchMrtStays';
import { canShowMrtTnaStrip } from '../../../utils/mrtTnaQuery';
import { isCurrentMrtStayFetch } from '../../../utils/mrtStayCache';
import {
  canShowMrtPackageStrip,
  resolveMrtPackageDisplayKeyword,
  resolveMrtPackageSearchKeyword,
} from '../../../utils/mrtPackageQuery';
import {
  buildMrtPkcUrlForLocation,
  formatMrtPackageProductCtaLabel,
} from '../../../utils/mrtPackageLinks';
import {
  MRT_STAY_LOW_COUNT,
  TRIPCOM_HOTEL_TRACKING,
  buildMrtMylinkUrl,
  buildTripcomPlannerFlightUrl,
  buildTripcomHotelSearchUrl,
  getPlannerFlightArrivalIata,
  getTripcomHotelEmptyCopy,
  getTripcomHotelErrorCopy,
  resolveTripcomPartnerLocale,
} from '../../../utils/affiliate';
import StayListPartnerNotice from '../../../shared/affiliate/StayListPartnerNotice.jsx';
import StayCardBookingLink from '../../../shared/affiliate/StayCardBookingLink.jsx';
import { mrtStayCardMetaLines } from '../../../utils/mrtStayCardMeta.js';
import {
  getStayAgencyKindLabel,
  getStayAgencyDisclaimer,
  resolveStayAgencyProfile,
  withStayAgencyReferral,
} from '../../../utils/stayAgencyLinks';
import {
  getPartnerLinkTarget,
  getTripcomLinkRel,
  getTripcomPackageLinkTarget,
} from '../../../components/PlaceCard/common/partnerNavigation';
import WhiteLabelWidget from '../../../components/PlaceCard/common/WhiteLabelWidget.jsx';
import { resolveFlightDepartureIataForTrip } from '../lib/flightOriginPreference.js';
import { getAddressFromCoordinates } from '../lib/geocoding';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve';
import {
  collectMrtStayGeoSanityKeys,
  filterMrtStaysByGeoSanity,
} from '../../../utils/mrtStayQuery';
import {
  attachMrtStayDistances,
  buildNaverNearbyStayMapUrl,
  resolveMrtStayOrigin,
  stayDistanceRank,
} from '../../../utils/mrtStayDistance';
import {
  MRT_HOME_MYLINK_ID,
  MRT_PACKAGE_SHORT_URLS,
} from '../data/mrtPackageThemeLinks';
import {
  GuestStepper,
  StayRangeCalendar,
  formatStayDateLabel,
  DESKTOP_MONTHS,
} from './stayDateControls';
import Logo from './Logo';

const LG_MQ = '(min-width: 1024px)';
/** 목록 URL을 못 만들 때만 — 마이리얼트립 제휴 홈 */
const MRT_AFFILIATE_HOME_URL = MRT_PACKAGE_SHORT_URLS.home;

function getStaySortOptions(t) {
  return [
    { id: 'recommended', label: t('home.stayStrip.sort.recommended') },
    { id: 'distance_asc', label: t('home.stayStrip.sort.distanceAsc') },
    { id: 'price_asc', label: t('home.stayStrip.sort.priceAsc') },
    { id: 'price_desc', label: t('home.stayStrip.sort.priceDesc') },
    { id: 'rating_desc', label: t('home.stayStrip.sort.ratingDesc') },
  ];
}

/** 모바일 목록 열 수 — 기본 2열, 1열은 확대 */
const MOBILE_GRID_IMAGE = {
  2: 'h-[140px]',
  1: 'h-[220px]',
};
/** PC 목록 — 기본 4열, 확대는 3열 */
const DESKTOP_GRID_DENSITY = {
  default: { cols: 4, imageClassName: 'h-[172px]' },
  zoom: { cols: 3, imageClassName: 'h-[208px]' },
};

function reviewScoreNum(item) {
  const n = Number(item?.reviewScore);
  return Number.isFinite(n) ? n : -1;
}

function salePriceNum(item) {
  const n = Number(item?.salePrice);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** 이미 받은 목록만 재정렬 — API 재호출 없음 · 요금 없는 건은 가격 정렬 시 뒤로 */
function sortStayGroup(list, sortMode) {
  const arr = Array.isArray(list) ? list.slice() : [];
  if (sortMode === 'price_asc') {
    return arr.sort((a, b) => {
      const ap = salePriceNum(a);
      const bp = salePriceNum(b);
      if (ap == null && bp == null) return 0;
      if (ap == null) return 1;
      if (bp == null) return -1;
      return ap - bp;
    });
  }
  if (sortMode === 'price_desc') {
    return arr.sort((a, b) => {
      const ap = salePriceNum(a);
      const bp = salePriceNum(b);
      if (ap == null && bp == null) return 0;
      if (ap == null) return 1;
      if (bp == null) return -1;
      return bp - ap;
    });
  }
  if (sortMode === 'rating_desc') {
    return arr.sort((a, b) => reviewScoreNum(b) - reviewScoreNum(a));
  }
  if (sortMode === 'distance_asc' || sortMode === 'recommended') {
    return arr.sort((a, b) => stayDistanceRank(a) - stayDistanceRank(b));
  }
  return arr;
}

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

/** 숙소 패널 고정 헤더 — 로고 + 여행지명 (+ 닫기) */
function StayPanelHeader({
  placeName = '',
  onClose,
  loading = false,
  /** mobile fullscreen uses larger close + safe-area */
  density = 'desktop',
}) {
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
                className="shrink-0 text-amber-200/85"
                aria-hidden="true"
              />
            ) : null}
            <p
              className={`min-w-0 truncate font-bold text-amber-50 ${
                mobile ? 'text-sm' : 'text-[15px]'
              }`}
            >
              {title || (mobile ? t('home.stayStrip.panelTitleNearby') : t('home.stayStrip.panelTitle'))}
            </p>
          </div>
          {mobile && loading ? (
            <p className="truncate text-xs font-semibold text-amber-100/75">
              {t('home.stayStrip.loading')}
            </p>
          ) : null}
        </div>
        {onClose ? (
          <button
            type="button"
            aria-label={t('home.stayStrip.closeListAria')}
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

function formatPrice(n, t, language) {
  if (n == null || !Number.isFinite(Number(n)) || Number(n) <= 0) return null;
  const num = Number(n);
  const formatted = num.toLocaleString(language?.startsWith('en') ? 'en-US' : 'ko-KR');
  return t('home.stayStrip.priceFrom', { price: formatted });
}

/** Trip 항공+호텔 — 모바일 목록 툴바 전용 · `/packages/` 직링크 */
function StayFlightHotelCta({
  flightCta,
  checkIn,
  checkOut,
  adultCount,
  childCount,
  className = '',
  onPartnerBookingClick = null,
}) {
  const { t, i18n } = useTranslation();
  const openingRef = useRef(false);
  const packageUrl = useMemo(() => {
    if (!flightCta?.location) return null;
    const departureIata = flightCta.departureIata
      ? resolveFlightDepartureIataForTrip(flightCta.departureIata)
      : undefined;
    return buildTripcomPlannerFlightUrl(flightCta.location, {
      essentialGuide: flightCta.essentialGuide,
      departureIata,
      tracking: 'stay-modal-flight',
      mode: 'packages',
      departDate: checkIn,
      returnDate: checkOut,
      adultCount,
      childCount,
      partnerLocale: resolveTripcomPartnerLocale(i18n.language),
    });
  }, [flightCta, checkIn, checkOut, adultCount, childCount, i18n.language]);

  if (!flightCta?.location || !packageUrl) return null;

  const linkTarget = getTripcomPackageLinkTarget();
  const linkRel = getTripcomLinkRel(linkTarget);

  return (
    <div
      className={className}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <a
        href={packageUrl}
        target={linkTarget}
        rel={linkRel}
        aria-label={t('home.stayStrip.flightHotelAria')}
        onClick={(e) => {
          e.stopPropagation();
          if (openingRef.current) {
            e.preventDefault();
            return;
          }
          openingRef.current = true;
          window.setTimeout(() => {
            openingRef.current = false;
          }, 2000);
          onPartnerBookingClick?.({
            provider: 'tripcom',
            url: packageUrl,
            service: 'flight',
            priceShown: false,
          });
        }}
        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-sky-300/50 bg-sky-500/25 px-2.5 py-1 text-[11px] font-bold text-sky-50 no-underline transition-colors hover:border-sky-200/55 hover:bg-sky-500/40 active:scale-[0.98]"
      >
        <Plane size={13} className="shrink-0 opacity-90" aria-hidden="true" />
        <span className="break-keep">{t('home.stayStrip.flightHotelSearchCta')}</span>
      </a>
    </div>
  );
}

/**
 * 일정: 달력 「변경하기」→ 즉시 조회.
 * 인원: 헤더 「변경하기」→ 인원만 바뀌었을 때 활성·조회.
 */
function StayDateBar({
  placeName = '',
  checkIn,
  checkOut,
  todayYmd,
  adultCount,
  childCount,
  onApply,
  showClose = false,
  onClose,
  /** 패널 고정 헤더에 여행지·닫기가 있을 때 DateBar 중복 숨김 */
  embedInPanel = false,
  /** PC만 — Trip 항공+호텔 보조 CTA (모바일·항공 경로 없으면 null) */
  flightCta = null,
}) {
  const { t, i18n } = useTranslation();
  const isLg = useIsLg();
  const compactDateBar = i18n.language?.startsWith('en');
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [draftIn, setDraftIn] = useState(checkIn);
  const [draftOut, setDraftOut] = useState(checkOut);
  const [draftAdult, setDraftAdult] = useState(adultCount);
  const [draftChild, setDraftChild] = useState(childCount);
  const showFlightCta = Boolean(isLg && flightCta?.location);

  useEffect(() => {
    setDraftIn(checkIn);
    setDraftOut(checkOut);
    setDraftAdult(adultCount);
    setDraftChild(childCount);
  }, [checkIn, checkOut, adultCount, childCount]);

  const draftNights = mrtStayNights(draftIn, draftOut);
  /** 헤더 버튼 — 인원만 (일정은 달력에서 즉시 적용) */
  const guestsDirty =
    draftAdult !== adultCount || draftChild !== childCount;
  const title = embedInPanel ? '' : String(placeName || '').trim();
  const showTitleRow = Boolean(title || (showClose && !embedInPanel));

  const closeCalendar = useCallback(() => setOpen(false), []);

  const handleCalendarPick = useCallback(
    (nextIn, nextOut) => {
      setDraftIn(nextIn);
      setDraftOut(nextOut);
      setOpen(false);
      onApply?.({
        checkIn: nextIn,
        checkOut: nextOut,
        adultCount: draftAdult,
        childCount: draftChild,
      });
    },
    [onApply, draftAdult, draftChild],
  );

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      closeCalendar();
    };
    const onPointer = (e) => {
      if (!rootRef.current || rootRef.current.contains(e.target)) return;
      closeCalendar();
    };
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('touchstart', onPointer, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('touchstart', onPointer);
    };
  }, [open, closeCalendar]);

  return (
    <div
      ref={rootRef}
      className="rounded-2xl border border-amber-400/25 bg-amber-500/10 px-2.5 py-2"
    >
      {(showTitleRow) ? (
        <div className="mb-1.5 flex min-w-0 items-center gap-1.5">
          {title ? (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 px-0.5">
              <MapPin
                size={14}
                className="shrink-0 text-amber-200/85"
                aria-hidden="true"
              />
              <p className="min-w-0 truncate text-left text-[13px] font-bold text-amber-50">
                {title}
              </p>
            </div>
          ) : (
            <span className="min-w-0 flex-1" />
          )}
          {showClose && !embedInPanel ? (
            <button
              type="button"
              aria-label={t('home.stayStrip.closeListAria')}
              onClick={(e) => {
                e.stopPropagation();
                onClose?.();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white hover:bg-white/25 hover:border-white/50 active:scale-95 transition-all"
            >
              <X size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t('home.stayStrip.checkInOutAria')}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`flex min-h-[40px] w-full min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
          open
            ? 'border-amber-300/60 bg-black/55'
            : 'border-amber-300/40 bg-black/40 hover:border-amber-300/55 hover:bg-black/55'
        }`}
      >
        <CalendarDays
          size={16}
          className="shrink-0 text-amber-200/90"
          aria-hidden="true"
        />
        <span className="flex min-w-0 flex-1 items-center justify-center gap-1">
          <span className={compactDateBar ? 'sr-only' : 'shrink-0 text-[11px] font-semibold text-amber-100/80'}>
            {t('home.stayStrip.checkIn')}
          </span>
          <span className={`text-sm font-bold tabular-nums text-amber-50 ${compactDateBar ? 'shrink-0 whitespace-nowrap' : 'truncate'}`}>
            {formatStayDateLabel(draftIn)}
          </span>
        </span>
        <span
          className="shrink-0 rounded-md bg-amber-400/20 px-1.5 py-0.5 text-xs font-bold tabular-nums text-amber-100"
          aria-label={draftNights > 0 ? t('home.stayStrip.nights', { count: draftNights }) : t('home.stayStrip.schedule')}
        >
          {draftNights > 0
            ? (compactDateBar
              ? t('home.stayStrip.nightsShort', { count: draftNights })
              : t('home.stayStrip.nights', { count: draftNights }))
            : '·'}
        </span>
        <span className="flex min-w-0 flex-1 items-center justify-center gap-1">
          <span className={compactDateBar ? 'sr-only' : 'shrink-0 text-[11px] font-semibold text-amber-100/80'}>
            {t('home.stayStrip.checkOut')}
          </span>
          <span className={`text-sm font-bold tabular-nums text-amber-50 ${compactDateBar ? 'shrink-0 whitespace-nowrap' : 'truncate'}`}>
            {formatStayDateLabel(draftOut)}
          </span>
        </span>
      </button>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-1.5">
        <Users size={12} className="shrink-0 text-amber-200/75" aria-hidden="true" />
        <GuestStepper
          label={t('home.stayStrip.adult')}
          value={draftAdult}
          min={1}
          max={8}
          onChange={setDraftAdult}
        />
        <GuestStepper
          label={t('home.stayStrip.child')}
          value={draftChild}
          min={0}
          max={8}
          onChange={setDraftChild}
        />
        <button
          type="button"
          disabled={!guestsDirty}
          onClick={(e) => {
            e.stopPropagation();
            if (!guestsDirty) return;
            onApply?.({
              checkIn: draftIn,
              checkOut: draftOut,
              adultCount: draftAdult,
              childCount: draftChild,
            });
          }}
          className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-bold transition-all active:scale-95 ${
            guestsDirty
              ? 'border-amber-300/55 bg-amber-400 text-black hover:bg-amber-300'
              : 'cursor-not-allowed border-white/10 bg-white/5 text-white/35'
          }`}
        >
          {t('home.stayStrip.apply')}
        </button>
        {showFlightCta ? (
          <span
            className="ml-auto inline-flex min-w-0 max-w-full items-center gap-2 border-l border-white/15 pl-3"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <WhiteLabelWidget
              location={flightCta.location}
              essentialGuide={flightCta.essentialGuide}
              departureIata={flightCta.departureIata}
              tracking="stay-modal-flight"
              departDate={draftIn}
              returnDate={draftOut}
              adultCount={draftAdult}
              childCount={draftChild}
              customTrigger={
                <button
                  type="button"
                  aria-label={t('home.stayStrip.flightHotelAria')}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-sky-300/50 bg-sky-500/25 px-2.5 py-1 text-[11px] font-bold text-sky-50 transition-colors hover:border-sky-200/55 hover:bg-sky-500/40 active:scale-[0.98]"
                >
                  <Plane size={13} className="shrink-0 opacity-90" aria-hidden="true" />
                  <span className="break-keep">{t('home.stayStrip.flightHotelCta')}</span>
                </button>
              }
            />
            <span className="min-w-0 text-[11px] font-semibold leading-snug text-sky-50/95 break-keep">
              {t('home.stayStrip.flightHotelHint')}
            </span>
          </span>
        ) : null}
      </div>
      {open ? (
        <div className="flex w-full justify-start">
          <StayRangeCalendar
            key={`${checkIn}|${checkOut}|open|${isLg ? 'desk' : 'mob'}`}
            checkIn={checkIn}
            checkOut={checkOut}
            todayYmd={todayYmd}
            onPick={handleCalendarPick}
            onCancel={closeCalendar}
            monthsVisible={isLg ? DESKTOP_MONTHS : 1}
          />
        </div>
      ) : null}
    </div>
  );
}

function StayCard({
  item,
  price,
  /** 선택 일정 요금無 — 일정 변경 후 예약 유도 */
  dateFlexible = false,
  className = '',
  imageClassName = 'h-[112px] lg:h-[136px]',
  /** PC 확장 목록용 — 이미지·타이포 한 단계 확대 */
  size = 'md',
  /** 검색 중심점 거리 — 「종각역 350m」 */
  distanceText = '',
  onPartnerBookingClick = null,
}) {
  const { t, i18n } = useTranslation();
  const large = size === 'lg';
  const productHref = item.productUrl
    ? buildMrtMylinkUrl(item.productUrl)
    : MRT_AFFILIATE_HOME_URL;
  const { starLine } = mrtStayCardMetaLines(item, t);

  const shellClass = `flex min-h-0 flex-1 flex-col rounded-2xl border overflow-hidden transition-colors ${
    dateFlexible
      ? 'border-white/15 bg-white/5 opacity-95'
      : 'border-amber-400/30 bg-amber-500/10 hover:border-amber-300/50'
  } ${className}`;

  return (
    <StayCardBookingLink
      href={productHref}
      item={item}
      className={shellClass}
      onPartnerClick={(e, url) => {
        e.stopPropagation();
        onPartnerBookingClick?.({
          provider: 'mrt',
          url,
          priceShown: Boolean(price),
        });
      }}
    >
      <div className={`relative w-full shrink-0 bg-white/5 ${imageClassName}`}>
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt=""
            loading="lazy"
            draggable={false}
            className={`h-full w-full object-cover ${dateFlexible ? 'opacity-80' : ''}`}
          />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center text-white/30 ${
              large ? 'text-xs' : 'text-[10px]'
            }`}
          >
            No image
          </div>
        )}
      </div>
      <div className={`${large ? 'space-y-1 p-2.5 pb-2' : 'space-y-0.5 p-2 pb-1.5'}`}>
        <p
          className={`line-clamp-2 break-keep font-semibold leading-snug text-white ${
            large ? 'text-[13px]' : 'text-[11px]'
          }`}
        >
          {item.itemName}
        </p>
        {starLine ? (
          <p
            className={`truncate text-amber-100/70 ${
              large ? 'text-[11px]' : 'text-[10px]'
            }`}
          >
            {starLine}
          </p>
        ) : null}
        {distanceText ? (
          <p
            className={`truncate font-semibold text-amber-100/75 ${
              large ? 'text-[11px]' : 'text-[10px]'
            }`}
          >
            {distanceText}
          </p>
        ) : null}
        <div className="flex min-w-0 items-center justify-between gap-1">
          {item.reviewScore ? (
            <span
              className={`tabular-nums text-amber-100/80 ${large ? 'text-xs' : 'text-[10px]'}`}
            >
              ★ {item.reviewScore}
            </span>
          ) : (
            <span />
          )}
          {price ? (
            <span
              className={`truncate font-bold tabular-nums text-white/90 ${
                large ? 'text-xs' : 'text-[10px]'
              }`}
            >
              {price}
            </span>
          ) : dateFlexible ? (
            <span
              className={`truncate font-semibold text-amber-100/70 ${
                large ? 'text-xs' : 'text-[10px]'
              }`}
            >
              {t('home.stayStrip.bookAfterAdjust')}
            </span>
          ) : null}
        </div>
      </div>
    </StayCardBookingLink>
  );
}

function StayGridDensityToggle({ variant, value, onChange, className = '', activeClassName = '' }) {
  const { t } = useTranslation();
  const isZoomed =
    variant === 'desktop' ? value === 'zoom' : value === 1;
  const nextValue =
    variant === 'desktop'
      ? isZoomed
        ? 'default'
        : 'zoom'
      : isZoomed
        ? 2
        : 1;
  const label = isZoomed ? t('home.stayStrip.gridDefault') : t('home.stayStrip.gridZoom');

  return (
    <button
      type="button"
      aria-pressed={isZoomed}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange?.(nextValue);
      }}
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center ${
        isZoomed ? activeClassName : className
      }`}
    >
      <LayoutGrid size={14} strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
}

function StayListToolbar({
  count,
  sortMode,
  onSortChange,
  listUrl,
  densityVariant = 'mobile',
  densityValue,
  onDensityChange,
  flightCta = null,
  flightCheckIn,
  flightCheckOut,
  flightAdultCount,
  flightChildCount,
  naverMapUrl = null,
  onPartnerBookingClick = null,
}) {
  const { t } = useTranslation();
  const href = listUrl || MRT_AFFILIATE_HOME_URL;
  const ctrl =
    'rounded-lg border border-amber-200/55 bg-amber-500/15 text-amber-50/95 transition-colors hover:border-amber-100/75 hover:bg-amber-500/28 hover:text-amber-50';
  const ctrlOn =
    'rounded-lg border border-amber-100/80 bg-amber-500/40 text-amber-50 transition-colors';
  const isMobile = densityVariant === 'mobile';
  const showMobileFlightCta = Boolean(isMobile && flightCta?.location);

  return (
    <div className="mt-1 mb-4 flex min-w-0 flex-wrap items-center justify-between gap-1.5 px-0.5">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {showMobileFlightCta ? (
          <StayFlightHotelCta
            flightCta={flightCta}
            checkIn={flightCheckIn}
            checkOut={flightCheckOut}
            adultCount={flightAdultCount}
            childCount={flightChildCount}
            onPartnerBookingClick={onPartnerBookingClick}
          />
        ) : (
          <>
            {count ? (
              <p className="shrink-0 text-xs font-semibold tabular-nums text-amber-100/80">
                {t('home.stayStrip.countPlaces', { count })}
              </p>
            ) : null}
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={(e) => {
                e.stopPropagation();
                onPartnerBookingClick?.({
                  provider: 'mrt',
                  url: href,
                  priceShown: false,
                });
              }}
              className={`inline-flex shrink-0 items-center px-2.5 py-1 text-[11px] font-semibold active:scale-[0.98] ${ctrl}`}
            >
              {t('home.stayStrip.viewOnMrt')}
            </a>
          </>
        )}
        {naverMapUrl ? (
          <a
            href={naverMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('home.stayStrip.naverNearbyStaysAria')}
            onClick={(e) => e.stopPropagation()}
            className={`inline-flex min-w-0 shrink-0 items-center gap-1 px-2.5 py-1 text-[11px] font-semibold active:scale-[0.98] ${ctrl}`}
          >
            <MapPin size={11} className="shrink-0 opacity-80" aria-hidden="true" />
            <span className="break-keep">{t('home.stayStrip.naverNearbyStays')}</span>
          </a>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <StayGridDensityToggle
          variant={densityVariant}
          value={densityValue}
          onChange={onDensityChange}
          className={ctrl}
          activeClassName={ctrlOn}
        />
        <label className="relative flex shrink-0 items-center">
          <span className="sr-only">{t('home.stayStrip.sortAria')}</span>
          <ArrowUpDown
            size={11}
            className="pointer-events-none absolute left-1.5 text-amber-100/75"
            aria-hidden="true"
          />
          <select
            value={sortMode}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              e.stopPropagation();
              onSortChange?.(e.target.value);
            }}
            className={`appearance-none py-1 pl-5 pr-5 text-[11px] font-semibold outline-none focus:border-amber-100/80 ${ctrl}`}
          >
            {getStaySortOptions(t).map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-zinc-900 text-white">
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

/** 공신력 있는 관광청·여행사 안내 링크 — 신뢰(중립 화이트) · 큰 탭 영역 · Trip CTA와 구분 */
function StayAgencyGuideLinks({
  profile,
  linkTarget,
  linkRel,
  compact = false,
  className = '',
}) {
  const { t } = useTranslation();
  if (!profile?.links?.length) return null;
  const titleClass = compact
    ? 'break-keep text-[11px] font-semibold tracking-wide text-slate-100/90'
    : 'break-keep text-[13px] font-semibold tracking-wide text-slate-100';
  const linkClass = compact
    ? 'group flex w-full min-h-[44px] items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-left text-slate-800 shadow-sm transition-colors hover:bg-slate-50 active:bg-slate-100'
    : 'group flex w-full min-h-[48px] items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left text-slate-800 shadow-sm transition-colors hover:bg-slate-50 active:bg-slate-100';

  return (
    <div
      className={`flex w-full max-w-sm flex-col items-stretch gap-2.5 lg:max-w-md ${className}`.trim()}
    >
      <p className={`${titleClass} text-center`}>{t('home.stayStrip.officialGuide')}</p>
      <div className="flex w-full flex-col gap-2">
        {profile.links.map((link) => {
          const kindLabel = getStayAgencyKindLabel(link.kind);
          return (
            <a
              key={`${link.kind}:${link.href}`}
              href={withStayAgencyReferral(link.href)}
              target={linkTarget}
              rel={linkRel}
              onClick={(e) => e.stopPropagation()}
              className={linkClass}
              aria-label={`${link.name}. ${kindLabel}`}
            >
              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate font-semibold leading-snug ${
                    compact ? 'text-[13px]' : 'text-[14px]'
                  }`}
                >
                  {link.name}
                </span>
                <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                  {kindLabel}
                </span>
              </span>
              <ExternalLink
                size={compact ? 14 : 16}
                className="shrink-0 text-slate-400 transition-colors group-hover:text-slate-600"
                aria-hidden
              />
            </a>
          );
        })}
      </div>
      <p className="break-keep text-center text-[10px] font-medium leading-relaxed text-white/50">
        {getStayAgencyDisclaimer()}
      </p>
    </div>
  );
}

/** 정보 희소 여행지 — MRT 목록이 있어도 공식 관광청을 하단에 상시 노출 */
function StayAgencyAlwaysFooter({
  profile,
  linkTarget,
  linkRel,
  compact = false,
}) {
  const { t } = useTranslation();
  if (!profile?.alwaysShow || !profile?.links?.length) return null;
  return (
    <div className="mt-4 flex flex-col items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3 py-3.5 text-center">
      <p className="break-keep text-[11px] font-medium leading-relaxed text-white/70 lg:text-[12px]">
        {t('home.stayStrip.sparseInfoNote')}
      </p>
      <StayAgencyGuideLinks
        profile={profile}
        linkTarget={linkTarget}
        linkRel={linkRel}
        compact={compact}
      />
    </div>
  );
}

/** 목록 스크롤 끝 — 마이리얼트립 더 보기 아래 트립닷컴 숙소 검색 */
function StayMrtMoreFooter({
  href,
  tripcomHref,
  tripcomTarget,
  tripcomRel,
  compact = false,
  onPartnerBookingClick = null,
}) {
  const { t } = useTranslation();
  if (!href && !tripcomHref) return null;
  const linkClass = compact
    ? 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold underline-offset-2 transition-colors hover:underline'
    : 'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-semibold underline-offset-2 transition-colors hover:underline';
  return (
    <div className="mt-6 flex w-full flex-col items-center gap-1.5 pt-1">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={(e) => {
            e.stopPropagation();
            onPartnerBookingClick?.({
              provider: 'mrt',
              url: href,
              priceShown: false,
            });
          }}
          className={`${linkClass} text-amber-100/75 hover:text-amber-50`}
        >
          <span>{t('home.stayStrip.viewMoreOnMrt')}</span>
          <ExternalLink size={compact ? 12 : 13} className="shrink-0 opacity-70" aria-hidden />
        </a>
      ) : null}
      {tripcomHref ? (
        <a
          href={tripcomHref}
          target={tripcomTarget}
          rel={tripcomRel}
          onClick={(e) => {
            e.stopPropagation();
            onPartnerBookingClick?.({
              provider: 'tripcom',
              url: tripcomHref,
              priceShown: false,
            });
          }}
          className={`${linkClass} text-sky-100/80 hover:text-sky-50`}
        >
          <span>{t('home.stayStrip.searchStaysOnTripcom')}</span>
          <ExternalLink size={compact ? 12 : 13} className="shrink-0 opacity-70" aria-hidden />
        </a>
      ) : null}
    </div>
  );
}

/** 숙소 → 투어 모달 전환 (인라인 목록 없음) */
function StaySwitchToTourFooter({ onSwitch, compact = false }) {
  const { t } = useTranslation();
  if (typeof onSwitch !== 'function') return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSwitch();
      }}
      className={`inline-flex max-w-full items-center justify-center gap-2 rounded-xl border border-orange-300/40 bg-orange-500/15 font-semibold text-orange-50 shadow-[0_2px_12px_rgba(249,115,22,0.12)] backdrop-blur-sm transition-colors hover:border-orange-200/55 hover:bg-orange-500/25 active:scale-[0.98] ${
        compact
          ? 'px-3.5 py-2.5 text-[12px]'
          : 'px-4 py-3 text-[13px]'
      }`}
    >
      <Ticket size={compact ? 15 : 16} className="shrink-0 text-orange-200/90" strokeWidth={2.25} aria-hidden />
      <span className="break-keep">{t('home.stayStrip.switchToTour')}</span>
    </button>
  );
}

/** 숙소 모달 하단 — 패키지 /pkc 검색 (목록 API 없음 · 새 탭) */
function StayPackageMoreFooter({ location, compact = false, onPartnerBookingClick = null }) {
  const { i18n } = useTranslation();
  if (!canShowMrtPackageStrip(location)) return null;
  const keyword = resolveMrtPackageSearchKeyword(location);
  const displayKeyword = resolveMrtPackageDisplayKeyword(location, i18n.language);
  const href = buildMrtPkcUrlForLocation(location, {
    utmContent: 'stay-package-more',
  });
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      onClick={(e) => {
        e.stopPropagation();
        onPartnerBookingClick?.({
          provider: 'mrt',
          url: href,
          service: 'tour',
          priceShown: false,
        });
      }}
      className={`inline-flex max-w-full items-center justify-center gap-2 rounded-xl border border-teal-300/40 bg-teal-500/15 font-semibold text-teal-50 shadow-[0_2px_12px_rgba(20,184,166,0.12)] backdrop-blur-sm transition-colors hover:border-teal-200/55 hover:bg-teal-500/25 active:scale-[0.98] ${
        compact
          ? 'px-3.5 py-2.5 text-[12px]'
          : 'px-4 py-3 text-[13px]'
      }`}
    >
      <Luggage
        size={compact ? 15 : 16}
        className="shrink-0 text-teal-200/90"
        strokeWidth={2.25}
        aria-hidden
      />
      <span className="break-keep">
        {formatMrtPackageProductCtaLabel(keyword, { displayKeyword })}
      </span>
      <ExternalLink size={compact ? 12 : 14} className="shrink-0 opacity-80" aria-hidden />
    </a>
  );
}

function StayModalExtraFooter({
  location,
  onSwitchToTour,
  showPeerTourCta,
  compact = false,
  onPartnerBookingClick = null,
}) {
  const showPackage = canShowMrtPackageStrip(location);
  if (!showPackage && !showPeerTourCta) return null;
  return (
    <div
      className={`flex w-full flex-col items-center gap-3 border-t border-white/10 ${
        compact ? 'mt-5 pt-4' : 'mt-6 pt-5'
      }`}
    >
      {showPackage ? (
        <StayPackageMoreFooter
          location={location}
          compact={compact}
          onPartnerBookingClick={onPartnerBookingClick}
        />
      ) : null}
      {showPeerTourCta ? (
        <StaySwitchToTourFooter onSwitch={onSwitchToTour} compact={compact} />
      ) : null}
    </div>
  );
}

/** MRT 저재고(요금 있는 숙소 ≤5) — 목록 하단 공식 안내 + Trip.com (MRT 더 보기 제외) */
function StayLowInventoryFooter({
  href,
  linkTarget,
  linkRel,
  ctaClassName,
  agencyProfile = null,
  /** API 목록 중 요금 없는 건이 더 있으면 일정 변경 안내 */
  moreWithDateChange = false,
  onPartnerBookingClick = null,
}) {
  const { t } = useTranslation();
  if (!href && !agencyProfile?.links?.length) return null;
  const hasAgency = Boolean(agencyProfile?.links?.length);
  return (
    <div
      className={`mt-4 flex flex-col items-center gap-3 rounded-xl px-3 py-4 text-center ${
        hasAgency
          ? 'border border-white/15 bg-white/5'
          : 'border border-sky-300/25 bg-sky-500/10'
      }`}
    >
      {/* 모바일: 문장 단위 2줄 · PC: 한 줄(폭 확대) */}
      <p className="w-full max-w-sm text-[12px] font-medium leading-relaxed text-white/75 lg:max-w-xl lg:whitespace-nowrap">
        {moreWithDateChange ? (
          <>
            <span className="block lg:inline">
              {t('home.stayStrip.lowInventoryFewBookable')}
            </span>
            <span className="mt-0.5 block lg:mt-0 lg:inline">
              <span className="hidden lg:inline"> </span>
              {t('home.stayStrip.lowInventoryFlexibleShown')}
            </span>
          </>
        ) : hasAgency ? (
          <>
            <span className="block lg:inline">{t('home.stayStrip.lowInventoryMrtLow')}</span>
            <span className="mt-0.5 block lg:mt-0 lg:inline">
              <span className="hidden lg:inline"> </span>
              {t('home.stayStrip.lowInventoryAgencyTrip')}
            </span>
          </>
        ) : (
          <>
            <span className="block lg:inline">{t('home.stayStrip.lowInventoryMrtLow')}</span>
            <span className="mt-0.5 block lg:mt-0 lg:inline">
              <span className="hidden lg:inline"> </span>
              {t('home.stayStrip.lowInventoryTripOnly')}
            </span>
          </>
        )}
      </p>
      {hasAgency ? (
        <StayAgencyGuideLinks
          profile={agencyProfile}
          linkTarget={linkTarget}
          linkRel={linkRel}
          compact
        />
      ) : null}
      {href ? (
        <div
          className={`flex w-full flex-col items-center gap-1.5 ${
            hasAgency ? 'max-w-sm lg:max-w-md' : ''
          }`}
        >
          {hasAgency ? (
            <p className="break-keep text-[10px] font-medium text-white/55">{t('home.stayStrip.orStayOta')}</p>
          ) : null}
          <a
            href={href}
            target={linkTarget}
            rel={linkRel}
            onClick={(e) => {
              e.stopPropagation();
              onPartnerBookingClick?.({
                provider: 'tripcom',
                url: href,
                priceShown: false,
              });
            }}
            className={ctaClassName}
          >
            <span>{t('home.stayStrip.searchOnTripcom')}</span>
            {hasAgency ? (
              <ExternalLink size={13} className="shrink-0 opacity-80" aria-hidden />
            ) : null}
          </a>
        </div>
      ) : null}
    </div>
  );
}

/**
 * 전체 목록을 요금有→無로 나눈 뒤 정렬. 더보기·정렬은 이 순서 기준(페이지가 아님).
 * @returns {{ item: object, dateFlexible: boolean }[]}
 */
function orderStayItemsForDisplay(items, sortMode = 'recommended') {
  const priced = [];
  const flexible = [];
  for (const item of items || []) {
    if (isMrtStayPriced(item)) priced.push(item);
    else flexible.push(item);
  }
  const pricedSorted = sortStayGroup(priced, sortMode);
  const flexibleSorted = sortStayGroup(
    flexible,
    sortMode === 'price_asc' || sortMode === 'price_desc' ? 'recommended' : sortMode,
  );
  return [
    ...pricedSorted.map((item) => ({ item, dateFlexible: false })),
    ...flexibleSorted.map((item) => ({ item, dateFlexible: true })),
  ];
}

function StayCardsGrid({
  items,
  sortMode = 'recommended',
  /** 정렬된 전체 중 앞에서부터 노출 개수 */
  visibleCount = MRT_STAY_PAGE_SIZE,
  imageClassName,
  cardClassName = 'w-auto min-w-0',
  cardSize = 'md',
  onPartnerBookingClick = null,
}) {
  const { t, i18n } = useTranslation();
  const ordered = orderStayItemsForDisplay(items, sortMode);
  const visible = ordered.slice(0, Math.max(0, visibleCount));
  const pricedInFull = ordered.some((row) => !row.dateFlexible);
  const firstFlexibleIdx = visible.findIndex((row) => row.dateFlexible);

  return (
    <>
      {visible.map(({ item, dateFlexible }, index) => (
        <Fragment key={item.itemId}>
          {dateFlexible && index === firstFlexibleIdx ? (
            <div className="col-span-full mt-2 mb-0.5">
              <div className="rounded-xl border border-amber-300/35 bg-amber-500/15 px-3 py-2.5">
                <p className="break-keep text-[12px] font-extrabold leading-snug tracking-tight text-amber-50 lg:text-[13px]">
                  {pricedInFull
                    ? t('home.stayStrip.flexibleSectionTitle')
                    : t('home.stayStrip.noBookableTitle')}
                </p>
                <p className="mt-0.5 break-keep text-[11px] font-medium leading-snug text-amber-100/85 lg:text-[12px]">
                  {pricedInFull
                    ? t('home.stayStrip.flexibleSectionHint')
                    : t('home.stayStrip.flexibleOnlyHint')}
                </p>
              </div>
            </div>
          ) : null}
          <StayCard
            item={item}
            price={formatPrice(item.salePrice, t, i18n.language)}
            dateFlexible={dateFlexible}
            className={cardClassName}
            imageClassName={imageClassName}
            size={cardSize}
            distanceText={item.distanceLabel || ''}
            onPartnerBookingClick={onPartnerBookingClick}
          />
        </Fragment>
      ))}
    </>
  );
}

/** 메모리 목록(최대 50)을 PAGE_SIZE씩 더 펼침 — 외부 MRT 링크와 별개 */
function StayListLoadMore({ remaining, onLoadMore, compact = false }) {
  const { t } = useTranslation();
  if (!(remaining > 0) || typeof onLoadMore !== 'function') return null;
  const next = Math.min(MRT_STAY_PAGE_SIZE, remaining);
  return (
    <div className="mt-6 flex w-full flex-col items-center pt-1">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onLoadMore();
        }}
        className={
          compact
            ? 'inline-flex h-9 items-center justify-center gap-1 rounded-full border border-amber-300/70 bg-amber-500 px-3.5 text-[11px] font-extrabold text-black shadow-[0_2px_12px_rgba(245,158,11,0.35)] transition-colors hover:bg-amber-400 active:scale-[0.98]'
            : 'inline-flex h-9 items-center justify-center gap-1 rounded-full border border-amber-300/70 bg-amber-500 px-4 text-[12px] font-extrabold text-black shadow-[0_2px_12px_rgba(245,158,11,0.35)] transition-colors hover:bg-amber-400 active:scale-[0.98]'
        }
      >
        <span>{t('home.stayStrip.loadMore', { count: next })}</span>
        <ChevronDown size={compact ? 13 : 14} strokeWidth={2.5} className="shrink-0" aria-hidden />
      </button>
    </div>
  );
}

function hasStayAdminLadder(admin) {
  if (!admin || typeof admin !== 'object') return false;
  return Boolean(admin.city || admin.cityEn || admin.county || admin.state);
}

async function withStayAdmin(location) {
  if (!location || hasStayAdminLadder(location.stayAdmin)) return location;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return location;
  try {
    const addr = await getAddressFromCoordinates(lat, lng);
    if (!addr) return location;
    return {
      ...location,
      stayAdmin: addr.stayAdmin || location.stayAdmin,
      country: isPlaceholderCountry(location.country)
        ? addr.country || location.country
        : location.country,
      country_en: isPlaceholderCountry(location.country_en)
        ? addr.country_en || location.country_en
        : location.country_en,
    };
  } catch {
    return location;
  }
}

/**
 * Summary「숙소 찾기」토글 — 펼칠 때만 MRT 카드.
 * children({ toggle, mobilePanel, expanded }) 로 카드 안 그리드에 토글 배치.
 * PC: body 포털 전폭 · 모바일: 버튼 → 전체화면 모달(일정·목록).
 */
export default function GlobeStayStrip({
  location,
  hidden = false,
  children,
  onExpandedChange,
  peerOpen = false,
  /** 외부에서 숙소 모달 열기 (투어→숙소 CTA). 0 무시, 증가 시에만 */
  openSignal = 0,
  /** 투어 스트립 가능 시 하단 전환 */
  onSwitchToTour = null,
  essentialGuide = null,
  flightOriginIata = null,
  canPreviewFlightRoute: canPreviewFlightRouteProp = false,
  bookingPlacement = PLACE_BOOKING_PLACEMENTS.place_summary_modal,
  onExplicitClose = null,
  mobilePortalZClass = 'z-[80]',
  desktopPortalZClass = 'z-[61]',
}) {
  const { t, i18n } = useTranslation();
  const isLg = useIsLg();
  const [expanded, setExpanded] = useState(false);
  const [listFullscreen, setListFullscreen] = useState(false);
  const [items, setItems] = useState(null);
  /** Edge 응답 region·usedKeyword — MRT 사이트 목록 딥링크용 */
  const [mrtListMeta, setMrtListMeta] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | empty | error
  const [stayDates, setStayDates] = useState(() => {
    const stored = readTripWindow();
    if (stored) {
      return { checkIn: stored.checkIn, checkOut: stored.checkOut };
    }
    return defaultMrtStayDates();
  });
  const [guests, setGuests] = useState(() => {
    const stored = readTripWindow();
    if (stored) {
      return normalizeMrtGuestCounts(stored.adults, stored.children);
    }
    return normalizeMrtGuestCounts(2, 0);
  });
  const initialSlugForSort = location?.slug
    ? String(location.slug).trim().toLowerCase()
    : '';
  const [sortMode, setSortMode] = useState(
    () => readStaySortMode(initialSlugForSort) || 'recommended',
  );
  const bookingRestoreTrackedRef = useRef(false);
  /** 정렬된 전체 중 노출 개수 — 더보기로 PAGE_SIZE씩 증가 */
  const [visibleCount, setVisibleCount] = useState(MRT_STAY_PAGE_SIZE);
  /** 모바일 목록 열 — 2(기본) | 1 */
  const [mobileGridCols, setMobileGridCols] = useState(2);
  /** PC 목록 밀도 — default(4열) | zoom(3열 확대) */
  const [desktopGridDensity, setDesktopGridDensity] = useState('default');
  const [showMobileScrollTop, setShowMobileScrollTop] = useState(false);
  const [showDesktopScrollTop, setShowDesktopScrollTop] = useState(false);
  const fetchedKeyRef = useRef('');
  const inflightKeyRef = useRef('');
  const fetchKeyRef = useRef('');
  const mobileListScrollRef = useRef(null);
  const desktopListScrollRef = useRef(null);

  const slug = location?.slug ? String(location.slug).trim().toLowerCase() : '';
  const name = getLocalizedPlaceName(location, i18n.language) || location?.name || '';
  const country = location?.country || '';
  const isScanning = Boolean(location?.isScanning);
  const lodgingGuidance = getPlaceStayLodgingGuidance(slug);
  const guidanceOnly = Boolean(lodgingGuidance);
  const placeKey = `${slug}|${name}|${country}|${location?.lat}|${location?.lng}`;
  const datesKey = `${stayDates.checkIn}|${stayDates.checkOut}`;
  const guestsKey = `a${guests.adultCount}c${guests.childCount}`;
  const fetchKey = `${placeKey}|${datesKey}|${guestsKey}`;
  fetchKeyRef.current = fetchKey;
  const eligible =
    (guidanceOnly || canShowMrtStayStrip(location, { hidden })) && !isScanning;
  const peerTourEligible = useMemo(() => {
    if (isScanning) return false;
    if (canShowMrtTnaStrip(location)) return true;
    return Boolean(buildGygActivitiesSearchQuery(location));
  }, [
    isScanning,
    location?.slug,
    location?.name,
    location?.name_en,
    location?.name_ko,
    location?.country,
    location?.country_en,
    location?.parentCity,
    location?.curation_data?.locationEn,
  ]);
  const showPeerTourCta =
    Boolean(onSwitchToTour) &&
    peerTourEligible &&
    (status === 'ready' || status === 'empty' || status === 'error');
  const todayYmd = (() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  })();
  const mobileOpen = !isLg && listFullscreen;

  useEffect(() => {
    setExpanded(false);
    setListFullscreen(false);
    setItems(null);
    setMrtListMeta(null);
    setStatus('idle');
    if (isGateoTripWindowPersistEnabled()) {
      setSortMode(readStaySortMode(slug) || 'recommended');
    } else {
      setSortMode('recommended');
    }
    setVisibleCount(MRT_STAY_PAGE_SIZE);
    fetchedKeyRef.current = '';
    inflightKeyRef.current = '';
  }, [placeKey, slug]);

  useEffect(() => {
    if (bookingRestoreTrackedRef.current || !isGateoTripWindowPersistEnabled()) return;
    const stored = readTripWindow();
    if (!stored) return;
    bookingRestoreTrackedRef.current = true;
    const ageMin = Math.max(
      0,
      Math.floor((Date.now() - stored.updatedAt) / 60000),
    );
    trackEvent('booking_condition_restore', {
      service: 'stay',
      slug: slug || undefined,
      age_min: ageMin,
    });
  }, [slug]);

  useEffect(() => {
    if (!expanded) setListFullscreen(false);
  }, [expanded]);

  useEffect(() => {
    if (!peerOpen) return;
    setExpanded(false);
    setListFullscreen(false);
  }, [peerOpen]);

  useEffect(() => {
    if (!openSignal || !eligible) return;
    if (!isLg) {
      setExpanded(true);
      setListFullscreen(true);
      return;
    }
    setExpanded(true);
  }, [openSignal, eligible, isLg]);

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
  }, [mobileOpen, status, items]);

  const desktopOpen = Boolean(expanded && isLg);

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
  }, [desktopOpen, status, items]);

  // fetchKey already encodes place+dates+guests. location identity must not abort Photon.
  useEffect(() => {
    if (!eligible || !expanded || getPlaceStayLodgingGuidance(slug)) return undefined;
    if (fetchedKeyRef.current === fetchKey) return undefined;
    if (inflightKeyRef.current === fetchKey) return undefined;

    const keyAtStart = fetchKey;
    const loc = location;
    const dates = stayDates;
    const guestCounts = guests;
    const placeName = name;
    inflightKeyRef.current = keyAtStart;
    setStatus('loading');

    (async () => {
      const locForFetch = await withStayAdmin(loc);
      let listed = false;
      const applyResult = (result) => {
        if (!isCurrentMrtStayFetch(fetchKeyRef.current, keyAtStart)) return;
        if (result?.checkIn && result?.checkOut) {
          const synced = normalizeMrtStayDates(result.checkIn, result.checkOut);
          setStayDates((prev) =>
            prev.checkIn === synced.checkIn && prev.checkOut === synced.checkOut
              ? prev
              : synced
          );
        }
        if (result?.items?.length) {
          setItems(result.items);
          if (!listed) setVisibleCount(MRT_STAY_PAGE_SIZE);
          listed = true;
          setMrtListMeta({
            regionId: result.region?.regionId ?? null,
            keyword: result.usedKeyword || placeName || '',
            isDomestic: isMrtDomesticLocation(locForFetch),
            moreWithDateChange: Boolean(result.moreWithDateChange),
            listedCount: Number(result.listedCount) || result.items.length,
            bookableCount:
              Number(result.bookableCount) >= 0
                ? Number(result.bookableCount)
                : result.items.length,
          });
          setStatus('ready');
        } else {
          setItems(null);
          setMrtListMeta(null);
          setVisibleCount(MRT_STAY_PAGE_SIZE);
          setStatus(result == null ? 'error' : 'empty');
        }
      };
      const result = await fetchMrtStaysForLocation(locForFetch, {
        ...dates,
        ...guestCounts,
        onPartialResult: applyResult,
      });
      applyResult(result);
      if (isCurrentMrtStayFetch(fetchKeyRef.current, keyAtStart)) {
        fetchedKeyRef.current = keyAtStart;
        inflightKeyRef.current = '';
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchKey captures location+dates+guests
  }, [eligible, expanded, fetchKey]);

  const lodgingGuidancePanel = useMemo(() => {
    if (!lodgingGuidance) return null;
    const en = String(i18n.language || '').toLowerCase().startsWith('en');
    const before = en ? lodgingGuidance.messageBefore_en : lodgingGuidance.messageBefore_ko;
    const after = en ? lodgingGuidance.messageAfter_en : lodgingGuidance.messageAfter_ko;
    const linkLabel = en ? lodgingGuidance.linkLabel_en : lodgingGuidance.linkLabel_ko;
    const href = `/place/${lodgingGuidance.linkSlug}`;
    return (
      <div className="flex min-h-[min(360px,calc(100%-5rem))] w-full flex-col items-center justify-center px-4 py-10 text-center">
        <p className="max-w-md break-keep text-[14px] font-medium leading-relaxed text-white/85 lg:text-[15px]">
          {before}
          <a
            href={href}
            className="font-bold text-amber-200 underline underline-offset-2 hover:text-amber-100"
          >
            {linkLabel}
          </a>
          {after}
        </p>
      </div>
    );
  }, [lodgingGuidance, i18n.language]);

  const applyStayFilters = useCallback((next) => {
    const dates = normalizeMrtStayDates(next?.checkIn, next?.checkOut);
    const nextGuests = normalizeMrtGuestCounts(next?.adultCount, next?.childCount);
    setStayDates((prev) => {
      if (prev.checkIn === dates.checkIn && prev.checkOut === dates.checkOut) return prev;
      return dates;
    });
    setGuests((prev) => {
      if (
        prev.adultCount === nextGuests.adultCount &&
        prev.childCount === nextGuests.childCount
      ) {
        return prev;
      }
      return nextGuests;
    });
    writeTripWindow({
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      adults: nextGuests.adultCount,
      children: nextGuests.childCount,
    });
    fetchedKeyRef.current = '';
    inflightKeyRef.current = '';
  }, []);

  const handleSortModeChange = useCallback(
    (mode) => {
      const next = String(mode || '').trim() || 'recommended';
      setSortMode(next);
      writeStaySortMode(slug, next);
    },
    [slug],
  );

  const loadMoreStays = useCallback(() => {
    setVisibleCount((prev) => prev + MRT_STAY_PAGE_SIZE);
  }, []);

  const openMobileFullscreen = useCallback(() => {
    setExpanded(true);
    setListFullscreen(true);
  }, []);

  const closeStayModal = useCallback(() => {
    setListFullscreen(false);
    setExpanded(false);
    onExplicitClose?.();
  }, [onExplicitClose]);

  useServiceModalEscapeClose(Boolean(eligible && (expanded || listFullscreen)), closeStayModal);

  const stayOrigin = useMemo(
    () => resolveMrtStayOrigin(location, name),
    [location, name],
  );

  const rankedItems = useMemo(() => {
    const ranked = attachMrtStayDistances(items, stayOrigin);
    if (!isMrtDomesticLocation(location)) return ranked;
    return filterMrtStaysByGeoSanity(ranked, stayOrigin, {
      isDomestic: true,
      originKeys: collectMrtStayGeoSanityKeys(location),
    });
  }, [items, stayOrigin, location]);

  const naverNearbyStayUrl = useMemo(() => {
    if (!isMrtDomesticLocation(location)) return null;
    if (!stayOrigin) return null;
    return buildNaverNearbyStayMapUrl({
      lat: stayOrigin.lat,
      lng: stayOrigin.lng,
      query: name,
    });
  }, [location, name, stayOrigin]);

  const stayBookingPlaceSlug = String(location?.slug || '').trim().toLowerCase();
  const stayBookingHasDates = Boolean(stayDates.checkIn && stayDates.checkOut);
  const stayBookingUiLang = i18n.language?.startsWith('en') ? 'en' : 'ko';
  const trackStayPartnerBooking = useCallback(
    ({ provider, url, priceShown = false, service = 'stay' }) => {
      trackPlaceBookingClick({
        placeSlug: stayBookingPlaceSlug,
        service,
        provider,
        placement: bookingPlacement,
        hasDates: stayBookingHasDates,
        priceShown,
        uiLang: stayBookingUiLang,
        url,
      });
    },
    [stayBookingPlaceSlug, stayBookingHasDates, stayBookingUiLang, bookingPlacement],
  );

  if (!eligible) {
    if (typeof children === 'function') {
      return children({
        toggle: null,
        mobilePanel: null,
        eligible: false,
        expanded: false,
        close: () => {},
      });
    }
    return null;
  }

  const stayFlightArrivalIata = getPlannerFlightArrivalIata(location, { essentialGuide });
  /** PC 일정 바 + 모바일 툴바 — 써머리 항공 경로 게이트와 동일 · 도착 IATA 없으면 숨김 */
  const stayFlightCta =
    canPreviewFlightRouteProp && stayFlightArrivalIata
      ? {
          location,
          essentialGuide,
          departureIata: flightOriginIata,
        }
      : null;

  const renderDateBar = (opts = {}) => (
    <StayDateBar
      placeName={name}
      checkIn={stayDates.checkIn}
      checkOut={stayDates.checkOut}
      todayYmd={todayYmd}
      adultCount={guests.adultCount}
      childCount={guests.childCount}
      onApply={applyStayFilters}
      showClose={Boolean(opts.showClose)}
      onClose={closeStayModal}
      embedInPanel={Boolean(opts.embedInPanel)}
      flightCta={stayFlightCta}
    />
  );

  const tripcomStayOptions = {
    checkIn: stayDates.checkIn,
    checkOut: stayDates.checkOut,
    adultCount: guests.adultCount,
    childCount: guests.childCount,
  };

  const tripcomEmptyUrl = buildTripcomHotelSearchUrl(location, {
    ...tripcomStayOptions,
    mode: 'list',
    campaign: TRIPCOM_HOTEL_TRACKING.emptyResult,
  });
  const tripcomListMoreUrl = buildTripcomHotelSearchUrl(location, {
    ...tripcomStayOptions,
    mode: 'list',
    campaign: TRIPCOM_HOTEL_TRACKING.listFooter,
  });
  const tripcomLinkTarget = getPartnerLinkTarget();
  const tripcomLinkRel = getTripcomLinkRel(tripcomLinkTarget);

  /** 예약 가능(요금有) ≤5이면 하단 Trip CTA · 목록은 요금無 유지 · moreWithDateChange 카피 */
  const bookableCountForCta =
    Number(mrtListMeta?.bookableCount) >= 0
      ? Number(mrtListMeta.bookableCount)
      : (Array.isArray(items) ? items.filter((it) => Number(it?.salePrice) > 0).length : 0);
  const showLowInventoryCta =
    status === 'ready' &&
    Array.isArray(items) &&
    items.length > 0 &&
    bookableCountForCta <= MRT_STAY_LOW_COUNT;

  const tripcomLowUrl = showLowInventoryCta
    ? buildTripcomHotelSearchUrl(location, {
        ...tripcomStayOptions,
        mode: 'list',
        campaign: TRIPCOM_HOTEL_TRACKING.lowInventory,
      })
    : null;

  /** gateo.kr 배포 empty CTA — outline sky */
  const tripcomCtaDesktopClassName =
    'inline-flex items-center justify-center rounded-xl border border-sky-300/40 bg-sky-500/20 px-4 py-2.5 text-sm font-semibold text-sky-50 transition-colors hover:bg-sky-500/30';
  const tripcomCtaMobileClassName =
    'inline-flex items-center justify-center rounded-xl border border-sky-300/40 bg-sky-500/20 px-3.5 py-2 text-[12px] font-semibold text-sky-50 transition-colors hover:bg-sky-500/30';
  /** 공식 안내와 나란히 둘 때 — 보조이되 폭·대비를 맞춤 */
  const tripcomCtaBesideAgencyDesktopClassName =
    'inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sky-200/70 bg-sky-500/40 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-sky-500/55';
  const tripcomCtaBesideAgencyMobileClassName =
    'inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sky-200/70 bg-sky-500/40 px-3.5 py-2.5 text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-sky-500/55';

  const stayPanelCopy =
    status === 'error' ? getTripcomHotelErrorCopy() : getTripcomHotelEmptyCopy(location);
  const { title: emptyTitleBase, subtitle: emptySubtitleBase, cta: emptyCtaLabel } =
    stayPanelCopy;
  const stayAgencyProfile = resolveStayAgencyProfile(location);
  const hasStayAgencyLinks = Boolean(stayAgencyProfile?.links?.length);
  /** 저재고 footer에 이미 포함되면 중복 방지 · 그 외 ready 목록에서만 상시 노출 */
  const showAgencyAlwaysFooter =
    Boolean(stayAgencyProfile?.alwaysShow) &&
    status === 'ready' &&
    Array.isArray(items) &&
    items.length > 0 &&
    !showLowInventoryCta;
  const emptyTitle = emptyTitleBase;
  /** error는 장애 안내 유지 · empty만 관광청 note로 subtitle 교체 */
  const emptySubtitle =
    status === 'error'
      ? emptySubtitleBase
      : hasStayAgencyLinks
        ? stayAgencyProfile.note ||
          t('home.stayStrip.emptyAgencyFallback')
        : emptySubtitleBase;
  const agencyLinkTarget = getPartnerLinkTarget();
  const agencyLinkRel = 'noopener noreferrer';
  const tripcomEmptyCtaDesktopClass = hasStayAgencyLinks
    ? tripcomCtaBesideAgencyDesktopClassName
    : tripcomCtaDesktopClassName;
  const tripcomEmptyCtaMobileClass = hasStayAgencyLinks
    ? tripcomCtaBesideAgencyMobileClassName
    : tripcomCtaMobileClassName;
  const tripcomLowCtaDesktopClass = hasStayAgencyLinks
    ? tripcomCtaBesideAgencyDesktopClassName
    : tripcomCtaDesktopClassName;
  const tripcomLowCtaMobileClass = hasStayAgencyLinks
    ? tripcomCtaBesideAgencyMobileClassName
    : tripcomCtaMobileClassName;

  const emptyState = (
    <div className="flex min-h-[min(420px,calc(100%-5rem))] w-full flex-col items-center justify-center gap-5 px-4 py-8">
      <div className="max-w-md space-y-2 text-center">
        <p className="break-keep text-[15px] font-bold leading-snug text-white/90">{emptyTitle}</p>
        <p className="break-keep text-[13px] font-medium leading-relaxed text-white/70">
          {emptySubtitle}
        </p>
      </div>
      {hasStayAgencyLinks ? (
        <StayAgencyGuideLinks
          profile={stayAgencyProfile}
          linkTarget={agencyLinkTarget}
          linkRel={agencyLinkRel}
        />
      ) : null}
      <div
        className={`flex w-full flex-col items-center gap-1.5 ${
          hasStayAgencyLinks ? 'max-w-sm' : ''
        }`}
      >
        {hasStayAgencyLinks ? (
          <p className="break-keep text-[11px] font-medium text-white/55">{t('home.stayStrip.orStayOta')}</p>
        ) : null}
        <a
          href={tripcomEmptyUrl}
          target={tripcomLinkTarget}
          rel={tripcomLinkRel}
          onClick={(e) => {
            e.stopPropagation();
            trackStayPartnerBooking({
              provider: 'tripcom',
              url: tripcomEmptyUrl,
              priceShown: false,
            });
          }}
          className={tripcomEmptyCtaDesktopClass}
        >
          <span>{emptyCtaLabel}</span>
          {hasStayAgencyLinks ? (
            <ExternalLink size={14} className="shrink-0 opacity-80" aria-hidden />
          ) : null}
        </a>
      </div>
    </div>
  );

  /** 모바일도 배너/iframe 없이 문구 + CTA만 (PC emptyState와 동일 구조) */
  const emptyStateMobile = (
    <div className="flex min-h-[min(52vh,420px)] w-full flex-col items-center justify-center gap-4 px-3 py-10">
      <div className="max-w-sm space-y-1.5 text-center">
        <p className="break-keep text-[14px] font-bold leading-snug text-white/90">{emptyTitle}</p>
        <p className="break-keep text-[12px] font-medium leading-relaxed text-white/70">
          {emptySubtitle}
        </p>
      </div>
      {hasStayAgencyLinks ? (
        <StayAgencyGuideLinks
          profile={stayAgencyProfile}
          linkTarget={agencyLinkTarget}
          linkRel={agencyLinkRel}
          compact
        />
      ) : null}
      <div
        className={`flex w-full flex-col items-center gap-1.5 ${
          hasStayAgencyLinks ? 'max-w-sm' : ''
        }`}
      >
        {hasStayAgencyLinks ? (
          <p className="break-keep text-[10px] font-medium text-white/55">{t('home.stayStrip.orStayOta')}</p>
        ) : null}
        <a
          href={tripcomEmptyUrl}
          target={tripcomLinkTarget}
          rel={tripcomLinkRel}
          onClick={(e) => {
            e.stopPropagation();
            trackStayPartnerBooking({
              provider: 'tripcom',
              url: tripcomEmptyUrl,
              priceShown: false,
            });
          }}
          className={tripcomEmptyCtaMobileClass}
        >
          <span>{emptyCtaLabel}</span>
          {hasStayAgencyLinks ? (
            <ExternalLink size={13} className="shrink-0 opacity-80" aria-hidden />
          ) : null}
        </a>
      </div>
    </div>
  );

  const mrtStayListUrl =
    status === 'ready' && mrtListMeta
      ? buildMrtStayListUrl({
          keyword: mrtListMeta.keyword,
          regionId: mrtListMeta.regionId,
          isDomestic: mrtListMeta.isDomestic,
          checkIn: stayDates.checkIn,
          checkOut: stayDates.checkOut,
          adultCount: guests.adultCount,
          childCount: guests.childCount,
          mylinkId: MRT_HOME_MYLINK_ID,
        })
      : null;

  const listTotalCount = Array.isArray(items) ? items.length : 0;
  const listRemaining = Math.max(0, listTotalCount - visibleCount);

  /** PC 포털 전용 그리드 — 모바일은 전체화면만 사용 */
  const desktopDensity =
    DESKTOP_GRID_DENSITY[desktopGridDensity] || DESKTOP_GRID_DENSITY.default;
  const desktopList =
    isLg && status === 'ready' && items?.length ? (
      <>
        <StayListToolbar
          count={listTotalCount}
          sortMode={sortMode}
          onSortChange={handleSortModeChange}
          listUrl={mrtStayListUrl}
          densityVariant="desktop"
          densityValue={desktopGridDensity}
          onDensityChange={setDesktopGridDensity}
          naverMapUrl={naverNearbyStayUrl}
          onPartnerBookingClick={trackStayPartnerBooking}
        />
        <StayListPartnerNotice theme="dark" />
        <div
          className={`grid gap-3 ${
            desktopDensity.cols === 3 ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          <StayCardsGrid
            items={rankedItems}
            sortMode={sortMode}
            visibleCount={visibleCount}
            cardSize="lg"
            imageClassName={desktopDensity.imageClassName}
            onPartnerBookingClick={trackStayPartnerBooking}
          />
        </div>
        <StayListLoadMore remaining={listRemaining} onLoadMore={loadMoreStays} />
        {/* 저재고: 관광청·Trip만 · 일반: MRT 더 보기 아래 트립닷컴 숙소 검색 */}
        {showLowInventoryCta ? (
          <StayLowInventoryFooter
            href={tripcomLowUrl}
            linkTarget={tripcomLinkTarget}
            linkRel={tripcomLinkRel}
            ctaClassName={tripcomLowCtaDesktopClass}
            agencyProfile={stayAgencyProfile}
            moreWithDateChange={Boolean(mrtListMeta?.moreWithDateChange)}
            onPartnerBookingClick={trackStayPartnerBooking}
          />
        ) : (
          <StayMrtMoreFooter
            href={mrtStayListUrl}
            tripcomHref={tripcomListMoreUrl}
            tripcomTarget={tripcomLinkTarget}
            tripcomRel={tripcomLinkRel}
            onPartnerBookingClick={trackStayPartnerBooking}
          />
        )}
        {showAgencyAlwaysFooter ? (
          <StayAgencyAlwaysFooter
            profile={stayAgencyProfile}
            linkTarget={agencyLinkTarget}
            linkRel={agencyLinkRel}
          />
        ) : null}
      </>
    ) : null;

  const desktopPanelBody = (
    <div
      ref={desktopListScrollRef}
      className="globe-stay-strip-scroll min-h-0 flex-1 overflow-y-auto p-3 pb-16"
    >
      <style>{`
        .globe-stay-strip-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(251, 191, 36, 0.45) rgba(255, 255, 255, 0.08);
        }
        .globe-stay-strip-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .globe-stay-strip-scroll::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.06);
          border-radius: 9999px;
        }
        .globe-stay-strip-scroll::-webkit-scrollbar-thumb {
          background: rgba(251, 191, 36, 0.45);
          border-radius: 9999px;
        }
      `}</style>
      {guidanceOnly ? (
        lodgingGuidancePanel
      ) : (
        <>
          <div className="mb-3.5">{renderDateBar({ embedInPanel: true })}</div>
          {status === 'loading' ? (
            <div
              className="flex min-h-[min(360px,calc(100%-5rem))] flex-col items-center justify-center gap-3 px-4 py-10"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <Loader2 size={28} className="animate-spin text-amber-200/90" aria-hidden="true" />
              <p className="text-sm font-medium text-white/70">{t('home.stayStrip.loadingStays')}</p>
              <p className="text-xs text-white/40">{t('home.stayStrip.loadingWait')}</p>
            </div>
          ) : null}
          {status === 'empty' || status === 'error' ? emptyState : null}
          {desktopList}
        </>
      )}
      <StayModalExtraFooter
        location={location}
        onSwitchToTour={onSwitchToTour}
        showPeerTourCta={showPeerTourCta}
        onPartnerBookingClick={trackStayPartnerBooking}
      />
    </div>
  );

  /** PC 모달 열림: 써머리 위에 강조되고, 클릭 시 닫기 (투어 탭과 동일) */
  const stayToggleFolded = Boolean(expanded && isLg);

  const toggle = (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls="globe-stay-strip-panel"
      aria-label={stayToggleFolded ? t('place.summary.closeStayListAria') : t('place.summary.findStaysAria')}
      onClick={(e) => {
        e.stopPropagation();
        const willOpen = !expanded;
        if (willOpen) {
          const slug = location?.slug ? String(location.slug).trim().toLowerCase() : '';
          const { name, params } = buildServiceModalOpenEvent({ service: 'stay', from: 'button', slug });
          trackEvent(name, params);
        }
        if (!isLg) {
          if (mobileOpen) closeStayModal();
          else openMobileFullscreen();
          return;
        }
        setExpanded((v) => !v);
      }}
      className={`relative z-10 flex min-h-[40px] w-full min-w-0 items-center justify-center gap-1.5 overflow-hidden rounded-xl border px-2 py-2 shadow-[0_2px_12px_rgba(245,158,11,0.22)] transition-all duration-300 lg:min-h-[36px] ${
        stayToggleFolded
          ? 'border-amber-100/80 bg-amber-500/55 hover:bg-amber-500/65'
          : expanded
            ? 'border-amber-200/65 bg-amber-500/36 hover:bg-amber-500/40'
            : 'border-amber-300/55 bg-amber-500/28 hover:border-amber-200/65 hover:bg-amber-500/38'
      }`}
    >
      {status === 'loading' && expanded ? (
        <Loader2 size={16} className="shrink-0 animate-spin text-amber-200" strokeWidth={2.25} />
      ) : stayToggleFolded ? (
        <ChevronLeft size={16} className="shrink-0 text-amber-50" strokeWidth={2.5} />
      ) : (
        <BedDouble size={16} className="shrink-0 text-amber-200" strokeWidth={2.25} />
      )}
      <span className="min-w-0 truncate text-xs font-bold text-amber-50">
        {stayToggleFolded ? t('place.summary.closeShort') : t('place.summary.findStays')}
      </span>
      {stayToggleFolded ? null : expanded ? (
        <ChevronLeft size={14} className="hidden shrink-0 text-amber-100/70 lg:block" />
      ) : (
        <ChevronDown size={14} className="shrink-0 text-amber-100/70" />
      )}
    </button>
  );

  const mobilePanel = null;

  const desktopPortal =
    desktopOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            id="globe-stay-strip-panel"
            role="region"
            aria-label={t('home.stayStrip.listRegionAria')}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`fixed ${desktopPortalZClass} left-0 top-0 bottom-0 right-[calc(2rem+400px+0.75rem)] xl:right-[calc(2rem+440px+0.75rem)] flex flex-col overflow-hidden border-2 border-amber-200/35 bg-black shadow-[0_0_28px_rgba(251,191,36,0.16)]`}
          >
            <StayPanelHeader
              placeName={name}
              onClose={closeStayModal}
              density="desktop"
            />
            {desktopPanelBody}
            <button
              type="button"
              aria-label={t('home.stayStrip.scrollTopAria')}
              onClick={() => {
                desktopListScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`absolute bottom-7 right-4 z-10 flex h-10 items-center gap-1 rounded-full border border-amber-300/50 bg-amber-500 px-3 text-black shadow-[0_4px_20px_rgba(245,158,11,0.45)] transition-all duration-300 hover:bg-amber-400 active:scale-95 ${
                showDesktopScrollTop
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-3 opacity-0'
              }`}
            >
              <ArrowUp size={16} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold">{t('home.stayStrip.scrollTop')}</span>
            </button>
          </div>,
          document.body
        )
      : null;

  const fullscreenPortal =
    mobileOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            id="globe-stay-strip-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t('home.stayStrip.listFullscreenAria')}
            className={`fixed inset-0 ${mobilePortalZClass} flex flex-col bg-black`}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <StayPanelHeader
              placeName={name}
              onClose={closeStayModal}
              loading={status === 'loading'}
              density="mobile"
            />
            <div
              ref={mobileListScrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 pb-[max(5.5rem,calc(env(safe-area-inset-bottom)+3.75rem))]"
            >
              {guidanceOnly ? (
                lodgingGuidancePanel
              ) : (
                <>
              <div className="mb-3.5">{renderDateBar({ embedInPanel: true })}</div>
              {status === 'loading' ? (
                <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/50">
                  <Loader2 size={22} className="animate-spin text-amber-200/80" />
                  <p className="text-[12px]">{t('home.stayStrip.loadingStays')}</p>
                </div>
              ) : null}
              {status === 'empty' || status === 'error' ? emptyStateMobile : null}
              {status === 'ready' && items?.length ? (
                <>
                  <StayListToolbar
                    count={listTotalCount}
                    sortMode={sortMode}
                    onSortChange={handleSortModeChange}
                    listUrl={mrtStayListUrl}
                    densityVariant="mobile"
                    densityValue={mobileGridCols}
                    onDensityChange={setMobileGridCols}
                    flightCta={stayFlightCta}
                    flightCheckIn={stayDates.checkIn}
                    flightCheckOut={stayDates.checkOut}
                    flightAdultCount={guests.adultCount}
                    flightChildCount={guests.childCount}
                    naverMapUrl={naverNearbyStayUrl}
                    onPartnerBookingClick={trackStayPartnerBooking}
                  />
                  <StayListPartnerNotice theme="dark" />
                  <div
                    className={`grid gap-2.5 ${
                      mobileGridCols === 1 ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    <StayCardsGrid
                      items={rankedItems}
                      sortMode={sortMode}
                      visibleCount={visibleCount}
                      cardClassName="w-full"
                      cardSize={mobileGridCols === 1 ? 'lg' : 'md'}
                      imageClassName={
                        MOBILE_GRID_IMAGE[mobileGridCols] || MOBILE_GRID_IMAGE[2]
                      }
                      onPartnerBookingClick={trackStayPartnerBooking}
                    />
                  </div>
                  <StayListLoadMore
                    remaining={listRemaining}
                    onLoadMore={loadMoreStays}
                    compact
                  />
                  {/* 저재고: 관광청·Trip만 · 일반: MRT 더 보기 아래 트립닷컴 숙소 검색 */}
                  {showLowInventoryCta ? (
                    <StayLowInventoryFooter
                      href={tripcomLowUrl}
                      linkTarget={tripcomLinkTarget}
                      linkRel={tripcomLinkRel}
                      ctaClassName={tripcomLowCtaMobileClass}
                      agencyProfile={stayAgencyProfile}
                      moreWithDateChange={Boolean(mrtListMeta?.moreWithDateChange)}
                      onPartnerBookingClick={trackStayPartnerBooking}
                    />
                  ) : (
                    <StayMrtMoreFooter
                      href={mrtStayListUrl}
                      tripcomHref={tripcomListMoreUrl}
                      tripcomTarget={tripcomLinkTarget}
                      tripcomRel={tripcomLinkRel}
                      compact
                      onPartnerBookingClick={trackStayPartnerBooking}
                    />
                  )}
                  {showAgencyAlwaysFooter ? (
                    <StayAgencyAlwaysFooter
                      profile={stayAgencyProfile}
                      linkTarget={agencyLinkTarget}
                      linkRel={agencyLinkRel}
                      compact
                    />
                  ) : null}
                </>
              ) : null}
                </>
              )}
              <StayModalExtraFooter
                location={location}
                onSwitchToTour={onSwitchToTour}
                showPeerTourCta={showPeerTourCta}
                compact
                onPartnerBookingClick={trackStayPartnerBooking}
              />
            </div>
            <button
              type="button"
              aria-label={t('home.stayStrip.scrollTopAria')}
              onClick={() => {
                mobileListScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`absolute bottom-[max(2.25rem,calc(env(safe-area-inset-bottom)+1rem))] right-3 z-10 flex h-11 items-center gap-1 rounded-full border border-amber-300/50 bg-amber-500 px-3.5 text-black shadow-[0_4px_20px_rgba(245,158,11,0.45)] transition-all duration-300 active:scale-95 ${
                showMobileScrollTop
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-3 opacity-0'
              }`}
            >
              <ArrowUp size={18} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold">{t('home.stayStrip.scrollTop')}</span>
            </button>
          </div>,
          document.body
        )
      : null;

  if (typeof children === 'function') {
    return (
      <>
        {/* 카드 안 확장 UI 없음 — stayExpanded는 PC 포털만 해당, 레이아웃 팽창 불필요 */}
        {children({
          toggle,
          mobilePanel,
          eligible: true,
          expanded,
          close: closeStayModal,
        })}
        {desktopPortal}
        {fullscreenPortal}
      </>
    );
  }

  // 폴백: 카드 아래 풀폭 토글 (레거시)
  return (
    <div
      className="mt-2 w-full min-w-0 lg:mt-2"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {toggle}
      {desktopPortal}
      {fullscreenPortal}
    </div>
  );
}
