import React, { useRef, useEffect, useLayoutEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Maximize2, Minimize2, ChevronLeft, ChevronRight, X, ImageIcon, Download, RefreshCw, ArrowUp, Trash2, EyeOff, Flag } from 'lucide-react';
import { i18n } from '../../../i18n/config';
import {
  mobilePlaceGalleryFooterScrollPadding,
  placeGalleryScrollToTopBottomSpacerClass,
  mobileLandscapeChromeHidden,
} from '../common/mobilePlaceHeaderInset';
import PlaceMobileHeaderSpacer from '../common/PlaceMobileHeaderSpacer.jsx';
import { placeScrollSurfaceClass, resetPlaceMediaScrollInstant } from '../common/placeScrollSurface';
import {
  consumeGalleryAttributionReturnState,
  readGalleryAttributionReturnState,
  clearGalleryAttributionReturnState,
} from '../common/galleryAttributionNavigation';
import {
  clearPlaceGalleryScrollBack,
  consumeScrollAfterOverlay,
  isGalleryBackRestoreDue,
  armedGalleryBackScrollToRestore,
  peekArmedGalleryBackScroll,
  peekGalleryScrollForPlaceBack,
  placeGalleryScrollToRestore,
  readPlaceOnepageGalleryScrollRestore,
  disarmPlaceOnepageGalleryScrollRestore,
  isPlaceBookingShortcutGalleryScrollArmed,
  shouldSuppressPlaceGalleryScrollReset,
  rememberPlaceGalleryScroll,
  scheduleOneGalleryScrollRealignAfterImages,
  snapshotScrollBeforeOverlay,
} from '../common/placeScrollMemory';
import { usePlaceMediaScrollToTop } from '../common/usePlaceMediaScrollToTop';
import { useLightboxPinchTransform } from '../common/useLightboxPinchTransform';
import {
  formatGalleryDisplaySourcesAttribution,
  getGalleryImageAttribution,
} from '../common/galleryImageAttribution';
import {
  resolveGalleryImageAltText,
  resolveGalleryPhotoNoteText,
} from '../common/galleryPhotoNote';
import GalleryGridPhotoCredit from '../common/GalleryGridPhotoCredit';
import { buildGalleryPhotoCredit } from '../common/buildGalleryPhotoCredit';
import GalleryAttributionLink from '../common/GalleryAttributionLink';
import StockPhotoCreditLine from '../common/StockPhotoCreditLine';
import { isPlaceGalleryPhotoCreditEnabled } from '../../../utils/placeGalleryPhotoCreditFlag';
import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName';
import ShareToFriendButton from '../../../shared/share/ShareToFriendButton.jsx';
import {
  isGateoFloatingToolbarEnabled,
  isGateoShareToFriendEnabled,
} from '../../../shared/gateoFeatureFlags.js';
import { usePlaceGalleryOverviewHydration } from '../hooks/usePlaceGalleryOverviewHydration';
import { shouldShowMobileGalleryOverviewSection } from '../common/galleryOverviewLocaleNotices.js';
import PlaceGalleryMobileOverviewCard from './PlaceGalleryMobileOverviewCard';
import { resolveGalleryOverviewLocaleNotices } from '../common/galleryOverviewLocaleNotices.js';
import PlaceWorldEventsSection from '../common/PlaceWorldEventsSection';
import { VisitStoriesProvider } from '../hooks/VisitStoriesContext.jsx';
import PlaceGalleryScrollEditorialColumn from '../common/PlaceGalleryScrollEditorialColumn';
import { openPlacePlanner } from '../common/placePlannerLaunch.js';
import {
  schedulePlaceBookingCoreScroll,
  scrollPlaceBookingCoreIntoView,
} from '../common/placeBookingShortcutNav.js';
import { usePlaceDesktopLeftInfoLayout } from '../common/usePlaceDesktopLeftInfoLayout';
import { usePlaceOnepageLayout } from '../common/placeOnepageLayout';
import PlaceOnepageGalleryMobile from '../common/PlaceOnepageGalleryMobile';
import {
  readPlaceMonthlyPickKey,
  resolvePlaceMonthlyPick,
} from '../../../pages/Home/lib/placeMonthlyReason.js';
import PlaceScenicGateway from '../common/PlaceScenicGateway';
import PlaceCrossLinksSection from '../common/PlaceCrossLinksSection';
import PlaceDirectionsLink from '../common/PlaceDirectionsLink.jsx';
import { directionsInputFromLocation } from '../../../utils/placeDirectionsUrl.js';
import { isPlaceCrosslinkWorldEventsRailEnabled } from '../../../pages/Home/lib/placeCrosslinkRollout.js';
import { useLocale } from '../../../i18n/LocaleProvider';
import { useGalleryLongPress } from '../common/galleryLongPress';
import { GALLERY_REPORT_REASONS } from '../../../shared/api/placeGalleryPersist';
import { useLightboxHistory } from '../../../shared/useLightboxHistory';
import { useGateoPhotoLightboxA11y } from '../../../shared/useGateoPhotoLightboxA11y';

const REPORT_REASON_I18N = {
  irrelevant: 'place.gallery.manageReasonIrrelevant',
  inappropriate: 'place.gallery.manageReasonInappropriate',
  low_quality: 'place.gallery.manageReasonLowQuality',
  copyright: 'place.gallery.manageReasonCopyright',
  other: 'place.gallery.manageReasonOther',
};

/** 세로·터치 태블릿은 max-width, 가로 회전(높이 짧은 터치 기기)도 모바일 풀스크린 포털 유지 */
const MOBILE_GALLERY_LIGHTBOX_QUERY =
  '(max-width: 767px), ((max-width: 834px) and (hover: none) and (pointer: coarse)), ((max-height: 500px) and (orientation: landscape) and (hover: none) and (pointer: coarse))';

const TOUCH_DEVICE_QUERY = '(hover: none) and (pointer: coarse)';

const MOBILE_LANDSCAPE_IMMERSIVE_QUERY = '(max-width: 767px) and (orientation: landscape)';

/** 모바일 확대 포털 — 가로 스와이프 vs 탭(UI 토글) 구분 */
const MOBILE_SWIPE_THRESHOLD_PX = 48;
const MOBILE_SWIPE_DIRECTION_RATIO = 1.25;

/** 타일 decode hang/캐시 onLoad 누락 시 스켈레톤 고착 방지 */
const TILE_LOAD_HANG_MS = 6_000;

/** 초기 스켈레톤·무치수 타일 — masonry decode 전 높이 예약(3:4) */
const GALLERY_TILE_FALLBACK_ASPECT = '3 / 4';
const GALLERY_INITIAL_SKELETON_COUNT = 6;
const GALLERY_SKELETON_TILE_CLASS =
  'break-inside-avoid aspect-[3/4] animate-pulse rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.14] via-white/[0.06] to-white/[0.02]';
/** photoGridReady 게이트 중 갤러리 스크롤 여유 — `.columns-2` 없이(E2E 앵커 선행 방지) */
const PHOTO_GRID_PRE_READY_SCROLL_RESERVE_CLASS =
  'min-h-[34rem] landscape-phone:min-h-[28rem] lg:min-h-0';

/** 그리드 셀 — URL decode 전 검은 빈칸 방지 */
const galleryPhotoCreditFlagOn = isPlaceGalleryPhotoCreditEnabled();

const GalleryGridTile = React.memo(function GalleryGridTile({
  img,
  index,
  eager = false,
  onOpen,
  onManage,
  enableLongPress = false,
  onBroken,
  onPainted,
  showPhotoCredit = false,
  photoCreditLocation,
  photoCreditLocale,
}) {
  const [loaded, setLoaded] = useState(false);
  const paintedRef = useRef(false);
  const imgElRef = useRef(null);
  const imgPropRef = useRef(img);
  const onBrokenRef = useRef(onBroken);
  const onPaintedRef = useRef(onPainted);
  imgPropRef.current = img;
  onBrokenRef.current = onBroken;
  onPaintedRef.current = onPainted;

  const src = img?.urls?.small || img?.urls?.regular;
  const tileAspectRatio =
    img?.width && img?.height
      ? `${img.width} / ${img.height}`
      : GALLERY_TILE_FALLBACK_ASPECT;
  const longPress = useGalleryLongPress(enableLongPress && Boolean(onManage), () => onManage?.(img));

  const markPainted = useCallback(() => {
    if (paintedRef.current) return;
    paintedRef.current = true;
    onPaintedRef.current?.(imgPropRef.current);
  }, []);

  const settleLoaded = useCallback(() => {
    setLoaded(true);
    markPainted();
  }, [markPainted]);

  const settleBroken = useCallback(() => {
    markPainted();
    onBrokenRef.current?.(imgPropRef.current);
  }, [markPainted]);

  // 모바일·캐시: complete면 onLoad가 안 올 수 있음 → rAF로 동기화. hang은 타임아웃.
  // 목록 드롭은 onError·(hang 후)확정 깨짐만 — lazy 미시작 complete/0폭 오탐 금지.
  useEffect(() => {
    setLoaded(false);
    paintedRef.current = false;
    if (!src) {
      settleBroken();
      return undefined;
    }

    const syncFromElement = () => {
      const el = imgElRef.current;
      if (!el || paintedRef.current) return;
      // 성공 decode만 즉시 반영. complete+0폭은 lazy/미시작일 수 있어 드롭하지 않음.
      if (el.complete && el.naturalWidth > 0) settleLoaded();
    };

    const raf = window.requestAnimationFrame(syncFromElement);
    const hangTimer = window.setTimeout(() => {
      if (paintedRef.current) return;
      const el = imgElRef.current;
      if (el?.complete && el.naturalWidth > 0) {
        settleLoaded();
        return;
      }
      // 화면에 있는데 6초 뒤에도 decode가 없으면 빈 칸으로 남기지 않고 빼서 재배치한다.
      const rect = el?.getBoundingClientRect();
      const inView = Boolean(
        rect && rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight,
      );
      if (inView) settleBroken();
      else markPainted();
    }, TILE_LOAD_HANG_MS);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(hangTimer);
    };
  }, [src, settleLoaded, settleBroken, markPainted]);

  return (
    <div
      onClick={(e) => {
        if (longPress.consumeClickSuppression()) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (e.ctrlKey || e.metaKey) return;
        if (e.target instanceof Element && e.target.closest('a')) return;
        e.stopPropagation();
        onOpen?.(e);
      }}
      onDoubleClick={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.stopPropagation();
          onManage?.(img);
        }
      }}
      onTouchStart={longPress.onTouchStart}
      onTouchMove={longPress.onTouchMove}
      onTouchEnd={longPress.onTouchEnd}
      onTouchCancel={longPress.onTouchCancel}
      onContextMenu={longPress.onContextMenu}
      className="break-inside-avoid bg-white/[0.06] rounded-2xl border border-white/10 hover:border-blue-500/50 cursor-pointer transition-all duration-300 group relative overflow-hidden touch-manipulation select-none"
      style={{
        aspectRatio: tileAspectRatio,
        WebkitTouchCallout: enableLongPress ? 'none' : undefined,
      }}
    >
      {!loaded && (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/[0.12] via-white/[0.05] to-transparent"
          aria-hidden
        />
      )}
      <img
        ref={imgElRef}
        src={src}
        className="absolute inset-0 h-full w-full object-cover"
        alt={`place-img-${index}`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        style={{
          opacity: loaded ? 1 : 0,
          ...(enableLongPress ? { WebkitTouchCallout: 'none' } : {}),
        }}
        width={img.width || undefined}
        height={img.height || undefined}
        onLoad={settleLoaded}
        onError={settleBroken}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <Maximize2
        className="pointer-events-none absolute top-4 right-4 text-white/80 opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100"
        size={20}
        aria-hidden
      />
      {showPhotoCredit ||
      img?.source === 'wikimedia' ||
      img?.source === 'korea-scenic-ssot' ||
      img?.source === 'local-scenic-official' ||
      String(img?.id || '').startsWith('commons-') ? (
        <GalleryGridPhotoCredit
          image={img}
          location={photoCreditLocation}
          locale={photoCreditLocale}
        />
      ) : null}
    </div>
  );
});

