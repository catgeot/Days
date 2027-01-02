import React, { useState, useEffect, useRef, useCallback } from 'react';
import { flushSync } from 'react-dom';
import {
  Search, Ticket, MessageSquare, X, Trash2,
  Palmtree, Mountain, Building2, Landmark, Compass,
  Eye, EyeOff, Droplet, Sun, Moon,
  PenTool,
  Leaf,
  Sparkles,
  CalendarDays,
  Globe2,
  Map,
  Star,
  ChevronDown,
  ChevronUp,
  Menu,
  User,
  LogOut,
  Clapperboard,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { shouldShowGlobeHomeControls } from '../lib/globeHomeControls.js';
import { useHomeSitemapMenuHistory } from '../hooks/useHomeSitemapMenuHistory.js';
import TravelTicker from '../components/TravelTicker';
import Logo from './Logo';
import LocaleToggle from '../../../i18n/LocaleToggle';
import HorizontalDragScrollRow from '../../../components/common/HorizontalDragScrollRow.jsx';
import TourMobileBar from './TourMobileBar';
import GlobeFaceRegionRail, {
  GlobeFaceSubregionBar,
  MobileRegionsMenuSwitch,
} from './GlobeFaceRegionRail';
import { shouldShowFaceSubregionChips } from '../lib/globeFaceSubregions.js';
import { shouldShowFaceSeaOceanChips } from '../lib/faceSeaOceans.js';
import { useMobileFaceRegionListHeight } from '../hooks/useMobileFaceRegionListHeight';
import { useTrendingData } from '../hooks/useTrendingData';
import { useMdUpViewport } from '../hooks/useMdUpViewport';
import { CATEGORY_LABELS } from './SearchDiscovery/constants';
import { getLocalizedPlaceName } from '../../../components/PlaceCard/common/locationDisplay';
import TrustLinkBar from '../../../shared/layout/TrustLinkBar';
import HomeWatchCard from './HomeWatchCard';
import HomeSocialEntryLink from './HomeSocialEntryLink';
import HomeMonthlyEntryLink from './HomeMonthlyEntryLink';
import HomeSitemapQuickLinks from './HomeSitemapQuickLinks.jsx';
import { REVIEW_HUB_HREF } from '../../../logbookOfficialReviews/logbookReviewHubArrival.js';
import { isGateoSitemapMenuEnabled, isGateoSocialLinksEnabled } from '../../../shared/gateoFeatureFlags.js';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';

const MOBILE_QUICK_LINK_DEFS = [
  {
    key: 'festival',
    to: '/korea',
    icon: CalendarDays,
    chipClass:
      'border-amber-400/45 bg-[#14110c] shadow-[0_0_18px_rgba(245,158,11,0.22)] hover:border-amber-300/70 hover:bg-[#1c1710]',
    iconWrapClass: 'border-amber-400/35 bg-amber-500/15 text-amber-300 group-hover:bg-amber-500/25',
  },
  {
    key: 'worldEvents',
    to: '/world-events',
    icon: Globe2,
    chipClass:
      'border-orange-400/45 bg-[#14120c] shadow-[0_0_18px_rgba(251,146,60,0.22)] hover:border-orange-300/70 hover:bg-[#1c1710]',
    iconWrapClass: 'border-orange-400/35 bg-orange-500/15 text-orange-300 group-hover:bg-orange-500/25',
  },
  {
    key: 'scenic',
    to: '/korea/theme/scenic',
    icon: Map,
    chipClass:
      'border-emerald-400/40 bg-[#0f1412] shadow-[0_0_18px_rgba(52,211,153,0.18)] hover:border-emerald-300/65 hover:bg-[#121a16]',
    iconWrapClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300 group-hover:bg-emerald-500/25',
  },
  {
    key: 'curation',
    to: '/blog/curation',
    icon: Sparkles,
    chipClass:
      'border-sky-400/45 bg-[#0c1218] shadow-[0_0_18px_rgba(56,189,248,0.2)] hover:border-sky-300/70 hover:bg-[#101820]',
    iconWrapClass: 'border-sky-400/35 bg-sky-500/15 text-sky-300 group-hover:bg-sky-500/25',
  },
];

const REVIEW_HUB_QUICK_LINK = {
  key: 'reviewHub',
  to: REVIEW_HUB_HREF,
  icon: Star,
  chipClass:
    'border-violet-400/50 bg-[#16101c] shadow-[0_0_18px_rgba(167,139,250,0.28)] hover:border-violet-300/75 hover:bg-[#1c1424]',
  iconWrapClass: 'border-violet-300/40 bg-violet-500/20 text-violet-200 group-hover:bg-violet-500/30',
};

/** 모바일 활성 카테고리 — 테마색 글로우 (배포본과 동일) */
const CATEGORY_ACTIVE_MOBILE = {
  paradise: 'bg-cyan-500/25 border-cyan-400/50 shadow-[0_0_14px_rgba(34,211,238,0.35)]',
  nature: 'bg-green-500/25 border-green-400/50 shadow-[0_0_14px_rgba(74,222,128,0.35)]',
  urban: 'bg-purple-500/25 border-purple-400/50 shadow-[0_0_14px_rgba(192,132,252,0.35)]',
  culture: 'bg-yellow-500/20 border-yellow-400/50 shadow-[0_0_14px_rgba(250,204,21,0.3)]',
  adventure: 'bg-red-500/25 border-red-400/50 shadow-[0_0_14px_rgba(248,113,113,0.35)]',
};

const QUICK_LINKS_TWINKLE_CYCLE_S = 5.6;

function QuickLinksCollapsedLabel({ items = [] }) {
  const step = QUICK_LINKS_TWINKLE_CYCLE_S / Math.max(items.length, 1);

  return (
    <span className="truncate text-[11px] md:text-[12px] font-bold tracking-tight text-white/95 break-keep">
      {items.map((item, index) => {
        const itemKeyClass = `quick-links-collapsed-item-${item.key}`;
        return (
          <React.Fragment key={item.key || index}>
            {index > 0 ? <span className="text-white/35 font-normal"> · </span> : null}
            <span
              className={itemKeyClass}
              style={{ animationDelay: `${index * step}s` }}
            >
              {item.shortLabel}
            </span>
          </React.Fragment>
        );
      })}
    </span>
  );
}

const HomeUI = React.memo(({
  onSearch: _onSearch, onTickerClick, externalInput, savedTrips: _savedTrips, onTripClick: _onTripClick, onTripDelete: _onTripDelete, onOpenChat, onLogoClick,
  relatedPlaces = [], isTagLoading = false, onRelatedPlaceClick,
  selectedCategory, onCategorySelect,
  faceRegionsOpen = false,
  onFaceRegionsDismiss,
  selectedFaceRegionId = null,
  onFaceRegionSelect,
  selectedFaceSubregionId = null,
  onFaceSubregionSelect,
  selectedTopOceanId = null,
  onTopOceanSelect,
  seaBasinHierarchy = null,
  selectedSeaBasinId = null,
  onSeaBasinSelect,
  isTickerExpanded, setIsTickerExpanded,
  onClearScouts,
  isPinVisible,
  onTogglePinVisibility,
  globeTheme,
  onThemeToggle,
  isZenMode,
  onToggleZenMode,
  user,
  onLogout,
  isTourCinema = false,
  isFlightCinema = false,
  isPlaceCardVisible = false,
  homeChromeEpoch = 0,
  tourLocation = null,
  tourPivoted = false,
  globeMode = null,
  onTourSkip,
  onTourEnd,
  onTourBarClose,
  onTourBarStartTour,
  onOpenLogoPanelFocus,
  onOpenMooniFromMenu,
}) => {
  const { t, i18n } = useTranslation();
  const sitemapMenuEnabled = isGateoSitemapMenuEnabled();
  const mobileQuickLinks = React.useMemo(
    () =>
      MOBILE_QUICK_LINK_DEFS.map((item) =>
        item.key === 'curation' ? REVIEW_HUB_QUICK_LINK : item,
      ).map((item) => ({
        ...item,
        shortLabel: t(`home.quickLinks.${item.key}.short`),
        label: t(`home.quickLinks.${item.key}.label`),
      })),
    [t],
  );
  const legacyExpandedQuickLinks = React.useMemo(() => {
    const links = [...mobileQuickLinks];
    if (isGateoSocialLinksEnabled()) {
      links.push({
        key: 'social',
        to: '/social',
        icon: Clapperboard,
        chipClass:
          'border-fuchsia-400/40 bg-[#130f18] shadow-[0_0_14px_rgba(232,121,249,0.16)] hover:border-fuchsia-300/60 hover:bg-[#18121f]',
        iconWrapClass:
          'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-200 group-hover:bg-fuchsia-500/25',
        shortLabel: t('home.socialEntry.label'),
        label: t('home.socialEntry.label'),
      });
    }
    return links;
  }, [mobileQuickLinks, t]);

  const categoryLabel = (id) => t(`home.category.${id}`, { defaultValue: CATEGORY_LABELS[id] || id });
  const [, setInputValue] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const showGlobeHomeControls = shouldShowGlobeHomeControls({
    pathname,
    isPlaceCardVisible,
  });
  const isGlobeHomePath = pathname === '/';
  const homeLogoAriaLabel = isGlobeHomePath
    ? t('layout.nav.logoOpen')
    : t('layout.nav.logoHome');
  const handleLogoClick = useCallback(() => {
    if (isGlobeHomePath) {
      onLogoClick?.();
      return;
    }
    navigate('/');
  }, [isGlobeHomePath, onLogoClick, navigate]);
  const handleLogoActivate = useCallback((e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleLogoClick();
    }
  }, [handleLogoClick]);
  const hideExploreChrome =
    (isPlaceCardVisible && !isFlightCinema) || isFlightCinema;
  /** 모바일 나라 메뉴 — 펼침일 때만 목록 노출 · 숨김 시 지도 탐색 */
  const [mobileRegionsExpanded, setMobileRegionsExpanded] = useState(true);
  /** 좌상단 바로가기 — 기본 접힘 · 탭으로 펼침 (모바일·PC) */
  const [mobileQuickLinksExpanded, setMobileQuickLinksExpanded] = useState(false);
  const sitemapCollapsedPillRef = useRef(null);
  const restoreSitemapPillFocusAfterEscRef = useRef(false);
  const focusCollapsedSitemapPillIfPending = useCallback((node) => {
    if (node) sitemapCollapsedPillRef.current = node;
    const pill = node || sitemapCollapsedPillRef.current;
    if (!(pill instanceof HTMLButtonElement) || !restoreSitemapPillFocusAfterEscRef.current) return;
    pill.focus({ preventScroll: true });
    if (document.activeElement === pill) {
      restoreSitemapPillFocusAfterEscRef.current = false;
    }
  }, []);
  const assignSitemapCollapsedPillRef = useCallback((node) => {
    focusCollapsedSitemapPillIfPending(node);
  }, [focusCollapsedSitemapPillIfPending]);
  const mobileCategoryBarRef = useRef(null);
  const mobileRegionsAuxRef = useRef(null);
  const showMobileSubregionBar = Boolean(
    selectedCategory
    && (shouldShowFaceSubregionChips(selectedCategory) || shouldShowFaceSeaOceanChips(selectedCategory))
    && mobileRegionsExpanded,
  );
  const mobileShowRegionList = mobileRegionsExpanded;
  const mobileRegionListHeight = useMobileFaceRegionListHeight({
    enabled: Boolean(
      !hideExploreChrome
      && faceRegionsOpen
      && selectedCategory
      && mobileShowRegionList,
    ),
    hasSubregionBar: showMobileSubregionBar,
    chromeEpoch: homeChromeEpoch,
    faceRegionsOpen: Boolean(faceRegionsOpen && selectedCategory),
    bottomAuxRef: mobileRegionsAuxRef,
    categoryBarRef: mobileCategoryBarRef,
  });

  const handleMobileRegionsExpandedChange = useCallback((expanded) => {
    setMobileRegionsExpanded(expanded);
  }, []);

  const isMdUp = useMdUpViewport();
  const trendingData = useTrendingData({ enabled: isMdUp });

  useEffect(() => {
    if (externalInput) {
      queueMicrotask(() => setInputValue(externalInput));
    }
  }, [externalInput]);

  useEffect(() => {
    if (hideExploreChrome || (faceRegionsOpen && mobileRegionsExpanded)) {
      setMobileQuickLinksExpanded(false);
    }
  }, [hideExploreChrome, faceRegionsOpen, mobileRegionsExpanded]);

  const CATEGORIES = [
    { id: 'paradise', icon: Palmtree, label: 'Paradise', color: 'text-cyan-400' },
    { id: 'nature', icon: Mountain, label: 'Nature', color: 'text-green-400' },
    { id: 'urban', icon: Building2, label: 'Urban', color: 'text-purple-400' },
    { id: 'culture', icon: Landmark, label: 'Culture', color: 'text-yellow-400' },
    { id: 'adventure', icon: Compass, label: 'Adventure', color: 'text-red-400' },
  ];

  const getThemeConfig = () => {
    switch(globeTheme) {
      case 'neon': return { icon: Droplet, color: 'text-cyan-400', border: 'border-cyan-500/30' };
      case 'bright': return { icon: Sun, color: 'text-yellow-400', border: 'border-yellow-500/30' };
      case 'deep': return { icon: Moon, color: 'text-indigo-400', border: 'border-indigo-500/30' };
      default: return { icon: Droplet, color: 'text-cyan-400', border: 'border-cyan-500/30' };
    }
  };
  const ThemeIcon = getThemeConfig().icon;
  // 장소 카드(hideExploreChrome)와 분리 — 묶으면 접힌 축제 칩이 목록으로 펼쳐짐
  const showMobileQuickLinksCollapsed = !mobileQuickLinksExpanded;

  const renderMobileQuickLink = (item, linkClassName = '') => {
    const Icon = item.icon;
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMobileQuickLinksExpanded(false)}
        className={`group relative flex w-auto max-w-[14rem] items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors touch-manipulation ${item.chipClass} ${linkClassName}`}
        aria-label={t('home.quickLinks.navigateTo', { label: item.label })}
      >
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${item.iconWrapClass}`}>
          <Icon size={15} aria-hidden="true" />
        </span>
        <span className="truncate text-[12px] font-bold tracking-wide text-white break-keep">
          {item.label}
        </span>
      </Link>
    );
  };

  const [mobileQuickLinkFirst, ...mobileQuickLinkRest] = sitemapMenuEnabled
    ? mobileQuickLinks
    : legacyExpandedQuickLinks;

  const collapseQuickLinks = useCallback(() => {
    setMobileQuickLinksExpanded(false);
  }, []);

  const sitemapMenuOpen = sitemapMenuEnabled && mobileQuickLinksExpanded;

  useHomeSitemapMenuHistory(sitemapMenuOpen, collapseQuickLinks);

  useEffect(() => {
    if (!sitemapMenuOpen) return undefined;
    const onDocPointerDown = (event) => {
      if (!(event.target instanceof Node)) return;
      if (event.target.closest('[data-testid="home-sitemap-menu"]')) return;
      collapseQuickLinks();
    };
    document.addEventListener('pointerdown', onDocPointerDown, true);
    return () => document.removeEventListener('pointerdown', onDocPointerDown, true);
  }, [sitemapMenuOpen, collapseQuickLinks]);

  useEffect(() => {
    if (!sitemapMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      restoreSitemapPillFocusAfterEscRef.current = true;
      flushSync(() => {
        setMobileQuickLinksExpanded(false);
      });
      focusCollapsedSitemapPillIfPending();
      if (restoreSitemapPillFocusAfterEscRef.current) {
        requestAnimationFrame(() => focusCollapsedSitemapPillIfPending());
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [sitemapMenuOpen, focusCollapsedSitemapPillIfPending]);

  const expandQuickLinks = useCallback(() => {
    onFaceRegionsDismiss?.();
    setMobileQuickLinksExpanded(true);
    if (sitemapMenuEnabled) {
      trackEvent('sitemap_menu_open', { logged_in: Boolean(user) });
    }
  }, [onFaceRegionsDismiss, sitemapMenuEnabled, user]);

  const renderSearchPill = () => (
    <>
      <div className="absolute inset-0 bg-blue-500/20 rounded-full blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate('/explore')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate('/explore');
          }
        }}
        className="relative flex w-full min-w-0 items-center bg-black/40 backdrop-blur-xl border border-white/30 shadow-lg transition-all h-10 md:h-12 rounded-full cursor-pointer hover:bg-black/50 hover:border-blue-400/50 group-hover:border-blue-400/50 md:max-w-md touch-manipulation"
      >
        <div className="pl-3 md:pl-4 text-gray-400 transition-colors group-hover:text-blue-400">
          <Search size={16} className="md:w-[18px] md:h-[18px]" />
        </div>
        <span className="min-w-0 flex-1 bg-transparent text-gray-300/80 px-2 md:px-3 text-xs md:text-sm font-medium cursor-pointer select-none truncate">
          <span className="md:hidden">{t('layout.search.placeholderMobile')}</span>
          <span className="hidden md:inline">{t('layout.search.placeholder')}</span>
        </span>
      </div>
    </>
  );

  const renderQuickLinks = () => (
    showMobileQuickLinksCollapsed ? (
      <button
        ref={sitemapMenuEnabled ? assignSitemapCollapsedPillRef : undefined}
        type="button"
        onClick={expandQuickLinks}
        className={`quick-links-banner-breathe group relative flex w-auto max-w-[15.5rem] md:w-max md:max-w-none items-center rounded-xl border border-white/20 bg-[#101010]/95 backdrop-blur-sm transition-all hover:border-amber-400/60 hover:bg-[#161616] touch-manipulation active:scale-[0.98] ${
          sitemapMenuEnabled ? 'home-sitemap-collapsed-pill' : 'gap-1.5 px-2.5 py-1.5'
        }`}
        aria-label={`${t('home.quickLinks.expandMenu')} — ${mobileQuickLinks.map((item) => item.label).join(', ')}`}
        title={t('home.quickLinks.expandMenu')}
      >
        {sitemapMenuEnabled ? (
          <Menu
            size={16}
            className="home-sitemap-collapsed-menu-icon shrink-0"
            aria-hidden="true"
          />
        ) : null}
        <QuickLinksCollapsedLabel items={mobileQuickLinks} />
        <ChevronDown
          size={sitemapMenuEnabled ? 16 : 13}
          className={
            sitemapMenuEnabled
              ? 'home-sitemap-collapsed-chevron shrink-0 transition-transform duration-200 group-hover:translate-y-0.5'
              : 'shrink-0 text-white/40 transition-transform duration-200 group-hover:translate-y-0.5 group-hover:text-white/75'
          }
          aria-hidden="true"
        />
      </button>
    ) : sitemapMenuEnabled ? (
      <HomeSitemapQuickLinks
        user={user}
        onCollapse={collapseQuickLinks}
        onOpenMooniChat={onOpenMooniFromMenu}
        onOpenLogoPanel={onOpenLogoPanelFocus}
        onLogout={onLogout}
      />
    ) : (
      <div className="flex flex-col items-start gap-2">
        <div className="flex max-w-[17.5rem] items-stretch gap-1.5">
          {renderMobileQuickLink(mobileQuickLinkFirst, 'min-w-0 flex-1 max-w-none')}
          <button
            type="button"
            onClick={collapseQuickLinks}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/35 bg-black/70 text-white shadow-[0_0_14px_rgba(255,255,255,0.14)] touch-manipulation transition-colors hover:border-white/50 hover:bg-black/85 active:scale-[0.97]"
            aria-label={t('home.quickLinks.collapseMenu')}
            title={t('home.quickLinks.collapseTitle')}
          >
            <ChevronUp size={20} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
        {mobileQuickLinkRest.map((item) => renderMobileQuickLink(item))}
      </div>
    )
  );

  const globeChromeButtons = (
    <>
      <button
        type="button"
        onClick={onThemeToggle}
        className={`w-10 h-10 rounded-full bg-white/5 backdrop-blur-md border flex items-center justify-center transition-all shadow-lg group ${getThemeConfig().color} ${getThemeConfig().border}`}
        title={t('home.globe.themeToggle')}
        aria-label={t('home.globe.themeToggle')}
      >
        <ThemeIcon size={16} className="group-hover:scale-110 transition-transform" />
      </button>
      <button
        type="button"
        onClick={onToggleZenMode}
        className={`w-10 h-10 rounded-full bg-white/5 backdrop-blur-md border border-white/10 flex items-center justify-center transition-all shadow-lg group hover:bg-emerald-500/20 hover:border-emerald-500/30 ${isZenMode ? 'text-emerald-400 border-emerald-500/30' : 'text-emerald-400'}`}
        title={t('home.globe.zenMode')}
        aria-label={t('home.globe.zenMode')}
      >
        <Leaf size={16} className="group-hover:scale-110 transition-transform" />
      </button>
      <button
        type="button"
        onClick={onTogglePinVisibility}
        className={`w-10 h-10 rounded-full bg-white/5 backdrop-blur-md border border-white/10 flex items-center justify-center transition-all shadow-lg group ${isPinVisible ? 'text-blue-400 border-blue-500/30' : 'text-gray-500'}`}
        title={isPinVisible ? t('home.globe.pinsHide') : t('home.globe.pinsShow')}
        aria-label={isPinVisible ? t('home.globe.pinsHide') : t('home.globe.pinsShow')}
      >
        {isPinVisible ? <Eye size={16} className="group-hover:scale-110 transition-transform" /> : <EyeOff size={16} className="group-hover:scale-110 transition-transform" />}
      </button>
      <button
        type="button"
        onClick={onClearScouts}
        className="w-10 h-10 rounded-full bg-white/5 backdrop-blur-md border border-white/10 flex items-center justify-center text-gray-400 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 transition-all shadow-lg group"
        title={t('home.globe.clearScouts')}
        aria-label={t('home.globe.clearScouts')}
      >
        <Trash2 size={16} className="group-hover:scale-110 transition-transform" />
      </button>
    </>
  );

  return (
    <>
      <HomeWatchCard
        isPlaceCardVisible={isPlaceCardVisible}
        isTourCinema={isTourCinema}
        isFlightCinema={isFlightCinema}
        yieldToMobileGlobeMenu={Boolean(
          !isMdUp && faceRegionsOpen && mobileRegionsExpanded && selectedCategory,
        )}
        yieldToSitemapMenu={sitemapMenuOpen}
      />
      <div className="fixed top-0 left-0 right-0 z-[100] p-4 md:p-6 flex flex-col gap-2 md:grid md:grid-cols-12 md:items-start md:gap-3 pointer-events-none w-full max-md:overflow-x-clip">
        <div
          data-site-notice-anchor-mobile
          className="md:hidden absolute inset-x-0 bottom-0 h-px pointer-events-none"
          aria-hidden="true"
        />

        {!isTourCinema ? (
          <div className="flex md:hidden w-full items-center gap-2 min-w-0 pointer-events-auto">
            <div
              key={`${homeChromeEpoch}-mobile`}
              className="relative shrink-0 z-[110]"
              data-home-chrome-hit
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                aria-hidden="true"
                className="pointer-events-auto absolute -inset-y-2 -left-2 right-0 z-0 rounded-2xl bg-[#070707]/92"
              />
              <div className="relative z-10 flex items-center gap-1">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleLogoClick}
                  onKeyDown={handleLogoActivate}
                  aria-label={homeLogoAriaLabel}
                  className="cursor-pointer group touch-manipulation"
                >
                  <h1 className="group-hover:opacity-90 transition-opacity origin-left">
                    <Logo />
                  </h1>
                </div>
                {!isPlaceCardVisible ? <LocaleToggle compact /> : null}
              </div>
            </div>
            <div className="group relative flex-1 min-w-0">
              {renderSearchPill()}
            </div>
          </div>
        ) : null}

        {!isTourCinema ? (
          <div
            data-testid="home-mobile-shortcut-column"
            className="pointer-events-auto flex w-max max-w-full flex-col items-start gap-2 self-start md:hidden"
          >
            {/* self-start·w-max: 가로로 늘리면 z-100 띠가 우측 로그북 펜(z-70) 탭을 먹는다. */}
            {renderQuickLinks()}
            {sitemapMenuOpen ? null : (
              <>
                <HomeSocialEntryLink />
                <HomeMonthlyEntryLink />
              </>
            )}
          </div>
        ) : null}

        <div
          key={`${homeChromeEpoch}-desktop`}
          className="hidden md:block md:col-span-2 flex-shrink-0 relative z-[110] pointer-events-auto pt-2 md:pl-2 animate-fade-in-down"
          data-home-chrome-hit
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {/*
            Chrome+WebGL: 반투명/blur만으로는 지도로 클릭이 뚫림 → 불투명 실드·칩 BG.
            translate3d/isolate 레이어 승격은 쓰지 않음 — URL바·resize 후 paint/hit 어긋남(명승→큐레이션) 유발.
          */}
          <div className="relative w-fit max-w-full">
            {!sitemapMenuOpen ? (
              <div
                aria-hidden="true"
                className={`pointer-events-auto absolute -inset-2 z-0 rounded-2xl bg-[#070707]/92 ${
                  faceRegionsOpen && !isTourCinema ? 'max-md:-bottom-14' : ''
                }`}
              />
            ) : null}
            <div className="relative z-10 flex flex-col items-start gap-2">
              <div className="relative flex items-center gap-1">
                {sitemapMenuOpen ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-auto absolute -inset-2 z-0 rounded-2xl bg-[#070707]/92"
                  />
                ) : null}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleLogoClick}
                  onKeyDown={handleLogoActivate}
                  aria-label={homeLogoAriaLabel}
                  className="cursor-pointer group touch-manipulation"
                >
                  <h1 className="group-hover:opacity-90 transition-opacity origin-left">
                    <Logo />
                  </h1>
                </div>
                {!isTourCinema && !isPlaceCardVisible ? <LocaleToggle compact /> : null}
              </div>
              {!isTourCinema ? (
                <div data-testid="home-desktop-shortcut-column" className="flex flex-col items-start gap-2 pb-1">
                  {renderQuickLinks()}
                  {sitemapMenuOpen ? null : (
                    <>
                      <HomeSocialEntryLink />
                      <HomeMonthlyEntryLink />
                    </>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className={`hidden md:flex md:col-span-1 justify-center gap-3 lg:gap-4 pt-3 animate-fade-in-down delay-75 relative z-50 ${showGlobeHomeControls ? 'pointer-events-auto' : 'pointer-events-none'}`}>
          {showGlobeHomeControls ? globeChromeButtons : null}
        </div>

        {isTourCinema && tourLocation ? (
          <div className="flex-1 md:col-span-5 flex flex-col items-stretch md:items-center animate-fade-in-down delay-100 pt-1 md:pt-2 pointer-events-none z-50 min-w-0 md:relative">
            <TourMobileBar
              className="w-full md:hidden pointer-events-auto"
              location={tourLocation}
              globeMode={globeMode}
              tourPivoted={tourPivoted}
              onSkip={onTourSkip}
              onEndTour={onTourEnd}
              onStartTour={onTourBarStartTour}
              onClose={onTourBarClose}
            />
          </div>
        ) : !isTourCinema ? (
          <div
            data-site-notice-anchor
            className="group pointer-events-auto min-w-0 hidden md:flex md:col-span-5 md:relative md:z-50 md:flex-col md:items-center md:pt-2 md:animate-fade-in-down md:delay-100"
          >
            {renderSearchPill()}
          </div>
        ) : null}

        <div className="hidden md:block md:col-span-1" />

        <div className="hidden md:flex md:col-span-3 justify-end animate-fade-in-down pr-24 pointer-events-none relative z-50">
          <div className="pointer-events-auto">
            <TravelTicker
              data={trendingData}
              onCityClick={onTickerClick}
              isExpanded={isTickerExpanded}
              onToggle={setIsTickerExpanded}
            />
          </div>
        </div>
      </div>

      {/* 모바일 하단 스택 — 나라/세부칩/카테고리 (중분류 바는 뷰포트 폭) */}
      {!isTourCinema && (
      <div className={`fixed z-50 left-[max(0.25rem,env(safe-area-inset-left,0px))] bottom-[max(0.5rem,env(safe-area-inset-bottom,0px))]
         flex flex-col items-start gap-1.5 pointer-events-none overflow-visible md:hidden
         ${isPlaceCardVisible && !isFlightCinema ? 'max-lg:hidden' : ''}
         ${isFlightCinema ? 'max-lg:hidden' : ''}`}
      >
        {!hideExploreChrome && faceRegionsOpen && selectedCategory ? null : (
          <TrustLinkBar variant="stack" />
        )}
        {!hideExploreChrome && faceRegionsOpen && selectedCategory && (
          <div
            data-testid="home-globe-country-menu"
            className="flex flex-col items-start gap-1.5 animate-fade-in-right"
            onPointerDown={(event) => event.stopPropagation()}
            onTouchStart={(event) => event.stopPropagation()}
            onTouchMove={(event) => event.stopPropagation()}
          >
            {mobileShowRegionList ? (
              <GlobeFaceRegionRail
                category={selectedCategory}
                selectedRegionId={selectedFaceRegionId}
                onSelectRegion={onFaceRegionSelect}
                showSubregions
                subregionPlacement="none"
                selectedSubregionId={selectedFaceSubregionId}
                onSelectSubregion={onFaceSubregionSelect}
                listHeightStyle={mobileRegionListHeight?.listHeightStyle ?? null}
                seaBasinHierarchy={seaBasinHierarchy}
                selectedSeaBasinId={selectedSeaBasinId}
                onSelectSeaBasin={onSeaBasinSelect}
                selectedTopOceanId={selectedTopOceanId}
                onSelectTopOcean={onTopOceanSelect}
                className="mb-0.5"
              />
            ) : null}
            <div ref={mobileRegionsAuxRef} className="flex flex-col items-start gap-1">
              <MobileRegionsMenuSwitch
                expanded={mobileRegionsExpanded}
                onChange={handleMobileRegionsExpandedChange}
              />
            {mobileRegionsExpanded && showMobileSubregionBar ? (
              <GlobeFaceSubregionBar
                key={`subregion-bar-${selectedCategory}`}
                category={selectedCategory}
                selectedSubregionId={selectedFaceSubregionId}
                onSelectSubregion={onFaceSubregionSelect}
                selectedTopOceanId={selectedTopOceanId}
                onSelectTopOcean={onTopOceanSelect}
                skipAutoSync={Boolean(selectedTopOceanId)}
                className="w-[calc(100vw-0.5rem-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px))] min-w-0 animate-fade-in-up"
              />
            ) : null}
            </div>
          </div>
        )}

        <div ref={mobileCategoryBarRef} data-testid="home-category-bar" className="pointer-events-auto relative max-md:home-category-bar-shell animate-fade-in-left">
          <div className="home-category-bar-halo md:hidden" aria-hidden="true" />
          <HorizontalDragScrollRow className="home-category-bar-card relative z-[1] flex items-end gap-0.5 sm:gap-1
             max-md:bg-black/80 max-md:border-white/20 max-md:backdrop-blur-xl max-md:p-2 max-md:rounded-2xl max-md:border
             md:items-center md:gap-4 md:bg-black/40 md:p-2.5 md:rounded-2xl md:border md:border-white/10 md:shadow-2xl
             flex-row flex-nowrap overflow-x-auto md:flex-col md:overflow-visible">
            {CATEGORIES.map((cat) => {
               const isActive = selectedCategory === cat.id;
               const Icon = cat.icon;
               return (
                 <button
                   key={cat.id}
                   type="button"
                   onClick={() => onCategorySelect(cat.id)}
                   aria-label={categoryLabel(cat.id) || cat.label}
                   aria-pressed={isActive && faceRegionsOpen}
                   className={`relative group flex flex-col items-center justify-center gap-0.5 flex-shrink-0 rounded-xl transition-all duration-300
                     w-[3.25rem] py-1.5 md:w-14 md:py-2 max-md:border
                     ${isActive
                       ? `${CATEGORY_ACTIVE_MOBILE[cat.id]} md:bg-white/10 md:border-white/20 md:shadow-[0_0_15px_rgba(255,255,255,0.1)]`
                       : 'max-md:bg-black/45 max-md:border-white/22 max-md:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] md:hover:bg-white/5 md:border-transparent border-transparent'
                     }`}
                 >
                   <Icon size={18} className={`md:w-5 md:h-5 transition-colors duration-300 ${isActive ? cat.color : 'max-md:text-gray-100 text-gray-500 group-hover:text-gray-300'}`} />
                   <span className={`text-[9px] md:text-[10px] font-bold leading-none tracking-tight pointer-events-none ${isActive ? cat.color : 'text-gray-200/90 md:text-gray-400 md:group-hover:text-gray-300'}`}>
                     {categoryLabel(cat.id)}
                   </span>
                 </button>
               )
            })}
          </HorizontalDragScrollRow>
        </div>
      </div>
      )}

      {/* PC 좌측 — 카테고리 + 나라 칩 + 권역 범례 (투톱 아래 상단 고정 · 하위칩은 아래로만 확장 · 스크롤바 없음) */}
      <div className="hidden md:flex fixed left-6 top-[17rem] z-[55] flex-col justify-start gap-3 pointer-events-none animate-fade-in-right">
        {!isTourCinema && (
          <div
            className={`pointer-events-auto flex flex-row items-start gap-2 ${
              (isPlaceCardVisible && !isFlightCinema) || isFlightCinema ? 'max-lg:hidden' : ''
            }`}
          >
            <div className="home-category-bar-card relative z-[1] flex items-center gap-4 bg-black/40 p-2.5 rounded-2xl border border-white/10 shadow-2xl flex-col overflow-visible">
              {CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategorySelect(cat.id)}
                    aria-label={categoryLabel(cat.id) || cat.label}
                    aria-pressed={isActive && faceRegionsOpen}
                    className={`relative group flex flex-col items-center justify-center gap-0.5 flex-shrink-0 rounded-xl transition-all duration-300
                      w-14 py-2 border
                      ${isActive
                        ? 'bg-white/10 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.1)]'
                        : 'hover:bg-white/5 border-transparent'
                      }`}
                  >
                    <Icon size={20} className={`transition-colors duration-300 ${isActive ? cat.color : 'text-gray-500 group-hover:text-gray-300'}`} />
                    <span className={`text-[10px] font-bold leading-none tracking-tight pointer-events-none ${isActive ? cat.color : 'text-gray-400 group-hover:text-gray-300'}`}>
                      {categoryLabel(cat.id)}
                    </span>
                  </button>
                );
              })}
            </div>
            {!isFlightCinema && faceRegionsOpen && selectedCategory ? (
              <GlobeFaceRegionRail
                category={selectedCategory}
                selectedRegionId={selectedFaceRegionId}
                onSelectRegion={onFaceRegionSelect}
                showSubregions
                selectedSubregionId={selectedFaceSubregionId}
                onSelectSubregion={onFaceSubregionSelect}
                seaBasinHierarchy={seaBasinHierarchy}
                selectedSeaBasinId={selectedSeaBasinId}
                onSelectSeaBasin={onSeaBasinSelect}
                selectedTopOceanId={selectedTopOceanId}
                onSelectTopOcean={onTopOceanSelect}
                className="pt-0.5"
              />
            ) : null}
          </div>
        )}
        <div id="gateo-cluster-legend-slot" className="pointer-events-auto" />
      </div>

      {/* PC 우측 — 연관 키워드 (티커 확장 시 숨김 · 랭킹 패널과 겹침 방지) */}
      {(isTagLoading || relatedPlaces.length > 0) && !isTickerExpanded && (
        <div className="hidden md:flex fixed right-6 top-1/2 -translate-y-[calc(50%+6.125rem)] z-[55] flex-col gap-2 md:gap-3 pointer-events-none animate-fade-in-left">
          <div className="flex flex-col gap-2 md:gap-3 pointer-events-auto items-end">
            {!isTagLoading && relatedPlaces.map((place, idx) => {
              const displayName =
                getLocalizedPlaceName(place.data, i18n.language) || place.name;
              return (
              <button
                key={`${displayName}-${idx}`}
                type="button"
                onClick={() => onRelatedPlaceClick(place.data, place.isBridge)}
                className={`group relative flex items-center justify-between w-28 p-2 md:w-40 md:p-3 backdrop-blur-md border rounded-xl md:hover:w-44 transition-all duration-300 shadow-lg ${
                  place.isBridge
                    ? 'bg-fuchsia-500/10 border-fuchsia-500/30 hover:bg-fuchsia-500/20 hover:border-fuchsia-400/50'
                    : 'bg-black/30 border-white/5 hover:bg-white/10 hover:border-blue-500/50'
                }`}
              >
                <div className="flex items-center gap-1.5 md:gap-2 overflow-hidden">
                  {place.isBridge ? (
                    <Sparkles size={12} className="flex-shrink-0 text-fuchsia-400 group-hover:animate-pulse md:w-[14px] md:h-[14px]" />
                  ) : (
                    <Compass size={12} className="flex-shrink-0 text-blue-400 group-hover:animate-pulse md:w-[14px] md:h-[14px]" />
                  )}
                  <span className={`text-[10px] md:text-sm font-medium truncate ${
                    place.isBridge ? 'text-fuchsia-200 group-hover:text-white' : 'text-gray-200 group-hover:text-white'
                  }`}>{displayName}</span>
                </div>
              </button>
            );
            })}
          </div>
        </div>
      )}

      <footer className="fixed bottom-0 left-0 right-0 p-4 md:p-6 z-[60] pointer-events-none">
        <div className="hidden md:flex absolute bottom-6 left-[8.75rem] items-end gap-4 pointer-events-auto">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              data-testid="home-bottom-account"
              className="group flex items-center gap-2 pb-2 cursor-pointer focus:outline-none"
              aria-label={t('layout.nav.logout')}
            >
                <div className="w-10 h-10 rounded-full bg-white/5 backdrop-blur-md border border-white/10 flex items-center justify-center group-hover:bg-white/10 group-hover:border-red-400/50 transition-all shadow-lg">
                    <LogOut size={18} className="text-gray-200 group-hover:text-red-400 transition-colors" />
                </div>
                <span className="text-[11px] text-gray-300 font-bold tracking-widest group-hover:text-white transition-colors">{t('layout.nav.logout')}</span>
            </button>
          ) : (
            <div
              data-testid="home-bottom-account"
              className="flex flex-col items-center gap-1 pb-1"
            >
              <Link
                to="/auth/login"
                state={{ from: window.location.pathname + window.location.search }}
                data-testid="home-bottom-login"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-amber-500/60 bg-blue-600 px-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/40 transition-colors hover:bg-blue-500"
                aria-label={t('layout.nav.login')}
              >
                <User size={16} className="shrink-0" />
                <span>{t('layout.nav.login')}</span>
              </Link>
              <Link
                to="/auth/signup"
                state={{ from: window.location.pathname + window.location.search }}
                data-testid="home-bottom-signup"
                className="px-2 py-1 text-xs font-bold text-white underline underline-offset-2 hover:text-blue-100"
              >
                {t('layout.auth.signUp')}
              </Link>
            </div>
          )}

          <Link
            to="/blog"
            className="group flex items-center gap-2 pb-2 cursor-pointer"
            aria-label={t('layout.nav.logbook')}
          >
              <div className="w-10 h-10 rounded-full bg-white/5 backdrop-blur-md border border-white/10 flex items-center justify-center group-hover:bg-white/10 group-hover:border-emerald-400/50 transition-all shadow-lg">
                  <PenTool size={18} className="text-gray-200 group-hover:text-emerald-400 transition-colors" />
              </div>
              <span className="text-[11px] text-gray-300 font-bold tracking-widest group-hover:text-white transition-colors">{t('layout.nav.logbook')}</span>
          </Link>
        </div>

        <div className="hidden md:flex absolute bottom-[var(--gateo-trust-link-bar-clearance)] left-1/2 -translate-x-1/2 items-center pointer-events-auto">
          <button
            type="button"
            data-testid="home-bottom-chat"
            onClick={() => onOpenChat()}
            className="bg-gradient-to-r from-blue-600/80 to-purple-600/80 backdrop-blur-md text-white px-8 py-3 rounded-full shadow-[0_0_20px_rgba(59,130,246,0.4)] flex items-center gap-2 font-bold text-xs border border-white/10 hover:scale-105 transition-transform"
          >
            <MessageSquare size={16} /> <span>{t('home.chatWithAi')}</span>
          </button>
        </div>
      </footer>
    </>
  );
});

export default HomeUI;
