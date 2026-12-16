import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ellipsis, PenTool, X } from 'lucide-react';
import PlaceSurfaceLocaleToggle from './PlaceSurfaceLocaleToggle';
import { shareToFriend } from '../../../shared/share/shareToFriend.js';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import { isGateoFloatingToolbarEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  readGrantedUserOriginCoords,
  readStoredUserOriginCoords,
} from '../../../pages/Home/lib/knownUserOriginCoords.js';
import { distanceKmToPlace, formatPlaceDistanceKm } from '../../../utils/placeDistanceKm.js';
import {
  floatingToolbarMobileChromeSelector,
  floatingToolbarScrollSelector,
  applyFloatingToolbarHomeHintGalleryPadding,
  clampFloatingToolbarTopForYoutube,
  measureFloatingToolbarHomeHintPosition,
  measureFloatingToolbarMobileTop,
  shouldCollapseFloatingToolbar,
} from './placeFloatingToolbarScroll.js';

const GLOBE_MAP_BTN_SHAPE =
  'h-11 w-11 rounded-full border shadow-lg flex items-center justify-center active:scale-95 transition-colors shrink-0';

const GLOBE_MAP_BTN_BASE = `${GLOBE_MAP_BTN_SHAPE} bg-black/55 backdrop-blur-sm hover:bg-black/70`;

const FLOATING_MORE_BTN_CLASS = `${GLOBE_MAP_BTN_SHAPE} bg-[#E53935] border-[#E53935] text-white hover:bg-[#D32F2F] shadow-[0_4px_14px_rgba(229,57,53,0.45)]`;

const HOME_HINT_STORAGE_KEY = 'gateo.floatingToolbar.homeHintShown.v1';
const BUBBLE_MS = 3000;
const DESKTOP_MIN_WIDTH_MQ = '(min-width: 768px)';

function readDesktopViewport() {
  return typeof window !== 'undefined' && window.matchMedia(DESKTOP_MIN_WIDTH_MQ).matches;
}

function readPlaceCoords(location) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function trackToolbarClick(button, pageType) {
  if (!isGateoFloatingToolbarEnabled()) return;
  trackEvent('floating_toolbar_click', { button, page_type: pageType });
}

function ShareGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 fill-none stroke-current"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3.2v10.1" />
      <path d="m8.3 7.1 3.7-3.7 3.7 3.7" />
      <path d="M4.9 10.5v8.4A2.1 2.1 0 0 0 7 21h10a2.1 2.1 0 0 0 2.1-2.1v-8.4" />
    </svg>
  );
}

function HomeGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[30px] w-[30px] fill-none stroke-current"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="6.2" />
      <path d="M5.8 12h12.4M12 5.8c2 1.9 3.1 4 3.1 6.2S14 16.3 12 18.2M12 5.8c-2 1.9-3.1 4-3.1 6.2s1.1 4.3 3.1 6.2" />
    </svg>
  );
}

/**
 * @param {{
 *   location: { lat?: number; lng?: number; name?: string };
 *   placeId: string;
 *   pageType: 'place' | 'planner';
 *   mediaMode?: string;
 *   onGoHome: () => void;
 *   isMooniChatOpen?: boolean;
 *   dock?: 'fixed' | 'header-tabs';
 * }} props
 */