const GalleryLoadingChrome = () => (
  <div
    data-place-gallery-loading-status=""
    className="pointer-events-none absolute inset-x-0 top-0 z-[40] flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-blue-400/20 bg-[#0b1018]/92 px-4 py-5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md"
    role="status"
    aria-live="polite"
    aria-busy="true"
    aria-label={i18n.t('place.gallery.loading')}
  >
    <div className="h-10 w-10 rounded-full border-[3px] border-blue-300/35 border-t-blue-300 animate-spin" />
    <p className="text-sm font-semibold text-white/85">{i18n.t('place.gallery.loadingBody')}</p>
    <p className="text-center text-[11px] leading-relaxed text-white/45">
      {i18n.t('place.gallery.loadingSaved')}
    </p>
  </div>
);

const mobileNavButtonClass = (enabled) =>
  `flex shrink-0 items-center justify-center rounded-full border border-white/30 bg-black/80 text-white shadow-[0_4px_24px_rgba(0,0,0,0.55)] ring-2 ring-white/25 backdrop-blur-md transition-all touch-manipulation active:scale-95 ${
    enabled ? 'hover:bg-blue-600/90 hover:border-blue-300/60' : 'opacity-45'
  }`;

const GalleryManageSheet = ({
  img,
  isGalleryAdmin = false,
  loginPrompt = false,
  onHide,
  onReport,
  onAdminRemove,
  onCancel,
  t,
}) => {
  if (!img) return null;
  const thumb = img.urls?.small || img.urls?.regular;
  return createPortal(
    <div
      className="fixed inset-0 z-[10050] flex items-end justify-center bg-black/70 p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-manage-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0b1018] p-4 shadow-[0_8px_32px_rgba(0,0,0,0.55)]"
        onClick={(e) => e.stopPropagation()}
      >
        {thumb && (
          <img
            src={thumb}
            alt=""
            className="mb-3 h-28 w-full rounded-xl object-cover"
            referrerPolicy="no-referrer"
          />
        )}
        <h2 id="gallery-manage-title" className="text-base font-semibold text-white">
          {t('place.gallery.manageTitle')}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-white/65">
          {isGalleryAdmin ? t('place.gallery.manageBodyAdmin') : t('place.gallery.manageBody')}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onHide}
            className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.08] text-sm font-semibold text-white transition-all touch-manipulation active:scale-95 hover:bg-white/12"
          >
            <EyeOff size={16} strokeWidth={2.25} />
            {t('place.gallery.manageHide')}
          </button>
          <p className="px-1 text-xs font-semibold text-amber-100/80">{t('place.gallery.manageReport')}</p>
          <div className="grid grid-cols-2 gap-2">
            {GALLERY_REPORT_REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => onReport?.(reason)}
                className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 text-sm font-semibold text-amber-100 transition-all touch-manipulation active:scale-95 hover:bg-amber-500/25"
              >
                <Flag size={14} strokeWidth={2.25} />
                {t(REPORT_REASON_I18N[reason])}
              </button>
            ))}
          </div>
          {loginPrompt && (
            <p className="text-sm leading-relaxed text-white" role="status">
              {t('place.gallery.manageLogin')}{' '}
              <a href="/auth/login" className="font-semibold text-amber-100 underline">
                {t('place.gallery.manageLoginAction')}
              </a>
            </p>
          )}
          {isGalleryAdmin && (
            <button
              type="button"
              onClick={onAdminRemove}
              className="flex h-12 items-center justify-center gap-2 rounded-full border border-red-400/40 bg-red-500/90 text-sm font-semibold text-white shadow-[0_4px_24px_rgba(0,0,0,0.35)] transition-all touch-manipulation active:scale-95 hover:bg-red-500"
            >
              <Trash2 size={16} strokeWidth={2.25} />
              {t('place.gallery.manageAdminRemove')}
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="flex h-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-sm font-semibold text-white/85 transition-all touch-manipulation active:scale-95 hover:bg-white/10"
          >
            {t('place.gallery.manageCancel')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

const PlaceGalleryView = React.memo(({
  location,
  images,
  isImgLoading,
  isRefreshing = false,
  selectedImg,
  setSelectedImg,
  isFullScreen,
  toggleFullScreen,
  closeImageKeepFullscreen,
  showUI,
  handleDownload,
  handleRefresh,
  getRefreshCooldownRemaining,
  refreshCooldownSec = 30,
  galleryAtMax = false,
  handleHideGalleryImage,
  handleReportGalleryImage,
  handleAdminRemoveGalleryImage,
  isGalleryAdmin = false,
  handleDropBrokenImage,
  loadFailed = false,
  handleRetryLoad,
  mobileSecondaryNav = null,
  isGalleryPanelActive = true,
  setMediaMode,
}) => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const crosslinkWorldEventsRail = isPlaceCrosslinkWorldEventsRailEnabled();
  const fullScreenContainerRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const lightboxRootRef = useRef(null);
  const mobileSwipeStartRef = useRef(null);
  const suppressMobileTapRef = useRef(false);
  /** 그리드 클릭 직후 라이트박스에 같은 클릭이 전달되어 즉시 닫히는 것 방지 */
  const suppressOpenClickRef = useRef(false);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const [reportToast, setReportToast] = useState('');
  const [reportLoginPrompt, setReportLoginPrompt] = useState(false);
  const pendingPlaceScrollResetRef = useRef(false);
  const pendingPlaceScrollRestoreRef = useRef(0);
  const popBackRealignTargetRef = useRef(0);
  const popBackRealignScheduledRef = useRef(false);
  const navigationType = useNavigationType();
  const routerLocation = useLocation();
  const scrollGalleryToTop = usePlaceMediaScrollToTop('GALLERY', scrollContainerRef, !selectedImg);
  const currentIndex = useMemo(() => {
    if (!selectedImg || images.length === 0) return -1;
    const byId = images.findIndex((img) => img.id === selectedImg.id);
    if (byId >= 0) return byId;
    const byReference = images.findIndex((img) => img === selectedImg);
    if (byReference >= 0) return byReference;
    const selectedUrl = selectedImg.urls?.regular || selectedImg.urls?.small;
    if (!selectedUrl) return -1;
    return images.findIndex(
      (img) => (img.urls?.regular || img.urls?.small) === selectedUrl
    );
  }, [images, selectedImg]);

  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex >= 0 && currentIndex < images.length - 1;
  const showNavControls = images.length > 1;

  const [isMobileUIHidden, setIsMobileUIHidden] = useState(false);
  const [isMobileLandscapeImmersive, setIsMobileLandscapeImmersive] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_LANDSCAPE_IMMERSIVE_QUERY).matches
  );
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_GALLERY_LIGHTBOX_QUERY).matches
  );
  const [isTouchDevice, setIsTouchDevice] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(TOUCH_DEVICE_QUERY).matches
  );
  const [manageTarget, setManageTarget] = useState(null);
  const [refreshCooldownLeft, setRefreshCooldownLeft] = useState(0);
  /** 최초 진입 decode 전용 — 더보기로 목록이 늘어도 다시 스켈레톤/크롬을 띄우지 않음 */
  const [paintedCount, setPaintedCount] = useState(0);
  const [galleryVisuallyReady, setGalleryVisuallyReady] = useState(false);
  const galleryPlaceKey = useMemo(
    () => location?.slug || location?.id || location?.name || '',
    [location?.slug, location?.id, location?.name],
  );
  const galleryOverlayKey = useMemo(
    () => (galleryPlaceKey ? `gallery:${galleryPlaceKey}` : ''),
    [galleryPlaceKey],
  );
  const applyGalleryScrollRestore = useCallback((target, { clearBack = false } = {}) => {
    const top = Number(target);
    if (!Number.isFinite(top) || top <= 0) return;
    pendingPlaceScrollResetRef.current = false;
    pendingPlaceScrollRestoreRef.current = top;
    popBackRealignTargetRef.current = top;
    popBackRealignScheduledRef.current = false;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = top;
      el.setAttribute('data-gallery-last-scroll', String(top));
      el.setAttribute('data-gallery-scroll-restored', String(top));
    }
    rememberPlaceGalleryScroll(galleryPlaceKey, top);
    if (clearBack) {
      const applied = el && Math.abs(el.scrollTop - top) <= 8;
      if (applied) clearPlaceGalleryScrollBack(galleryPlaceKey);
    }
  }, [galleryPlaceKey]);
  const galleryPlaceKeyRef = useRef(galleryPlaceKey);
  galleryPlaceKeyRef.current = galleryPlaceKey;
  const paintTarget = Math.min(2, images?.length || 0);
  const hasImages = images.length > 0;
  /** 초기 로드만 전체 스켈레톤 — 더보기(isRefreshing) 중에는 기존 그리드 유지 */
  const showInitialSkeleton = Boolean(isImgLoading && !hasImages && !isRefreshing);
  const isPaintPending = Boolean(
    !isImgLoading &&
      !isRefreshing &&
      !galleryVisuallyReady &&
      paintTarget > 0 &&
      paintedCount < paintTarget,
  );
  const showLoadingChrome = Boolean(showInitialSkeleton || isPaintPending);
  const showRefreshButton = Boolean(hasImages && handleRefresh && !showInitialSkeleton && !galleryAtMax);
  const gallerySourcesAttribution = useMemo(
    () =>
      formatGalleryDisplaySourcesAttribution(images, locale, {
        refreshCooldownSec,
      }),
    [images, locale, refreshCooldownSec],
  );

  useEffect(() => {
    setPaintedCount(0);
    setGalleryVisuallyReady(false);
  }, [galleryPlaceKey]);

  /** 모바일 그리드 출처 같은 탭 복귀 — 라이트박스 없이 갤러리 스크롤만 복원 */
  useLayoutEffect(() => {
    if (!galleryPlaceKey || images.length === 0) return undefined;

    const pending = consumeGalleryAttributionReturnState(galleryPlaceKey, 'gallery-grid');
    if (!pending) return undefined;

    const scrollTop = Number(pending.galleryScrollTop);
    if (!Number.isFinite(scrollTop) || scrollTop <= 0) return undefined;

    pendingPlaceScrollResetRef.current = false;
    pendingPlaceScrollRestoreRef.current = scrollTop;
    rememberPlaceGalleryScroll(galleryPlaceKey, scrollTop);
    setShowScrollToTop(scrollTop > 280);

    const applyScroll = () => {
      const el = scrollContainerRef.current;
      if (!el) return;
      el.scrollTop = scrollTop;
    };

    applyScroll();
    const raf = window.requestAnimationFrame(applyScroll);
    const timers = [120, 400, 900].map((ms) => window.setTimeout(applyScroll, ms));
    return () => {
      window.cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [galleryPlaceKey, images.length]);

  useEffect(() => {
    if (!galleryPlaceKey) return undefined;

    const onPageShow = (event) => {
      if (!event.persisted) return;
      const pending = readGalleryAttributionReturnState();
      if (!pending || pending.placeKey !== galleryPlaceKey) return;
      if (pending.context !== 'gallery-grid') return;
      clearGalleryAttributionReturnState();
    };

    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [galleryPlaceKey]);

  const navigationTypeRef = useRef(navigationType);
  navigationTypeRef.current = navigationType;

  useLayoutEffect(() => {
    if (selectedImg || !galleryOverlayKey) return undefined;
    const top = consumeScrollAfterOverlay(galleryOverlayKey);
    if (top <= 0) return undefined;
    applyGalleryScrollRestore(top);
    const el = scrollContainerRef.current;
    if (!el) return undefined;
    popBackRealignTargetRef.current = top;
    popBackRealignScheduledRef.current = true;
    return scheduleOneGalleryScrollRealignAfterImages(el, top, () => {
      popBackRealignScheduledRef.current = false;
      const current = scrollContainerRef.current?.scrollTop ?? 0;
      if (Math.abs(current - top) <= 8) {
        popBackRealignTargetRef.current = 0;
        pendingPlaceScrollRestoreRef.current = 0;
      }
    });
  }, [selectedImg, galleryOverlayKey, applyGalleryScrollRestore]);

  useLayoutEffect(() => {
    if (navigationType !== 'POP') return undefined;
    if (!isGalleryPanelActive || !galleryPlaceKey) return undefined;
    if (/\/reviews\/?$/.test(routerLocation.pathname)) return undefined;
    const armed = armedGalleryBackScrollToRestore(galleryPlaceKey, navigationType);
    if (armed <= 0) return undefined;
    applyGalleryScrollRestore(armed, { clearBack: false });
  }, [
    navigationType,
    isGalleryPanelActive,
    galleryPlaceKey,
    applyGalleryScrollRestore,
    routerLocation.pathname,
  ]);

  useLayoutEffect(() => {
    const top = readPlaceOnepageGalleryScrollRestore(galleryPlaceKey);
    if (top <= 0) return undefined;
    const el = scrollContainerRef.current;
    if (el) el.style.overflowAnchor = 'none';
    applyGalleryScrollRestore(top);
    const stopRealign = el
      ? scheduleOneGalleryScrollRealignAfterImages(el, top)
      : () => {};
    // Disarm only if this gallery stays mounted. Opening the stay/tour summary
    // unmounts the card first, and that cleanup keeps the latch for the remount.
    const timer = window.setTimeout(() => {
      if (scrollContainerRef.current?.isConnected) disarmPlaceOnepageGalleryScrollRestore();
    }, 1000);
    return () => {
      window.clearTimeout(timer);
      stopRealign();
    };
  }, [galleryPlaceKey, applyGalleryScrollRestore]);

  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    const gridPending = readGalleryAttributionReturnState();
    const gridScrollPending =
      gridPending?.context === 'gallery-grid' &&
      gridPending.placeKey === galleryPlaceKey &&
      Number(gridPending.galleryScrollTop) > 0;

    if (readPlaceOnepageGalleryScrollRestore(galleryPlaceKey) > 0) {
      pendingPlaceScrollResetRef.current = false;
      return undefined;
    }

    const restore = placeGalleryScrollToRestore(galleryPlaceKey, navigationTypeRef.current);
    if (restore > 0) {
      pendingPlaceScrollResetRef.current = false;
      pendingPlaceScrollRestoreRef.current = restore;
      popBackRealignTargetRef.current = restore;
      popBackRealignScheduledRef.current = false;
      if (el) el.scrollTop = restore;
      const raf = window.requestAnimationFrame(() => {
        const node = scrollContainerRef.current;
        const top = pendingPlaceScrollRestoreRef.current;
        if (node && top > 0) node.scrollTop = top;
      });
      return () => {
        window.cancelAnimationFrame(raf);
        const node = scrollContainerRef.current;
        if (node && node.scrollTop > 0) rememberPlaceGalleryScroll(galleryPlaceKey, node.scrollTop);
      };
    }
    if (gridScrollPending) {
      pendingPlaceScrollResetRef.current = false;
      pendingPlaceScrollRestoreRef.current = Number(gridPending.galleryScrollTop);
      if (el) el.scrollTop = Number(gridPending.galleryScrollTop);
      return undefined;
    }

    if (shouldSuppressPlaceGalleryScrollReset(galleryPlaceKey)) {
      pendingPlaceScrollResetRef.current = false;
      if (
        isPlaceBookingShortcutGalleryScrollArmed(galleryPlaceKey) &&
        !isGalleryPanelActive
      ) {
        return undefined;
      }
      if (isPlaceBookingShortcutGalleryScrollArmed(galleryPlaceKey) && isGalleryPanelActive) {
        pendingPlaceScrollRestoreRef.current = 0;
        popBackRealignTargetRef.current = 0;
        const scrollToBooking = () => scrollPlaceBookingCoreIntoView({ behavior: 'auto' });
        scrollToBooking();
        const raf = window.requestAnimationFrame(scrollToBooking);
        const timerA = window.setTimeout(scrollToBooking, 80);
        const timerB = window.setTimeout(scrollToBooking, 220);
        const timerC = window.setTimeout(scrollToBooking, 450);
        const timerD = window.setTimeout(scrollToBooking, 800);
        return () => {
          window.cancelAnimationFrame(raf);
          window.clearTimeout(timerA);
          window.clearTimeout(timerB);
          window.clearTimeout(timerC);
          window.clearTimeout(timerD);
        };
      }
      return undefined;
    }

    if (
      navigationType === 'POP' &&
      !/\/reviews\/?$/.test(routerLocation.pathname) &&
      (peekArmedGalleryBackScroll(galleryPlaceKey) > 0 ||
        pendingPlaceScrollRestoreRef.current > 0 ||
        popBackRealignTargetRef.current > 0)
    ) {
      pendingPlaceScrollResetRef.current = false;
      return undefined;
    }
    if (pendingPlaceScrollRestoreRef.current > 0 || popBackRealignTargetRef.current > 0) {
      pendingPlaceScrollResetRef.current = false;
      return undefined;
    }
    pendingPlaceScrollRestoreRef.current = 0;
    pendingPlaceScrollResetRef.current = true;
    resetPlaceMediaScrollInstant(el);
    setShowScrollToTop(false);
    const raf = window.requestAnimationFrame(() => {
      resetPlaceMediaScrollInstant(scrollContainerRef.current);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      const node = scrollContainerRef.current;
      if (node && node.scrollTop > 0) rememberPlaceGalleryScroll(galleryPlaceKey, node.scrollTop);
    };
  }, [galleryPlaceKey, navigationType, isGalleryPanelActive, routerLocation.pathname]);

  useLayoutEffect(() => {
    if (!isGalleryPanelActive || !galleryPlaceKey) return undefined;
    if (!isPlaceBookingShortcutGalleryScrollArmed(galleryPlaceKey)) return undefined;
    return schedulePlaceBookingCoreScroll({ placeKey: galleryPlaceKey });
  }, [isGalleryPanelActive, galleryPlaceKey]);

  useLayoutEffect(() => {
    if (navigationType !== 'POP') return undefined;
    if (!isGalleryPanelActive || !galleryPlaceKey) return undefined;
    if (/\/reviews\/?$/.test(routerLocation.pathname)) return undefined;
    const restore = placeGalleryScrollToRestore(galleryPlaceKey, navigationType);
    if (restore <= 0) return undefined;
    applyGalleryScrollRestore(restore, { clearBack: false });
    const raf = window.requestAnimationFrame(() => {
      applyGalleryScrollRestore(restore, { clearBack: false });
    });
    const timer = window.setTimeout(() => {
      applyGalleryScrollRestore(restore, { clearBack: false });
    }, 150);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [navigationType, galleryPlaceKey, isGalleryPanelActive, routerLocation.pathname, applyGalleryScrollRestore]);

  useLayoutEffect(() => {
    if (!isGalleryPanelActive) return undefined;
    if (/\/reviews\/?$/.test(routerLocation.pathname)) return undefined;
    if (!isGalleryBackRestoreDue(galleryPlaceKey, navigationType)) return undefined;
    const restore = peekGalleryScrollForPlaceBack(galleryPlaceKey);
    if (restore <= 0) return undefined;
    applyGalleryScrollRestore(restore, { clearBack: false });
    const raf = window.requestAnimationFrame(() => {
      applyGalleryScrollRestore(restore, { clearBack: false });
    });
    const timer = window.setTimeout(() => {
      applyGalleryScrollRestore(restore, { clearBack: false });
    }, 200);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [
    routerLocation.pathname,
    navigationType,
    galleryPlaceKey,
    isGalleryPanelActive,
    applyGalleryScrollRestore,
  ]);

  useEffect(() => {
    if (navigationType !== 'POP') {
      popBackRealignScheduledRef.current = false;
      return undefined;
    }
    const target = popBackRealignTargetRef.current;
    if (target <= 0 || popBackRealignScheduledRef.current) return undefined;
    if (isImgLoading || isRefreshing) return undefined;
    const el = scrollContainerRef.current;
    if (!el) return undefined;
    popBackRealignScheduledRef.current = true;
    return scheduleOneGalleryScrollRealignAfterImages(el, target, () => {
      popBackRealignScheduledRef.current = false;
      const current = scrollContainerRef.current?.scrollTop ?? 0;
      if (Math.abs(current - target) <= 8) {
        popBackRealignTargetRef.current = 0;
        pendingPlaceScrollRestoreRef.current = 0;
        clearPlaceGalleryScrollBack(galleryPlaceKey);
      }
    });
  }, [
    navigationType,
    galleryPlaceKey,
    images.length,
    galleryVisuallyReady,
    isImgLoading,
    isRefreshing,
  ]);

  useLayoutEffect(() => {
    const restore = pendingPlaceScrollRestoreRef.current;
    if (restore > 0) {
      if (isImgLoading || isRefreshing) return undefined;
      const el = scrollContainerRef.current;
      if (!el) return undefined;
      el.scrollTop = restore;
      if (Math.abs(el.scrollTop - restore) <= 8) {
        pendingPlaceScrollRestoreRef.current = 0;
      }
      setShowScrollToTop(restore > 280);
      return undefined;
    }
    if (shouldSuppressPlaceGalleryScrollReset(galleryPlaceKey)) return;
    if (!pendingPlaceScrollResetRef.current || isImgLoading || isRefreshing) return;
    resetPlaceMediaScrollInstant(scrollContainerRef.current);
    pendingPlaceScrollResetRef.current = false;
    setShowScrollToTop(false);
  }, [isImgLoading, isRefreshing, galleryPlaceKey]);

  useEffect(() => {
    if (paintedCount >= paintTarget && paintTarget > 0) {
      setGalleryVisuallyReady(true);
    }
  }, [paintedCount, paintTarget]);

  /** decode/onLoad 누락 시 스피너·버튼 숨김이 고착되지 않게 (타일 hang 6s보다 짧게) */
  useEffect(() => {
    if (!isPaintPending || paintTarget <= 0) return undefined;
    const t = window.setTimeout(() => {
      setPaintedCount((n) => Math.max(n, paintTarget));
      setGalleryVisuallyReady(true);
    }, 3500);
    return () => window.clearTimeout(t);
  }, [isPaintPending, paintTarget, galleryPlaceKey]);

  const onTilePainted = useCallback(() => {
    setPaintedCount((n) => n + 1);
  }, []);

  const {
    transformStyle,
    isZoomed,
    onPinchTouchStart,
    onPinchTouchMove,
    onPinchTouchEnd,
    onPinchTouchCancel,
  } = useLightboxPinchTransform(selectedImg?.id);

  useLightboxHistory(Boolean(selectedImg), () => setSelectedImg(null));

  /** 확대 뷰 레이아웃 — 터치·좁은 뷰포트는 모바일 크롬 */
  const shouldUseMobilePortal = Boolean(
    selectedImg && (isMobileViewport || isTouchDevice),
  );
  /** body 포털 — 홈 크롬(z~140)이 PlaceCard(z~100) 위에 겹치지 않게 */
  const shouldPortalLightbox = Boolean(selectedImg);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_GALLERY_LIGHTBOX_QUERY);
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(TOUCH_DEVICE_QUERY);
    const sync = () => setIsTouchDevice(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const galleryManageEnabled = Boolean(handleHideGalleryImage);

  const openGalleryTile = useCallback((img) => {
    suppressOpenClickRef.current = true;
    clearPlaceGalleryScrollBack(galleryPlaceKey);
    popBackRealignTargetRef.current = 0;
    popBackRealignScheduledRef.current = false;
    snapshotScrollBeforeOverlay(
      galleryOverlayKey,
      scrollContainerRef.current,
      galleryPlaceKey,
    );
    setSelectedImg(img);
    window.requestAnimationFrame(() => {
      suppressOpenClickRef.current = false;
    });
  }, [galleryOverlayKey, galleryPlaceKey, setSelectedImg]);

  const closeManageSheet = useCallback(() => {
    setManageTarget(null);
    setReportLoginPrompt(false);
  }, []);

  const openManageSheet = useCallback((photo) => {
    if (!photo) return;
    setReportLoginPrompt(false);
    setManageTarget(photo);
  }, []);

  const finishManageWithToast = useCallback((message) => {
    setReportToast(message);
    setManageTarget(null);
    setReportLoginPrompt(false);
    window.setTimeout(() => setReportToast(''), 3500);
  }, []);

  const confirmManageHide = useCallback(() => {
    if (!manageTarget || !handleHideGalleryImage) return;
    const result = handleHideGalleryImage(manageTarget);
    if (!result?.ok) {
      setReportToast(t('place.gallery.manageHideFailed'));
      window.setTimeout(() => setReportToast(''), 3500);
      return;
    }
    if (selectedImg?.id === manageTarget.id) setSelectedImg(null);
    setManageTarget(null);
    setReportLoginPrompt(false);
  }, [manageTarget, handleHideGalleryImage, selectedImg, setSelectedImg, t]);

  const confirmManageReport = useCallback(async (reason) => {
    if (!manageTarget || !handleReportGalleryImage) return;
    const result = await handleReportGalleryImage(manageTarget, reason);
    if (!result || result.reason === 'login') {
      setReportLoginPrompt(true);
      return;
    }
    if (result.ok) {
      finishManageWithToast(t('place.gallery.manageReportToast'));
      return;
    }
    if (result.reason === 'duplicate') {
      finishManageWithToast(t('place.gallery.manageReportDuplicate'));
      return;
    }
    if (result.reason === 'missing_photo') {
      finishManageWithToast(t('place.gallery.manageReportMissing'));
      return;
    }
    if (result.reason === 'unavailable') {
      finishManageWithToast(t('place.gallery.manageReportUnavailable'));
      return;
    }
    finishManageWithToast(t('place.gallery.manageRetry'));
  }, [manageTarget, handleReportGalleryImage, finishManageWithToast, t]);

  const confirmManageAdminRemove = useCallback(async () => {
    if (!manageTarget || !handleAdminRemoveGalleryImage || !isGalleryAdmin) return;
    const removed = await handleAdminRemoveGalleryImage(manageTarget);
    if (!removed?.ok) {
      finishManageWithToast(
        removed?.reason === 'forbidden'
          ? t('place.gallery.manageAdminForbidden')
          : t('place.gallery.manageRetry'),
      );
      return;
    }
    if (selectedImg?.id === manageTarget.id) setSelectedImg(null);
    setManageTarget(null);
    setReportLoginPrompt(false);
  }, [manageTarget, handleAdminRemoveGalleryImage, isGalleryAdmin, selectedImg, setSelectedImg, finishManageWithToast, t]);

  const {
    onTouchStart: onLightboxLongPressStart,
    onTouchMove: onLightboxLongPressMove,
    onTouchEnd: onLightboxLongPressEnd,
    onTouchCancel: onLightboxLongPressCancel,
    onContextMenu: onLightboxLongPressContextMenu,
    consumeClickSuppression: consumeLightboxClickSuppression,
  } = useGalleryLongPress(
    Boolean(isTouchDevice && selectedImg && galleryManageEnabled && !isZoomed()),
    () => {
      suppressMobileTapRef.current = true;
      openManageSheet(selectedImg);
    },
  );

  useEffect(() => {
    if (!shouldUseMobilePortal) return undefined;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    return () => {
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('touch-action');
    };
  }, [shouldUseMobilePortal]);

  useEffect(() => {
    if (!shouldUseMobilePortal) return undefined;
    const root = lightboxRootRef.current;
    if (!root) return undefined;
    // React onTouchMove is passive, so it cannot cancel a horizontal swipe.
    const blockHorizontalMove = (event) => {
      if (event.touches?.length > 1) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      const start = mobileSwipeStartRef.current;
      const touch = event.touches?.[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
      if (event.cancelable) event.preventDefault();
    };
    root.addEventListener('touchmove', blockHorizontalMove, { passive: false });
    return () => root.removeEventListener('touchmove', blockHorizontalMove);
  }, [shouldUseMobilePortal]);

  useEffect(() => {
    if (!getRefreshCooldownRemaining) return undefined;
    const tick = () => setRefreshCooldownLeft(getRefreshCooldownRemaining());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [getRefreshCooldownRemaining, isImgLoading, galleryPlaceKey]);

  const onRefreshClick = useCallback(() => {
    if (isImgLoading || isRefreshing || refreshCooldownLeft > 0 || !handleRefresh) return;
    const started = handleRefresh();
    if (started && getRefreshCooldownRemaining) {
      setRefreshCooldownLeft(getRefreshCooldownRemaining());
    }
  }, [handleRefresh, getRefreshCooldownRemaining, isImgLoading, isRefreshing, refreshCooldownLeft]);

  useEffect(() => {
    queueMicrotask(() => setIsMobileUIHidden(false));
  }, [selectedImg]);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_LANDSCAPE_IMMERSIVE_QUERY);
    const sync = () => setIsMobileLandscapeImmersive(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_GALLERY_LIGHTBOX_QUERY);
    const handleResize = () => {
      if (!mq.matches) setIsMobileUIHidden(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isGalleryPanelActive || selectedImg) {
      setShowScrollToTop(false);
      return undefined;
    }
    const el = scrollContainerRef.current;
    if (!el) return undefined;
    const threshold = 280;
    const onScroll = () => {
      rememberPlaceGalleryScroll(galleryPlaceKeyRef.current, el.scrollTop);
      setShowScrollToTop(el.scrollTop > threshold);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [isGalleryPanelActive, selectedImg, images.length, isImgLoading, galleryPlaceKey]);

  const handlePrev = useCallback((e) => {
    e?.stopPropagation();
    if (currentIndex > 0) setSelectedImg(images[currentIndex - 1]);
  }, [currentIndex, images, setSelectedImg]);

  const handleNext = useCallback((e) => {
    e?.stopPropagation();
    if (currentIndex < images.length - 1) setSelectedImg(images[currentIndex + 1]);
  }, [currentIndex, images, setSelectedImg]);

  const onMobilePhotoTouchStart = useCallback((e) => {
    onPinchTouchStart(e);
    onLightboxLongPressStart(e);
    if (!showNavControls || e.touches.length !== 1 || isZoomed()) return;
    const t = e.touches[0];
    mobileSwipeStartRef.current = { x: t.clientX, y: t.clientY };
    suppressMobileTapRef.current = false;
  }, [showNavControls, isZoomed, onPinchTouchStart, onLightboxLongPressStart]);

  const onMobilePhotoTouchMove = useCallback((e) => {
    onLightboxLongPressMove(e);
    onPinchTouchMove(e);
  }, [onLightboxLongPressMove, onPinchTouchMove]);

  const onMobilePhotoTouchEnd = useCallback((e) => {
    onLightboxLongPressEnd(e);
    onPinchTouchEnd(e);
    const start = mobileSwipeStartRef.current;
    mobileSwipeStartRef.current = null;
    if (!start || !showNavControls || isZoomed()) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < MOBILE_SWIPE_THRESHOLD_PX) return;
    if (Math.abs(dx) < Math.abs(dy) * MOBILE_SWIPE_DIRECTION_RATIO) return;

    suppressMobileTapRef.current = true;
    if (dx > 0) handlePrev();
    else handleNext();
  }, [showNavControls, handlePrev, handleNext, isZoomed, onPinchTouchEnd, onLightboxLongPressEnd]);

  const onMobilePhotoTouchCancel = useCallback(() => {
    onLightboxLongPressCancel();
    onPinchTouchCancel();
    mobileSwipeStartRef.current = null;
  }, [onPinchTouchCancel, onLightboxLongPressCancel]);

  useGateoPhotoLightboxA11y({
    open: Boolean(selectedImg),
    onClose: () => setSelectedImg(null),
    rootRef: lightboxRootRef,
    onArrowLeft: handlePrev,
    onArrowRight: handleNext,
  });

  useEffect(() => {
    if (!manageTarget) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setManageTarget(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [manageTarget]);

  const isUIHidden = (!showUI && isFullScreen) || isMobileUIHidden || isMobileLandscapeImmersive;

  const {
    curation: curationOverview,
    fixed: fixedOverview,
    originalQuery: overviewQuery,
    showDescriptionInKoreanLabel,
    overviewHydrationPending,
    overviewReserveText,
  } = usePlaceGalleryOverviewHydration(location, locale);
  const localeNotices = useMemo(
    () =>
      resolveGalleryOverviewLocaleNotices({
        locale,
        location,
        showDescriptionInKoreanLabel,
        curationOverview,
        fixedOverview,
      }),
    [locale, location, showDescriptionInKoreanLabel, curationOverview, fixedOverview],
  );
  const hasMonthlyReason = Boolean(
    resolvePlaceMonthlyPick({
      slug: location?.slug || location?.canonical_slug,
      now: new Date(),
      monthKey: readPlaceMonthlyPickKey(routerLocation.search),
    }),
  );
  const showMobileGalleryOverview = useMemo(
    () =>
      overviewHydrationPending
      || hasMonthlyReason
      || shouldShowMobileGalleryOverviewSection({
        curationOverview,
        fixedOverview,
        overviewQuery,
        localeNotices,
      }),
    [
      overviewHydrationPending,
      hasMonthlyReason,
      curationOverview,
      fixedOverview,
      overviewQuery,
      localeNotices,
    ],
  );
  const hasPlaceOverview = Boolean(curationOverview || fixedOverview);
  const { mountInGallery, isLg } = usePlaceDesktopLeftInfoLayout();
  const { enabled: onepageEnabled, mountBookingInGallery } = usePlaceOnepageLayout();
  const onepageMobile = onepageEnabled && !isLg;

  const photoCaption = useMemo(
    () => (selectedImg ? resolveGalleryPhotoNoteText(selectedImg) : ''),
    [selectedImg],
  );
  const lightboxImageAlt = useMemo(
    () => resolveGalleryImageAltText(selectedImg) || t('place.gallery.imageFallback'),
    [selectedImg, t],
  );
  const desktopLightboxPhotoMaxClass = useMemo(() => {
    const heightClass =
      'max-h-[min(58vh,calc(100dvh-19rem))] md:max-h-[min(62vh,calc(100dvh-17rem))]';
    return `${heightClass} ${isFullScreen ? 'scale-105' : 'scale-100'}`;
  }, [isFullScreen]);

  const photoAttribution = useMemo(
    () => (selectedImg ? getGalleryImageAttribution(selectedImg) : null),
    [selectedImg],
  );
  const selectedPhotoCredit = useMemo(
    () => (selectedImg ? buildGalleryPhotoCredit(selectedImg, locale) : null),
    [selectedImg, locale],
  );

  const renderAttributionLinks = (wrapperClassName, linkClassName = '') => {
    if (!selectedImg || !selectedPhotoCredit) return null;

    const GalleryLink = ({ href, className, children, title }) => {
      if (!href) {
        return <span className={className}>{children}</span>;
      }
      return (
        <GalleryAttributionLink
          href={href}
          location={location}
          image={selectedImg}
          context="gallery"
          className={className}
          title={title}
        >
          {children}
        </GalleryAttributionLink>
      );
    };

    return (
      <span className={wrapperClassName} title={photoAttribution?.title}>
        <StockPhotoCreditLine
          credit={selectedPhotoCredit}
          tone="lightbox"
          interactiveLinks
          allowAuthorWrap
          rowClassName="min-w-0 max-w-full whitespace-normal"
          providerLinkClassName={linkClassName}
          authorLinkClassName={`${linkClassName} max-w-[min(100%,18rem)]`.trim()}
          LinkComponent={GalleryLink}
        />
      </span>
    );
  };

  const renderPhotoViewer = (wrapperClassName, { mobilePortal = false } = {}) => {
    if (mobilePortal) {
      return (
        <div
          ref={lightboxRootRef}
          data-place-lightbox=""
          data-gateo-photo-lightbox=""
          data-gateo-photo-lightbox-focus=""
          data-place-lightbox-index={currentIndex}
          className="fixed inset-0 z-[9999] h-[100dvh] min-h-[100svh] w-screen touch-none overscroll-none overflow-hidden bg-black animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={t('place.gallery.zoomView')}
        >
          <div className="relative h-full w-full portrait:flex portrait:flex-col">
          <div
            className={`relative z-[220] flex shrink-0 items-start gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top,0px))] transition-opacity duration-300 portrait:static landscape:absolute landscape:inset-x-0 landscape:top-0 landscape:bg-gradient-to-b landscape:from-black/85 landscape:to-transparent landscape:px-3 landscape:pb-1 landscape:pt-[max(0.5rem,env(safe-area-inset-top,0px))] ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
            onClick={(e) => e.stopPropagation()}
          >
            {photoCaption ? (
              <div
                data-place-lightbox-note=""
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-black/55 px-3 py-2.5 backdrop-blur-md shadow-lg landscape:rounded-xl landscape:border-white/10 landscape:bg-black/45 landscape:px-2.5 landscape:py-1.5"
              >
                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300/90 landscape:sr-only">
                  <ImageIcon size={11} className="shrink-0 opacity-90" aria-hidden />
                  {t('place.gallery.photoNote')}
                </p>
                <p
                  data-place-lightbox-caption=""
                  className="max-h-[2.75rem] overflow-y-auto text-sm leading-snug text-gray-100/95 whitespace-pre-line landscape:max-h-none landscape:overflow-hidden landscape:text-xs landscape:truncate"
                >
                  {photoCaption}
                </p>
              </div>
            ) : (
              <div className="min-w-0 flex-1" aria-hidden />
            )}
            <button
              onClick={() => setSelectedImg(null)}
              aria-label={t('place.gallery.close')}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/30 bg-black/70 text-white shadow-[0_4px_24px_rgba(0,0,0,0.55)] ring-2 ring-white/25 backdrop-blur-md transition-all touch-manipulation active:scale-95 hover:border-red-300/60 hover:bg-red-500/90 hover:ring-red-300/40 landscape:h-10 landscape:w-10"
            >
              <X size={26} strokeWidth={2.5} className="landscape:h-6 landscape:w-6" />
            </button>
          </div>

          <div
            data-place-lightbox-swipe=""
            className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 portrait:flex-1 landscape:absolute landscape:inset-0 landscape:z-0 landscape:px-14 landscape:py-1 touch-none"
            onTouchStart={onMobilePhotoTouchStart}
            onTouchMove={onMobilePhotoTouchMove}
            onTouchEnd={onMobilePhotoTouchEnd}
            onTouchCancel={onMobilePhotoTouchCancel}
            onContextMenu={onLightboxLongPressContextMenu}
            onClick={(e) => {
              e.stopPropagation();
              if (consumeLightboxClickSuppression()) return;
              if (suppressOpenClickRef.current) return;
              if (suppressMobileTapRef.current) {
                suppressMobileTapRef.current = false;
                return;
              }
              if (e.ctrlKey || e.metaKey) return;
              if (isMobileLandscapeImmersive) return;
              if (isZoomed()) return;
              setIsMobileUIHidden((prev) => !prev);
            }}
            onDoubleClick={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.stopPropagation();
                if (galleryManageEnabled && selectedImg) {
                  openManageSheet(selectedImg);
                }
              }
            }}
          >
            <img
              src={selectedImg.urls.regular}
              data-place-lightbox-photo=""
              className="max-h-full max-w-full select-none rounded-lg object-contain shadow-2xl animate-fade-in landscape:h-full landscape:w-full landscape:max-h-[100dvh] landscape:max-w-[100vw] landscape:rounded-none landscape:shadow-none"
              style={{ ...transformStyle, WebkitTouchCallout: 'none' }}
              alt={lightboxImageAlt}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => handleDropBrokenImage?.(selectedImg)}
            />
          </div>

          {showNavControls && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                disabled={!canGoPrev}
                aria-label={t('place.gallery.prevPhoto')}
                className={`${mobileNavButtonClass(canGoPrev)} portrait:hidden landscape:absolute landscape:left-[max(0.5rem,env(safe-area-inset-left,0px))] landscape:top-1/2 landscape:z-[220] landscape:h-11 landscape:w-11 landscape:-translate-y-1/2 ${isUIHidden ? 'opacity-0 pointer-events-none' : ''}`}
              >
                <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={!canGoNext}
                aria-label={t('place.gallery.nextPhoto')}
                className={`${mobileNavButtonClass(canGoNext)} portrait:hidden landscape:absolute landscape:right-[max(0.5rem,env(safe-area-inset-right,0px))] landscape:top-1/2 landscape:z-[220] landscape:h-11 landscape:w-11 landscape:-translate-y-1/2 ${isUIHidden ? 'opacity-0 pointer-events-none' : ''}`}
              >
                <ChevronRight className="h-6 w-6" strokeWidth={2.5} />
              </button>
            </>
          )}

          <div
            className={`relative z-[220] shrink-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-4 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-4 transition-opacity duration-300 portrait:static landscape:absolute landscape:inset-x-0 landscape:bottom-0 landscape:bg-gradient-to-t landscape:from-black/85 landscape:to-transparent landscape:px-3 landscape:pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] landscape:pt-2 ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
            onClick={(e) => e.stopPropagation()}
          >
            {photoAttribution && (
              <div className="mb-3 flex justify-center portrait:flex landscape:hidden">
                {renderAttributionLinks(
                  'flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-black/55 px-3 py-1.5 text-xs text-white/85 backdrop-blur-md transition-all hover:bg-white/20 hover:text-white'
                )}
              </div>
            )}

            <div className="flex items-center gap-3 landscape:justify-center landscape:gap-3">
              {showNavControls ? (
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={!canGoPrev}
                  aria-label={t('place.gallery.prevPhoto')}
                  className={`${mobileNavButtonClass(canGoPrev)} h-12 w-12 portrait:flex landscape:hidden`}
                >
                  <ChevronLeft className="h-7 w-7" strokeWidth={2.5} />
                </button>
              ) : (
                <div className="h-12 w-12 shrink-0 portrait:block landscape:hidden" aria-hidden />
              )}

              <div className="flex min-w-0 flex-1 items-center justify-center gap-3 landscape:flex-none landscape:gap-2.5">
                {showNavControls && currentIndex >= 0 && (
                  <span className="shrink-0 text-sm font-semibold tabular-nums tracking-wide text-white/85 landscape:text-xs">
                    {currentIndex + 1} / {images.length}
                  </span>
                )}
                {photoAttribution && (
                  renderAttributionLinks(
                    'hidden max-w-[min(42vw,14rem)] shrink truncate rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-[10px] leading-none text-white/75 backdrop-blur-sm transition-all hover:bg-white/15 hover:text-white landscape:inline'
                  )
                )}
                <button
                  type="button"
                  onClick={() => handleDownload && handleDownload(selectedImg)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white/90 backdrop-blur-md transition-all hover:bg-blue-600 hover:text-white landscape:h-10 landscape:w-10"
                  title={t('place.gallery.download')}
                  aria-label={t('place.gallery.download')}
                >
                  <Download size={20} />
                </button>
              </div>

              {showNavControls ? (
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={!canGoNext}
                  aria-label={t('place.gallery.nextPhoto')}
                  className={`${mobileNavButtonClass(canGoNext)} h-12 w-12 portrait:flex landscape:hidden`}
                >
                  <ChevronRight className="h-7 w-7" strokeWidth={2.5} />
                </button>
              ) : (
                <div className="h-12 w-12 shrink-0 portrait:block landscape:hidden" aria-hidden />
              )}
            </div>
          </div>
          </div>
        </div>
      );
    }

    return (
    <div
      ref={lightboxRootRef}
      className={wrapperClassName}
      data-place-lightbox=""
      data-gateo-photo-lightbox=""
      data-gateo-photo-lightbox-focus=""
      role="dialog"
      aria-modal="true"
      aria-label={t('place.gallery.zoomView')}
    >
      {photoCaption ? (
        <div
          className="relative flex min-h-0 flex-1 w-full flex-col items-center justify-center px-4 pb-2 pt-[max(4.25rem,env(safe-area-inset-top,0px)+3.25rem)] md:px-6 md:pt-[max(4.5rem,env(safe-area-inset-top,0px)+3.5rem)] md:pb-4"
          onClick={(e) => {
            e.stopPropagation();
            if (suppressOpenClickRef.current) return;
            if (e.ctrlKey || e.metaKey) return;
            setIsMobileUIHidden((prev) => !prev);
          }}
          onDoubleClick={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.stopPropagation();
              if (galleryManageEnabled && selectedImg) {
                openManageSheet(selectedImg);
              }
            }
          }}
        >
          <div className="flex w-full max-w-[min(90vw,42rem)] min-h-0 flex-col items-stretch gap-2 md:gap-3">
            <div
              data-place-lightbox-note=""
              className={`w-full shrink-0 rounded-2xl border border-white/10 bg-black/55 px-3.5 py-3 backdrop-blur-md shadow-lg transition-opacity duration-300 ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-300/90">
                <ImageIcon size={12} className="shrink-0 opacity-90" aria-hidden />
                {t('place.gallery.photoNote')}
              </p>
              <p
                data-place-lightbox-caption=""
                className="text-sm leading-relaxed text-gray-100/95 whitespace-pre-line"
              >
                {photoCaption}
              </p>
            </div>
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">
              <img
                src={selectedImg.urls.regular}
                data-place-lightbox-photo=""
                className={`relative w-full max-w-full ${desktopLightboxPhotoMaxClass} object-contain shadow-2xl rounded-lg select-none animate-fade-in`}
                alt={lightboxImageAlt}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => handleDropBrokenImage?.(selectedImg)}
              />
            </div>
          </div>
        </div>
      ) : (
        <div
          className="relative flex h-full w-full min-h-0 flex-col px-4 pb-2 pt-[max(3.25rem,env(safe-area-inset-top,0px)+2.5rem)] md:px-6 md:pb-4 md:pt-[max(3.5rem,env(safe-area-inset-top,0px)+2.75rem)]"
          onClick={(e) => {
            e.stopPropagation();
            if (suppressOpenClickRef.current) return;
            if (e.ctrlKey || e.metaKey) return;
            setIsMobileUIHidden((prev) => !prev);
          }}
          onDoubleClick={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.stopPropagation();
              if (galleryManageEnabled && selectedImg) {
                openManageSheet(selectedImg);
              }
            }
          }}
        >
          {photoAttribution ? (
            <div
              data-place-lightbox-credit=""
              className={`mb-2 shrink-0 self-start transition-opacity duration-300 md:mb-3 ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
              onClick={(e) => e.stopPropagation()}
            >
              {renderAttributionLinks(
                'inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs text-white/80 backdrop-blur-md transition-all hover:bg-white/20 hover:text-white md:px-4 md:py-2 md:text-sm',
              )}
            </div>
          ) : null}
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <img
              src={selectedImg.urls.regular}
              data-place-lightbox-photo=""
              className={`relative max-h-full max-w-full select-none rounded-lg object-contain shadow-2xl animate-fade-in ${isFullScreen ? 'scale-105' : 'scale-100'}`}
              alt={lightboxImageAlt}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => handleDropBrokenImage?.(selectedImg)}
            />
          </div>
        </div>
      )}

      {showNavControls && (
        <div
          className={`absolute inset-x-0 z-[220] flex items-center px-4 transition-opacity duration-300 ${
            isFullScreen
              ? 'bottom-4 justify-center gap-[calc(0.75rem+3rem)] md:bottom-0 md:gap-[calc(1rem+2.75rem)] md:px-6 md:pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] md:pt-2'
              : 'bottom-4 gap-3 md:bottom-8 md:px-8'
          } ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handlePrev}
            disabled={!canGoPrev}
            aria-label={t('place.gallery.prevPhoto')}
            className={`${mobileNavButtonClass(canGoPrev)} h-12 w-12 md:h-11 md:w-11`}
          >
            <ChevronLeft className="h-7 w-7 md:h-6 md:w-6" strokeWidth={2.5} />
          </button>

          <div className={`flex min-w-0 items-center justify-center gap-3 ${isFullScreen ? '' : 'flex-1'}`}>
            {currentIndex >= 0 && (
              <span
                className="shrink-0 rounded-full border border-white/10 bg-black/50 px-3.5 py-1.5 text-sm font-semibold tabular-nums tracking-wide text-white/90 shadow-xl backdrop-blur-md"
                aria-live="polite"
                aria-atomic="true"
              >
                {currentIndex + 1} / {images.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleDownload && handleDownload(selectedImg)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white/90 backdrop-blur-md transition-all hover:bg-blue-600 hover:text-white"
              title={t('place.gallery.download')}
              aria-label={t('place.gallery.download')}
            >
              <Download size={20} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext}
            aria-label={t('place.gallery.nextPhoto')}
            className={`${mobileNavButtonClass(canGoNext)} h-12 w-12 md:h-11 md:w-11`}
          >
            <ChevronRight className="h-7 w-7 md:h-6 md:w-6" strokeWidth={2.5} />
          </button>
        </div>
      )}

      {!showNavControls && currentIndex >= 0 && (
        <div
          className={`absolute bottom-4 left-1/2 z-[220] -translate-x-1/2 transition-opacity duration-300 ${isFullScreen ? 'md:bottom-0 md:mb-[max(0.75rem,env(safe-area-inset-bottom,0px))]' : 'md:bottom-8'} ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          onClick={(e) => e.stopPropagation()}
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="rounded-full border border-white/10 bg-black/50 px-3.5 py-1.5 text-sm font-semibold tabular-nums tracking-wide text-white/90 shadow-xl backdrop-blur-md">
            {currentIndex + 1} / {images.length}
          </span>
        </div>
      )}

      {photoAttribution && photoCaption ? (
        <div
          data-place-lightbox-credit=""
          className={`absolute z-[220] max-w-[min(calc(100%-7.5rem),38rem)] transition-opacity duration-300 top-4 left-4 md:top-[max(0.5rem,env(safe-area-inset-top,0px))] md:left-[max(0.75rem,5%)] ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          onClick={(e) => e.stopPropagation()}
        >
          {renderAttributionLinks(
            'inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs text-white/80 backdrop-blur-md transition-all hover:bg-white/20 hover:text-white md:px-4 md:py-2 md:text-sm'
          )}
        </div>
      ) : null}

      <div
        className={`absolute z-[220] flex items-start gap-3 transition-opacity duration-300 top-4 right-4 md:top-[max(0.5rem,env(safe-area-inset-top,0px))] md:right-3 justify-end ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => toggleFullScreen(fullScreenContainerRef)}
          aria-label={isFullScreen ? t('place.gallery.exitFullscreen') : t('place.gallery.fullscreen')}
          className="hidden lg:flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/75 text-white shadow-[0_4px_24px_rgba(0,0,0,0.55)] ring-2 ring-white/25 backdrop-blur-md transition-all hover:border-blue-300/60 hover:bg-blue-600/90 hover:ring-blue-300/40"
        >
          {isFullScreen ? <Minimize2 size={22} strokeWidth={2.25} /> : <Maximize2 size={22} strokeWidth={2.25} />}
        </button>
        <button
          type="button"
          onClick={isFullScreen ? closeImageKeepFullscreen : () => setSelectedImg(null)}
          aria-label={t('place.gallery.close')}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/75 text-white shadow-[0_4px_24px_rgba(0,0,0,0.55)] ring-2 ring-white/25 backdrop-blur-md transition-all hover:border-red-300/60 hover:bg-red-500/90 hover:ring-red-300/40 md:h-11 md:w-11"
        >
          <X size={22} strokeWidth={2.5} />
        </button>
        </div>
      </div>

      {!showNavControls && (
      <div className={`absolute bottom-4 right-4 z-[220] transition-opacity duration-300 ${isFullScreen ? 'md:bottom-0 md:right-3 md:mb-[max(0.75rem,env(safe-area-inset-bottom,0px))]' : 'md:bottom-8 md:right-8'} ${isUIHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => handleDownload && handleDownload(selectedImg)}
          className="flex items-center gap-2 p-3 md:px-4 md:py-2 bg-black/50 backdrop-blur-md border border-white/10 text-white/80 rounded-full hover:bg-blue-600 hover:text-white transition-all shadow-xl"
          title={t('place.gallery.download')}
        >
          <Download size={20} />
          <span className="hidden lg:block text-sm font-medium pr-1">{t('place.gallery.download')}</span>
        </button>
      </div>
      )}
    </div>
    );
  };

  return (
    <div
      ref={fullScreenContainerRef}
      className={`flex-1 h-full bg-[#05070a]/80 backdrop-blur-xl rounded-[2rem] border border-white/5 overflow-hidden relative shadow-2xl transition-all duration-500 ${isFullScreen ? 'fixed inset-0 z-[200] w-screen h-screen rounded-none border-none' : ''}`}
    >
      <div className="w-full h-full flex flex-col min-h-0 relative">
          {!selectedImg && <PlaceMobileHeaderSpacer />}
          <div
            ref={scrollContainerRef}
            data-place-gallery-scroll=""
            aria-hidden={selectedImg ? true : undefined}
            className={`flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden custom-scrollbar-blue relative ${placeScrollSurfaceClass} lg:pt-10 ${mobilePlaceGalleryFooterScrollPadding} lg:pb-6 ${
              selectedImg ? 'invisible pointer-events-none' : ''
            }`}
          >

          {onepageEnabled && isGateoFloatingToolbarEnabled()
            ? null
            : isGateoShareToFriendEnabled() && !isGateoFloatingToolbarEnabled()
              ? (
                <div className={`px-6 pb-1 landscape-phone:px-3 ${mobileLandscapeChromeHidden}`}>
                  <ShareToFriendButton
                    surface="place"
                    itemId={getPlaceUrlParam(location)}
                    title={location?.name || ''}
                    tone="dark"
                    className="max-w-full"
                  />
                </div>
              )
              : null}

          {mobileSecondaryNav && !onepageEnabled ? (
            <div className={`lg:hidden shrink-0 px-2 pb-2 ${mobileLandscapeChromeHidden}`}>
              {mobileSecondaryNav}
            </div>
          ) : null}

          {!isLg ? (
            <div
              className={`mb-3 px-6 landscape-phone:px-3 ${mobileLandscapeChromeHidden}`}
              data-place-gallery-mobile-directions=""
            >
              <PlaceDirectionsLink target={directionsInputFromLocation(location)} />
            </div>
          ) : null}

          <div className="px-6 landscape-phone:px-3">
            {onepageMobile ? (
              <PlaceOnepageGalleryMobile
                location={location}
                setMediaMode={setMediaMode}
                mountBooking={mountBookingInGallery}
                showOverview={showMobileGalleryOverview}
                crosslinkWorldEventsRail={crosslinkWorldEventsRail}
                overview={(
                  <PlaceGalleryMobileOverviewCard
                    location={location}
                    locale={locale}
                    overviewQuery={overviewQuery}
                    curationOverview={curationOverview}
                    fixedOverview={fixedOverview}
                    showDescriptionInKoreanLabel={showDescriptionInKoreanLabel}
                    overviewHydrationPending={overviewHydrationPending}
                    overviewReserveText={overviewReserveText}
                  />
                )}
                photoGrid={(photoGridReady) => {
                  const rest = images.slice(1);
                  return (
                    <div
                      className="relative mt-4 landscape-phone:mt-0 lg:mt-0"
                      data-place-gallery-photo-grid=""
                    >
                      {photoGridReady && showLoadingChrome ? <GalleryLoadingChrome /> : null}
                      {!photoGridReady ? (
                        <div
                          aria-hidden
                          data-place-gallery-photo-grid-scroll-reserve=""
                          className={PHOTO_GRID_PRE_READY_SCROLL_RESERVE_CLASS}
                        />
                      ) : (
                        <div className="columns-2 gap-4 space-y-4">
                          {showInitialSkeleton ? (
                            [...Array(GALLERY_INITIAL_SKELETON_COUNT)].map((_, i) => (
                              <div
                                key={i}
                                className={GALLERY_SKELETON_TILE_CLASS}
                                style={{ animationDelay: `${i * 90}ms` }}
                              />
                            ))
                          ) : (
                            rest.map((img, i) => (
                              <GalleryGridTile
                                key={img.id || i}
                                img={img}
                                index={i + 1}
                                eager={i < 3}
                                showPhotoCredit={galleryPhotoCreditFlagOn}
                                photoCreditLocation={location}
                                photoCreditLocale={locale}
                                onPainted={onTilePainted}
                                onOpen={() => openGalleryTile(img)}
                                onManage={galleryManageEnabled ? openManageSheet : undefined}
                                enableLongPress={Boolean(isTouchDevice && galleryManageEnabled)}
                                onBroken={handleDropBrokenImage}
                              />
                            ))
                          )}
                        </div>
                      )}
                      {photoGridReady && (showRefreshButton || gallerySourcesAttribution) ? (
                        <div className="mt-8 mb-2 flex flex-col items-center gap-1.5">
                          {showRefreshButton ? (
                            <button
                              type="button"
                              onClick={onRefreshClick}
                              disabled={isRefreshing || refreshCooldownLeft > 0}
                              className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-white/45 hover:bg-blue-500/10 hover:text-blue-300/90 hover:border-blue-500/30 transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium"
                              title={
                                isRefreshing
                                  ? t('place.gallery.refreshLoadingTitle')
                                  : refreshCooldownLeft > 0
                                    ? t('place.gallery.refreshCooldownTitle', { seconds: refreshCooldownLeft })
                                    : t('place.gallery.refreshTitle')
                              }
                            >
                              <RefreshCw
                                size={14}
                                className={
                                  isRefreshing
                                    ? 'animate-spin'
                                    : refreshCooldownLeft > 0
                                      ? ''
                                      : 'group-hover:rotate-180 transition-transform duration-500'
                                }
                              />
                              {isRefreshing
                                ? t('place.gallery.refreshLoading')
                                : refreshCooldownLeft > 0
                                  ? t('place.gallery.refreshCooldown', { seconds: refreshCooldownLeft })
                                  : t('place.gallery.refreshMore')}
                            </button>
                          ) : null}
                          {gallerySourcesAttribution ? (
                            <p data-gallery-photo-credit="" className="text-[10px] text-white/25">
                              {gallerySourcesAttribution}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                      {photoGridReady && images.length === 0 && !showInitialSkeleton && !isPaintPending ? (
                        <div className="w-full h-[300px] flex flex-col items-center justify-center text-white/20 gap-4">
                          <ImageIcon size={48} />
                          <p className="text-sm text-center px-6">
                            {loadFailed ? t('place.gallery.networkError') : t('place.gallery.empty')}
                          </p>
                          {loadFailed && handleRetryLoad ? (
                            <button
                              type="button"
                              onClick={handleRetryLoad}
                              className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-white/70 hover:bg-blue-500/10 hover:text-blue-300/90 hover:border-blue-500/30 transition-all duration-300 text-xs font-medium"
                            >
                              <RefreshCw size={14} />
                              {t('place.gallery.retry')}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                }}
              />
            ) : null}
            {!onepageMobile && showMobileGalleryOverview && (
              <div
                className={`lg:hidden mb-4 ${mobileLandscapeChromeHidden}`}
                data-place-gallery-mobile-overview=""
              >
                <PlaceGalleryMobileOverviewCard
                  location={location}
                  locale={locale}
                  overviewQuery={overviewQuery}
                  curationOverview={curationOverview}
                  fixedOverview={fixedOverview}
                  showDescriptionInKoreanLabel={showDescriptionInKoreanLabel}
                  overviewHydrationPending={overviewHydrationPending}
                  overviewReserveText={overviewReserveText}
                />
              </div>
            )}

            {!onepageMobile ? (
            <>
            <PlaceScenicGateway
              location={location}
              variant="dark"
              className={`lg:hidden mb-4 ${mobileLandscapeChromeHidden}`}
            />

            <PlaceCrossLinksSection
              location={location}
              variant="dark"
              className={`lg:hidden mb-4 ${mobileLandscapeChromeHidden}`}
            />

            {!crosslinkWorldEventsRail ? (
              <PlaceWorldEventsSection
                location={location}
                variant="dark"
                className={`lg:hidden mb-4 ${mobileLandscapeChromeHidden}`}
              />
            ) : null}

            <VisitStoriesProvider location={location}>
              <PlaceGalleryScrollEditorialColumn
                location={location}
                mountInGallery={mountInGallery}
                onOpenPlanner={() => openPlacePlanner(location, setMediaMode)}
                photoGrid={(photoGridReady) => (
                  <div
                    className={`relative ${hasPlaceOverview ? 'mt-4' : 'mt-12'} landscape-phone:mt-0 lg:mt-0`}
                    data-place-gallery-photo-grid=""
                  >
                    {photoGridReady && showLoadingChrome ? <GalleryLoadingChrome /> : null}

                    {!photoGridReady ? (
                      <div
                        aria-hidden
                        data-place-gallery-photo-grid-scroll-reserve=""
                        className={PHOTO_GRID_PRE_READY_SCROLL_RESERVE_CLASS}
                      />
                    ) : (
                <div className="columns-2 gap-4 space-y-4">
                  {showInitialSkeleton ? (
                    [...Array(GALLERY_INITIAL_SKELETON_COUNT)].map((_, i) => (
                      <div
                        key={i}
                        className={GALLERY_SKELETON_TILE_CLASS}
                        style={{ animationDelay: `${i * 90}ms` }}
                      />
                    ))
                  ) : (
                    images.map((img, i) => (
                    <GalleryGridTile
                      key={img.id || i}
                      img={img}
                      index={i}
                      eager={i < 4}
                      showPhotoCredit={galleryPhotoCreditFlagOn}
                      photoCreditLocation={location}
                      photoCreditLocale={locale}
                      onPainted={onTilePainted}
                      onOpen={() => {
                        suppressOpenClickRef.current = true;
                        clearPlaceGalleryScrollBack(galleryPlaceKey);
                        popBackRealignTargetRef.current = 0;
                        popBackRealignScheduledRef.current = false;
                        snapshotScrollBeforeOverlay(
                          galleryOverlayKey,
                          scrollContainerRef.current,
                          galleryPlaceKey,
                        );
                        setSelectedImg(img);
                        window.requestAnimationFrame(() => {
                          suppressOpenClickRef.current = false;
                        });
                      }}
                      onManage={galleryManageEnabled ? openManageSheet : undefined}
                      enableLongPress={Boolean(isTouchDevice && galleryManageEnabled)}
                      onBroken={handleDropBrokenImage}
                    />
                    ))
                  )}
                </div>
                    )}

              {photoGridReady && (showRefreshButton || gallerySourcesAttribution) && (
                <div className="mt-8 mb-2 flex flex-col items-center gap-1.5">
                  {showRefreshButton ? (
                    <button
                      type="button"
                      onClick={onRefreshClick}
                      disabled={isRefreshing || refreshCooldownLeft > 0}
                      className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-white/45 hover:bg-blue-500/10 hover:text-blue-300/90 hover:border-blue-500/30 transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium"
                      title={
                        isRefreshing
                          ? t('place.gallery.refreshLoadingTitle')
                          : refreshCooldownLeft > 0
                            ? t('place.gallery.refreshCooldownTitle', { seconds: refreshCooldownLeft })
                            : t('place.gallery.refreshTitle')
                      }
                    >
                      <RefreshCw
                        size={14}
                        className={
                          isRefreshing
                            ? 'animate-spin'
                            : refreshCooldownLeft > 0
                              ? ''
                              : 'group-hover:rotate-180 transition-transform duration-500'
                        }
                      />
                      {isRefreshing
                        ? t('place.gallery.refreshLoading')
                        : refreshCooldownLeft > 0
                          ? t('place.gallery.refreshCooldown', { seconds: refreshCooldownLeft })
                          : t('place.gallery.refreshMore')}
                    </button>
                  ) : null}
                  {gallerySourcesAttribution ? (
                    <p data-gallery-photo-credit="" className="text-[10px] text-white/25">
                      {gallerySourcesAttribution}
                    </p>
                  ) : null}
                </div>
              )}

                    {photoGridReady && !showInitialSkeleton && !isPaintPending && images.length === 0 && (
                      <div className="w-full h-[300px] flex flex-col items-center justify-center text-white/20 gap-4">
                        <ImageIcon size={48} />
                        <p className="text-sm text-center px-6">
                          {loadFailed ? t('place.gallery.networkError') : t('place.gallery.empty')}
                        </p>
                        {loadFailed && handleRetryLoad ? (
                          <button
                            type="button"
                            onClick={handleRetryLoad}
                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-white/70 hover:bg-blue-500/10 hover:text-blue-300/90 hover:border-blue-500/30 transition-all duration-300 text-xs font-medium"
                          >
                            <RefreshCw size={14} />
                            {t('place.gallery.retry')}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}
              />
            </VisitStoriesProvider>
            </>
            ) : null}
            </div>
          <div
            aria-hidden
            data-place-gallery-scroll-top-spacer=""
            className={placeGalleryScrollToTopBottomSpacerClass}
          />
          </div>
      {selectedImg && shouldPortalLightbox
        ? createPortal(
            renderPhotoViewer(
              shouldUseMobilePortal
                ? null
                : 'fixed inset-0 z-[9999] h-[100dvh] min-h-[100svh] w-screen touch-none overscroll-none overflow-hidden bg-black animate-fade-in flex flex-col',
              { mobilePortal: shouldUseMobilePortal },
            ),
            document.body,
          )
        : null}
      </div>
      {manageTarget && (
        <GalleryManageSheet
          img={manageTarget}
          t={t}
          isGalleryAdmin={isGalleryAdmin}
          loginPrompt={reportLoginPrompt}
          onHide={confirmManageHide}
          onReport={confirmManageReport}
          onAdminRemove={confirmManageAdminRemove}
          onCancel={closeManageSheet}
        />
      )}
      {reportToast &&
        createPortal(
          <div
            className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))] left-1/2 z-[10060] w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-white/15 bg-[#0b1018]/95 px-4 py-3 text-center text-sm font-medium text-white shadow-[0_8px_32px_rgba(0,0,0,0.55)] backdrop-blur-md"
            role="status"
            aria-live="polite"
          >
            {reportToast}
          </div>,
          document.body,
        )}
      {isGalleryPanelActive && showScrollToTop && !selectedImg && createPortal(
        <button
          type="button"
          onClick={scrollGalleryToTop}
          className={`fixed z-[170] flex h-12 min-h-12 w-12 min-w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-[0_4px_20px_rgba(37,99,235,0.55)] ring-2 ring-white transition-colors hover:bg-blue-500 active:scale-95 bottom-24 right-3 sm:right-4 lg:bottom-8 lg:right-8 lg:h-auto lg:w-auto lg:min-h-12 lg:min-w-12 lg:gap-1.5 lg:px-4 lg:py-2.5 touch-manipulation ${mobileLandscapeChromeHidden}`}
          aria-label={t('place.gallery.scrollTop')}
        >
          <ArrowUp size={22} className="shrink-0" strokeWidth={2.5} />
          <span className="hidden lg:inline text-sm font-bold">{t('place.gallery.scrollTopShort')}</span>
        </button>,
        document.body
      )}
    </div>
  );
});

export default PlaceGalleryView;
