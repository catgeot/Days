import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation, Trans } from 'react-i18next';
import { Search, X, Compass, Globe2, Layers, ArrowUp, Users, Palmtree, Waves, Landmark } from 'lucide-react';
import { TRAVEL_SPOTS } from '../data/travelSpots';
import { TRIPLINK_PACKAGES, TRIPLINK_PACKAGES_ENABLED } from '../data/tripLinkPackages';
import { MRT_PACKAGE_THEME_TARGETS } from '../data/mrtPackageThemeLinks';
import { isIslandExploreSpot } from '../lib/islandExploreSpots';
import { resolveMrtPackageThemeHref, buildMrtPkcHomeUrl } from '../../../utils/mrtPackageLinks';

// 분리된 컴포넌트 및 유틸리티 import
import { CONTINENTS, THEMES, CATEGORY_LABELS, CATEGORY_COLORS, MRT_EXPLORE_LEADING_PACKAGE } from './SearchDiscovery/constants';
import { getDailySeed, shuffleWithSeed } from './SearchDiscovery/utils';
import SpotThumbnailCard from './SearchDiscovery/SpotThumbnailCard';
import CurationSection from './SearchDiscovery/CurationSection';
import SearchSuggestionList, {
  SearchDisambiguationCards,
  SearchTypoSuggestRow,
} from './SearchDiscovery/SearchSuggestionList';
import SearchResultPressButton from './SearchDiscovery/SearchResultPressButton.jsx';
import TripLinkModal from '../../../components/PlaceCard/modals/TripLinkModal';
import {
  RECENT_SEARCH_KEY,
  safeLoadRecentList,
  pushRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
  safeLoadRecentVisited,
  pushRecentVisited,
  removeRecentVisited,
  clearRecentVisited,
  safeLoadKeywordVisits,
  removeKeywordVisit,
  clearKeywordVisits,
  destinationLabel,
  resolveDestinationToSpot,
} from '../lib/exploreRecentHistory';
import { buildLocalSearchSuggestions } from '../lib/searchSuggestions';
import { runExploreHybridSuggestUpdate } from '../lib/exploreHybridSuggestUpdate';
import {
  scheduleSearchTypoSuggest,
  suggestionsNeedTypoSuggest,
  classifySearchTypoOpening,
  placeWithSearchTypoNotice,
  readSearchTypoOriginal,
  isSearchTypoOriginalArmed,
  clearSearchTypoOriginal,
} from '../lib/searchTypoSuggest.js';
import { isSearchTypoSuggestEnabled } from '../../../shared/gateoFeatureFlags.js';
import { hasUsableVisitedCoords } from '../lib/visitedPlaceSearch';
import { isSearchDisambiguation } from '../lib/cityAttractionHubs';
import {
  clearExploreReturn,
  peekExploreReturn,
  rememberExploreReturn,
} from '../lib/exploreReturnSnapshot';
import { hydrateSearchBoxLatinName } from '../lib/mapboxSearchBox';
import { attachKoreaTourContentToExplorePin, normalizeExploreSelectionPin } from '../lib/explorePlaceNav';
import { needsLatinPlaceName } from '../lib/uiPlaceAssetQuery';
import { syncHomeViewportAfterInput } from '../../../shared/lib/mobileViewport';
import {
  localizedExploreContinentLabel,
  localizedExploreThemeLabel,
  localizedLeadingExplorePackage,
  localizedPackageCtaLabel,
} from '../../../i18n/exploreUi';
import {
  CURATION_FAMILY_TARGETS,
  CURATION_ISLAND_TARGETS,
  CURATION_JAPAN_TARGETS,
  CURATION_LONGHAUL_TARGETS,
  CURATION_POPULAR_ISLAND_SLUGS,
  CURATION_RESORT_TARGETS,
} from './SearchDiscovery/curationTargets';
import TravelAgencyDirectory from '../../../components/travelAgencies/TravelAgencyDirectory';
import { useTravelAgencyVisits } from '../../../hooks/useTravelAgencyVisits';
import TrendingExploreChipsRow from './TrendingExploreChipsRow';
import ExploreMonthlyPicksSection from './SearchDiscovery/ExploreMonthlyPicksSection';
import { isExploreV2MonthlyRowVisible } from '../lib/exploreMonthlyPicks';
import { exploreMobileScrollToTopBottomPx } from '../lib/exploreMonthlyPillMobileLayout';
import { isGateoExploreMonthlyPickerEnabled } from '../../../shared/gateoFeatureFlags';
import {
  GATEO_SITEMAP_ANCHOR,
  normalizeGateoSitemapHash,
} from '../lib/homeSitemapMenuArrivals.js';
import {
  resolveVisibleExploreSearchInput,
  scheduleGateoSitemapArrival,
  scheduleGateoSitemapExploreSearchArrival,
} from '../../../shared/navigation/gateoSitemapMenuScroll.js';

const pickVisibleElementRect = (...refs) => {
  for (const ref of refs) {
    const el = ref?.current;
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= 16 && r.height >= 8) return r;
  }
  return null;
};

const HistoryPopoverHeader = ({ title, onClearAll, clearAllLabel }) => (
  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-2">
    <span className="text-[11px] text-gray-400">{title}</span>
    <button
      type="button"
      onClick={onClearAll}
      className="shrink-0 text-[11px] text-gray-400 transition-colors hover:text-red-300"
    >
      {clearAllLabel}
    </button>
  </div>
);

function prependSearchTypoPlace(items, place) {
  const name = String(place?.name || '').trim();
  const rest = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item) return false;
    if (place?.id && item.id === place.id) return false;
    return String(item.name || '').trim() !== name;
  });
  return place ? [place, ...rest] : rest;
}

function withSameNamePlace(items, pinned) {
  if (!pinned?.place) return Array.isArray(items) ? items : [];
  return prependSearchTypoPlace(items, pinned.place);
}