export default function PlaceFloatingToolbar({
  location,
  placeId,
  pageType,
  mediaMode = 'GALLERY',
  onGoHome,
  isMooniChatOpen = false,
  dock = 'fixed',
}) {
  const headerTabDock = dock === 'header-tabs';
  const { t } = useTranslation();
  const rootRef = useRef(null);
  const moreRef = useRef(null);
  const [layoutEpoch, setLayoutEpoch] = useState(0);
  const [isDesktop, setIsDesktop] = useState(readDesktopViewport);
  const [scrollTopPx, setScrollTopPx] = useState(0);
  const [scrollCollapsed, setScrollCollapsed] = useState(false);
  const [userExpanded, setUserExpanded] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState({ top: 0, right: 12 });
  const [bubble, setBubble] = useState(null);
  const [homeHint, setHomeHint] = useState(false);
  const [homeHintPos, setHomeHintPos] = useState({ top: 64, left: 12 });

  const placeCoords = readPlaceCoords(location);
  const showLocate = Boolean(placeCoords);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const desktopLayout = isDesktop || readDesktopViewport();
  const mobileCollapsed = headerTabDock
    ? true
    : !desktopLayout && scrollCollapsed && !userExpanded;
  const foldedAttr = headerTabDock ? (menuOpen ? 'false' : 'true') : mobileCollapsed ? 'true' : 'false';
  const expandedForMeasure = headerTabDock
    ? menuOpen
    : (!scrollCollapsed || userExpanded) && !mobileCollapsed;
  const baseMobileTopPx =
    !headerTabDock && typeof document !== 'undefined' && !desktopLayout
      ? measureFloatingToolbarMobileTop(mediaMode, {
          scrollTop: scrollTopPx,
          expanded: expandedForMeasure,
        })
      : 0;
  const toolbarHeightPx = rootRef.current?.getBoundingClientRect?.().height ?? 0;
  const mobileTopPx =
    !headerTabDock && !desktopLayout && mediaMode === 'VIDEO'
      ? clampFloatingToolbarTopForYoutube(baseMobileTopPx, toolbarHeightPx)
      : baseMobileTopPx;
  void layoutEpoch;

  const applyFoldForScrollTop = useCallback(
    (scrollTop) => {
      if (headerTabDock) return;
      const collapse = shouldCollapseFloatingToolbar(scrollTop, mediaMode, pageType);
      setScrollCollapsed(collapse);
      setUserExpanded(!collapse);
    },
    [headerTabDock, mediaMode, pageType],
  );

  const bumpLayout = useCallback(() => {
    setLayoutEpoch((epoch) => epoch + 1);
  }, []);

  const measureHeader = useCallback(() => {
    if (typeof window === 'undefined') return;
    const desktop = window.matchMedia(DESKTOP_MIN_WIDTH_MQ).matches;
    setIsDesktop(desktop);
    if (headerTabDock || desktop) {
      bumpLayout();
      return;
    }
    bumpLayout();
  }, [bumpLayout, headerTabDock]);

  const refreshMenuAnchor = useCallback(() => {
    const anchor = moreRef.current || rootRef.current;
    if (!anchor || typeof window === 'undefined') return;
    const rect = anchor.getBoundingClientRect();
    setMenuAnchor({
      top: Math.round(rect.bottom + 8),
      right: Math.max(8, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

  useLayoutEffect(() => {
    if (!headerTabDock || !menuOpen) return undefined;
    refreshMenuAnchor();
    const onResize = () => refreshMenuAnchor();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [headerTabDock, menuOpen, refreshMenuAnchor, layoutEpoch]);

  useLayoutEffect(() => {
    if (headerTabDock) return undefined;
    measureHeader();
    window.addEventListener('resize', measureHeader);
    const chrome = document.querySelector('[data-place-chrome-hit]');
    const headerCoreTabs = document.querySelector('[data-place-header-secondary-tabs]');
    const tabChromeSel = floatingToolbarMobileChromeSelector(mediaMode);
    const tabChrome = tabChromeSel ? document.querySelector(tabChromeSel) : null;
    const reviewsMobileHeader = document.querySelector('[data-place-reviews-mobile-header]');
    const observeTargets = [chrome, headerCoreTabs, tabChrome, reviewsMobileHeader];
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measureHeader());
      observeTargets.filter(Boolean).forEach((el) => ro.observe(el));
    }
    return () => {
      window.removeEventListener('resize', measureHeader);
      ro?.disconnect();
    };
  }, [measureHeader, mediaMode, headerTabDock]);

  useLayoutEffect(() => {
    if (headerTabDock) return;
    measureHeader();
  }, [measureHeader, scrollTopPx, scrollCollapsed, userExpanded, mobileCollapsed, headerTabDock]);

  useEffect(() => {
    if (headerTabDock || desktopLayout || mediaMode !== 'VIDEO' || typeof document === 'undefined') {
      return undefined;
    }
    const videoRoot = document.querySelector('[data-place-video-scroll-root]');
    if (!videoRoot) return undefined;
    const observer = new MutationObserver(() => bumpLayout());
    observer.observe(videoRoot, {
      attributes: true,
      attributeFilter: ['data-place-youtube-playing'],
    });
    return () => observer.disconnect();
  }, [desktopLayout, mediaMode, bumpLayout, headerTabDock]);

  useLayoutEffect(() => {
    if (headerTabDock) return;
    applyFoldForScrollTop(0);
    const selector = floatingToolbarScrollSelector(pageType, mediaMode);
    const el = document.querySelector(selector);
    if (el) applyFoldForScrollTop(el.scrollTop);
  }, [mediaMode, placeId, pageType, applyFoldForScrollTop, headerTabDock]);

  const updateHomeHintPosition = useCallback(() => {
    if (!homeHint) {
      applyFloatingToolbarHomeHintGalleryPadding(0);
      return;
    }
    if (headerTabDock) {
      const tabsRow = document.querySelector('[data-place-core-tabs-row]');
      const rect = tabsRow?.getBoundingClientRect?.() || moreRef.current?.getBoundingClientRect?.();
      if (rect) {
        setHomeHintPos({
          top: Math.max(8, rect.top - 54),
          left: Math.max(8, rect.left + 4),
        });
      }
      applyFloatingToolbarHomeHintGalleryPadding(0);
      return;
    }
    const pos = measureFloatingToolbarHomeHintPosition();
    setHomeHintPos({ top: pos.top, left: pos.left });
    applyFloatingToolbarHomeHintGalleryPadding(pos.galleryScrollPaddingPx);
  }, [homeHint, headerTabDock]);

  useLayoutEffect(() => {
    if (!homeHint) {
      applyFloatingToolbarHomeHintGalleryPadding(0);
      return undefined;
    }
    updateHomeHintPosition();
    const chrome = document.querySelector('[data-place-chrome-hit]');
    const tabs = document.querySelector('[data-place-header-secondary-tabs]');
    const gallery = document.querySelector('[data-place-gallery-scroll]');
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHomeHintPosition) : null;
    if (ro && chrome) ro.observe(chrome);
    if (ro && tabs) ro.observe(tabs);
    if (ro && gallery) ro.observe(gallery);
    if (ro && moreRef.current) ro.observe(moreRef.current);
    window.addEventListener('resize', updateHomeHintPosition);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateHomeHintPosition);
      applyFloatingToolbarHomeHintGalleryPadding(0);
    };
  }, [homeHint, updateHomeHintPosition, layoutEpoch, mobileTopPx, headerTabDock]);

  useEffect(() => {
    if (headerTabDock || pageType !== 'place' || mediaMode !== 'GALLERY') {
      setHomeHint(false);
      return undefined;
    }
    try {
      if (typeof window === 'undefined') return undefined;
      if (window.localStorage.getItem(HOME_HINT_STORAGE_KEY)) return undefined;
      window.localStorage.setItem(HOME_HINT_STORAGE_KEY, '1');
      setHomeHint(true);
      const timer = window.setTimeout(() => setHomeHint(false), BUBBLE_MS);
      return () => window.clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, [mediaMode, pageType, headerTabDock]);

  useEffect(() => {
    if (headerTabDock || isDesktop) return undefined;
    const scrollSelector = floatingToolbarScrollSelector(pageType, mediaMode);
    const cleanups = [];
    const attachScrollRoot = (el) => {
      const onScroll = () => {
        setScrollTopPx(el.scrollTop);
        applyFoldForScrollTop(el.scrollTop);
      };
      el.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      cleanups.push(() => el.removeEventListener('scroll', onScroll));
    };
    const bindScrollRoots = () => {
      cleanups.splice(0, cleanups.length).forEach((off) => off());
      document.querySelectorAll(scrollSelector).forEach((el) => attachScrollRoot(el));
      return document.querySelectorAll(scrollSelector).length > 0;
    };
    let pollId;
    let stopPollId;
    if (!bindScrollRoots()) {
      pollId = window.setInterval(() => {
        if (bindScrollRoots()) {
          window.clearInterval(pollId);
          pollId = undefined;
        }
      }, 100);
      stopPollId = window.setTimeout(() => {
        if (pollId) window.clearInterval(pollId);
      }, 15_000);
    }
    return () => {
      if (pollId) window.clearInterval(pollId);
      if (stopPollId) window.clearTimeout(stopPollId);
      cleanups.forEach((off) => off());
    };
  }, [isDesktop, pageType, mediaMode, applyFoldForScrollTop, headerTabDock]);

  useEffect(() => {
    if (!headerTabDock) return undefined;
    const scrollSelector = floatingToolbarScrollSelector(pageType, mediaMode);
    const closeMenu = () => setMenuOpen(false);
    const attach = () => {
      document.querySelectorAll(scrollSelector).forEach((el) => {
        el.addEventListener('scroll', closeMenu, { passive: true });
      });
    };
    attach();
    const pollId = window.setInterval(attach, 200);
    window.setTimeout(() => window.clearInterval(pollId), 3000);
    return () => {
      window.clearInterval(pollId);
      document.querySelectorAll(scrollSelector).forEach((el) => {
        el.removeEventListener('scroll', closeMenu);
      });
    };
  }, [headerTabDock, pageType, mediaMode]);

  useEffect(() => {
    if (!headerTabDock || !menuOpen || typeof document === 'undefined') return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [headerTabDock, menuOpen]);

  useEffect(() => {
    if (headerTabDock) {
      setMenuOpen(false);
      setBubble(null);
    }
  }, [mediaMode, placeId, headerTabDock]);

  useEffect(() => {
    if (!bubble) return undefined;
    const timer = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(timer);
  }, [bubble]);

  const showDistanceBubble = useCallback(
    (km) => {
      const label = t('place.floatingToolbar.distanceKm', {
        km: formatPlaceDistanceKm(km),
      });
      setBubble({ text: label, kind: 'distance' });
    },
    [t],
  );

  const handleShare = useCallback(async () => {
    trackToolbarClick('share', pageType);
    await shareToFriend({
      surface: 'place',
      id: placeId,
      title: location?.name || '',
    });
  }, [placeId, location?.name, pageType]);

  const handleLocate = useCallback(async () => {
    trackToolbarClick('locate', pageType);
    if (!placeCoords) return;
    const stored = readStoredUserOriginCoords();
    if (stored) {
      const km = distanceKmToPlace(stored.lat, stored.lng, placeCoords.lat, placeCoords.lng);
      if (km != null) {
        showDistanceBubble(km);
        return;
      }
    }
    const granted = await readGrantedUserOriginCoords();
    if (granted) {
      const km = distanceKmToPlace(granted.lat, granted.lng, placeCoords.lat, placeCoords.lng);
      if (km != null) {
        showDistanceBubble(km);
        return;
      }
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation?.getCurrentPosition) {
      setBubble({ text: t('place.floatingToolbar.enableLocation'), kind: 'hint' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position?.coords?.latitude;
        const lng = position?.coords?.longitude;
        const km = distanceKmToPlace(lat, lng, placeCoords.lat, placeCoords.lng);
        if (km != null) showDistanceBubble(km);
        else setBubble({ text: t('place.floatingToolbar.enableLocation'), kind: 'hint' });
      },
      () => {
        setBubble({ text: t('place.floatingToolbar.enableLocation'), kind: 'hint' });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 },
    );
  }, [pageType, placeCoords, showDistanceBubble, t]);

  const handleHome = useCallback(() => {
    trackToolbarClick('home', pageType);
    setMenuOpen(false);
    onGoHome();
  }, [onGoHome, pageType]);

  const handleMore = useCallback(() => {
    if (headerTabDock) {
      setMenuOpen((open) => !open);
      trackToolbarClick('more', pageType);
      return;
    }
    if (!mobileCollapsed) return;
    setUserExpanded(true);
    setScrollCollapsed(false);
    trackToolbarClick('more', pageType);
  }, [headerTabDock, mobileCollapsed, pageType]);

  const transitionClass = reducedMotion ? '' : 'transition-[opacity,transform] duration-200';
  const toolbarRootMotionClass = reducedMotion
    ? ''
    : 'max-md:transition-none md:transition-[opacity,transform] md:duration-200';

  const showExpandedSubTabScrim =
    !headerTabDock &&
    !desktopLayout &&
    !mobileCollapsed &&
    pageType === 'place' &&
    mediaMode !== 'GALLERY' &&
    mediaMode !== 'PLANNER';

  const bubbleNode = bubble ? (
    bubble.kind === 'distance' ? (
      <div
        className={`${headerTabDock ? 'relative mt-2' : 'absolute right-full top-1/2 z-20 mr-2 -translate-y-1/2'} flex w-max max-w-[calc(100vw-16px)] items-center gap-2 whitespace-nowrap rounded-xl border border-emerald-400/55 bg-[#0e2219] px-3 py-2.5 text-[14px] font-semibold leading-none text-emerald-50 shadow-[0_10px_28px_rgba(0,0,0,0.72),0_0_0_1px_rgba(52,211,153,0.2)] ${transitionClass}`}
        role="status"
        data-testid="place-floating-toolbar-bubble"
        data-floating-bubble-kind="distance"
      >
        <span className="shrink-0">{bubble.text}</span>
        <button
          type="button"
          className="shrink-0 rounded p-0.5 text-emerald-100/85 hover:text-white"
          aria-label={t('place.floatingToolbar.closeBubble')}
          onClick={() => setBubble(null)}
        >
          <X size={14} aria-hidden />
        </button>
      </div>
    ) : (
      <div
        className={`${headerTabDock ? 'relative mt-2' : 'absolute right-full top-1/2 z-20 mr-2 -translate-y-1/2'} flex w-max max-w-[calc(100vw-16px)] items-center gap-2 whitespace-nowrap rounded-xl border border-white/20 bg-[#1a1a1a] px-3 py-2.5 text-[14px] font-semibold leading-none text-white shadow-[0_10px_28px_rgba(0,0,0,0.72)] ${transitionClass}`}
        role="status"
        data-testid="place-floating-toolbar-bubble"
        data-floating-bubble-kind="hint"
      >
        <span className="shrink-0">{bubble.text}</span>
        <button
          type="button"
          className="shrink-0 rounded p-0.5 text-white/80 hover:text-white"
          aria-label={t('place.floatingToolbar.closeBubble')}
          onClick={() => setBubble(null)}
        >
          <X size={14} aria-hidden />
        </button>
      </div>
    )
  ) : null;

  const actionButtons = (
    <>
      <button
        type="button"
        onClick={handleShare}
        className={`${GLOBE_MAP_BTN_BASE} border-white/20 text-gray-100`}
        aria-label={t('place.floatingToolbar.sharePlace')}
        title={t('place.floatingToolbar.sharePlace')}
        data-testid="place-floating-share"
      >
        <ShareGlyph />
      </button>
      <Link
        to="/blog"
        data-testid="place-floating-logbook"
        className={`${GLOBE_MAP_BTN_BASE} border-white/20 text-emerald-300 lg:hidden`}
        aria-label={t('place.floatingToolbar.logbook')}
        title={t('place.floatingToolbar.logbook')}
        onClick={() => trackToolbarClick('logbook', pageType)}
      >
        <PenTool size={18} aria-hidden="true" />
      </Link>
      {showLocate ? (
        <div className="relative">
          <button
            type="button"
            onClick={handleLocate}
            className={`${GLOBE_MAP_BTN_BASE} border-emerald-400/35 text-emerald-400`}
            aria-label={t('place.floatingToolbar.locate')}
            title={t('place.floatingToolbar.locate')}
            data-testid="place-floating-locate"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
              <path d="M21.2 2.8 3.9 10.3c-.8.3-.8 1.4 0 1.7l6.9 2.3 2.3 6.9c.3.8 1.4.8 1.7 0l7.5-17.3c.3-.8-.5-1.6-1.3-1.2Z" />
            </svg>
          </button>
          {!headerTabDock ? bubbleNode : null}
        </div>
      ) : null}
      <button
        type="button"
        onClick={handleHome}
        className={`${GLOBE_MAP_BTN_BASE} border-blue-400/35 text-blue-400`}
        aria-label={t('place.floatingToolbar.homeSpace')}
        title={t('place.floatingToolbar.homeSpace')}
        data-testid="place-floating-home"
      >
        <HomeGlyph />
      </button>
      <PlaceSurfaceLocaleToggle isMooniChatOpen={isMooniChatOpen} floatingToolbar />
    </>
  );

  const moreButton = (
    <button
      ref={moreRef}
      type="button"
      onClick={handleMore}
      className={FLOATING_MORE_BTN_CLASS}
      aria-label={t('place.floatingToolbar.more')}
      title={t('place.floatingToolbar.more')}
      aria-expanded={headerTabDock ? menuOpen : undefined}
      data-testid="place-floating-more"
    >
      <Ellipsis size={20} aria-hidden />
    </button>
  );

  const headerTabMenuPortal =
    headerTabDock && menuOpen && typeof document !== 'undefined'
      ? createPortal(
          <>
            <button
              type="button"
              className="fixed inset-0 z-[168] cursor-default bg-black/25"
              aria-label={t('place.floatingToolbar.closeBubble')}
              data-testid="place-floating-toolbar-scrim"
              onClick={() => setMenuOpen(false)}
            />
            <div
              className="fixed z-[170] flex w-max max-w-[min(calc(100vw-1rem),18rem)] flex-col gap-2 rounded-2xl border border-white/15 bg-[#0a0a0a]/95 p-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-md"
              style={{ top: menuAnchor.top, right: menuAnchor.right }}
              data-testid="place-floating-toolbar-menu"
              role="menu"
            >
              <div className="flex flex-wrap items-center justify-end gap-2">{actionButtons}</div>
              {headerTabDock ? bubbleNode : null}
            </div>
          </>,
          document.body,
        )
      : null;

  const dockAttr = headerTabDock ? 'header-tabs' : 'top';

  return (
    <>
      {homeHint ? (
        <div
          className="pointer-events-none fixed z-[171] w-max max-w-[min(14rem,calc(100vw-2rem))] rounded-xl border border-white/15 bg-black/85 px-3 py-2 text-xs text-white shadow-lg backdrop-blur-sm"
          role="status"
          data-testid="place-floating-toolbar-home-hint"
          style={{ top: homeHintPos.top, left: homeHintPos.left }}
        >
          {t('place.floatingToolbar.homeHint')}
        </div>
      ) : null}
      {showExpandedSubTabScrim ? (
        <div
          className="fixed inset-0 z-[169] bg-black/20 pointer-events-none max-lg:landscape-phone:hidden"
          aria-hidden="true"
          data-testid="place-floating-toolbar-scrim"
        />
      ) : null}
      {headerTabMenuPortal}
      <div
        ref={rootRef}
        data-testid="place-floating-toolbar"
        data-floating-page-type={pageType}
        data-floating-media-mode={mediaMode}
        data-floating-folded={foldedAttr}
        data-floating-dock={dockAttr}
        className={
          headerTabDock
            ? 'relative inline-flex shrink-0 pointer-events-auto'
            : `fixed z-[170] pointer-events-auto overflow-visible right-3 drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)] md:top-8 md:right-[24.8%] ${toolbarRootMotionClass}`
        }
        style={headerTabDock || desktopLayout ? undefined : { top: mobileTopPx }}
        data-floating-mobile-top={headerTabDock || desktopLayout ? undefined : mobileTopPx}
        role="toolbar"
        aria-label={t('place.floatingToolbar.ariaLabel')}
      >
        <div
          className={`relative flex items-center ${
            headerTabDock ? '' : 'flex-col gap-1 md:gap-2 md:flex-row md:flex-wrap'
          }`}
        >
          {headerTabDock || mobileCollapsed ? moreButton : actionButtons}
        </div>
      </div>
    </>
  );
}