const SearchDiscoveryModal = ({ isOpen, onClose, onSelect, onSearch, onAskMooni, initialQuery = '', isFromPlaceCard = false }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [exploreOpen, setExploreOpen] = useState(() => (
    isOpen || (typeof window !== 'undefined' && window.location.pathname.startsWith('/explore'))
  ));

  useLayoutEffect(() => {
    const readOpen = () => window.location.pathname.startsWith('/explore');
    const syncOpen = () => {
      const next = readOpen();
      flushSync(() => {
        setExploreOpen((prev) => (prev === next ? prev : next));
      });
    };
    syncOpen();
    window.addEventListener('popstate', syncOpen);
    const hist = window.history;
    const rawPush = hist.pushState.bind(hist);
    const rawReplace = hist.replaceState.bind(hist);
    hist.pushState = (...args) => {
      const ret = rawPush(...args);
      syncOpen();
      return ret;
    };
    hist.replaceState = (...args) => {
      const ret = rawReplace(...args);
      syncOpen();
      return ret;
    };
    return () => {
      window.removeEventListener('popstate', syncOpen);
      hist.pushState = rawPush;
      hist.replaceState = rawReplace;
    };
  }, []);

  useLayoutEffect(() => {
    setExploreOpen(isOpen || (typeof window !== 'undefined' && window.location.pathname.startsWith('/explore')));
  }, [isOpen]);

  const [query, setQuery] = useState(initialQuery);
  const [selectedContinent, setSelectedContinent] = useState('all');
  const [selectedTheme, setSelectedTheme] = useState('all');
  const [selectedSubGroup, setSelectedSubGroup] = useState(null);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [isAILoading, setIsAILoading] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [recentSearches, setRecentSearches] = useState([]);
  const [recentVisitedDestinations, setRecentVisitedDestinations] = useState([]);
  const [keywordVisitHistory, setKeywordVisitHistory] = useState([]);
  const [activeQuickSection, setActiveQuickSection] = useState(null);
  const { visits: agencyVisits } = useTravelAgencyVisits();
  const [isSearchHistoryOpen, setIsSearchHistoryOpen] = useState(false);
  /** fixed 오버레이 위치 (페이지 레이아웃을 밀지 않음) */
  const [popoverLayout, setPopoverLayout] = useState(null);
  const [hybridSuggestions, setHybridSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [disambiguation, setDisambiguation] = useState(null);
  const [searchSubmitError, setSearchSubmitError] = useState(null);
  const [searchNoResultQuery, setSearchNoResultQuery] = useState(null);
  const [typoHint, setTypoHint] = useState(null);
  const [aiLimitLinks, setAiLimitLinks] = useState([]);

  const searchBarRowRefPc = useRef(null);
  const searchBarRowRefMobile = useRef(null);
  const quickMenuRowRefPc = useRef(null);
  const quickMenuRowRefMobile = useRef(null);
  const suggestRequestIdRef = useRef(0);
  const suggestQueryRef = useRef('');
  const sameNamePlaceRef = useRef(null);
  const handleSuggestionSelectRef = useRef(null);
  const submitSearchRef = useRef(null);
  const originalSearchStartedRef = useRef('');
  const exploreRestoreAppliedIdRef = useRef(null);
  const pendingExploreScrollRef = useRef(null);
  const exploreFilterScrollPreserveRef = useRef(null);
  const suppressSearchHistoryRef = useRef(false);
  const exploreRestorePendingRef = useRef(false);

  const exploreV2MonthlyVisible = isExploreV2MonthlyRowVisible();

  // URL Path 분석하여 상태 동기화
  useEffect(() => {
    if (!isOpen) return;

    const pathParts = location.pathname.split('/');
    if (pathParts[1] === 'explore') {
      const primaryParam = pathParts[2]; // /explore/:primaryParam
      const secondaryParam = pathParts[3]; // /explore/:primaryParam/:secondaryParam

      if (primaryParam) {
        const isContinent = CONTINENTS.some(c => c.id === primaryParam);
        const isTheme = THEMES.some(t => t.id === primaryParam);

        if (isContinent) {
          setSelectedContinent(primaryParam);
          setSelectedTheme('all');
          if (secondaryParam && THEMES.some(t => t.id === secondaryParam)) {
            setSelectedSubGroup(secondaryParam);
          } else {
            setSelectedSubGroup(null);
          }
        } else if (isTheme) {
          setSelectedTheme(primaryParam);
          setSelectedContinent('all');
          if (secondaryParam && CONTINENTS.some(c => c.id === secondaryParam)) {
            setSelectedSubGroup(secondaryParam);
          } else {
            setSelectedSubGroup(null);
          }
        }
      } else {
        // 기본 /explore 접속 시
        setSelectedContinent('all');
        setSelectedTheme('all');
        setSelectedSubGroup(null);
      }
    }
  }, [location.pathname, isOpen]);

  const scrollContainerRef = useRef(null);

  const getVisibleSearchInput = () => resolveVisibleExploreSearchInput();

  const rememberExploreFilterScroll = () => {
    const root = scrollContainerRef.current;
    if (!(root instanceof HTMLElement)) return;
    const chips = root.querySelector('[data-explore-theme-chips]');
    if (chips instanceof HTMLElement) {
      const rootRect = root.getBoundingClientRect();
      exploreFilterScrollPreserveRef.current = {
        chipOffset: chips.getBoundingClientRect().top - rootRect.top,
        scrollTop: root.scrollTop,
      };
      return;
    }
    exploreFilterScrollPreserveRef.current = { chipOffset: null, scrollTop: root.scrollTop };
  };

  const restoreExploreFilterScroll = () => {
    const saved = exploreFilterScrollPreserveRef.current;
    if (saved == null) return;
    const root = scrollContainerRef.current;
    if (!(root instanceof HTMLElement)) return;
    const chips = root.querySelector('[data-explore-theme-chips]');
    if (saved.chipOffset != null && chips instanceof HTMLElement) {
      const rootRect = root.getBoundingClientRect();
      const delta = chips.getBoundingClientRect().top - rootRect.top - saved.chipOffset;
      if (Math.abs(delta) > 0.5) {
        root.scrollTop += delta;
      }
      return;
    }
    root.scrollTop = saved.scrollTop;
  };

  const navigateExplorePath = (pathname) => {
    rememberExploreFilterScroll();
    const hash = normalizeGateoSitemapHash(window.location.hash || location.hash);
    const sitemapExploreHashes = new Set([
      GATEO_SITEMAP_ANCHOR.EXPLORE_SEARCH,
      GATEO_SITEMAP_ANCHOR.EXPLORE_MONTHLY,
      GATEO_SITEMAP_ANCHOR.EXPLORE_THEMES,
    ]);
    if (sitemapExploreHashes.has(hash)) {
      navigate({ pathname, search: location.search, hash: '' });
      return;
    }
    navigate(pathname);
  };

  useLayoutEffect(() => {
    if (!exploreOpen) return undefined;
    const explorePrimary = location.pathname.split('/')[2];
    if (explorePrimary) return undefined;
    const hash = normalizeGateoSitemapHash(window.location.hash || location.hash);
    const exploreAnchors = new Set([
    GATEO_SITEMAP_ANCHOR.EXPLORE_SEARCH,
    GATEO_SITEMAP_ANCHOR.EXPLORE_MONTHLY,
    GATEO_SITEMAP_ANCHOR.EXPLORE_THEMES,
  ]);
    if (!exploreAnchors.has(hash)) return undefined;

    if (hash === GATEO_SITEMAP_ANCHOR.EXPLORE_MONTHLY || hash === GATEO_SITEMAP_ANCHOR.EXPLORE_THEMES) {
      setQuery('');
      setDisambiguation(null);
      setIsSearchHistoryOpen(false);
      setActiveQuickSection(null);
      setSelectedContinent('all');
      setSelectedTheme('all');
      setSelectedSubGroup(null);
    }

    if (hash === GATEO_SITEMAP_ANCHOR.EXPLORE_SEARCH) {
      return scheduleGateoSitemapExploreSearchArrival({
        resolveScrollRoot: () => scrollContainerRef.current,
      });
    }

    return scheduleGateoSitemapArrival({
      resolveScrollRoot: () => scrollContainerRef.current,
      resolveElement: () => {
        const el = document.getElementById(hash);
        return el instanceof HTMLElement ? el : null;
      },
    });
  }, [exploreOpen, location.hash, location.pathname]);

  /** 모바일 키보드·입력 포커스 해제 — 선택 카드/결과 리스트가 보이도록 */
  const dismissSearchKeyboard = () => {
    getVisibleSearchInput()?.blur();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    syncHomeViewportAfterInput();
  };

  const isSearching = query.trim().length > 0;
  const isCurationMode = !isSearching && selectedContinent === 'all' && selectedTheme === 'all';
  const trimmedQuery = query.trim();
  const hasChoiceCards = Boolean(disambiguation?.candidates?.length);

  const searchGuideText = useMemo(() => {
    if (!trimmedQuery) {
      return t('home.explore.guideEmpty');
    }
    if (trimmedQuery.length <= 2) {
      return t('home.explore.guideTyping');
    }
    return t('home.explore.guideQuery', { query: trimmedQuery });
  }, [trimmedQuery, t]);

  const packageCta = useMemo(
    () => ({
      family: localizedPackageCtaLabel(t, 'family', MRT_PACKAGE_THEME_TARGETS.family.ctaLabel),
      japan: localizedPackageCtaLabel(t, 'japan', MRT_PACKAGE_THEME_TARGETS.japan.ctaLabel),
      longhaul: localizedPackageCtaLabel(t, 'longhaul', MRT_PACKAGE_THEME_TARGETS.longhaul.ctaLabel),
      resort: localizedPackageCtaLabel(t, 'resort', MRT_PACKAGE_THEME_TARGETS.resort.ctaLabel),
    }),
    [t]
  );

  const leadingPackageCopy = useMemo(() => localizedLeadingExplorePackage(t), [t]);

  const captureExploreReturn = () => {
    rememberExploreReturn({
      path: `${location.pathname}${location.search || ''}`,
      query,
      disambiguation,
      scrollTop: scrollContainerRef.current?.scrollTop ?? 0,
    });
  };

  useEffect(() => {
    if (exploreOpen) {
      const restored = peekExploreReturn();
      const appliedId = exploreRestoreAppliedIdRef.current;
      if (restored && appliedId !== restored.id) {
        exploreRestoreAppliedIdRef.current = restored.id;
        pendingExploreScrollRef.current = restored.scrollTop ?? 0;
        const nextQuery = restored.query || '';
        const nextDisambiguation = restored.disambiguation ?? null;
        const keepPopoverClosed = Boolean(nextQuery.trim() || nextDisambiguation?.candidates?.length);
        exploreRestorePendingRef.current = keepPopoverClosed;
        suppressSearchHistoryRef.current = keepPopoverClosed;
        setQuery(nextQuery);
        setDisambiguation(nextDisambiguation);
        setIsSearchHistoryOpen(false);
        setActiveQuickSection(null);
        clearExploreReturn();
        if (!keepPopoverClosed && pendingExploreScrollRef.current != null) {
          const top = pendingExploreScrollRef.current;
          pendingExploreScrollRef.current = null;
          requestAnimationFrame(() => scrollContainerRef.current?.scrollTo({ top }));
        }
      } else if (!restored && appliedId == null) {
        setQuery(''); // 모달 열릴 때마다 항상 검색어 초기화
        setActiveQuickSection(null);
        setIsSearchHistoryOpen(false);
        setHybridSuggestions([]);
        setDisambiguation(null);
        setSelectedSubGroup(null);
        setSelectedPackage(null);
      }
      setRecentSearches(safeLoadRecentList(RECENT_SEARCH_KEY));
      setRecentVisitedDestinations(safeLoadRecentVisited());
      setKeywordVisitHistory(safeLoadKeywordVisits());
      // 모바일 키보드 자동 올림 방지를 위해 focus() 제거
      document.body.style.overflow = 'hidden';
    } else {
      exploreRestoreAppliedIdRef.current = null;
      exploreRestorePendingRef.current = false;
      suppressSearchHistoryRef.current = false;
      document.body.style.overflow = '';
      setSelectedContinent('all');
      setSelectedTheme('all');
      setSelectedSubGroup(null);
      setSelectedPackage(null);
      setHybridSuggestions([]);
      setDisambiguation(null);
    }
    return () => { document.body.style.overflow = ''; };
  }, [exploreOpen]);

  /** 타이핑 → 검색바 드롭다운용 제안 (큐레이션·SSOT 즉시, Mapbox는 비허브만) */
  useEffect(() => {
    if (!isOpen) return undefined;
    const q = query.trim();
    suggestQueryRef.current = q;
    if (!q) {
      sameNamePlaceRef.current = null;
      // 복원 setQuery 전 첫 렌더의 빈 검색어가 suppress를 지우면 팝오버가 다시 열린다.
      if (exploreRestorePendingRef.current || suppressSearchHistoryRef.current) {
        return undefined;
      }
      suppressSearchHistoryRef.current = false;
      setHybridSuggestions([]);
      setSuggestionsLoading(false);
      return undefined;
    }

    // 큐레이션·SSOT는 동기 즉시 → 드롭다운에 바로 표시
    if (sameNamePlaceRef.current?.query !== q) sameNamePlaceRef.current = null;
    const local = withSameNamePlace(buildLocalSearchSuggestions(q), sameNamePlaceRef.current);
    setHybridSuggestions(local);
    if (suppressSearchHistoryRef.current || exploreRestorePendingRef.current) {
      suppressSearchHistoryRef.current = false;
      exploreRestorePendingRef.current = false;
      setIsSearchHistoryOpen(false);
      if (!disambiguation?.candidates?.length) {
        const pendingScroll = pendingExploreScrollRef.current;
        if (pendingScroll != null) {
          pendingExploreScrollRef.current = null;
          requestAnimationFrame(() => {
            scrollContainerRef.current?.scrollTo({ top: pendingScroll });
          });
        }
      }
    } else {
      setIsSearchHistoryOpen(true);
    }
    setActiveQuickSection(null);

    const requestId = ++suggestRequestIdRef.current;
    // 허브 exact면 Mapbox 스킵 (이미 local에 명소 포함)
    setSuggestionsLoading(true);
    const timer = setTimeout(async () => {
      const mergeStartedAt = Date.now();
      try {
        const { stale } = await runExploreHybridSuggestUpdate(
          q,
          requestId,
          () => suggestRequestIdRef.current,
          {
            locale: i18n.language,
            mergeStartedAt,
            getCurrentQuery: () => suggestQueryRef.current,
            onPaint: (paint) => {
              if (suggestRequestIdRef.current !== requestId) return;
              if (suggestQueryRef.current !== q) return;
              setHybridSuggestions(withSameNamePlace(paint, sameNamePlaceRef.current));
            },
          },
        );
        if (stale || suggestRequestIdRef.current !== requestId) return;
      } catch {
        if (suggestRequestIdRef.current !== requestId) return;
        // local 유지
      } finally {
        if (suggestRequestIdRef.current === requestId) {
          setSuggestionsLoading(false);
        }
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [isOpen, query, i18n.language]);

  useEffect(() => {
    if (!isOpen || !isSearchTypoSuggestEnabled() || isAILoading) return undefined;
    const q = query.trim();
    if (!q || suggestionsLoading) return undefined;
    if (searchNoResultQuery && searchNoResultQuery === q) return undefined;
    if (isSearchTypoOriginalArmed(q)) return undefined;
    if (!suggestionsNeedTypoSuggest(q, hybridSuggestions)) {
      setTypoHint(null);
      return undefined;
    }
    return scheduleSearchTypoSuggest(q, (result) => {
      if (suggestQueryRef.current !== q) return;
      if (!result || result.status === 'skipped') {
        setTypoHint(null);
        return;
      }
      const opening = classifySearchTypoOpening(result);
      if (opening.action === 'open') {
        setTypoHint({
          ...result,
          status: 'place',
          place: opening.place,
          places: [opening.place],
          sameAsQuery: false,
        });
        setIsSearchHistoryOpen(true);
        return;
      }
      if (opening.action === 'choose') {
        setTypoHint({ ...result, places: opening.places });
        setIsSearchHistoryOpen(true);
        return;
      }
      if (opening.action === 'same' && opening.place) {
        setTypoHint(null);
        sameNamePlaceRef.current = { query: q, place: opening.place };
        setHybridSuggestions((prev) => prependSearchTypoPlace(prev, opening.place));
        return;
      }
      setTypoHint(result);
    });
  }, [isOpen, query, hybridSuggestions, suggestionsLoading, searchNoResultQuery, isAILoading]);

  /** 선택 카드·Enter 검색 후 키보드가 남아 리스트를 가리지 않게 */
  useEffect(() => {
    if (!hasChoiceCards) return undefined;
    exploreRestorePendingRef.current = false;
    suppressSearchHistoryRef.current = false;
    dismissSearchKeyboard();
    const pendingScroll = pendingExploreScrollRef.current;
    if (pendingScroll != null) {
      pendingExploreScrollRef.current = null;
      scrollContainerRef.current?.scrollTo({ top: pendingScroll });
    } else {
      scrollContainerRef.current?.scrollTo({ top: 0 });
    }
    const t = window.setTimeout(() => dismissSearchKeyboard(), 50);
    return () => window.clearTimeout(t);
  }, [hasChoiceCards, disambiguation]);

  useEffect(() => {
    if (!isOpen || hasChoiceCards) return;
    if (exploreRestorePendingRef.current || suppressSearchHistoryRef.current) return;
    const pending = pendingExploreScrollRef.current;
    if (pending == null) return;
    pendingExploreScrollRef.current = null;
    scrollContainerRef.current?.scrollTo({ top: pending });
  }, [isOpen, hasChoiceCards, query]);

  /** 검색/섹션 확장 패널 바깥 클릭 시 닫기 (앵커·패널 내부는 유지) */
  useEffect(() => {
    if (!isOpen || (!isSearchHistoryOpen && !activeQuickSection)) return;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-search-popover]') || target.closest('[data-quick-section-popover]')) return;
      if (target.closest('[data-search-bar-anchor]') || target.closest('[data-quick-menu-root]')) return;
      setIsSearchHistoryOpen(false);
      setActiveQuickSection(null);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isOpen, isSearchHistoryOpen, activeQuickSection]);

  // 선택 카드와 타이핑 드롭다운을 동시에 띄우면 같은 후보가 두 겹으로 중첩됨 (옹진 등).
  const showSearchDropdown =
    isSearchHistoryOpen &&
    !hasChoiceCards &&
    !isAILoading &&
    (trimmedQuery.length > 0 || recentSearches.length > 0);

  useLayoutEffect(() => {
    if (!isOpen) {
      setPopoverLayout(null);
      return;
    }

    // iOS Safari: 키보드가 올라와도 window.innerHeight가 줄지 않으므로
    // visualViewport.height를 우선 사용해 popover maxHeight 계산
    const getViewportSize = () => ({
      width: window.visualViewport?.width ?? window.innerWidth,
      height: window.visualViewport?.height ?? window.innerHeight,
      offsetTop: window.visualViewport?.offsetTop ?? 0,
    });

    // anchor가 화면 밖으로 완전히 스크롤된 경우(top이 viewport 위로 사라짐)
    // popover가 화면 위쪽에 어색하게 잘려 떠 있는 것을 방지
    const isAnchorOnScreen = (rect, viewportHeight) => {
      if (!rect) return false;
      return rect.bottom > 0 && rect.top < viewportHeight;
    };

    const updateLayout = () => {
      const vp = getViewportSize();
      if (showSearchDropdown) {
        const r = pickVisibleElementRect(searchBarRowRefPc, searchBarRowRefMobile);
        if (!r || !isAnchorOnScreen(r, vp.height + vp.offsetTop)) {
          setIsSearchHistoryOpen(false);
          setPopoverLayout(null);
          return;
        }
        // 칩 버튼 행이 보이는 경우 popover가 칩 위를 덮지 않도록 칩 행 바닥에 anchor
        const chipRect = pickVisibleElementRect(quickMenuRowRefPc, quickMenuRowRefMobile);
        const anchorBottom = chipRect ? Math.max(r.bottom, chipRect.bottom) : r.bottom;
        const gap = 8;
        const top = anchorBottom + gap;
        const maxHeight = Math.max(160, vp.height + vp.offsetTop - top - 16);
        const left = Math.min(Math.max(8, r.left), vp.width - 24);
        const width = Math.min(r.width, vp.width - left - 8);
        setPopoverLayout({ variant: 'search', top, left, width, maxHeight });
        return;
      }

      if (activeQuickSection) {
        const r = pickVisibleElementRect(quickMenuRowRefPc, quickMenuRowRefMobile);
        if (!r || !isAnchorOnScreen(r, vp.height + vp.offsetTop)) {
          setActiveQuickSection(null);
          setPopoverLayout(null);
          return;
        }
        const gap = 8;
        const top = r.bottom + gap;
        const maxHeight = Math.max(160, vp.height + vp.offsetTop - top - 16);
        const left = Math.min(Math.max(8, r.left), vp.width - 24);
        const width = Math.min(Math.max(r.width, 280), vp.width - left - 8);
        setPopoverLayout({ variant: 'quick', top, left, width, maxHeight });
        return;
      }

      setPopoverLayout(null);
    };

    updateLayout();
    const raf = requestAnimationFrame(updateLayout);

    window.addEventListener('resize', updateLayout);
    const scrollEl = scrollContainerRef.current;
    scrollEl?.addEventListener('scroll', updateLayout, { passive: true });
    // iOS 키보드 토글/회전 시 visualViewport도 변하므로 동기화
    window.visualViewport?.addEventListener('resize', updateLayout);
    window.visualViewport?.addEventListener('scroll', updateLayout);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateLayout);
      scrollEl?.removeEventListener('scroll', updateLayout);
      window.visualViewport?.removeEventListener('resize', updateLayout);
      window.visualViewport?.removeEventListener('scroll', updateLayout);
    };
  }, [isOpen, isSearchHistoryOpen, activeQuickSection, recentSearches.length, recentVisitedDestinations.length, keywordVisitHistory.length, isSearching, query, showSearchDropdown, hybridSuggestions.length]);

  const handleContinentSelect = (id) => {
    navigateExplorePath(id === 'all' ? '/explore' : `/explore/${id}`);
  };

  const handleThemeSelect = (id) => {
    navigateExplorePath(id === 'all' ? '/explore' : `/explore/${id}`);
  };

  const handleSpotSelect = (spot) => {
    captureExploreReturn();
    setRecentVisitedDestinations(pushRecentVisited(spot));
    setDisambiguation(null);
    onSelect(spot);
  };

  const handleSearchSubmit = async (submitQuery) => {
    const finalQuery = (submitQuery ?? query).trim();
    if (finalQuery === '' || !onSearch) return;
    // Enter는 항상 requireChoice(onSearch) — 제안 행·최근 방문 탭은 handleSuggestionSelect로 직접 오픈
    let keepSuggestionsOpen = false;
    dismissSearchKeyboard();
    setQuery(finalQuery);
    setRecentSearches(pushRecentSearch(finalQuery));
    setIsAILoading(true);
    setDisambiguation(null);
    setSearchSubmitError(null);
    setAiLimitLinks([]);
    setIsSearchHistoryOpen(false);
    rememberExploreReturn({
      path: `${location.pathname}${location.search || ''}`,
      query: finalQuery,
      disambiguation: null,
      scrollTop: scrollContainerRef.current?.scrollTop ?? 0,
    });
    try {
      const result = await onSearch(finalQuery);
      if (result?.__aiLimit) {
        clearExploreReturn();
        setSearchSubmitError(result.limitMessage);
        setAiLimitLinks(Array.isArray(result.links) ? result.links : []);
        if (isSearchDisambiguation(result)) setDisambiguation(result);
        dismissSearchKeyboard();
        return;
      }
      if (result?.__noResults) {
        setSearchSubmitError(null);
        setDisambiguation(null);
        const hint = result.typoSuggest;
        const opening = classifySearchTypoOpening(hint);
        if (opening.action === 'open') {
          setSearchNoResultQuery(null);
          setTypoHint(null);
          setIsSearchHistoryOpen(false);
          await handleSuggestionSelectRef.current?.(placeWithSearchTypoNotice(finalQuery, opening.place));
          dismissSearchKeyboard();
          return;
        }
        if (opening.action === 'choose') {
          setSearchNoResultQuery(null);
          setTypoHint({ ...hint, places: opening.places });
          keepSuggestionsOpen = true;
          setIsSearchHistoryOpen(true);
          dismissSearchKeyboard();
          return;
        }
        if (opening.action === 'same' && opening.place) {
          setSearchNoResultQuery(null);
          setTypoHint(null);
          sameNamePlaceRef.current = { query: finalQuery, place: opening.place };
          setHybridSuggestions((prev) => prependSearchTypoPlace(prev, opening.place));
          keepSuggestionsOpen = true;
          setIsSearchHistoryOpen(true);
          dismissSearchKeyboard();
          return;
        }
        setSearchNoResultQuery(finalQuery);
        setTypoHint(hint && hint.status && hint.status !== 'skipped' ? hint : null);
        setIsSearchHistoryOpen(false);
        dismissSearchKeyboard();
        return;
      }
      if (isSearchDisambiguation(result)) {
        clearExploreReturn();
        setDisambiguation(result);
        dismissSearchKeyboard();
        return;
      }
      if (result?.kind === 'festival' && result?.festivalContentId) {
        await handleSuggestionSelect(result);
        return;
      }
      if (!result?.name) {
        setSearchSubmitError(
          t('home.explore.searchNoResults', {
            defaultValue: '「{{query}}」에 맞는 장소를 찾지 못했습니다. 검색어를 바꿔 보세요.',
            query: finalQuery,
          }),
        );
        setIsSearchHistoryOpen(true);
      }
    } catch (err) {
      console.warn('[SearchDiscovery] onSearch failed', err);
      clearExploreReturn();
      if (onAskMooni) {
        onAskMooni(finalQuery);
        onClose?.();
        return;
      }
      setSearchSubmitError(
        t('home.explore.searchSubmitFailed', {
          defaultValue: '검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
        }),
      );
    } finally {
      setIsAILoading(false);
      if (!keepSuggestionsOpen) setIsSearchHistoryOpen(false);
      setActiveQuickSection(null);
    }
  };

  const openExploreHrefRoute = (href) => {
    const target = String(href || '').trim();
    if (!target.startsWith('/')) return;
    if (typeof window !== 'undefined') {
      window.location.assign(target);
    }
  };

  /** 제안·선택 카드 클릭 — Mapbox retrieve 필요 시 좌표 확보 후 오픈 */
  const handleSuggestionSelect = async (item, opts = {}) => {
    if (!item) return;
    dismissSearchKeyboard();
    setIsSearchHistoryOpen(false);
    setActiveQuickSection(null);
    setDisambiguation(null);

    // 최근 검색어 = 사용자가 친 키워드 우선 (속초 치고 낙산사 골라도 '속초' 기록)
    const typedKeyword = query.trim();
    const recentKeyword = typedKeyword || String(item.name || '').trim();
    if (recentKeyword) {
      setRecentSearches(pushRecentSearch(recentKeyword));
    }

    if (item.kind === 'festival' && item.festivalContentId) {
      captureExploreReturn();
      const festHref =
        item.exploreHref ||
        `/korea?festival=${encodeURIComponent(String(item.festivalContentId))}`;
      if (!opts.fromSuggestionLink) {
        openExploreHrefRoute(festHref);
      }
      return;
    }

    if (item.kind === 'review' && item.exploreHref) {
      captureExploreReturn();
      if (!opts.fromSuggestionLink) {
        openExploreHrefRoute(item.exploreHref);
      }
      return;
    }

    let place = item;
    const needsLatinHydrate = Boolean(
      item.mapboxId && (item.needsRetrieve || needsLatinPlaceName(item)),
    );
    if (needsLatinHydrate) setIsAILoading(true);
    try {
      place = await hydrateSearchBoxLatinName(item);
      place = await attachKoreaTourContentToExplorePin(place);
      place = normalizeExploreSelectionPin(place);
    } finally {
      if (needsLatinHydrate) setIsAILoading(false);
    }

    const lat = Number(place?.lat);
    const lng = Number(place?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      // 좌표 없으면 해당 이름으로 Enter 검색
      if (place?.name) await handleSearchSubmit(place.name);
      return;
    }

    handleSpotSelect({ ...place, lat, lng });
  };

  handleSuggestionSelectRef.current = handleSuggestionSelect;
  submitSearchRef.current = handleSearchSubmit;

  useEffect(() => {
    if (!isOpen) return;
    const fromState = String(location.state?.searchOriginalQuery || '').trim();
    const original = fromState || readSearchTypoOriginal();
    if (!original || originalSearchStartedRef.current === original) return;
    originalSearchStartedRef.current = original;
    if (fromState) {
      navigate('/explore', { replace: true, state: null });
    }
    void (async () => {
      try {
        await submitSearchRef.current?.(original);
      } finally {
        clearSearchTypoOriginal(original);
        if (originalSearchStartedRef.current === original) originalSearchStartedRef.current = '';
      }
    })();
  }, [isOpen, location.state, navigate]);

  /** AI 검색 없이 최근 방문지·키워드 매칭지로 직연결 */
  const openDestinationDirect = (destination) => {
    const spot = resolveDestinationToSpot(destination);
    setIsSearchHistoryOpen(false);
    setActiveQuickSection(null);
    setDisambiguation(null);
    if (spot) {
      handleSpotSelect(spot);
      return;
    }
    const label = destinationLabel(destination);
    if (label) setQuery(label);
  };

  const fillKeywordOnly = (keyword) => {
    const next = (keyword || '').trim();
    if (next) setQuery(next);
    setIsSearchHistoryOpen(false);
    setActiveQuickSection(null);
    setDisambiguation(null);
  };

  const handlePackageSelect = (pkg) => {
    setSelectedPackage(pkg);
  };

  const handleRemoveRecentSearch = (keyword) => {
    const next = removeRecentSearch(keyword);
    setRecentSearches(next);
    if (next.length === 0) setIsSearchHistoryOpen(false);
  };

  const handleClearRecentSearches = () => {
    setRecentSearches(clearRecentSearches());
    setIsSearchHistoryOpen(false);
    if (activeQuickSection === 'searches') setActiveQuickSection(null);
  };

  const handleRemoveRecentVisited = (destination) => {
    setRecentVisitedDestinations(removeRecentVisited(destination));
  };

  const handleClearRecentVisited = () => {
    setRecentVisitedDestinations(clearRecentVisited());
    if (activeQuickSection === 'visited') setActiveQuickSection(null);
  };

  const handleRemoveKeywordVisit = (keyword, destination = null) => {
    setKeywordVisitHistory(removeKeywordVisit(keyword, destination));
  };

  const handleClearKeywordVisits = () => {
    setKeywordVisitHistory(clearKeywordVisits());
    if (activeQuickSection === 'keywordVisits') setActiveQuickSection(null);
  };

  const filteredSpots = useMemo(() => {
    let result = TRAVEL_SPOTS;
    if (isSearching) {
      const lowerQuery = query.toLowerCase().trim();
      result = result.filter(spot =>
        (spot.name || '').includes(lowerQuery) ||
        (spot.name_en || '').toLowerCase().includes(lowerQuery) ||
        (spot.country || '').includes(lowerQuery) ||
        (spot.country_en || '').toLowerCase().includes(lowerQuery) ||
        (spot.keywords && spot.keywords.some(k => k.includes(lowerQuery))) ||
        (CATEGORY_LABELS[spot.primaryCategory] || '').includes(lowerQuery) ||
        (isIslandExploreSpot(spot) && (CATEGORY_LABELS.island || '').includes(lowerQuery))
      );
      return [...result].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    } else {
      if (selectedContinent !== 'all') {
        result = result.filter(spot => spot.continent === selectedContinent);
      } else if (selectedTheme !== 'all') {
        if (selectedTheme === 'island') {
          result = result.filter(isIslandExploreSpot);
        } else {
          result = result.filter(spot => spot.primaryCategory === selectedTheme);
        }
      }
      return [...result].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }
  }, [query, selectedContinent, selectedTheme, isSearching]);

  const visitedGridSpots = useMemo(
    () =>
      hybridSuggestions.filter(
        (item) => item?.source === 'visited' && hasUsableVisitedCoords(item.lat, item.lng),
      ),
    [hybridSuggestions],
  );
  const searchGridSpots =
    isSearching && filteredSpots.length === 0 ? visitedGridSpots : filteredSpots;

  // 일일 무작위 셔플이 적용된 큐레이션 데이터
  const curationData = useMemo(() => {
    if (!isCurationMode) return null;
    const seed = getDailySeed();
    const shuffled = shuffleWithSeed(filteredSpots, seed);

    // 🎯 트립링크 패키지 일일 셔플 (TRIPLINK_PACKAGES_ENABLED일 때만)
    const shuffledFamilyPackages = TRIPLINK_PACKAGES_ENABLED
      ? shuffleWithSeed([...TRIPLINK_PACKAGES.domestic, ...TRIPLINK_PACKAGES.family], seed)
      : [];
    const shuffledLonghaulPackages = TRIPLINK_PACKAGES_ENABLED
      ? shuffleWithSeed([...TRIPLINK_PACKAGES.longhaul], seed)
      : [];
    const shuffledResortPackages = TRIPLINK_PACKAGES_ENABLED
      ? shuffleWithSeed([...TRIPLINK_PACKAGES.resort], seed)
      : [];

    // 테마별 우선 노출 여행지 목록 (2026-04-22: 신규 25개 여행지 반영하여 대폭 확장)
    // 가족/효도 테마: 아시아 단거리(일본 제외) — 일본은 japanTargets로 분리
    const familyTargets = CURATION_FAMILY_TARGETS;

    // 일본 테마: 본토·오키나와·대마도 (MRT 일본 특가 CTA)
    const japanTargets = CURATION_JAPAN_TARGETS;

    // 장거리 테마: 유럽, 북미, 오세아니아 등 장거리 여행 (42개)
    const longhaulTargets = CURATION_LONGHAUL_TARGETS;

    // 휴양 테마: 해변, 리조트, 휴양지 중심 (35개)
    const resortTargets = CURATION_RESORT_TARGETS;

    // 섬여행 에디터스 픽: 숨겨진·생소한 섬 위주 (인기 휴양지 제외)
    const islandTargets = CURATION_ISLAND_TARGETS;
    const popularIslandSlugs = CURATION_POPULAR_ISLAND_SLUGS;
    const isHiddenIslandExploreSpot = (s) =>
      isIslandExploreSpot(s) && !popularIslandSlugs.has((s.slug || '').toLowerCase());

    const getSpotsByTargets = (targets, fallbackFilter) => {
      // 🚨 [New] 타겟 배열 자체를 일일 셔플하여 매일 다른 우선순위 적용
      const shuffledTargets = shuffleWithSeed([...targets], seed);

      // 1. 셔플된 타겟 순서대로 스팟 추출 (매일 다른 여행지가 우선 노출)
      const exactMatches = [];
      shuffledTargets.forEach(t => {
        const founds = shuffled.filter(s => (s.name || '').includes(t) || (s.keywords && s.keywords.includes(t)));
        founds.forEach(found => {
          if (!exactMatches.find(m => m.id === found.id)) {
            exactMatches.push(found);
          }
        });
      });

      const matched = exactMatches;

      if (matched.length < 10) {
        // 2. 10개가 안 될 경우, 셔플된 나머지 후보군으로 채움
        const fallbacks = shuffled.filter(fallbackFilter).filter(s => !matched.find(m => m.id === s.id));
        return [...matched, ...fallbacks].slice(0, 10);
      }
      return matched.slice(0, 10);
    };

    return {
      trending: getSpotsByTargets(familyTargets, s => s.continent === 'asia' || s.continent === 'oceania'),
      japan: getSpotsByTargets(japanTargets, s => s.continent === 'asia'),
      city: getSpotsByTargets(longhaulTargets, s => s.continent === 'europe' || s.continent === 'americas' || s.continent === 'middle-east'),
      healing: getSpotsByTargets(resortTargets, s => s.primaryCategory === 'paradise' || s.primaryCategory === 'nature'),
      island: getSpotsByTargets(islandTargets, isHiddenIslandExploreSpot),
      // 트립링크 인피드 (TRIPLINK_PACKAGES_ENABLED일 때만 — MVP는 MRT 단축 CTA)
      familyPackages: shuffledFamilyPackages.slice(0, 4),
      longhaulPackages: shuffledLonghaulPackages.slice(0, 4),
      resortPackages: shuffledResortPackages.slice(0, 4)
    };
  }, [isCurationMode, filteredSpots]);

  // 사이드바용 메뉴 그룹화
  const filterGroups = useMemo(() => {
    if (isSearching || isCurationMode) return null;

    if (selectedContinent !== 'all') {
      return THEMES.filter(tItem => tItem.id !== 'all').map(tItem => ({
        id: tItem.id,
        label: localizedExploreThemeLabel(t, tItem.id, tItem.label),
        icon: tItem.icon,
        spots: filteredSpots.filter(s =>
          tItem.id === 'island' ? isIslandExploreSpot(s) : s.primaryCategory === tItem.id
        )
      })).filter(g => g.spots.length > 0);
    }
    if (selectedTheme !== 'all') {
      return CONTINENTS.filter(c => c.id !== 'all').map(c => ({
        id: c.id,
        label: localizedExploreContinentLabel(t, c.id, c.label),
        icon: c.icon,
        spots: filteredSpots.filter(s => s.continent === c.id)
      })).filter(g => g.spots.length > 0);
    }
    return null;
  }, [isSearching, isCurationMode, selectedContinent, selectedTheme, filteredSpots, t]);

  // 서브그룹 자동 선택 (전체보기 제거로 인한 로직)
  useEffect(() => {
    if (filterGroups && filterGroups.length > 0) {
      if (!selectedSubGroup || !filterGroups.find(g => g.id === selectedSubGroup)) {
        // 모달을 열거나 탭을 변경했을 때, URL 파라미터가 없으면 첫번째 그룹의 id로 자동 리다이렉트
        const firstGroupId = filterGroups[0].id;
        const currentPrimary = selectedContinent !== 'all' ? selectedContinent : selectedTheme;
        if (currentPrimary !== 'all') {
           navigate(`/explore/${currentPrimary}/${firstGroupId}`, { replace: true });
        }
      }
    } else if (!filterGroups) {
      // 큐레이션 모드나 검색 모드일 때는 서브그룹 선택 해제
      if (selectedSubGroup !== null) setSelectedSubGroup(null);
    }
  }, [filterGroups, selectedSubGroup, selectedContinent, selectedTheme, navigate]);

  useLayoutEffect(() => {
    if (!exploreOpen || exploreFilterScrollPreserveRef.current == null) return undefined;
    const chipOffset = exploreFilterScrollPreserveRef.current.chipOffset;
    restoreExploreFilterScroll();
    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      restoreExploreFilterScroll();
      innerRaf = requestAnimationFrame(() => {
        restoreExploreFilterScroll();
        requestAnimationFrame(() => {
          restoreExploreFilterScroll();
          const root = scrollContainerRef.current;
          const chips = root?.querySelector?.('[data-explore-theme-chips]');
          if (
            chipOffset != null
            && root instanceof HTMLElement
            && chips instanceof HTMLElement
            && Math.abs(chips.getBoundingClientRect().top - root.getBoundingClientRect().top - chipOffset) <= 2
          ) {
            exploreFilterScrollPreserveRef.current = null;
          }
        });
      });
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, [exploreOpen, location.pathname, selectedSubGroup, isCurationMode, filterGroups]);

  const handleSubGroupSelect = (id) => {
    const currentPrimary = selectedContinent !== 'all' ? selectedContinent : selectedTheme;
    navigateExplorePath(`/explore/${currentPrimary}/${id}`);
  };

  const handleScroll = (e) => {
    const scrollTop = e.target.scrollTop;

    // Top 버튼 표시 (기존 로직)
    if (scrollTop > 300) {
      setShowTopBtn(true);
    } else {
      setShowTopBtn(false);
    }
  };

  const renderExploreStylePicksSection = () => {
    if (isSearching) return null;
    return (
      <section
        id={GATEO_SITEMAP_ANCHOR.EXPLORE_THEMES}
        className="-mx-4 px-4 md:mx-0 md:px-0 pb-4 mb-6 md:mb-8 border-b border-white/[0.05] md:border-white/[0.08] w-full"
        aria-labelledby="explore-style-picks-heading"
      >
        <h2
          id="explore-style-picks-heading"
          data-testid="explore-style-picks-heading"
          className="mb-3 text-base font-bold text-white md:text-lg"
        >
          {t('home.sitemapMenu.items.themePicks.label')}
        </h2>
        <div
          className="flex overflow-x-auto custom-scrollbar gap-2 w-full pb-2 md:pb-0"
          data-explore-theme-chips=""
        >
          {THEMES.map((theme) => {
            const Icon = theme.icon;
            const themeColors = CATEGORY_COLORS[theme.id];
            const isSelected = selectedTheme === theme.id;

            const selectedStyle = themeColors
              ? themeColors
              : 'bg-white/10 text-white border-white/20';

            return (
              <button
                key={theme.id}
                onClick={() => handleThemeSelect(theme.id)}
                className={`flex items-center gap-1.5 px-4 py-2 md:px-5 md:py-3 rounded-2xl whitespace-nowrap text-xs md:text-base transition-all border shrink-0 ${
                  isSelected
                    ? `${selectedStyle} font-bold`
                    : 'bg-white/[0.02] text-gray-300 border-white/[0.15] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Icon size={14} className={isSelected && themeColors ? '' : isSelected ? 'text-white' : 'text-gray-400'} />
                {localizedExploreThemeLabel(t, theme.id, theme.label)}
              </button>
            );
          })}
        </div>

        {filterGroups && (
          <div className="flex md:hidden mt-3 pt-3 border-t border-white/[0.05] overflow-x-auto custom-scrollbar gap-3 w-full pb-2">
            {filterGroups.map((g) => {
              const Icon = g.icon || Compass;
              return (
                <button
                  key={g.id}
                  onClick={() => handleSubGroupSelect(g.id)}
                  className={`flex items-center gap-2 px-5 py-3 rounded-2xl whitespace-nowrap text-sm font-extrabold transition-all shrink-0 ${
                    selectedSubGroup === g.id
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-[0_0_20px_rgba(59,130,246,0.4)] border border-white/20 scale-105 origin-left'
                      : 'bg-white/[0.05] text-gray-300 border border-white/[0.2] hover:bg-white/[0.1] hover:text-white'
                  }`}
                >
                  <Icon size={18} className={selectedSubGroup === g.id ? 'text-white drop-shadow-md' : 'text-gray-400'} />
                  {g.label}
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  const renderExploreMonthlyBlock = () =>
    exploreV2MonthlyVisible ? (
      <ExploreMonthlyPicksSection onSelectSpot={handleSpotSelect} />
    ) : null;

  const renderContent = () => {
    if (searchNoResultQuery && searchNoResultQuery === query.trim()) {
      return (
        <div
          data-explore-no-results
          role="status"
          className="mx-auto flex w-full max-w-lg flex-col items-start gap-3 px-1 py-10"
        >
          <h2 className="text-xl font-bold text-white md:text-2xl">
            {t('home.explore.searchNoResultsTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-gray-200 md:text-base">
            {t('home.explore.searchNoResults', { query: searchNoResultQuery })}
          </p>
          <p className="text-sm leading-relaxed text-gray-400">{t('home.explore.searchNoResultsTips')}</p>
          <SearchTypoSuggestRow
            hint={typoHint}
            onSelect={(place) => {
              setIsSearchHistoryOpen(false);
              handleSuggestionSelect(placeWithSearchTypoNotice(searchNoResultQuery || query, place));
            }}
          />
          <button
            type="button"
            data-explore-no-results-browse
            onClick={() => {
              setQuery('');
              setSearchNoResultQuery(null);
              setTypoHint(null);
              setDisambiguation(null);
              setSearchSubmitError(null);
              setHybridSuggestions([]);
              setIsSearchHistoryOpen(false);
            }}
            className="mt-1 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15"
          >
            {t('home.explore.searchNoResultsBrowse')}
          </button>
        </div>
      );
    }

    if (disambiguation?.candidates?.length) {
      return (
        <SearchDisambiguationCards
          title={disambiguation.title}
          query={disambiguation.query}
          candidates={disambiguation.candidates}
          pageSize={disambiguation.pageSize}
          onSelect={handleSuggestionSelect}
          onCancel={() => setDisambiguation(null)}
          onPageChange={() => scrollContainerRef.current?.scrollTo({ top: 0 })}
          onAskMooni={
            disambiguation.showMooni && onAskMooni
              ? (askQuery) => {
                  captureExploreReturn();
                  onAskMooni(askQuery);
                }
              : undefined
          }
        />
      );
    }

    if (isSearching) {
      return (
        <div className="w-full pb-20 pt-2">
          {searchGridSpots.length > 0 ? (
            <>
              <div className="mb-4 text-sm font-medium text-gray-300 flex items-center gap-2">
                <Search size={16} />
                <span>{t('home.explore.collectionCount', { count: searchGridSpots.length })}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-6 lg:gap-8">
                {searchGridSpots.map((spot) => (
                  <SpotThumbnailCard key={spot.id} spot={spot} onClick={handleSpotSelect} isGrid={true} />
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4 w-full animate-fade-in">
              <div className="relative mb-6 group cursor-pointer" onClick={() => handleSearchSubmit()}>
                <div className="absolute inset-0 bg-blue-500/20 rounded-full blur-xl animate-pulse"></div>
                <div className="w-20 h-20 bg-blue-600/20 border border-blue-500/30 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_30px_rgba(59,130,246,0.3)] group-hover:scale-105 transition-transform">
                  <Globe2 size={32} className="text-blue-400" />
                </div>
              </div>
              <h3 className="text-xl md:text-2xl font-bold text-white mb-3">
                <Trans
                  i18nKey="home.explore.aiExploreTitle"
                  values={{ query }}
                  components={{ query: <span className="text-blue-400" /> }}
                />
              </h3>
              <p className="text-gray-400 break-keep max-w-md mx-auto text-sm md:text-base leading-relaxed">
                <Trans
                  i18nKey="home.explore.aiExploreHint"
                  components={{ strong: <strong className="text-gray-200" /> }}
                />
              </p>
            </div>
          )}
        </div>
      );
    }

    // 1. 큐레이션 모드 (검색어 없음, 전체 선택)
    if (isCurationMode && curationData) {
      return (
        <div className="space-y-12 pb-10 w-full pt-4">
          {renderExploreMonthlyBlock()}
          {renderExploreStylePicksSection()}
          <CurationSection
            title={t('home.explore.curation.islandTitle')}
            subtitle={t('home.explore.curation.islandSubtitle')}
            icon={<div className="p-2 bg-sky-500/10 rounded-xl border border-sky-500/20"><Waves className="text-sky-400" size={24} /></div>}
            spots={curationData.island}
            delayClass=""
            onSelectSpot={handleSpotSelect}
            onMoreClick={() => handleThemeSelect('island')}
          />
          <CurationSection
            title={t('home.explore.curation.familyTitle')}
            subtitle={t('home.explore.curation.familySubtitle', { cta: packageCta.family })}
            icon={<div className="p-2 bg-yellow-500/10 rounded-xl border border-yellow-500/20"><Users className="text-yellow-400" size={24} /></div>}
            spots={curationData.trending}
            leadingPackage={{
              ...MRT_EXPLORE_LEADING_PACKAGE,
              ...leadingPackageCopy,
              url: buildMrtPkcHomeUrl({ utmContent: 'explore-leading-pkc' }),
            }}
            packageLinkUrl={resolveMrtPackageThemeHref('family', { utmContent: 'explore-family' })?.url}
            packageCtaLabel={packageCta.family}
            delayClass="animation-delay-100"
            onSelectSpot={handleSpotSelect}
            onMoreClick={() => handleContinentSelect('asia')}
          />
          <CurationSection
            title={t('home.explore.curation.japanTitle')}
            subtitle={t('home.explore.curation.japanSubtitle', { cta: packageCta.japan })}
            icon={<div className="p-2 bg-rose-500/10 rounded-xl border border-rose-500/20"><Landmark className="text-rose-400" size={24} /></div>}
            spots={curationData.japan}
            packageLinkUrl={resolveMrtPackageThemeHref('japan', { utmContent: 'explore-japan' })?.url}
            packageCtaLabel={packageCta.japan}
            delayClass="animation-delay-150"
            onSelectSpot={handleSpotSelect}
            onMoreClick={() => handleContinentSelect('asia')}
          />
          <CurationSection
            title={t('home.explore.curation.longhaulTitle')}
            subtitle={t('home.explore.curation.longhaulSubtitle', { cta: packageCta.longhaul })}
            icon={<div className="p-2 bg-blue-500/10 rounded-xl border border-blue-500/20"><Globe2 className="text-blue-400" size={24} /></div>}
            spots={curationData.city}
            packageLinkUrl={resolveMrtPackageThemeHref('longhaul', { utmContent: 'explore-europe' })?.url}
            packageCtaLabel={packageCta.longhaul}
            delayClass="animation-delay-200"
            onSelectSpot={handleSpotSelect}
            onMoreClick={() => handleThemeSelect('urban')}
          />
          <CurationSection
            title={t('home.explore.curation.resortTitle')}
            subtitle={t('home.explore.curation.resortSubtitle', { cta: packageCta.resort })}
            icon={<div className="p-2 bg-cyan-500/10 rounded-xl border border-cyan-500/20"><Palmtree className="text-cyan-400" size={24} /></div>}
            spots={curationData.healing}
            packageLinkUrl={resolveMrtPackageThemeHref('resort', { utmContent: 'explore-resort' })?.url}
            packageCtaLabel={packageCta.resort}
            delayClass="animation-delay-300"
            onSelectSpot={handleSpotSelect}
            onMoreClick={() => handleThemeSelect('paradise')}
          />
        </div>
      );
    }

    // 2. 교차 필터 뷰
    if (!isSearching && filterGroups) {
      const activeGroup = filterGroups.find(g => g.id === selectedSubGroup) || filterGroups[0];
      const displaySpots = activeGroup?.spots || [];
      const currentLabel = activeGroup?.label || '';

      return (
        <div className="w-full animate-fade-in-up pb-20 pt-4">
          {renderExploreMonthlyBlock()}
          {renderExploreStylePicksSection()}
          <div className="block">
            {/* Result Stats */}
            <div className="mb-6 text-sm font-medium text-gray-500 flex items-center gap-2">
              <Globe2 size={16} />
              <span>{t('home.explore.spotCount', { count: displaySpots.length })}</span>
              <span className="text-gray-700">|</span>
              <span className="text-blue-400 font-bold">{currentLabel}</span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-6 lg:gap-8">
              {displaySpots.map(spot => (
                <SpotThumbnailCard key={spot.id} spot={spot} onClick={handleSpotSelect} isGrid={true} />
              ))}
            </div>
          </div>
        </div>
      );
    }

    // 검색 모드는 상단에서 처리. 여기까지 오면 빈 상태.
    return null;
  };

  const headerContent = (isMobileView) => {
    const exploreHeaderClose = (
      <div className="flex shrink-0 items-center md:h-10 md:justify-start">
        <button
          type="button"
          data-testid="explore-header-close"
          onClick={onClose}
          className="flex min-h-11 min-w-11 items-center gap-2.5 text-gray-400 transition-colors hover:text-white group md:min-h-0 md:min-w-0"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] shadow-lg transition-all group-hover:scale-105 group-hover:bg-white/[0.1] md:h-9 md:w-9">
            <X size={24} className="md:hidden" />
            <X size={18} className="hidden md:block" />
          </div>
          <span className="font-bold hidden md:block text-base">{t('home.explore.backHome')}</span>
        </button>
      </div>
    );

    const exploreSearchAnchor = (
      <div
        data-gateo-sitemap-explore-search=""
        data-search-history-root="true"
        data-search-bar-anchor="true"
        className="relative min-w-0 w-full max-w-full rounded-2xl focus-within:border-blue-400/60 focus-within:shadow-[0_0_25px_rgba(59,130,246,0.2)] transition-all"
      >
        <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearchSubmit();
            }}
            ref={isMobileView ? searchBarRowRefMobile : searchBarRowRefPc}
            onMouseDownCapture={(e) => {
              if (e.button !== 0) return;
              if (e.target instanceof Element && e.target.closest('[data-search-clear]')) return;
              setActiveQuickSection(null);
              if (hasChoiceCards) return;
              setIsSearchHistoryOpen((prev) => !prev);
            }}
            className="relative flex min-h-11 items-center overflow-hidden rounded-2xl border border-white/[0.25] bg-white/[0.12] focus-within:bg-white/[0.15] md:h-10 md:min-h-0 md:max-h-10"
          >
            <Search size={20} className="ml-3 shrink-0 text-gray-300 md:ml-3 md:h-[18px] md:w-[18px]" />
            <div className="relative min-h-11 min-w-0 flex-1 py-2 md:h-full md:min-h-0 md:py-2">
              <span
                data-testid="explore-search-hint"
                aria-hidden="true"
                className={`pointer-events-none block px-3 text-[16px] font-medium leading-5 text-gray-500 line-clamp-2 break-words md:truncate md:text-base md:leading-6 ${query ? 'invisible absolute inset-x-0 top-0' : ''}`}
              >
                {t('home.explore.searchPlaceholder')}
              </span>
            <input
              data-testid="explore-search-input"
              type="text"
              inputMode="text"
              enterKeyHint="search"
              value={query}
              onFocus={() => {
                setActiveQuickSection(null);
                if (hasChoiceCards) return;
                setIsSearchHistoryOpen(true);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setDisambiguation(null);
                setSearchSubmitError(null);
                setSearchNoResultQuery(null);
                setTypoHint(null);
                setActiveQuickSection(null);
                // 타이핑 중에는 드롭다운에 제안 리스트를 유지
                setIsSearchHistoryOpen(true);
              }}
              placeholder={t('home.explore.searchPlaceholder')}
              className="absolute inset-0 min-w-0 h-full w-full bg-transparent px-3 text-[16px] font-medium text-white outline-none placeholder:text-transparent md:px-3 md:text-base"
            />
            </div>
            {query && (
              <button
                type="button"
                data-search-clear
                onClick={() => {
                  setQuery('');
                  setIsSearchHistoryOpen(false);
                  setDisambiguation(null);
                  setSearchSubmitError(null);
                  setSearchNoResultQuery(null);
                  setTypoHint(null);
                  setAiLimitLinks([]);
                  setHybridSuggestions([]);
                  getVisibleSearchInput()?.focus();
                }}
                className="p-3 text-gray-400 transition-colors hover:text-white md:p-2"
              >
                <X size={20} className="md:h-[18px] md:w-[18px]" />
              </button>
            )}
          </form>
      </div>
    );

    const exploreBelowSearch = (
      <>
        {searchSubmitError && (
          <div className="px-1 pt-1.5" role="alert">
            <p className="text-xs md:text-sm text-red-300/90 leading-relaxed">
              {searchSubmitError}
            </p>
            {aiLimitLinks.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs md:text-sm">
                {aiLimitLinks.map((link) => (
                  <li key={link.href}>
                    <Link to={link.href} className="text-blue-200 underline underline-offset-2">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {!showSearchDropdown && !activeQuickSection && !hasChoiceCards && !searchSubmitError && (
          <p className="min-w-0 max-w-full break-words px-1 pt-1.5 text-xs leading-relaxed text-blue-200/80 md:text-sm">
            {searchGuideText}
          </p>
        )}

        {/* 검색바 클릭 후에도 칩 버튼은 그대로 노출 (popover는 칩 행 아래로 anchor) */}
        <div
            data-quick-menu-root="true"
            ref={isMobileView ? quickMenuRowRefMobile : quickMenuRowRefPc}
            className="relative mt-2 min-w-0 w-full max-w-full px-1"
          >
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <SearchResultPressButton
                pressPayload="agencies"
                data-search-quick-chip="agencies"
                onPress={() => {
                  setIsSearchHistoryOpen(false);
                  setActiveQuickSection((prev) => (prev === 'agencies' ? null : 'agencies'));
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  activeQuickSection === 'agencies'
                    ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                }`}
              >
                {agencyVisits.length > 0
                  ? t('home.explore.agenciesVisitedCount', { count: agencyVisits.length })
                  : t('home.agencies.title')}
              </SearchResultPressButton>
              {recentSearches.length > 0 && (
                <SearchResultPressButton
                  pressPayload="searches"
                  data-search-quick-chip="searches"
                  onPress={() => {
                    setIsSearchHistoryOpen(false);
                    setActiveQuickSection((prev) => (prev === 'searches' ? null : 'searches'));
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    activeQuickSection === 'searches'
                      ? 'border-white/[0.25] bg-white/[0.15] text-white'
                      : 'border-white/[0.12] bg-white/[0.06] text-gray-200 hover:bg-white/[0.12]'
                  }`}
                >
                  {t('home.explore.recentSearchesCount', { count: recentSearches.length })}
                </SearchResultPressButton>
              )}
              {recentVisitedDestinations.length > 0 && (
                <SearchResultPressButton
                  pressPayload="visited"
                  data-search-quick-chip="visited"
                  onPress={() => {
                    setIsSearchHistoryOpen(false);
                    setActiveQuickSection((prev) => (prev === 'visited' ? null : 'visited'));
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    activeQuickSection === 'visited'
                      ? 'border-blue-400/40 bg-blue-500/20 text-blue-100'
                      : 'border-blue-500/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20'
                  }`}
                >
                  {t('home.explore.recentVisitedCount', { count: recentVisitedDestinations.length })}
                </SearchResultPressButton>
              )}
              {keywordVisitHistory.length > 0 && (
                <SearchResultPressButton
                  pressPayload="keywordVisits"
                  data-search-quick-chip="keywordVisits"
                  onPress={() => {
                    setIsSearchHistoryOpen(false);
                    setActiveQuickSection((prev) => (prev === 'keywordVisits' ? null : 'keywordVisits'));
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    activeQuickSection === 'keywordVisits'
                      ? 'border-purple-400/40 bg-purple-500/20 text-purple-100'
                      : 'border-purple-500/30 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20'
                  }`}
                >
                  {t('home.explore.keywordVisitsCount', { count: keywordVisitHistory.length })}
                </SearchResultPressButton>
              )}
            </div>
          </div>

        {isMobileView
          && !isSearching
          && !activeQuickSection
          && !hasChoiceCards
          && !showSearchDropdown && (
          <TrendingExploreChipsRow
            active={isOpen}
            onSpotSelect={handleSpotSelect}
          />
        )}
      </>
    );

    return (
      <div
        data-testid={isMobileView ? 'explore-header-mobile' : 'explore-header-desktop'}
        className={`relative z-20 shrink-0 overflow-x-hidden border-b border-amber-950/20 bg-[#1b1410]/85 px-4 py-3 backdrop-blur-md transition-all duration-300 md:px-6 ${
          isMobileView
            ? 'flex min-w-0 flex-col gap-2 md:hidden'
            : 'hidden min-w-0 flex-row items-start gap-4 md:flex md:opacity-100'
        }`}
      >
        {isMobileView ? (
          <>
            <div className="flex w-full min-w-0 flex-row items-center gap-2">
              {exploreHeaderClose}
              <div className="min-w-0 flex-1">{exploreSearchAnchor}</div>
            </div>
            <div className="flex min-w-0 w-full flex-col">{exploreBelowSearch}</div>
          </>
        ) : (
          <>
            {exploreHeaderClose}
            <div className="ml-auto flex min-w-0 max-w-3xl flex-1 flex-col">
              {exploreSearchAnchor}
              {exploreBelowSearch}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div
      hidden={!exploreOpen}
      aria-hidden={!exploreOpen}
      inert={!exploreOpen ? true : undefined}
      className={`fixed inset-0 z-[200] flex max-w-[100vw] flex-col overflow-x-hidden bg-[#1b1410]/95 backdrop-blur-3xl md:bottom-[5.25rem] ${exploreOpen && !isFromPlaceCard ? 'animate-fade-in' : ''} ${exploreOpen ? '' : 'hidden'}`}
    >
      {/* 글로벌 스크롤바 상시 노출을 위한 인라인 스타일 */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { display: none; }
        @media (min-width: 768px) {
          .custom-scrollbar::-webkit-scrollbar { display: block; height: 16px; width: 6px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255,255,255,0.05); border-radius: 12px; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(255,255,255,0.6); border-radius: 12px; border: 4px solid transparent; background-clip: padding-box; }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: rgba(255,255,255,0.9); border: 3px solid transparent; background-clip: padding-box; }
        }
        .modal-scroll-area::-webkit-scrollbar { display: block; width: 12px; }
        .modal-scroll-area::-webkit-scrollbar-track { background: rgba(0,0,0,0.2); border-left: 1px solid rgba(255,255,255,0.08); }
        .modal-scroll-area::-webkit-scrollbar-thumb { background-color: rgba(255,255,255,0.4); border-radius: 10px; border: 3px solid transparent; background-clip: padding-box; }
        .modal-scroll-area::-webkit-scrollbar-thumb:hover { background-color: rgba(255,255,255,0.7); }
      `}} />

      {/* PC 전용 Header */}
      {headerContent(false)}

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden w-full max-w-[1800px] mx-auto relative">

        {/* Left Sidebar (PC 전용 고정 스크롤 영역 - 플로팅 아일랜드 디자인 적용) */}
        {!isSearching && filterGroups && (
          <div className="hidden md:flex flex-col w-64 xl:w-[320px] shrink-0 py-6 pl-6 z-10">
            <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/[0.08] rounded-3xl h-full flex flex-col overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
              <div className="p-6 overflow-y-auto custom-scrollbar h-full pb-10">
                 <h3 className="text-gray-400 font-bold text-xs mb-5 pl-1 uppercase tracking-widest flex items-center gap-2">
                   <Layers size={14} className="text-blue-400"/> {t('home.explore.sidebarTitle')}
                 </h3>
                 <div className="space-y-2">
                   {filterGroups.map((g) => {
                     const Icon = g.icon || Compass;
                     return (
                       <button
                         key={g.id}
                         onClick={() => handleSubGroupSelect(g.id)}
                         className={`w-full shrink-0 flex items-center justify-between p-3.5 rounded-2xl transition-all duration-300 ${
                           selectedSubGroup === g.id
                             ? 'bg-blue-600/20 text-white border border-blue-500/30 shadow-[0_0_20px_rgba(59,130,246,0.15)] translate-x-1'
                             : 'bg-transparent border border-white/[0.1] hover:bg-white/[0.05] hover:border-white/[0.2] text-gray-300'
                         }`}
                       >
                         <div className="flex items-center gap-3">
                           <div className={`p-2 rounded-xl ${selectedSubGroup === g.id ? 'bg-blue-500/20 text-blue-400' : 'bg-white/[0.08] text-gray-400'}`}>
                             <Icon size={16} />
                           </div>
                           <span className={`text-sm font-medium ${selectedSubGroup === g.id ? 'font-bold' : ''}`}>{g.label}</span>
                         </div>
                         <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${selectedSubGroup === g.id ? 'bg-blue-500/20 text-blue-300' : 'bg-white/[0.08] text-gray-400'}`}>
                           {g.spots.length}
                         </span>
                       </button>
                     )
                   })}
                 </div>
              </div>
            </div>
          </div>
        )}

        {/* Right Content Area (독립 스크롤 영역) */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto modal-scroll-area h-full relative scroll-pb-[max(11rem,calc(5.5rem+env(safe-area-inset-bottom,0px)))] md:scroll-pb-[max(9rem,calc(4rem+env(safe-area-inset-bottom,0px)))]"
        >
          {/* 모바일 전용 Header (스크롤 시 네이티브하게 자연스럽게 올라감) */}
          {headerContent(true)}

          <div className="mx-auto w-full min-w-0 max-w-6xl p-4 md:p-8 xl:p-10 pb-[max(11rem,calc(5.5rem+env(safe-area-inset-bottom,0px)))] md:pb-[max(9rem,calc(4rem+env(safe-area-inset-bottom,0px)))]">
            {renderContent()}

          </div>

          {/* Top 스크롤 버튼 */}
          <button
            type="button"
            data-testid="explore-scroll-to-top"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            style={
              isGateoExploreMonthlyPickerEnabled()
                ? {
                    '--explore-scroll-top-bottom-mobile': `${exploreMobileScrollToTopBottomPx()}px`,
                  }
                : undefined
            }
            className={`fixed bottom-6 right-6 left-auto z-50 flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all duration-300 hover:-translate-y-1 hover:bg-blue-500 max-md:[bottom:var(--explore-scroll-top-bottom-mobile,1.5rem)] md:bottom-10 md:right-10 md:h-14 md:w-14 ${showTopBtn ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}
            aria-label={t('home.explore.scrollTop')}
          >
            <ArrowUp size={24} />
          </button>
        </div>

      </div>

      {/* 검색·섹션 확장 popover: 구글처럼 본문(탐색 화면)을 가리거나 어둡게 하지 않고
          드롭다운만 띄움. 외부 클릭은 useEffect 내 handlePointerDown에서 닫음. */}

      {popoverLayout?.variant === 'search' && showSearchDropdown && (
        <div
          data-search-popover
          className="fixed z-[215] flex flex-col overflow-hidden rounded-2xl border border-amber-950/25 bg-[#261d16] backdrop-blur-xl shadow-[0_16px_44px_rgba(0,0,0,0.55)]"
          style={{
            top: popoverLayout.top,
            left: popoverLayout.left,
            width: popoverLayout.width,
            maxHeight: popoverLayout.maxHeight,
          }}
        >
          {trimmedQuery ? (
            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
              <SearchSuggestionList
                variant="popover"
                query={query}
                items={hybridSuggestions}
                loading={suggestionsLoading}
                typoHint={typoHint}
                onTypoSelect={(place) => {
                  setIsSearchHistoryOpen(false);
                  handleSuggestionSelect(placeWithSearchTypoNotice(query, place));
                }}
                onSelect={(item, opts) => {
                  setIsSearchHistoryOpen(false);
                  handleSuggestionSelect(item, opts);
                }}
                onAskMooni={
                  onAskMooni
                    ? (askQuery) => {
                        dismissSearchKeyboard();
                        setIsSearchHistoryOpen(false);
                        setActiveQuickSection(null);
                        onAskMooni(askQuery);
                        onClose?.();
                      }
                    : undefined
                }
                title={t('home.explore.suggestionsTitle', { query: trimmedQuery })}
              />
            </div>
          ) : (
            <>
              <HistoryPopoverHeader
                title={t('home.explore.recentSearch')}
                onClearAll={handleClearRecentSearches}
                clearAllLabel={t('home.explore.clearAll')}
              />
              <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 py-2">
                <div className="space-y-1">
                  {recentSearches.map((keyword) => (
                    <div key={`popover-search-${keyword}`} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => handleSearchSubmit(keyword)}
                        className="truncate text-left text-sm text-gray-100 transition-colors hover:text-white"
                      >
                        {keyword}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveRecentSearch(keyword);
                        }}
                        className="shrink-0 text-gray-400 transition-colors hover:text-red-300"
                        aria-label={t('home.explore.removeItem', { item: keyword })}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {popoverLayout?.variant === 'quick' && activeQuickSection && (
        <div
          data-quick-section-popover
          className="fixed z-[215] flex flex-col overflow-hidden rounded-2xl border border-amber-950/22 bg-[#261d16] backdrop-blur-xl shadow-[0_16px_44px_rgba(0,0,0,0.5)]"
          style={{
            top: popoverLayout.top,
            left: popoverLayout.left,
            width: popoverLayout.width,
            maxHeight: popoverLayout.maxHeight,
          }}
        >
          {activeQuickSection === 'searches' && (
            <HistoryPopoverHeader
              title={t('home.explore.recentSearches')}
              onClearAll={handleClearRecentSearches}
              clearAllLabel={t('home.explore.clearAll')}
            />
          )}
          {activeQuickSection === 'visited' && (
            <HistoryPopoverHeader
              title={t('home.explore.recentVisited')}
              onClearAll={handleClearRecentVisited}
              clearAllLabel={t('home.explore.clearAll')}
            />
          )}
          {activeQuickSection === 'keywordVisits' && (
            <HistoryPopoverHeader
              title={t('home.explore.keywordVisits')}
              onClearAll={handleClearKeywordVisits}
              clearAllLabel={t('home.explore.clearAll')}
            />
          )}
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-y-contain p-3">
            {activeQuickSection === 'searches' && (
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((keyword) => (
                  <div key={`popover-quick-search-${keyword}`} className="inline-flex items-center gap-1 rounded-full border border-white/[0.16] bg-white/[0.08] py-1 pl-2.5 pr-1.5">
                    <button type="button" onClick={() => handleSearchSubmit(keyword)} className="text-xs text-gray-100 transition-colors hover:text-white">
                      {keyword}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveRecentSearch(keyword);
                      }}
                      className="text-gray-400 transition-colors hover:text-red-300"
                      aria-label={t('home.explore.removeItem', { item: keyword })}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeQuickSection === 'visited' && (
              <div className="flex flex-wrap gap-2">
                {recentVisitedDestinations.map((destination) => {
                  const label = destinationLabel(destination);
                  return (
                    <div key={`popover-quick-visited-${label}`} className="inline-flex items-center gap-1 rounded-full border border-blue-400/35 bg-blue-500/15 py-1 pl-2.5 pr-1.5">
                      <button type="button" onClick={() => openDestinationDirect(destination)} className="text-xs text-blue-100 transition-colors hover:text-white">
                        {label}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveRecentVisited(destination);
                        }}
                        className="text-blue-200/80 transition-colors hover:text-red-200"
                        aria-label={t('home.explore.removeItem', { item: label })}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {activeQuickSection === 'keywordVisits' && (
              <div className="space-y-2">
                {keywordVisitHistory.map((entry) => (
                  <div key={`popover-quick-kw-${entry.keyword}`} className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center gap-1 rounded-full border border-purple-400/35 bg-purple-500/15 py-1 pl-2.5 pr-1.5">
                      <button type="button" onClick={() => fillKeywordOnly(entry.keyword)} className="text-[11px] text-purple-100 transition-colors hover:text-white">
                        {entry.keyword}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveKeywordVisit(entry.keyword);
                        }}
                        className="text-purple-200/80 transition-colors hover:text-red-200"
                        aria-label={t('home.explore.removeRecord', { keyword: entry.keyword })}
                      >
                        <X size={12} />
                      </button>
                    </div>
                    {(entry.destinations || []).slice(0, 5).map((destination) => {
                      const label = destinationLabel(destination);
                      return (
                        <div key={`popover-quick-kw-d-${entry.keyword}-${label}`} className="inline-flex items-center gap-1 rounded-full border border-white/[0.14] bg-white/[0.07] py-1 pl-2 pr-1.5">
                          <button type="button" onClick={() => openDestinationDirect(destination)} className="text-[11px] text-gray-100 transition-colors hover:text-white">
                            {label}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveKeywordVisit(entry.keyword, destination);
                            }}
                            className="text-gray-400 transition-colors hover:text-red-300"
                            aria-label={t('home.explore.removeItem', { item: label })}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {activeQuickSection === 'agencies' && (
              <TravelAgencyDirectory variant="explore" />
            )}
          </div>
        </div>
      )}

      {/* 검색 진행 로딩 오버레이 */}
      {isAILoading && (
        <div data-search-ai-loading="" className="absolute inset-0 z-[300] bg-[#1b1410]/80 backdrop-blur-sm flex items-center justify-center animate-fade-in">
           <div className="flex flex-col items-center">
             <div className="w-16 h-16 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mb-4"></div>
             <h3 className="text-xl font-bold text-white mb-2">{t('home.explore.aiLoadingTitle')}</h3>
             <p className="text-gray-400 text-sm">{t('home.explore.aiLoadingBody')}</p>
           </div>
        </div>
      )}

      {/* 트립링크 대화면 모달 */}
      {TRIPLINK_PACKAGES_ENABLED && selectedPackage && (
        <TripLinkModal
          pkg={selectedPackage}
          onClose={() => setSelectedPackage(null)}
        />
      )}
    </div>
  );
};

export default SearchDiscoveryModal;
