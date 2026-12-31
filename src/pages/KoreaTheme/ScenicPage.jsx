import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  Landmark,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Mountain,
  Search,
  Star,
  X,
} from 'lucide-react';
import SEO from '../../components/SEO';
import HorizontalDragScrollRow from '../../components/common/HorizontalDragScrollRow.jsx';
import {
  GATEO_SITEMAP_ANCHOR,
  normalizeGateoSitemapHash,
} from '../Home/lib/homeSitemapMenuArrivals.js';
import { scheduleGateoSitemapArrival } from '../../shared/navigation/gateoSitemapMenuScroll.js';
import GateoOffHomeSitemapMenu from '../../shared/navigation/GateoOffHomeSitemapMenu.jsx';
import {
  KOREA_NEAR_ME_FILLED_ACTIVE,
  KOREA_NEAR_ME_FILLED_IDLE,
  koreaFilterChipCountClass,
} from '../Korea/koreaHubFilterChipStyles.js';
import KoreaScenicMap from './KoreaScenicMap';
import {
  focusViewFromScenicItems,
  KOREA_SCENIC_MAP_OVERVIEW,
} from './koreaScenicMapData';
import {
  buildCuratedMapDrill,
  buildHeritageMapDrill,
  drillDownHeritageMap,
  drillDownScenicMap,
  drillUpHeritageMap,
  drillUpScenicMap,
  EMPTY_HERITAGE_MAP_DRILL,
  EMPTY_SCENIC_MAP_DRILL,
  focusViewForMapDrill,
  normalizeHeritageMapDrill,
  normalizeScenicMapDrill,
} from './koreaScenicMapDrill';
import {
  buildTourMapDrill,
  drillDownTourMap,
  drillUpTourMap,
  EMPTY_TOUR_MAP_DRILL,
  normalizeTourMapDrill,
} from './koreaTourMapDrill';
import {
  countKoreaScenicSpotsByRegion,
  countKoreaScenicSpotsByTourArea,
  koreaScenicSpotsDisclaimer,
  listKoreaScenicClusterChips,
  listKoreaScenicHubChips,
  listKoreaScenicRegions,
  listKoreaScenicSpots,
  getKoreaScenicSpotRecordById,
  isScenicSpotHidden,
} from '../Home/lib/koreaScenicSpots';
import {
  areaHasScenicClusters,
  hubMatchesScenicCluster,
  normalizeScenicClusterId,
  resolveScenicClusterAreaCode,
  scenicClusterIdForHubId,
} from '../Home/lib/koreaScenicClusters';
import {
  countKoreaHeritageScenicByRegion,
  countKoreaHeritageScenicByTourArea,
  getKoreaHeritageScenicById,
  HERITAGE_CATEGORY_ORDER,
  koreaHeritageScenicCount,
  koreaHeritageScenicDisclaimer,
  listKoreaHeritageCategoryChips,
  listKoreaHeritageScenic,
  normalizeHeritageCategory,
} from '../Home/lib/koreaHeritageScenic';
import {
  listTourAttractionCat2,
  listTourAttractionCat3,
  normalizeTourAttractionCat1,
  normalizeTourAttractionCat2,
  normalizeTourAttractionCat3,
  TOUR_ATTRACTION_CAT1,
} from '../Home/lib/koreaTourAttractionCategories';
import {
  countKoreaTourAttractions,
  fetchKoreaTourAttractionById,
  fetchKoreaTourAttractionFirstImagesByIds,
  fetchKoreaTourAttractions,
  fetchKoreaTourAttractionsNear,
  lookupKoreaTourAttractionByTitle,
  peekKoreaTourAttractionFirstImagesByIds,
  rememberKoreaTourAttractionFirstImage,
  fetchScenicFilterChipCounts,
  labelScenicAreaCode,
  listScenicRegionAreas,
  normalizeScenicAreaCode,
  scenicAreaCodeForHubId,
  scenicRegionForAreaCode,
  SCENIC_REGION_ORDER,
} from '../Home/lib/koreaTourAttractions';
import { resolveCityAttractionHub } from '../Home/lib/cityAttractionHubs';
import {
  listKoreaLocalScenicLists,
  listLocalScenicMemberJobs,
  hasLocalScenicCuratedGalleryOverlay,
  lookupLocalScenicMemberOverlayForSpot,
  lookupLocalScenicPhotoByContentId,
  resolveLocalScenicRowFirstImage,
  memberToScenicListSpot,
  mergeLocalScenicMembersIntoScenicSpots,
  resolveLocalScenicListSpotById,
} from '../Home/lib/koreaLocalScenicLists';
import { fetchTourApiFirstImage } from '../../utils/fetchTourApiAttractionDetail';
import ScenicSpotCardGrid from './ScenicSpotCardGrid.jsx';
import {
  readScenicLegacyListFromSession,
  writeScenicLegacyListToSession,
} from './scenicListViewSession.js';
import { scenicSpotThumbCandidates } from './scenicSpotListThumbs.js';
import { reconcileThemeNavBack } from '../Home/lib/koreaThemeNavBack';
import { formatScenicSpotPlaceLabel } from '../Home/lib/scenicSpotPlaceLabel';
import { useLocale } from '../../i18n/LocaleProvider';
import {
  displayChipLabel,
  localizedAreaCodeLabel,
  localizedHubLabel,
  localizedScenicMajorRegion,
  localizedTourCategoryLabel,
} from '../../i18n/koreaRegionLabels';
import { sortScenicSpotsByPlaceCluster } from '../Home/lib/sortScenicSpotsByPlaceCluster';
import { resolveKoreaAreaFromCoords } from '../Korea/resolveKoreaAreaFromCoords';
import {
  clearRecentSearches,
  loadRecentSearches,
  pushRecentSearch,
  removeRecentSearch,
  SCENIC_RECENT_SEARCH_KEY,
} from '../Korea/koreaRecentSearches';
import RecentSearchSuggestions from '../Korea/RecentSearchSuggestions';
import {
  formatDistanceKm,
  limitNearbyRanked,
  nearbySpotMapChips,
  NEAR_DISPLAY_SOFT_MAX,
  NEAR_SCENIC_KM,
  nextNearRadiusStepKm,
  pickAdaptiveNearRadiusKm,
  rankNearbyScenicSpots,
} from './nearbyScenicRank';
import { scenicDbCatalogHeading } from './scenicCatalogHeading';
import {
  listCountForRegionArea,
  pickDefaultClusterId,
  pickDefaultCuratedHubId,
  pickDefaultHeritageCategory,
  resolveDefaultCuratedChips,
  resolveDefaultHeritageChips,
  resolveDefaultTourAreaCode,
  resolveDefaultTourCatChips,
  nextTourCatsWhenCountsZero,
} from './scenicDefaultChips';
import {
  filterScenicSpotsByQuery,
  pickBestRegionByCounts,
  shouldMergeHubLocalScenic,
  scenicTourSearchQuery,
} from '../Home/lib/scenicSearch';
import ThemeModuleBackButton, {
  ThemeNavBackHint,
} from './ThemeModuleBackButton';
import FestivalHubSwitch from '../../shared/navigation/FestivalHubSwitch.jsx';
import ThemeSpotDetailModal from './ThemeSpotDetailModal';
import {
  groupScenicByRegion,
  hydrateScenicRefs,
  loadScenicFavorites,
  loadScenicViewed,
  pushScenicViewed,
  toggleScenicFavorite,
} from './scenicPersonalStore';
import { localizedDrillLevelLabel } from '../../i18n/koreaUi';

const NEAR_KM = NEAR_SCENIC_KM;
/** 내 주변 관광지 풀(칩 집계) · 종목 필터 전 bbox 거리순 */
const NEAR_DB_POOL_LIMIT = 200;
/** 종목 필터 후 목록 하드 상한(더보기로 확장) */
const NEAR_DB_LIST_HARD_MAX = 100;
const NEAR_LIST_SOFT_MAX = NEAR_DISPLAY_SOFT_MAX;

const HERITAGE_TOTAL = koreaHeritageScenicCount();
const HERITAGE_REGION_COUNTS = countKoreaHeritageScenicByRegion();
const CURATED_REGION_COUNTS = countKoreaScenicSpotsByRegion();
const CURATED_REGIONS = listKoreaScenicRegions();
const RETURN_TO = '/korea/theme/scenic';
const CURATED_ALL = listKoreaScenicSpots();
const HERITAGE_ALL = listKoreaHeritageScenic();
const PAGE_SIZE = 40;
/** 관광지 지도 드릴 리프에서 불러올 핀 상한 */
const TOUR_MAP_PIN_LIMIT = 200;
const DEFAULT_REGION = SCENIC_REGION_ORDER[0];
const DEFAULT_CAT1 = TOUR_ATTRACTION_CAT1[0]?.code || 'A01';

function normalizeScenicHubParam(raw) {
  const id = String(raw || '')
    .trim()
    .toLowerCase();
  if (!id) return null;
  return resolveCityAttractionHub(id) ? id : null;
}

function chipCountLabel(count) {
  if (count == null || !Number.isFinite(count)) return null;
  return Number(count).toLocaleString('ko-KR');
}

/** 명시적 0만 숨김 · 로딩(undefined)은 유지 */
function keepChipByCount(count) {
  if (count == null || !Number.isFinite(Number(count))) return true;
  return Number(count) > 0;
}

function chipLabelsEqual(a, b) {
  return String(a || '').trim() === String(b || '').trim();
}

/** 검색 매칭 풀에서 여행지(hub) 칩 집계 */
function hubChipsFromSpots(spots) {
  /** @type {Map<string, { hubId: string, label: string, count: number }>} */
  const byHub = new Map();
  for (const s of spots || []) {
    const id = String(s.hubId || '')
      .trim()
      .toLowerCase();
    if (!id) continue;
    const prev = byHub.get(id);
    if (prev) {
      prev.count += 1;
      continue;
    }
    const hub = resolveCityAttractionHub(id);
    byHub.set(id, {
      hubId: id,
      label: String(hub?.name || s.hubId || id).trim(),
      count: 1,
    });
  }
  return [...byHub.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label, 'ko');
  });
}

/** 내 주변 풀에서 명승 경관 칩 집계 */
function heritageCategoryChipsFromSpots(spots) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const c of HERITAGE_CATEGORY_ORDER) counts[c] = 0;
  for (const s of spots || []) {
    const cat = normalizeHeritageCategory(s.category);
    if (!cat) continue;
    counts[cat] += 1;
  }
  return HERITAGE_CATEGORY_ORDER.filter((c) => counts[c] > 0).map((c) => ({
    code: c,
    label: c,
    count: counts[c],
  }));
}

/**
 * 내 주변 Tour 풀 → 종목 칩 건수 (현 cat1/cat2 기준 중·소분류).
 * @param {object[]} spots
 * @param {string | null} cat1
 * @param {string | null} cat2
 */
function countTourCatsFromNearSpots(spots, cat1, cat2) {
  /** @type {Record<string, number>} */
  const cat1Counts = {};
  /** @type {Record<string, number>} */
  const cat2Counts = {};
  /** @type {Record<string, number>} */
  const cat3Counts = {};
  for (const c of TOUR_ATTRACTION_CAT1) cat1Counts[c.code] = 0;
  for (const c of listTourAttractionCat2(cat1)) cat2Counts[c.code] = 0;
  for (const c of listTourAttractionCat3(cat1, cat2)) cat3Counts[c.code] = 0;
  for (const s of spots || []) {
    const c1 = String(s.cat1 || '').trim();
    if (c1 && cat1Counts[c1] != null) cat1Counts[c1] += 1;
    if (!cat1 || c1 !== cat1) continue;
    const c2 = String(s.cat2 || '').trim();
    if (c2 && cat2Counts[c2] != null) cat2Counts[c2] += 1;
    if (!cat2 || c2 !== cat2) continue;
    const c3 = String(s.cat3 || '').trim();
    if (c3 && cat3Counts[c3] != null) cat3Counts[c3] += 1;
  }
  return { cat1Counts, cat2Counts, cat3Counts };
}

/**
 * @param {object[]} spots
 * @param {string | null} cat1
 * @param {string | null} cat2
 * @param {string | null} cat3
 */
function filterTourSpotsByCats(spots, cat1, cat2, cat3) {
  return (spots || []).filter((s) => {
    if (cat1 && String(s.cat1 || '').trim() !== cat1) return false;
    if (cat2 && String(s.cat2 || '').trim() !== cat2) return false;
    if (cat3 && String(s.cat3 || '').trim() !== cat3) return false;
    return true;
  });
}

/** TourAPI 권역 건수에서 최다 권역 (명소·명승 0건일 때 · 「화천」「성주」등) */
function pickRegionFromTourCounts(regionCounts, fallback) {
  return pickBestRegionByCounts(
    SCENIC_REGION_ORDER,
    regionCounts,
    resolveRegion(fallback),
  );
}

function FilterChipLabel({ label, count, locale, chipMeta, active = false }) {
  const n = chipCountLabel(count);
  const display =
    locale && chipMeta
      ? displayChipLabel(locale, label, chipMeta)
      : label;
  return (
    <span className="inline-flex items-center gap-1">
      <span>{display}</span>
      {n != null ? (
        <span className={koreaFilterChipCountClass(active, 'tabular-nums')}>
          {n}
        </span>
      ) : null}
    </span>
  );
}

function FilterChipRow({ 'aria-label': ariaLabel, className = '', children }) {
  const { t } = useTranslation();
  const scrollerRef = useRef(null);
  const trackRef = useRef(null);
  const [edge, setEdge] = useState({
    overflow: false,
    left: false,
    right: false,
    thumbWidthPct: 100,
    thumbLeftPct: 0,
  });

  const syncScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const overflow = maxScroll > 2;
    const ratio = scrollWidth > 0 ? clientWidth / scrollWidth : 1;
    const thumbWidthPct = overflow
      ? Math.max(18, Math.min(100, ratio * 100))
      : 100;
    const thumbLeftPct = overflow
      ? (scrollLeft / maxScroll) * (100 - thumbWidthPct)
      : 0;
    setEdge({
      overflow,
      left: overflow && scrollLeft > 2,
      right: overflow && scrollLeft < maxScroll - 2,
      thumbWidthPct,
      thumbLeftPct,
    });
  }, []);

  useLayoutEffect(() => {
    const alignSelectedChip = () => {
      const root = scrollerRef.current;
      if (!root) return;
      const active = root.querySelector('[aria-pressed="true"]');
      if (!(active instanceof HTMLElement)) return;
      const rowRect = root.getBoundingClientRect();
      const chipRect = active.getBoundingClientRect();
      if (rowRect.width < 2 || chipRect.width < 2) return;
      const pad = 12;
      const fullyVisible =
        chipRect.left >= rowRect.left + pad - 1 &&
        chipRect.right <= rowRect.right - pad + 1;
      if (fullyVisible) return;
      const next =
        root.scrollLeft +
        (chipRect.left - rowRect.left) -
        Math.max(0, (rowRect.width - chipRect.width) / 2);
      const max = Math.max(0, root.scrollWidth - root.clientWidth);
      root.scrollLeft = Math.max(0, Math.min(max, next));
    };
    alignSelectedChip();
    syncScrollEdges();
    const frame = requestAnimationFrame(() => {
      alignSelectedChip();
      syncScrollEdges();
    });
    return () => cancelAnimationFrame(frame);
  }, [syncScrollEdges, children]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    syncScrollEdges();
    el.addEventListener('scroll', syncScrollEdges, { passive: true });
    const ro = new ResizeObserver(() => syncScrollEdges());
    ro.observe(el);
    const track = trackRef.current;
    if (track) ro.observe(track);
    const mo = new MutationObserver(() => syncScrollEdges());
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', syncScrollEdges);
    return () => {
      el.removeEventListener('scroll', syncScrollEdges);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', syncScrollEdges);
    };
  }, [syncScrollEdges, children]);

  return (
    <div
      className={
        className ? `relative min-w-0 ${className}` : 'relative min-w-0'
      }
    >
      <div className="relative min-w-0">
        <HorizontalDragScrollRow
          ref={scrollerRef}
          role="group"
          aria-label={ariaLabel}
          className="korea-scenic-chip-row min-w-0 overflow-x-auto overscroll-x-contain touch-pan-x"
        >
          <div
            ref={trackRef}
            className="flex w-max min-w-full flex-nowrap items-center gap-1.5 [&>button]:shrink-0"
          >
            {children}
          </div>
        </HorizontalDragScrollRow>
        {edge.left ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-[1] w-8 bg-gradient-to-r from-stone-100 via-stone-100/90 to-transparent"
          />
        ) : null}
        {edge.right ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-[1] w-8 bg-gradient-to-l from-stone-100 via-stone-100/90 to-transparent"
          />
        ) : null}
      </div>
      {edge.overflow ? (
        <div
          className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-amber-100 ring-1 ring-amber-300/50"
          aria-hidden="true"
          title={t('korea.common.chipScrollHint')}
        >
          <div
            className="h-full rounded-full bg-amber-500 shadow-sm"
            style={{
              width: `${edge.thumbWidthPct}%`,
              marginLeft: `${edge.thumbLeftPct}%`,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function kmByIdFromRanked(ranked) {
  /** @type {Map<string, number>} */
  const map = new Map();
  for (const row of ranked || []) {
    const id = row?.item?.id;
    if (id == null || !Number.isFinite(row.km)) continue;
    map.set(String(id), row.km);
  }
  return map;
}

function mergeContentIdImageMap(prev, entries) {
  let changed = false;
  const next = new Map(prev);
  for (const [id, url] of entries) {
    const key = String(id || '').trim();
    const image = String(url || '').trim();
    if (!key || !image || next.get(key) === image) continue;
    next.set(key, image);
    changed = true;
  }
  return changed ? next : prev;
}

function overlayLocalScenicTourMeta(spot, extra) {
  if (!spot) return spot;
  const overlay = lookupLocalScenicMemberOverlayForSpot(spot);
  const overlayThumb = overlay?.imageUrl;
  if (!extra && !overlayThumb && !overlay?.homepage) return spot;
  const contentId = String(spot.contentId || extra?.contentId || '').trim();
  const firstImage =
    overlayThumb ||
    spot.firstImage ||
    extra?.firstImage ||
    extra?.imageUrl ||
    null;
  return {
    ...spot,
    contentId: /^\d{1,32}$/.test(contentId) ? contentId : spot.contentId,
    cat1: spot.cat1 || extra?.cat1 || null,
    cat2: spot.cat2 || extra?.cat2 || null,
    cat3: spot.cat3 || extra?.cat3 || null,
    firstImage: firstImage || spot.firstImage || null,
    imageUrl: overlayThumb || spot.imageUrl || firstImage || null,
    galleryUrls: overlay?.galleryUrls || spot.galleryUrls || extra?.galleryUrls || null,
    overview: overlay?.overview || spot.overview || extra?.overview || null,
    addr1: overlay?.addr1 || spot.addr1 || extra?.addr1 || null,
    homepage: overlay?.homepage || spot.homepage || extra?.homepage || null,
  };
}

function applyLocalScenicContentIdThumb(spot) {
  if (!spot) return spot;
  const overlay = lookupLocalScenicMemberOverlayForSpot(spot);
  const overlayThumb = overlay?.imageUrl;
  if (overlayThumb || overlay?.homepage) {
    return {
      ...spot,
      firstImage: overlayThumb || spot.firstImage,
      imageUrl: overlayThumb || spot.imageUrl,
      galleryUrls: overlay?.galleryUrls || spot.galleryUrls,
      homepage: overlay?.homepage || spot.homepage,
    };
  }
  const hasThumb = String(spot.firstImage || spot.imageUrl || '').trim();
  if (hasThumb) return spot;
  const contentId = String(spot.contentId || spot.id || '').trim();
  const byContentId = lookupLocalScenicPhotoByContentId(contentId);
  const url = byContentId?.imageUrl;
  if (!url) return spot;
  return {
    ...spot,
    firstImage: url,
    imageUrl: url,
    galleryUrls: byContentId.galleryUrls || spot.galleryUrls,
    homepage: byContentId.homepage || spot.homepage,
  };
}

/** 관광지 목록 — 오버레이·DB 썸네일이 없는 contentId만 live TourAPI 대상. */
function tourListMissingContentIds(spots) {
  return [
    ...new Set(
      (Array.isArray(spots) ? spots : [])
        .filter((spot) => {
          const withOverlay = applyLocalScenicContentIdThumb(spot);
          return !String(withOverlay.firstImage || withOverlay.imageUrl || '').trim();
        })
        .map((spot) => String(spot.contentId || spot.id || '').trim())
        .filter((id) => /^\d{1,32}$/.test(id)),
    ),
  ];
}

function ListLargeToggleButton({ listLarge, onToggle }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={
        listLarge
          ? t('korea.common.listDefaultAria')
          : t('korea.common.listLargeAria')
      }
      title={
        listLarge
          ? t('korea.common.listDefaultTitle')
          : t('korea.common.listLargeTitle')
      }
      aria-pressed={listLarge}
      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        listLarge
          ? 'border-amber-400/90 bg-amber-50 text-amber-950'
          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
      }`}
    >
      {listLarge ? (
        <Minimize2 size={13} aria-hidden="true" />
      ) : (
        <Maximize2 size={13} aria-hidden="true" />
      )}
      {listLarge ? t('korea.common.listDefault') : t('korea.common.listLarge')}
    </button>
  );
}

function ScenicListViewControls({
  cardGrid,
  onSetLegacyList,
  listLarge,
  onToggleLarge,
}) {
  const { t } = useTranslation();
  if (cardGrid) {
    return (
      <button
        type="button"
        onClick={() => onSetLegacyList(true)}
        data-scenic-grid-list-link=""
        className="h-7 shrink-0 px-1 text-[11px] font-semibold text-stone-600 underline-offset-2 hover:text-amber-900 hover:underline"
      >
        {t('korea.festival.gridListView')}
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => onSetLegacyList(false)}
        data-scenic-grid-card-link=""
        className="h-7 shrink-0 px-1 text-[11px] font-semibold text-stone-600 underline-offset-2 hover:text-amber-900 hover:underline"
      >
        {t('korea.festival.gridCardView')}
      </button>
      <ListLargeToggleButton listLarge={listLarge} onToggle={onToggleLarge} />
    </>
  );
}

function ScenicListRow({
  spot,
  distanceKm,
  onOpen,
  favorited = false,
  onToggleFavorite,
  large = false,
  locale = 'ko',
}) {
  const { t } = useTranslation();
  const distanceLabel = formatDistanceKm(distanceKm);
  const candidates = scenicSpotThumbCandidates(spot);
  const [thumbIndex, setThumbIndex] = useState(0);
  const thumb = candidates[thumbIndex] || '';
  const clickable = typeof onOpen === 'function';
  const Main = clickable ? 'button' : 'div';
  const mainProps = clickable
    ? {
        type: 'button',
        onClick: () => onOpen(spot.id),
      }
    : {};
  return (
    <div
      className={`flex w-full items-stretch rounded-2xl border border-stone-200/90 bg-white shadow-sm transition-colors ${
        clickable ? 'hover:border-amber-300/80 hover:bg-amber-50/40' : ''
      } ${
        large
          ? 'gap-2 p-3.5 sm:px-4 sm:py-3.5'
          : 'gap-1 p-2.5 sm:px-3 sm:py-3'
      }`}
    >
      <Main
        {...mainProps}
        className={`flex min-w-0 flex-1 items-start text-left ${
          large ? 'gap-3.5' : 'gap-3'
        }`}
      >
        {thumb ? (
          <img
            key={thumb}
            src={thumb}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => {
              setThumbIndex((i) => i + 1);
            }}
            className={`shrink-0 rounded-xl object-cover bg-stone-200 ${
              large
                ? 'h-24 w-24 sm:h-28 sm:w-28'
                : 'h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]'
            }`}
          />
        ) : (
          <div
            className={`flex shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-400 ${
              large
                ? 'h-24 w-24 sm:h-28 sm:w-28'
                : 'h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]'
            }`}
            aria-hidden="true"
          >
            <Landmark size={large ? 26 : 20} />
          </div>
        )}
        <span className={`min-w-0 flex-1 py-0.5 ${large ? 'space-y-1' : ''}`}>
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={`font-extrabold tracking-tight text-stone-900 break-keep ${
                large
                  ? 'text-[15px] leading-snug sm:text-base'
                  : 'text-sm'
              }`}
            >
              {spot.name}
            </span>
            <span
              className={`font-semibold text-stone-500 ${
                large ? 'text-xs' : 'text-[11px]'
              }`}
            >
              {formatScenicSpotPlaceLabel(spot, locale)}
            </span>
            {distanceLabel ? (
              <span
                className={`shrink-0 rounded-full bg-stone-100 font-bold tabular-nums text-stone-600 ${
                  large
                    ? 'px-2 py-0.5 text-[11px]'
                    : 'px-1.5 py-0.5 text-[10px]'
                }`}
              >
                {distanceLabel}
              </span>
            ) : null}
          </span>
          <span
            className={`mt-0.5 block leading-relaxed text-stone-600 break-keep line-clamp-2 ${
              large ? 'text-sm' : 'text-xs'
            }`}
          >
            {spot.blurb}
          </span>
        </span>
      </Main>
      {onToggleFavorite ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(spot);
          }}
          aria-label={
            favorited
              ? t('korea.common.favoriteRemove')
              : t('korea.common.favoriteAdd')
          }
          aria-pressed={favorited}
          className={`my-auto flex shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-500 hover:border-amber-300 hover:bg-amber-50 ${
            large ? 'h-10 w-10' : 'h-9 w-9'
          }`}
        >
          <Star
            size={large ? 17 : 15}
            className={
              favorited ? 'fill-amber-400 text-amber-500' : 'text-stone-400'
            }
            aria-hidden="true"
          />
        </button>
      ) : null}
    </div>
  );
}

function toModalSpot(spot, locale = 'ko') {
  if (!spot) return null;
  const placeLabel = formatScenicSpotPlaceLabel(spot, locale);
  return {
    id: spot.id,
    name: spot.name,
    subtitle:
      placeLabel ||
      localizedScenicMajorRegion(locale, spot.areaLabel || spot.region) ||
      spot.areaLabel ||
      spot.region,
    blurb: spot.blurb,
    placeSlug: spot.placeSlug,
    contentId: spot.contentId,
    hubId: spot.hubId,
    region: spot.region,
    locality: spot.locality,
    areaLabel: spot.areaLabel,
    areaCode: spot.areaCode,
    addr1: spot.addr1,
    addr2: spot.addr2,
    nameEn: spot.attractionNameEn || spot.nameEn || null,
    lat: spot.lat,
    lng: spot.lng,
    source: spot.source || null,
    content: spot.content || null,
    overview: spot.overview || null,
    imageUrl: spot.imageUrl || spot.firstImage || null,
    galleryUrls: Array.isArray(spot.galleryUrls) ? spot.galleryUrls : null,
    homepage: spot.homepage || null,
    nameHanja: spot.nameHanja || null,
    designatedAt: spot.designatedAt || null,
    designationNo: spot.designationNo || null,
    quantity: spot.quantity || null,
    heritageType: spot.heritageType || null,
    heritageKind: spot.heritageKind || null,
    category: spot.category || null,
    subCategory: spot.subCategory || null,
    owner: spot.owner || null,
    manager: spot.manager || null,
  };
}

function resolveRegion(raw) {
  const value = String(raw || '').trim();
  if (value && SCENIC_REGION_ORDER.includes(value)) return value;
  return DEFAULT_REGION;
}

/** 파드별 권역 — `cregion`/`hregion`/`tregion` · 레거시 `region` 폴백 */
function resolvePodRegion(searchParams, prefix) {
  return resolveRegion(
    searchParams.get(`${prefix}region`) || searchParams.get('region'),
  );
}

/** 파드별 시도 — `carea`/`harea`/`tarea` · 레거시 `area` 폴백 */
function resolvePodArea(searchParams, prefix, region) {
  return normalizeScenicAreaCode(
    region,
    searchParams.get(`${prefix}area`) || searchParams.get('area'),
  );
}

/** 검색 매칭 풀 → 해당 파드 권역 */
function pickRegionFromSpotMatches(matches, fallback) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const r of SCENIC_REGION_ORDER) counts[r] = 0;
  for (const s of matches || []) {
    if (counts[s.region] != null) counts[s.region] += 1;
  }
  // 첫 권역이 아니라 최다 권역 (주남→제주남쪽 오탐으로 제주/수도권이 잡히던 것 방지)
  return pickBestRegionByCounts(
    SCENIC_REGION_ORDER,
    counts,
    resolveRegion(fallback),
  );
}

export default function KoreaThemeScenicPage() {
  const { t, i18n } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const hubId = normalizeScenicHubParam(searchParams.get('hub'));
  const hub = hubId ? resolveCityAttractionHub(hubId) : null;
  const hubName = hub ? localizedHubLabel(locale, hub) || hubId : '';
  const curatedRegion = resolvePodRegion(searchParams, 'c');
  const curatedArea = resolvePodArea(searchParams, 'c', curatedRegion);
  const curatedClusterArea = resolveScenicClusterAreaCode(
    curatedRegion,
    curatedArea,
  );
  const curatedCluster = normalizeScenicClusterId(
    curatedClusterArea,
    searchParams.get('ccluster'),
  );
  const heritageRegion = resolvePodRegion(searchParams, 'h');
  const heritageArea = resolvePodArea(searchParams, 'h', heritageRegion);
  const tourRegion = resolvePodRegion(searchParams, 't');
  const tourArea = resolvePodArea(searchParams, 't', tourRegion);
  const cat1 =
    normalizeTourAttractionCat1(searchParams.get('cat1')) || DEFAULT_CAT1;
  const cat2 = normalizeTourAttractionCat2(cat1, searchParams.get('cat2'));
  const cat3 = normalizeTourAttractionCat3(cat1, cat2, searchParams.get('cat3'));
  const heritageCategory = normalizeHeritageCategory(searchParams.get('hcat'));
  const selectedId = searchParams.get('spot');
  const page = Math.max(Number(searchParams.get('page') || '1') || 1, 1);

  const replaceScenicHomeWithoutSpot = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('spot');
    const qs = next.toString();
    navigate(
      {
        pathname: '/korea/theme/scenic',
        search: qs ? `?${qs}` : '',
      },
      { replace: true },
    );
  }, [navigate, searchParams]);

  useEffect(() => {
    if (!selectedId) return;
    const record = getKoreaScenicSpotRecordById(selectedId);
    if (record && isScenicSpotHidden(record)) {
      replaceScenicHomeWithoutSpot();
    }
  }, [selectedId, replaceScenicHomeWithoutSpot]);

  const [nearOrigin, setNearOrigin] = useState(null);
  const [nearLabel, setNearLabel] = useState('');
  const [nearBusy, setNearBusy] = useState(false);
  const [nearMsg, setNearMsg] = useState('');
  const [nearListLimit, setNearListLimit] = useState(NEAR_LIST_SOFT_MAX);
  const [nearRadiusOverride, setNearRadiusOverride] = useState(
    /** @type {number | null} */ (null),
  );
  /** 파드 지도 전용 내 위치 — 목록「내 주변」과 분리 */
  const [mapNearOrigin, setMapNearOrigin] = useState(
    /** @type {{ lat: number, lng: number } | null} */ (null),
  );
  const [mapTourNearPool, setMapTourNearPool] = useState(
    /** @type {object[]} */ ([]),
  );
  const [mapTourNearStatus, setMapTourNearStatus] = useState('idle');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  /** 확정된 검색어 — 입력창을 비워도 리스트 필터 유지 · 분류 칩으로 결과 분해 */
  const [searchApplied, setSearchApplied] = useState('');
  const [recentSearches, setRecentSearches] = useState(() =>
    loadRecentSearches(SCENIC_RECENT_SEARCH_KEY),
  );
  const [searchSuggestOpen, setSearchSuggestOpen] = useState(false);
  const mobileSearchInputRef = useRef(null);
  const pcSearchRootRef = useRef(null);
  const mobileSearchRootRef = useRef(null);
  const mobileSearchToggleRef = useRef(null);
  const mainScrollRef = useRef(null);

  useLayoutEffect(() => {
    const hash = normalizeGateoSitemapHash(location.hash);
    const scenicHeadingId = 'korea-scenic-curated-heading';
    const targetsCurated =
      hash === scenicHeadingId || hash === GATEO_SITEMAP_ANCHOR.KOREA_SCENIC;
    if (!targetsCurated) return undefined;
    return scheduleGateoSitemapArrival({
      resolveScrollRoot: () => mainScrollRef.current,
      resolveElement: () => {
        const el = document.getElementById(scenicHeadingId);
        return el instanceof HTMLElement ? el : null;
      },
    });
  }, [location.hash]);

  /** 분류칩 클릭 직후 목록 높이 변화로 스크롤이 튀지 않게 칩 위치 고정 */
  const chipScrollPinRef = useRef(null);
  const chipScrollPinGenRef = useRef(0);
  const chipScrollPinClearTimerRef = useRef(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // 확정어만 필터 — draft로 켜면 기본 수도권·시도·hub에 걸려 화엄사 등이 0건으로 보임
  const searchFilter = searchApplied.trim();
  const searchActive = searchFilter.length > 0;
  const [dbSearchFilter, setDbSearchFilter] = useState('');
  useEffect(() => {
    if (!searchActive) {
      setDbSearchFilter('');
      return undefined;
    }
    const t = setTimeout(
      () => setDbSearchFilter(scenicTourSearchQuery(searchFilter)),
      280,
    );
    return () => clearTimeout(t);
  }, [searchActive, searchFilter]);
  const dbSearchActive = dbSearchFilter.length > 0;
  const nearActive = Boolean(nearOrigin && nearLabel) && !searchActive;
  const curatedAreaChipDefs = useMemo(
    () => listScenicRegionAreas(curatedRegion),
    [curatedRegion],
  );
  const heritageAreaChipDefs = useMemo(
    () => listScenicRegionAreas(heritageRegion),
    [heritageRegion],
  );
  const tourAreaChipDefs = useMemo(
    () => listScenicRegionAreas(tourRegion),
    [tourRegion],
  );

  const scheduleChipScrollPinClear = useCallback((gen) => {
    if (chipScrollPinClearTimerRef.current) {
      window.clearTimeout(chipScrollPinClearTimerRef.current);
    }
    chipScrollPinClearTimerRef.current = window.setTimeout(() => {
      if (chipScrollPinRef.current?.gen === gen) {
        chipScrollPinRef.current = null;
      }
      chipScrollPinClearTimerRef.current = 0;
    }, 180);
  }, []);

  const runWithChipScrollPin = useCallback(
    (anchorEl, apply) => {
      const root = mainScrollRef.current;
      if (root && anchorEl instanceof HTMLElement) {
        const pinKey = anchorEl.getAttribute('data-chip-pin');
        if (pinKey) {
          const rootRect = root.getBoundingClientRect();
          const elRect = anchorEl.getBoundingClientRect();
          const gen = chipScrollPinGenRef.current + 1;
          chipScrollPinGenRef.current = gen;
          chipScrollPinRef.current = {
            pinKey,
            viewportOffset: elRect.top - rootRect.top,
            gen,
          };
          scheduleChipScrollPinClear(gen);
        }
      }
      apply();
    },
    [scheduleChipScrollPinClear],
  );

  const curatedSearchPool = useMemo(() => {
    if (!searchActive) return null;
    return filterScenicSpotsByQuery(CURATED_ALL, searchFilter, {
      injectLocalScenic: true,
    });
  }, [searchActive, searchFilter]);

  const heritageSearchPool = useMemo(() => {
    if (!searchActive) return null;
    return filterScenicSpotsByQuery(listKoreaHeritageScenic(), searchFilter);
  }, [searchActive, searchFilter]);

  const curatedNearRanked = useMemo(() => {
    if (!nearOrigin || searchActive) return null;
    return rankNearbyScenicSpots(
      CURATED_ALL,
      nearOrigin.lat,
      nearOrigin.lng,
      NEAR_KM,
    );
  }, [nearOrigin, searchActive]);

  const curatedNearRadiusKm = useMemo(() => {
    if (!curatedNearRanked) return NEAR_KM;
    if (nearRadiusOverride != null) return nearRadiusOverride;
    return pickAdaptiveNearRadiusKm(curatedNearRanked);
  }, [curatedNearRanked, nearRadiusOverride]);

  const curatedNearInRadius = useMemo(() => {
    if (!curatedNearRanked) return null;
    return curatedNearRanked.filter(
      (row) => Number(row.km) <= curatedNearRadiusKm,
    );
  }, [curatedNearRanked, curatedNearRadiusKm]);

  /** hub 칩·메시지용 — 적응 반경 안 전체 */
  const curatedNearPool = useMemo(() => {
    if (!curatedNearInRadius) return null;
    return curatedNearInRadius.map((row) => row.item);
  }, [curatedNearInRadius]);

  const curatedSpots = useMemo(() => {
    if (searchActive && curatedSearchPool) {
      let list = curatedSearchPool;
      if (hubId) {
        list = list.filter(
          (s) => String(s.hubId || '').trim().toLowerCase() === hubId,
        );
      } else {
        list = list.filter((s) => s.region === curatedRegion);
        if (curatedArea) {
          list = list.filter(
            (s) => scenicAreaCodeForHubId(s.hubId) === curatedArea,
          );
        }
        if (curatedCluster) {
          list = list.filter((s) =>
            hubMatchesScenicCluster(
              s.hubId,
              curatedClusterArea,
              curatedCluster,
            ),
          );
        }
      }
      return sortScenicSpotsByPlaceCluster(list);
    }
    if (curatedNearInRadius) {
      let rows = curatedNearInRadius;
      if (hubId) {
        rows = rows.filter(
          (row) =>
            String(row.item?.hubId || '').trim().toLowerCase() === hubId,
        );
        return rows.map((row) => row.item);
      }
      return rows.slice(0, nearListLimit).map((row) => row.item);
    }
    if (hubId) {
      return sortScenicSpotsByPlaceCluster(
        CURATED_ALL.filter(
          (s) => String(s.hubId || '').trim().toLowerCase() === hubId,
        ),
      );
    }
    const inRegion = listKoreaScenicSpots(curatedRegion);
    let filtered = curatedArea
      ? inRegion.filter((s) => scenicAreaCodeForHubId(s.hubId) === curatedArea)
      : inRegion;
    if (curatedCluster) {
      filtered = filtered.filter((s) =>
        hubMatchesScenicCluster(s.hubId, curatedClusterArea, curatedCluster),
      );
    }
    return sortScenicSpotsByPlaceCluster(filtered);
  }, [
    searchActive,
    curatedSearchPool,
    curatedNearInRadius,
    curatedRegion,
    curatedArea,
    curatedCluster,
    curatedClusterArea,
    hubId,
    nearListLimit,
  ]);

  const curatedKmById = useMemo(
    () => kmByIdFromRanked(curatedNearRanked),
    [curatedNearRanked],
  );

  const [curatedImageByContentId, setCuratedImageByContentId] = useState(
    () => new Map(),
  );
  const [localScenicTourBySpotId, setLocalScenicTourBySpotId] = useState(
    () => new Map(),
  );

  const curatedSpotsWithThumbs = useMemo(() => {
    const peeked = peekKoreaTourAttractionFirstImagesByIds(
      curatedSpots.map((s) => s.contentId),
    );
    return curatedSpots.map((spot) => {
      const overlay = lookupLocalScenicMemberOverlayForSpot(spot);
      const firstImage = resolveLocalScenicRowFirstImage(
        spot,
        curatedImageByContentId,
        peeked,
      );
      if (!firstImage && !overlay?.imageUrl) return spot;
      const overlayThumb = overlay?.imageUrl;
      return {
        ...spot,
        firstImage: overlayThumb || firstImage,
        imageUrl: overlayThumb || spot.imageUrl || firstImage,
        galleryUrls: overlay?.galleryUrls || spot.galleryUrls,
        homepage: overlay?.homepage || spot.homepage,
      };
    });
  }, [curatedSpots, curatedImageByContentId]);

  const curatedSpotsWithLocalScenic = useMemo(() => {
    const merged = shouldMergeHubLocalScenic({
      hubId,
      searchActive,
      searchPoolCount: curatedSearchPool?.length || 0,
    })
      ? mergeLocalScenicMembersIntoScenicSpots(
          curatedSpotsWithThumbs,
          hubId,
          locale,
        )
      : curatedSpotsWithThumbs;
    return merged.map((spot) =>
      overlayLocalScenicTourMeta(
        spot,
        localScenicTourBySpotId.get(String(spot.id || '')),
      ),
    );
  }, [
    curatedSpotsWithThumbs,
    hubId,
    locale,
    localScenicTourBySpotId,
    searchActive,
    curatedSearchPool,
  ]);

  const curatedSpotsWithLocalScenicThumbs = useMemo(() => {
    const peeked = peekKoreaTourAttractionFirstImagesByIds(
      curatedSpotsWithLocalScenic.map((s) => s.contentId),
    );
    return curatedSpotsWithLocalScenic.map((spot) => {
      const seeded = applyLocalScenicContentIdThumb(spot);
      const extra = localScenicTourBySpotId.get(String(spot.id || ''));
      const overlay = lookupLocalScenicMemberOverlayForSpot(seeded);
      const firstImage = resolveLocalScenicRowFirstImage(
        seeded,
        curatedImageByContentId,
        peeked,
        extra,
      );
      if (!firstImage && !overlay?.imageUrl) return seeded;
      const overlayThumb = overlay?.imageUrl;
      return {
        ...seeded,
        firstImage: overlayThumb || firstImage,
        imageUrl: overlayThumb || seeded.imageUrl || firstImage,
        galleryUrls: overlay?.galleryUrls || seeded.galleryUrls,
        homepage: overlay?.homepage || seeded.homepage,
      };
    });
  }, [
    curatedSpotsWithLocalScenic,
    curatedImageByContentId,
    localScenicTourBySpotId,
  ]);

  const heritageNearRanked = useMemo(() => {
    if (!nearOrigin || searchActive) return null;
    return rankNearbyScenicSpots(
      listKoreaHeritageScenic(),
      nearOrigin.lat,
      nearOrigin.lng,
      NEAR_KM,
    );
  }, [nearOrigin, searchActive]);

  const heritageNearRadiusKm = useMemo(() => {
    if (!heritageNearRanked) return NEAR_KM;
    if (nearRadiusOverride != null) return nearRadiusOverride;
    return pickAdaptiveNearRadiusKm(heritageNearRanked);
  }, [heritageNearRanked, nearRadiusOverride]);

  const heritageNearInRadius = useMemo(() => {
    if (!heritageNearRanked) return null;
    return heritageNearRanked.filter(
      (row) => Number(row.km) <= heritageNearRadiusKm,
    );
  }, [heritageNearRanked, heritageNearRadiusKm]);

  const heritageNearPool = useMemo(() => {
    if (!heritageNearInRadius) return null;
    return heritageNearInRadius.map((row) => row.item);
  }, [heritageNearInRadius]);

  const heritageSpots = useMemo(() => {
    if (searchActive && heritageSearchPool) {
      const matchedIds = new Set(heritageSearchPool.map((s) => s.id));
      return sortScenicSpotsByPlaceCluster(
        listKoreaHeritageScenic({
          region: heritageRegion,
          areaCode: heritageArea,
          category: heritageCategory,
        }).filter((s) => matchedIds.has(s.id)),
      );
    }
    if (heritageNearInRadius) {
      let rows = heritageNearInRadius;
      if (heritageCategory) {
        rows = rows.filter(
          (row) =>
            normalizeHeritageCategory(row.item?.category) === heritageCategory,
        );
        return rows.map((row) => row.item);
      }
      return rows.slice(0, nearListLimit).map((row) => row.item);
    }
    return sortScenicSpotsByPlaceCluster(
      listKoreaHeritageScenic({
        region: heritageRegion,
        areaCode: heritageArea,
        category: heritageCategory,
      }),
    );
  }, [
    searchActive,
    heritageSearchPool,
    heritageNearInRadius,
    heritageRegion,
    heritageArea,
    heritageCategory,
    nearListLimit,
  ]);

  const heritageKmById = useMemo(
    () => kmByIdFromRanked(heritageNearRanked),
    [heritageNearRanked],
  );

  const curatedRegionCountsForChips = useMemo(() => {
    if (!searchActive || !curatedSearchPool) return CURATED_REGION_COUNTS;
    /** @type {Record<string, number>} */
    const out = {};
    for (const r of SCENIC_REGION_ORDER) out[r] = 0;
    for (const s of curatedSearchPool) {
      if (out[s.region] != null) out[s.region] += 1;
    }
    return out;
  }, [searchActive, curatedSearchPool]);

  const heritageRegionCountsForChips = useMemo(() => {
    if (!searchActive || !heritageSearchPool) return HERITAGE_REGION_COUNTS;
    /** @type {Record<string, number>} */
    const out = {};
    for (const r of SCENIC_REGION_ORDER) out[r] = 0;
    for (const s of heritageSearchPool) {
      if (out[s.region] != null) out[s.region] += 1;
    }
    return out;
  }, [searchActive, heritageSearchPool]);

  const curatedAreaCounts = useMemo(() => {
    if (searchActive && curatedSearchPool) {
      /** @type {Record<string, number>} */
      const out = {};
      for (const s of curatedSearchPool) {
        if (s.region !== curatedRegion) continue;
        const code = scenicAreaCodeForHubId(s.hubId);
        if (!code) continue;
        out[code] = (out[code] || 0) + 1;
      }
      return out;
    }
    return countKoreaScenicSpotsByTourArea(curatedRegion);
  }, [searchActive, curatedSearchPool, curatedRegion]);

  const curatedClusterChips = useMemo(() => {
    if (nearActive) return [];
    const hasMidRow = curatedAreaChipDefs.filter(
      (chip) => (curatedAreaCounts[chip.code] || 0) > 0,
    ).length > 1;
    if (hasMidRow && !curatedArea) return [];
    if (!areaHasScenicClusters(curatedClusterArea)) return [];
    if (searchActive && curatedSearchPool) {
      let spots = curatedSearchPool.filter((s) => s.region === curatedRegion);
      if (curatedArea) {
        spots = spots.filter(
          (s) => scenicAreaCodeForHubId(s.hubId) === curatedArea,
        );
      }
      return listKoreaScenicClusterChips(curatedRegion, curatedClusterArea)
        .map((chip) => ({
          ...chip,
          count: spots.filter((s) =>
            hubMatchesScenicCluster(s.hubId, curatedClusterArea, chip.id),
          ).length,
        }))
        .filter((chip) => chip.count > 0);
    }
    return listKoreaScenicClusterChips(curatedRegion, curatedClusterArea);
  }, [
    nearActive,
    curatedAreaChipDefs,
    curatedAreaCounts,
    curatedArea,
    curatedClusterArea,
    searchActive,
    curatedSearchPool,
    curatedRegion,
  ]);

  const curatedHubChips = useMemo(() => {
    if (nearActive && curatedNearPool) {
      return hubChipsFromSpots(curatedNearPool);
    }
    if (searchActive && curatedSearchPool) {
      let spots = curatedSearchPool.filter((s) => s.region === curatedRegion);
      if (curatedArea) {
        spots = spots.filter(
          (s) => scenicAreaCodeForHubId(s.hubId) === curatedArea,
        );
      }
      if (curatedCluster) {
        spots = spots.filter((s) =>
          hubMatchesScenicCluster(
            s.hubId,
            curatedClusterArea,
            curatedCluster,
          ),
        );
      }
      return hubChipsFromSpots(spots);
    }
    return listKoreaScenicHubChips(
      curatedRegion,
      curatedArea || curatedClusterArea,
      curatedCluster,
    );
  }, [
    nearActive,
    curatedNearPool,
    searchActive,
    curatedSearchPool,
    curatedRegion,
    curatedArea,
    curatedCluster,
    curatedClusterArea,
  ]);

  const curatedAreaChips = useMemo(() => {
    if (nearActive) return [];
    return curatedAreaChipDefs.filter(
      (chip) => (curatedAreaCounts[chip.code] || 0) > 0,
    );
  }, [nearActive, curatedAreaChipDefs, curatedAreaCounts]);

  const curatedHubChipsVisible = useMemo(() => {
    if (nearActive && curatedNearPool) {
      return hubChipsFromSpots(curatedNearPool).filter(
        (chip) => (chip.count || 0) > 0,
      );
    }
    const hasMidRow = curatedAreaChips.length > 1;
    const hasClusterRow = curatedClusterChips.length > 0;
    // 수도권처럼 시도 중분류가 있으면, 시도 선택 후에만 하위 칩
    if (hasMidRow && !curatedArea) return [];
    // 세권이 있으면 세권 선택 후에만 여행지 소분류
    if (hasClusterRow && !curatedCluster) return [];
    const hubs = hasClusterRow
      ? curatedHubChips
      : hasMidRow
        ? curatedHubChips
        : searchActive && curatedSearchPool
          ? hubChipsFromSpots(
              curatedSearchPool.filter((s) => s.region === curatedRegion),
            )
          : listKoreaScenicHubChips(curatedRegion, null);
    const parentLabel =
      hasMidRow && curatedArea ? labelScenicAreaCode(curatedArea) : null;
    const soleAreaLabel = !hasMidRow
      ? curatedAreaChips[0]?.label || null
      : null;
    return hubs.filter((chip) => {
      if ((chip.count || 0) <= 0) return false;
      if (parentLabel && chipLabelsEqual(chip.label, parentLabel)) return false;
      if (soleAreaLabel && chipLabelsEqual(chip.label, soleAreaLabel)) {
        return false;
      }
      return true;
    });
  }, [
    nearActive,
    curatedNearPool,
    curatedHubChips,
    curatedAreaChips,
    curatedClusterChips,
    curatedArea,
    curatedCluster,
    curatedRegion,
    searchActive,
    curatedSearchPool,
  ]);

  const heritageAreaCounts = useMemo(() => {
    if (nearActive) return {};
    if (searchActive && heritageSearchPool) {
      const matchedIds = new Set(heritageSearchPool.map((s) => s.id));
      /** @type {Record<string, number>} */
      const out = {};
      for (const chip of heritageAreaChipDefs) {
        const n = listKoreaHeritageScenic({
          region: heritageRegion,
          areaCode: chip.code,
        }).filter((s) => matchedIds.has(s.id)).length;
        if (n > 0) out[chip.code] = n;
      }
      return out;
    }
    return countKoreaHeritageScenicByTourArea(heritageRegion);
  }, [
    nearActive,
    searchActive,
    heritageSearchPool,
    heritageRegion,
    heritageAreaChipDefs,
  ]);

  const heritageAreaChips = useMemo(() => {
    if (nearActive) return [];
    return heritageAreaChipDefs.filter(
      (chip) => (heritageAreaCounts[chip.code] || 0) > 0,
    );
  }, [nearActive, heritageAreaChipDefs, heritageAreaCounts]);

  const heritageCategoryChips = useMemo(() => {
    if (nearActive && heritageNearPool) {
      return heritageCategoryChipsFromSpots(heritageNearPool);
    }
    if (searchActive && heritageSearchPool) {
      const matchedIds = new Set(heritageSearchPool.map((s) => s.id));
      return listKoreaHeritageCategoryChips({
        region: heritageRegion,
        areaCode: heritageArea,
      })
        .map((chip) => ({
          ...chip,
          count: listKoreaHeritageScenic({
            region: heritageRegion,
            areaCode: heritageArea,
            category: chip.code,
          }).filter((s) => matchedIds.has(s.id)).length,
        }))
        .filter((chip) => (chip.count || 0) > 0);
    }
    return listKoreaHeritageCategoryChips({
      region: heritageRegion,
      areaCode: heritageArea,
    });
  }, [
    nearActive,
    heritageNearPool,
    searchActive,
    heritageSearchPool,
    heritageRegion,
    heritageArea,
  ]);

  const heritageCategoryChipsVisible = useMemo(() => {
    const midLabels = new Set(
      heritageAreaChips
        .map((chip) => String(chip.label || '').trim())
        .filter(Boolean),
    );
    const activeMidLabel = heritageArea
      ? labelScenicAreaCode(heritageArea)
      : null;
    return heritageCategoryChips.filter((chip) => {
      if ((chip.count || 0) <= 0) return false;
      const label = String(chip.label || '').trim();
      if (activeMidLabel && chipLabelsEqual(label, activeMidLabel)) return false;
      if (midLabels.has(label)) return false;
      return true;
    });
  }, [heritageCategoryChips, heritageAreaChips, heritageArea]);

  const listReturnTo = useMemo(() => {
    const params = new URLSearchParams();
    if (curatedRegion) params.set('cregion', curatedRegion);
    if (curatedArea) params.set('carea', curatedArea);
    if (curatedCluster) params.set('ccluster', curatedCluster);
    if (hubId) params.set('hub', hubId);
    if (heritageRegion) params.set('hregion', heritageRegion);
    if (heritageArea) params.set('harea', heritageArea);
    if (heritageCategory) params.set('hcat', heritageCategory);
    if (tourRegion) params.set('tregion', tourRegion);
    if (tourArea) params.set('tarea', tourArea);
    if (cat1) params.set('cat1', cat1);
    if (cat2) params.set('cat2', cat2);
    if (cat3) params.set('cat3', cat3);
    if (page > 1) params.set('page', String(page));
    const q = params.toString();
    return q ? `${RETURN_TO}?${q}` : RETURN_TO;
  }, [
    curatedRegion,
    curatedArea,
    curatedCluster,
    hubId,
    heritageRegion,
    heritageArea,
    heritageCategory,
    tourRegion,
    tourArea,
    cat1,
    cat2,
    cat3,
    page,
  ]);

  const [dbSpots, setDbSpots] = useState([]);
  const dbSpotsWithThumbs = useMemo(() => {
    const peeked = peekKoreaTourAttractionFirstImagesByIds(
      dbSpots.map((s) => s.contentId || s.id),
    );
    return dbSpots.map((spot) => {
      const withOverlay = applyLocalScenicContentIdThumb(spot);
      if (String(withOverlay.firstImage || withOverlay.imageUrl || '').trim()) {
        return withOverlay;
      }
      const firstImage = resolveLocalScenicRowFirstImage(
        withOverlay,
        curatedImageByContentId,
        peeked,
      );
      if (!firstImage) return withOverlay;
      return {
        ...withOverlay,
        firstImage,
        imageUrl: firstImage,
      };
    });
  }, [dbSpots, curatedImageByContentId]);

  useEffect(() => {
    let cancelled = false;
    const jobs = hubId ? listLocalScenicMemberJobs(hubId) : [];
    const curatedIds = curatedSpots
      .map((s) => String(s.contentId || '').trim())
      .filter((id) => /^\d{1,32}$/.test(id));

    const applyImageEntries = (entries) => {
      if (!entries.length) return;
      setCuratedImageByContentId((prev) => mergeContentIdImageMap(prev, entries));
    };

    (async () => {
      const resolved = new Map();
      const missing = jobs.filter((job) => !job.contentId);
      if (missing.length) {
        const lookups = await Promise.all(
          missing.map(async (job) => {
            const row = await lookupKoreaTourAttractionByTitle({
              title: job.name,
              hubId: job.hubId || hubId,
            });
            return { job, row };
          }),
        );
        if (cancelled) return;
        for (const { job, row } of lookups) {
          const contentId = String(row?.contentId || '').trim();
          if (!/^\d{1,32}$/.test(contentId)) continue;
          resolved.set(job.spotId, {
            contentId,
            firstImage: row.firstImage || row.imageUrl || null,
            cat1: row.cat1 || null,
            cat2: row.cat2 || null,
            cat3: row.cat3 || null,
          });
        }
        if (resolved.size) {
          setLocalScenicTourBySpotId((prev) => {
            const next = new Map(prev);
            for (const [key, value] of resolved) next.set(key, value);
            return next;
          });
        }
      }

      const palgyeongIds = [
        ...jobs.map((job) => job.contentId).filter(Boolean),
        ...[...resolved.values()].map((row) => row.contentId),
      ];
      const uniqueIds = [
        ...new Set([...curatedIds, ...palgyeongIds]),
      ];
      if (!uniqueIds.length) return;

      const peeked = peekKoreaTourAttractionFirstImagesByIds(uniqueIds);
      applyImageEntries([...peeked.entries()]);
      applyImageEntries(
        [...resolved.values()]
          .filter((row) => row.contentId && row.firstImage)
          .map((row) => [row.contentId, row.firstImage]),
      );

      const dbMap = await fetchKoreaTourAttractionFirstImagesByIds(uniqueIds);
      if (cancelled) return;
      applyImageEntries([...dbMap.entries()]);

      const liveTargets = uniqueIds.filter((id) => {
        const key = String(id || '').trim();
        return key && !peeked.get(key) && !dbMap.get(key);
      });
      if (!liveTargets.length) return;
      const liveHits = await Promise.all(
        liveTargets.map(async (id) => {
          const url = await fetchTourApiFirstImage(id);
          return [id, url];
        }),
      );
      if (cancelled) return;
      for (const [id, url] of liveHits) {
        rememberKoreaTourAttractionFirstImage(id, url);
      }
      applyImageEntries(liveHits);
    })();

    return () => {
      cancelled = true;
    };
  }, [curatedSpots, hubId, dbSpots]);

  const [dbCount, setDbCount] = useState(0);
  const [scopeCount, setScopeCount] = useState(0);
  const [dbStatus, setDbStatus] = useState('loading');
  const [dbError, setDbError] = useState(null);
  const [dbKmById, setDbKmById] = useState(() => new Map());
  /** 내 주변 Tour 풀(종목 필터 전) · 칩 집계·목록 공통 */
  const [nearTourPool, setNearTourPool] = useState([]);
  const [nearTourStatus, setNearTourStatus] = useState('idle');
  const [nearTourError, setNearTourError] = useState(null);
  const [selectedSpot, setSelectedSpot] = useState(null);
  const [personalTab, setPersonalTab] = useState(null);
  const [favoriteList, setFavoriteList] = useState(() => loadScenicFavorites());
  const [favoriteIds, setFavoriteIds] = useState(
    () => new Set(loadScenicFavorites().map((r) => String(r.id))),
  );
  /** null | curated | heritage | tour | personal — 파드별 목록↔지도 */
  const [mapPod, setMapPod] = useState(null);
  /** 리스트 행·썸네일 확대 — 카드 보기에서는 숨김 */
  const [listLarge, setListLarge] = useState(false);
  const [legacyList, setLegacyList] = useState(() =>
    readScenicLegacyListFromSession(),
  );
  const cardGrid = !legacyList;
  const setScenicLegacyList = useCallback((legacy) => {
    const next = Boolean(legacy);
    setLegacyList(next);
    writeScenicLegacyListToSession(next);
  }, []);
  const emptyCuratedHub =
    Boolean(hubId) && !searchActive && !nearActive && curatedSpots.length === 0;
  const emptyHubOpenedRef = useRef('');
  const [openPods, setOpenPods] = useState(() => ({
    curated: true,
    heritage: emptyCuratedHub,
    tour: emptyCuratedHub,
  }));

  // 선정 0건 hub(종로 등)는 국가유산·관광지가 접혀 있어 빈 페이지로 보인다
  useEffect(() => {
    if (searchActive || nearActive || !hubId || curatedSpots.length > 0) {
      if (!hubId || curatedSpots.length > 0) emptyHubOpenedRef.current = '';
      return;
    }
    if (emptyHubOpenedRef.current === hubId) return;
    emptyHubOpenedRef.current = hubId;
    setOpenPods((prev) =>
      prev.heritage && prev.tour
        ? prev
        : { ...prev, heritage: true, tour: true },
    );
  }, [hubId, curatedSpots.length, searchActive, nearActive]);

  useEffect(() => {
    if (!openPods.tour || !dbSpots.length) return undefined;
    let cancelled = false;
    const missingIds = tourListMissingContentIds(dbSpots);
    if (!missingIds.length) return undefined;

    const applyImageEntries = (entries) => {
      if (!entries.length) return;
      setCuratedImageByContentId((prev) => mergeContentIdImageMap(prev, entries));
    };

    (async () => {
      const peeked = peekKoreaTourAttractionFirstImagesByIds(missingIds);
      applyImageEntries([...peeked.entries()]);
      const dbMap = await fetchKoreaTourAttractionFirstImagesByIds(missingIds);
      if (cancelled) return;
      applyImageEntries([...dbMap.entries()]);
      const liveTargets = missingIds.filter((id) => {
        const key = String(id || '').trim();
        return key && !peeked.get(key) && !dbMap.get(key);
      });
      if (!liveTargets.length) return;
      const liveHits = await Promise.all(
        liveTargets.map(async (id) => {
          const url = await fetchTourApiFirstImage(id);
          return [id, url];
        }),
      );
      if (cancelled) return;
      for (const [id, url] of liveHits) {
        rememberKoreaTourAttractionFirstImage(id, url);
      }
      applyImageEntries(liveHits);
    })();

    return () => {
      cancelled = true;
    };
  }, [openPods.tour, dbSpots]);
  const [mapSessionKey, setMapSessionKey] = useState(0);
  /** 명소·명승·관광지 지도 드릴다운(목록 URL 기본칩과 분리) */
  const [curatedMapDrill, setCuratedMapDrill] = useState(() => ({
    ...EMPTY_SCENIC_MAP_DRILL,
  }));
  const [heritageMapDrill, setHeritageMapDrill] = useState(() => ({
    ...EMPTY_HERITAGE_MAP_DRILL,
  }));
  const [tourMapDrill, setTourMapDrill] = useState(() => ({
    ...EMPTY_TOUR_MAP_DRILL,
  }));
  const [tourMapCounts, setTourMapCounts] = useState({
    regionCounts: {},
    areaCounts: {},
    cat1Counts: {},
    cat2Counts: {},
    cat3Counts: {},
  });
  const [tourMapCountsReady, setTourMapCountsReady] = useState(false);
  const [tourMapPins, setTourMapPins] = useState([]);
  const [tourMapPinsStatus, setTourMapPinsStatus] = useState('idle');
  /** @type {[object | null, function]} */
  const [mapFocusView, setMapFocusView] = useState(null);
  const mapOpen = mapPod != null;
  const [viewedList, setViewedList] = useState(() => loadScenicViewed());
  const viewedIds = useMemo(
    () => new Set(viewedList.map((row) => String(row.id))),
    [viewedList],
  );
  const [chipCounts, setChipCounts] = useState({
    regionCounts: {},
    areaCounts: {},
    cat1Counts: {},
    cat2Counts: {},
    cat3Counts: {},
  });

  const clearNear = useCallback(() => {
    setNearOrigin(null);
    setNearLabel('');
    setNearMsg('');
    setDbKmById(new Map());
    setNearListLimit(NEAR_LIST_SOFT_MAX);
    setNearRadiusOverride(null);
  }, []);

  const clearMapNear = useCallback(() => {
    setMapNearOrigin(null);
    setMapTourNearPool([]);
    setMapTourNearStatus('idle');
  }, []);

  const clearSearchFilter = useCallback(() => {
    setSearchDraft('');
    setSearchApplied('');
    setSearchOpen(false);
    setSearchSuggestOpen(false);
  }, []);

  const closeSearch = useCallback(() => {
    clearSearchFilter();
    clearNear();
  }, [clearSearchFilter, clearNear]);

  // 인근 여행지→시·군 명승 홈: 검색 모달·검색어 잔존으로 빈 결과 나는 것 방지
  useEffect(() => {
    const st = location.state;
    if (!st || typeof st !== 'object' || !st.clearScenicSearch) return;
    clearSearchFilter();
    const nextState = { ...st };
    delete nextState.clearScenicSearch;
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      },
      {
        replace: true,
        state: Object.keys(nextState).length > 0 ? nextState : null,
      },
    );
  }, [
    location.state,
    location.pathname,
    location.search,
    location.hash,
    clearSearchFilter,
    navigate,
  ]);

  useEffect(() => {
    if (!searchActive || selectedId) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      closeSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchActive, selectedId, closeSearch]);

  useEffect(() => {
    const el = mainScrollRef.current;
    if (!el || selectedId) {
      setShowScrollTop(false);
      return undefined;
    }
    const onScroll = () => setShowScrollTop(el.scrollTop > 180);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [selectedId, searchActive]);

  const restoreChipScrollPin = useCallback(() => {
    const pin = chipScrollPinRef.current;
    if (!pin) return;
    const root = mainScrollRef.current;
    if (!root) return;
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(pin.pinKey)
        : pin.pinKey.replace(/["\\]/g, '\\$&');
    const el = root.querySelector(`[data-chip-pin="${escaped}"]`);
    if (!el) return;
    const rootRect = root.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const desired = Math.max(12, pin.viewportOffset);
    const delta = elRect.top - rootRect.top - desired;
    if (Math.abs(delta) > 1) {
      root.scrollTop += delta;
    }
    // 짧은 목록으로 maxScroll이 부족하면 칩을 뷰 상단 근처로 붙임
    const afterRoot = root.getBoundingClientRect();
    const afterEl = el.getBoundingClientRect();
    const actual = afterEl.top - afterRoot.top;
    if (actual - desired > 12) {
      const fallback = Math.min(desired, 64);
      const delta2 = actual - fallback;
      if (Math.abs(delta2) > 1) {
        root.scrollTop += delta2;
      }
    }
  }, []);

  useLayoutEffect(() => {
    const pin = chipScrollPinRef.current;
    if (!pin) return;
    restoreChipScrollPin();
    scheduleChipScrollPinClear(pin.gen);
  }, [
    restoreChipScrollPin,
    scheduleChipScrollPinClear,
    curatedRegion,
    curatedArea,
    curatedCluster,
    hubId,
    heritageRegion,
    heritageArea,
    heritageCategory,
    tourRegion,
    tourArea,
    cat1,
    cat2,
    cat3,
    nearActive,
    dbStatus,
    dbSpots,
    curatedSpots,
    heritageSpots,
  ]);

  // 인근 여행지→다른 hub 홈 등 URL 필터 전환 시 목록 스크롤 유지 방지
  // 분류칩 클릭은 chipScrollPinRef가 잡히므로 여기서 건너뜀
  useLayoutEffect(() => {
    if (chipScrollPinRef.current) return;
    const root = mainScrollRef.current;
    if (!root) return;
    if (root.scrollTop !== 0) root.scrollTop = 0;
  }, [
    curatedRegion,
    curatedArea,
    curatedCluster,
    hubId,
    heritageRegion,
    heritageArea,
  ]);

  const resetListPage = useCallback(() => {
    if (page <= 1 && !searchParams.get('spot')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    next.delete('spot');
    setSearchParams(next, { replace: true });
  }, [page, searchParams, setSearchParams]);

  const onSearchInputChange = useCallback(
    (e) => {
      const next = e.target.value;
      setSearchDraft(next);
      if (next.trim()) {
        clearNear();
        resetListPage();
      }
    },
    [clearNear, resetListPage],
  );

  const openSearchSuggestions = useCallback(() => {
    setRecentSearches(loadRecentSearches(SCENIC_RECENT_SEARCH_KEY));
    setSearchSuggestOpen(true);
  }, []);

  /** 칩·빈 영역 등 검색 UI 밖 탭 — 최근 목록 + 모바일 검색바 함께 닫기 */
  const dismissSearchUi = useCallback(() => {
    setSearchSuggestOpen(false);
    setSearchOpen(false);
    setSearchDraft('');
    if (typeof document !== 'undefined') {
      const el =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      el?.blur?.();
    }
  }, []);

  useEffect(() => {
    if (!searchOpen && !searchSuggestOpen) return undefined;
    const onPointerDown = (e) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (pcSearchRootRef.current?.contains(target)) return;
      if (mobileSearchRootRef.current?.contains(target)) return;
      if (mobileSearchToggleRef.current?.contains(target)) return;
      dismissSearchUi();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [searchOpen, searchSuggestOpen, dismissSearchUi]);

  const closeSearchSuggestionsSoon = useCallback(() => {
    window.setTimeout(() => setSearchSuggestOpen(false), 120);
  }, []);

  const commitSearch = useCallback((raw) => {
    const q = String(raw ?? searchDraft)
      .trim() || searchApplied.trim();
    setSearchApplied(q);
    setSearchDraft('');
    setSearchOpen(false);
    setSearchSuggestOpen(false);
    if (q) {
      setRecentSearches(pushRecentSearch(SCENIC_RECENT_SEARCH_KEY, q));
      clearNear();
      const curatedMatches = filterScenicSpotsByQuery(CURATED_ALL, q, {
        injectLocalScenic: true,
      });
      const heritageMatches = filterScenicSpotsByQuery(
        listKoreaHeritageScenic(),
        q,
      );
      const nextCurated = pickRegionFromSpotMatches(
        curatedMatches,
        searchParams.get('cregion') || searchParams.get('region'),
      );
      const nextHeritage = pickRegionFromSpotMatches(
        heritageMatches,
        searchParams.get('hregion') || searchParams.get('region'),
      );
      // 관광지도 명소·명승 매칭 권역 우선 (기존 tregion=수도권 유지 시 「화엄사」0건)
      const tourFallback =
        nextCurated ||
        nextHeritage ||
        searchParams.get('tregion') ||
        searchParams.get('region');

      const applyPodRegions = (curatedR, heritageR, tourR) => {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set('cregion', resolveRegion(curatedR));
          next.set('hregion', resolveRegion(heritageR));
          next.set('tregion', resolveRegion(tourR));
          next.delete('carea');
          next.delete('ccluster');
          next.delete('harea');
          next.delete('tarea');
          next.delete('region');
          next.delete('area');
          next.delete('hub');
          next.delete('hcat');
          next.delete('cat2');
          next.delete('cat3');
          next.delete('page');
          next.delete('spot');
          return next;
        }, { replace: true });
      };

      // 명소·명승 0건이면 TourAPI 권역 건수로 관광지 파드만 고름 (화천→강원)
      if (curatedMatches.length === 0 && heritageMatches.length === 0) {
        applyPodRegions(nextCurated, nextHeritage, tourFallback);
        Promise.all(
          SCENIC_REGION_ORDER.map(async (r) => {
            const { count } = await countKoreaTourAttractions({
              region: r,
              searchQuery: scenicTourSearchQuery(q),
            });
            return { r, count: count || 0 };
          }),
        ).then((rows) => {
          const counts = Object.fromEntries(rows.map((row) => [row.r, row.count]));
          const nextTour = pickRegionFromTourCounts(counts, tourFallback);
          if (nextTour !== resolveRegion(tourFallback)) {
            applyPodRegions(nextCurated, nextHeritage, nextTour);
          }
        });
      } else {
        applyPodRegions(nextCurated, nextHeritage, tourFallback);
      }
    } else {
      resetListPage();
    }
    if (typeof document !== 'undefined') {
      const el =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      el?.blur?.();
    }
  }, [
    searchDraft,
    searchApplied,
    clearNear,
    resetListPage,
    searchParams,
    setSearchParams,
  ]);

  const regionChips = useMemo(() => {
    const set = new Set([...CURATED_REGIONS, ...SCENIC_REGION_ORDER]);
    return SCENIC_REGION_ORDER.filter((r) => set.has(r));
  }, []);

  /** 검색 중: 해당 섹션 매칭이 있는 권역만 (0건·타 섹션 혼입 금지) · 내 주변에도 권역 칩(클릭 시 위치 해제) */
  const curatedRegionChipsVisible = useMemo(() => {
    if (!searchActive || nearActive) return regionChips;
    return regionChips.filter(
      (r) => (curatedRegionCountsForChips[r] || 0) > 0,
    );
  }, [nearActive, searchActive, regionChips, curatedRegionCountsForChips]);

  const heritageRegionChipsVisible = useMemo(() => {
    if (!searchActive || nearActive) return regionChips;
    return regionChips.filter(
      (r) => (heritageRegionCountsForChips[r] || 0) > 0,
    );
  }, [nearActive, searchActive, regionChips, heritageRegionCountsForChips]);

  const curatedAreaChipsForRow = useMemo(
    () => (curatedAreaChips.length > 1 ? curatedAreaChips : []),
    [curatedAreaChips],
  );

  const curatedClusterChipsForRow = useMemo(
    () => (curatedClusterChips.length > 1 ? curatedClusterChips : []),
    [curatedClusterChips],
  );

  const curatedHubChipsForRow = useMemo(() => {
    const hubs =
      curatedHubChipsVisible.length > 1 ? curatedHubChipsVisible : [];
    if (nearActive) return hubs.slice(0, NEAR_LIST_SOFT_MAX);
    return hubs;
  }, [curatedHubChipsVisible, nearActive]);

  const heritageAreaChipsForRow = useMemo(
    () => (heritageAreaChips.length > 1 ? heritageAreaChips : []),
    [heritageAreaChips],
  );

  /** 검색·내 주변에서 경관 칩이 1개뿐이면 분해 불가 → 숨김 */
  const heritageCategoryChipsForRow = useMemo(() => {
    if (!searchActive && !nearActive) return heritageCategoryChipsVisible;
    return heritageCategoryChipsVisible.length > 1
      ? heritageCategoryChipsVisible
      : [];
  }, [searchActive, nearActive, heritageCategoryChipsVisible]);

  // 시·군 hub에 선정 명소 0건이면 권역·타 여행지 수량 칩이 빈 안내와 충돌
  const showCuratedFilterChips = nearActive
    ? curatedRegionChipsVisible.length > 0 || curatedHubChipsForRow.length > 0
    : Boolean(hubId) && curatedSpots.length === 0 && !searchActive
      ? false
      : !searchActive ||
        ((curatedSearchPool?.length || 0) > 0 &&
          (curatedRegionChipsVisible.length > 1 ||
            curatedAreaChipsForRow.length > 0 ||
            curatedClusterChipsForRow.length > 0 ||
            curatedHubChipsForRow.length > 0));

  const showHeritageFilterChips = nearActive
    ? heritageRegionChipsVisible.length > 0 ||
      heritageCategoryChipsForRow.length > 0
    : !searchActive ||
      ((heritageSearchPool?.length || 0) > 0 &&
        (heritageRegionChipsVisible.length > 1 ||
          heritageAreaChipsForRow.length > 0 ||
          heritageCategoryChipsForRow.length > 0));

  const cat2Chips = useMemo(() => listTourAttractionCat2(cat1), [cat1]);
  const cat3Chips = useMemo(
    () => listTourAttractionCat3(cat1, cat2),
    [cat1, cat2],
  );

  /** 검색·내 주변은 건수 확정(>0)만 · 로딩(undefined) 칩 나열 금지 */
  const keepTourChipByCount = useCallback(
    (count) => {
      if (searchActive || nearActive) {
        return Number.isFinite(Number(count)) && Number(count) > 0;
      }
      return keepChipByCount(count);
    },
    [searchActive, nearActive],
  );

  const tourCat1ChipsVisible = useMemo(
    () =>
      TOUR_ATTRACTION_CAT1.filter((chip) =>
        keepTourChipByCount(chipCounts.cat1Counts[chip.code]),
      ),
    [chipCounts.cat1Counts, keepTourChipByCount],
  );

  const tourCat2ChipsVisible = useMemo(() => {
    const majorLabel =
      TOUR_ATTRACTION_CAT1.find((c) => c.code === cat1)?.label || '';
    return cat2Chips.filter((chip) => {
      if (!keepTourChipByCount(chipCounts.cat2Counts[chip.code])) return false;
      if (majorLabel && chipLabelsEqual(chip.label, majorLabel)) return false;
      return true;
    });
  }, [cat2Chips, chipCounts.cat2Counts, cat1, keepTourChipByCount]);

  const tourCat3ChipsVisible = useMemo(() => {
    const midLabel = cat2Chips.find((c) => c.code === cat2)?.label || '';
    return cat3Chips.filter((chip) => {
      if (!keepTourChipByCount(chipCounts.cat3Counts[chip.code])) return false;
      if (midLabel && chipLabelsEqual(chip.label, midLabel)) return false;
      return true;
    });
  }, [cat3Chips, chipCounts.cat3Counts, cat2Chips, cat2, keepTourChipByCount]);

  const tourAreaCounts = useMemo(() => {
    if (nearActive) return {};
    return chipCounts.areaCounts || {};
  }, [nearActive, chipCounts.areaCounts]);

  const tourAreaChips = useMemo(() => {
    if (nearActive) return [];
    return tourAreaChipDefs.filter((chip) =>
      keepChipByCount(tourAreaCounts[chip.code]),
    );
  }, [nearActive, tourAreaChipDefs, tourAreaCounts]);

  const tourAreaChipsForRow = useMemo(
    () => (tourAreaChips.length > 1 ? tourAreaChips : []),
    [tourAreaChips],
  );

  const tourRegionChipsVisible = useMemo(() => {
    if (nearActive) return regionChips;
    if (!searchActive) return regionChips;
    return regionChips.filter(
      (r) => (chipCounts.regionCounts?.[r] || 0) > 0,
    );
  }, [nearActive, searchActive, regionChips, chipCounts.regionCounts]);

  const showTourFilterChips = nearActive
    ? tourRegionChipsVisible.length > 0 ||
      tourCat1ChipsVisible.length > 0 ||
      tourCat2ChipsVisible.length > 0 ||
      tourCat3ChipsVisible.length > 0
    : !searchActive ||
      tourRegionChipsVisible.length > 1 ||
      tourAreaChipsForRow.length > 0 ||
      tourCat1ChipsVisible.length > 1 ||
      tourCat2ChipsVisible.length > 1 ||
      tourCat3ChipsVisible.length > 1;

  const catalogHeading = useMemo(
    () => scenicDbCatalogHeading(tourRegion, tourArea, null, t, locale),
    [tourRegion, tourArea, t, locale],
  );

  useEffect(() => {
    if (nearActive) return undefined;
    let cancelled = false;
    fetchScenicFilterChipCounts({
      region: tourRegion,
      areaCode: tourArea,
      cat1,
      cat2,
      cat3,
      localityQuery: null,
      searchQuery: dbSearchActive ? dbSearchFilter : null,
    }).then((res) => {
      if (cancelled) return;
      setChipCounts({
        regionCounts: res.regionCounts || {},
        areaCounts: res.areaCounts || {},
        cat1Counts: res.cat1Counts || {},
        cat2Counts: res.cat2Counts || {},
        cat3Counts: res.cat3Counts || {},
      });
    });
    return () => {
      cancelled = true;
    };
  }, [
    nearActive,
    tourRegion,
    tourArea,
    cat1,
    cat2,
    cat3,
    dbSearchActive,
    dbSearchFilter,
  ]);

  useEffect(() => {
    if (!nearActive) return;
    const counts = countTourCatsFromNearSpots(nearTourPool, cat1, cat2);
    setChipCounts((prev) => ({
      ...prev,
      cat1Counts: counts.cat1Counts,
      cat2Counts: counts.cat2Counts,
      cat3Counts: counts.cat3Counts,
    }));
  }, [nearActive, nearTourPool, cat1, cat2]);

  useEffect(() => {
    let cancelled = false;
    countKoreaTourAttractions(
      dbSearchActive
        ? {
            searchQuery: dbSearchFilter,
            region: tourRegion,
            areaCode: tourArea,
            localityQuery: null,
          }
        : { region: tourRegion, areaCode: tourArea, localityQuery: null },
    ).then((res) => {
      if (cancelled) return;
      setScopeCount(res.count || 0);
    });
    return () => {
      cancelled = true;
    };
  }, [tourRegion, tourArea, dbSearchActive, dbSearchFilter]);

  useEffect(() => {
    const rawLegacyRegion = searchParams.get('region');
    const rawLegacyArea = searchParams.get('area');
    const rawCat1 = searchParams.get('cat1');
    const rawCat2 = searchParams.get('cat2');
    const rawCat3 = searchParams.get('cat3');
    const rawHub = searchParams.get('hub');
    const rawHcat = searchParams.get('hcat');
    const next = new URLSearchParams(searchParams);
    let changed = false;

    const hubArea = hubId ? scenicAreaCodeForHubId(hubId) : null;
    const hubRegion = hubArea
      ? scenicRegionForAreaCode(hubArea) || null
      : null;
    const seedRegion = resolveRegion(rawLegacyRegion || hubRegion);
    const seedArea =
      normalizeScenicAreaCode(
        seedRegion,
        rawLegacyArea || (hubRegion === seedRegion ? hubArea : null),
      ) || null;

    for (const prefix of /** @type {const} */ (['c', 'h', 't'])) {
      const rKey = `${prefix}region`;
      const aKey = `${prefix}area`;
      const rawR = searchParams.get(rKey);
      if (!rawR || rawR === '전체' || !SCENIC_REGION_ORDER.includes(rawR)) {
        if (!rawR) {
          next.set(rKey, seedRegion);
          changed = true;
        } else {
          next.set(rKey, DEFAULT_REGION);
          changed = true;
        }
      }
      const podRegion = resolveRegion(next.get(rKey));
      const rawA = searchParams.get(aKey) || (!rawR ? rawLegacyArea : null);
      if (rawA && !normalizeScenicAreaCode(podRegion, rawA)) {
        if (searchParams.get(aKey)) {
          next.delete(aKey);
          changed = true;
        }
      } else if (
        !searchParams.get(aKey) &&
        seedArea &&
        !rawR &&
        normalizeScenicAreaCode(podRegion, seedArea)
      ) {
        next.set(aKey, seedArea);
        changed = true;
      }
    }

    // 파드 키가 채워지면 레거시 region/area 제거 — 칩 재결합 방지
    if (
      next.get('cregion') &&
      next.get('hregion') &&
      next.get('tregion') &&
      (next.has('region') || next.has('area'))
    ) {
      next.delete('region');
      next.delete('area');
      changed = true;
    }

    if (rawHub && !normalizeScenicHubParam(rawHub)) {
      next.delete('hub');
      changed = true;
    }
    if (rawHcat && !normalizeHeritageCategory(rawHcat)) {
      next.delete('hcat');
      changed = true;
    }
    if (
      heritageCategory &&
      !heritageCategoryChips.some((c) => c.code === heritageCategory)
    ) {
      next.delete('hcat');
      changed = true;
    }
    if (!normalizeTourAttractionCat1(rawCat1)) {
      next.set('cat1', cat1);
      changed = true;
    }
    if (rawCat2 && !normalizeTourAttractionCat2(cat1, rawCat2)) {
      next.delete('cat2');
      next.delete('cat3');
      changed = true;
    }
    if (rawCat3 && !normalizeTourAttractionCat3(cat1, cat2, rawCat3)) {
      next.delete('cat3');
      changed = true;
    }

    // 기본 중·소분류 — 권역 전체(긴 목록) 대신 첫 시도·필요 시 ~10건 소분류
    if (!nearActive && !searchActive) {
      const cRegion = resolveRegion(next.get('cregion'));
      const hRegion = resolveRegion(next.get('hregion'));
      const tRegion = resolveRegion(next.get('tregion'));
      const curatedAreaCounts = countKoreaScenicSpotsByTourArea(cRegion);
      const heritageAreaCounts = countKoreaHeritageScenicByTourArea(hRegion);
      const curatedDef = resolveDefaultCuratedChips(cRegion);
      const heritageDef = resolveDefaultHeritageChips(hRegion);

      if (!next.get('carea') && curatedDef.areaCode) {
        next.set('carea', curatedDef.areaCode);
        changed = true;
      }
      const cAreaNow =
        normalizeScenicAreaCode(cRegion, next.get('carea')) || null;
      const cClusterAreaNow = resolveScenicClusterAreaCode(cRegion, cAreaNow);
      const hubClusterFromHub = hubId
        ? scenicClusterIdForHubId(hubId)
        : null;
      if (
        !next.get('ccluster') &&
        (curatedDef.clusterId || hubClusterFromHub)
      ) {
        const seedCluster =
          normalizeScenicClusterId(
            cClusterAreaNow,
            curatedDef.clusterId || hubClusterFromHub,
          ) || null;
        if (seedCluster) {
          next.set('ccluster', seedCluster);
          changed = true;
        }
      }
      if (
        next.get('ccluster') &&
        !normalizeScenicClusterId(cClusterAreaNow, next.get('ccluster'))
      ) {
        next.delete('ccluster');
        changed = true;
      }
      const cClusterNow =
        normalizeScenicClusterId(cClusterAreaNow, next.get('ccluster')) ||
        null;
      if (!next.get('hub')) {
        const hubDef = pickDefaultCuratedHubId(
          cRegion,
          cAreaNow,
          cClusterNow,
          curatedAreaCounts,
          CURATED_REGION_COUNTS,
        );
        if (hubDef && normalizeScenicHubParam(hubDef)) {
          next.set('hub', hubDef);
          changed = true;
        }
      }
      if (!next.get('harea') && heritageDef.areaCode) {
        next.set('harea', heritageDef.areaCode);
        changed = true;
      }
      const hAreaNow =
        normalizeScenicAreaCode(hRegion, next.get('harea')) || null;
      if (!next.get('hcat')) {
        const listCount = listCountForRegionArea(
          hRegion,
          hAreaNow,
          heritageAreaCounts,
          HERITAGE_REGION_COUNTS,
        );
        const catDef = pickDefaultHeritageCategory(
          hRegion,
          hAreaNow,
          listCount,
        );
        if (catDef && normalizeHeritageCategory(catDef)) {
          next.set('hcat', catDef);
          changed = true;
        }
      }
      if (!next.get('tarea')) {
        // Tour 시도 건수는 비동기 — 동기 SSOT 순서로 첫 중분류(서울 등) 시드
        const tourAreaDef =
          resolveDefaultTourAreaCode(
            tRegion,
            Object.fromEntries(
              listScenicRegionAreas(tRegion).map((a) => [a.code, 1]),
            ),
          ) || null;
        if (tourAreaDef) {
          next.set('tarea', tourAreaDef);
          changed = true;
        }
      }
    }

    if (changed) {
      setSearchParams(next, { replace: true });
    }
  }, [
    searchParams,
    setSearchParams,
    hubId,
    cat1,
    cat2,
    heritageCategory,
    heritageCategoryChips,
    nearActive,
    searchActive,
  ]);

  useEffect(() => {
    if (!selectedId) {
      reconcileThemeNavBack(listReturnTo);
      return;
    }
    const q = listReturnTo.includes('?')
      ? listReturnTo.slice(listReturnTo.indexOf('?') + 1)
      : '';
    const params = new URLSearchParams(q);
    params.set('spot', selectedId);
    reconcileThemeNavBack(`${RETURN_TO}?${params.toString()}`);
  }, [listReturnTo, selectedId]);

  useEffect(() => {
    if (!nearActive || !nearOrigin) {
      setNearTourPool([]);
      setNearTourStatus('idle');
      setNearTourError(null);
      return undefined;
    }
    let cancelled = false;
    setNearTourStatus('loading');
    setNearTourError(null);
    fetchKoreaTourAttractionsNear({
      lat: nearOrigin.lat,
      lng: nearOrigin.lng,
      radiusKm: NEAR_KM,
      limit: NEAR_DB_POOL_LIMIT,
    }).then((res) => {
      if (cancelled) return;
      const ranked = rankNearbyScenicSpots(
        res.spots || [],
        nearOrigin.lat,
        nearOrigin.lng,
        NEAR_KM,
      );
      setNearTourPool(ranked.map((row) => row.item));
      setDbKmById(kmByIdFromRanked(ranked));
      if (res.error) {
        setNearTourStatus('error');
        setNearTourError(res.error);
      } else {
        setNearTourStatus('ok');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [nearActive, nearOrigin]);

  useEffect(() => {
    if (!nearActive || !nearOrigin) return;
    if (nearTourStatus === 'loading' || nearTourStatus === 'idle') {
      setDbStatus('loading');
      setDbError(null);
      setDbSpots([]);
      setDbCount(0);
      return;
    }
    if (nearTourStatus === 'error') {
      setDbStatus('error');
      setDbError(nearTourError);
      setDbSpots([]);
      setDbCount(0);
      return;
    }
    const catFiltered = filterTourSpotsByCats(
      nearTourPool,
      cat1,
      cat2,
      cat3,
    );
    const ranked = rankNearbyScenicSpots(
      catFiltered,
      nearOrigin.lat,
      nearOrigin.lng,
      NEAR_KM,
    );
    const radiusKm =
      nearRadiusOverride != null
        ? nearRadiusOverride
        : pickAdaptiveNearRadiusKm(ranked);
    const limited = limitNearbyRanked(ranked, {
      radiusKm,
      limit: Math.min(nearListLimit, NEAR_DB_LIST_HARD_MAX),
    });
    const spots = limited.map((row) => row.item);
    setDbSpots(spots);
    setDbCount(spots.length);
    setDbError(null);
    setDbStatus(spots.length === 0 ? 'empty' : 'ok');
  }, [
    nearActive,
    nearOrigin,
    nearTourPool,
    nearTourStatus,
    nearTourError,
    nearRadiusOverride,
    nearListLimit,
    cat1,
    cat2,
    cat3,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (nearActive) return undefined;
    if (searchActive && !dbSearchActive) {
      setDbStatus('loading');
      setDbError(null);
      return undefined;
    }
    setDbStatus('loading');
    setDbError(null);

    const fetchLimit = PAGE_SIZE;
    const fetchOffset = (page - 1) * PAGE_SIZE;
    const fetchOpts = dbSearchActive
      ? {
          searchQuery: dbSearchFilter,
          region: tourRegion,
          areaCode: tourArea,
          cat1,
          cat2,
          cat3,
          localityQuery: null,
          limit: fetchLimit,
          offset: fetchOffset,
        }
      : {
          region: tourRegion,
          areaCode: tourArea,
          cat1,
          cat2,
          cat3,
          localityQuery: null,
          limit: fetchLimit,
          offset: fetchOffset,
        };
    fetchKoreaTourAttractions(fetchOpts).then((res) => {
      if (cancelled) return;
      setDbKmById(new Map());
      setDbSpots(res.spots || []);
      setDbCount(res.count || 0);
      if (res.error) {
        setDbStatus('error');
        setDbError(res.error);
      } else if ((res.spots || []).length === 0 && (res.count || 0) === 0) {
        setDbStatus('empty');
      } else {
        setDbStatus('ok');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    tourRegion,
    tourArea,
    cat1,
    cat2,
    cat3,
    page,
    nearActive,
    searchActive,
    dbSearchActive,
    dbSearchFilter,
  ]);

  const listNearRadiusKm = useMemo(() => {
    if (nearRadiusOverride != null) return nearRadiusOverride;
    if (curatedNearRanked?.length) {
      return pickAdaptiveNearRadiusKm(curatedNearRanked);
    }
    if (heritageNearRanked?.length) {
      return pickAdaptiveNearRadiusKm(heritageNearRanked);
    }
    return NEAR_KM;
  }, [nearRadiusOverride, curatedNearRanked, heritageNearRanked]);

  const curatedNearHiddenCount = useMemo(() => {
    if (!curatedNearInRadius || hubId) return 0;
    return Math.max(0, curatedNearInRadius.length - nearListLimit);
  }, [curatedNearInRadius, hubId, nearListLimit]);

  const heritageNearHiddenCount = useMemo(() => {
    if (!heritageNearInRadius || heritageCategory) return 0;
    return Math.max(0, heritageNearInRadius.length - nearListLimit);
  }, [heritageNearInRadius, heritageCategory, nearListLimit]);

  const nearCanWidenRadius = useMemo(() => {
    const next = nextNearRadiusStepKm(listNearRadiusKm);
    if (next == null) return false;
    const pool = curatedNearRanked || heritageNearRanked;
    if (!pool?.length) return false;
    return pool.some((row) => Number(row.km) > listNearRadiusKm && Number(row.km) <= next);
  }, [listNearRadiusKm, curatedNearRanked, heritageNearRanked]);

  useEffect(() => {
    if (!nearActive) return;
    const curatedN = curatedNearPool?.length ?? 0;
    const heritageN = heritageNearPool?.length ?? 0;
    const dbN =
      nearTourStatus === 'loading' || nearTourStatus === 'idle'
        ? null
        : nearTourPool.length;
    const known = curatedN + heritageN + (dbN ?? 0);
    if (dbN == null) {
      setNearMsg(
        t('korea.theme.scenicNearSummaryLoading', {
          label: nearLabel,
          km: listNearRadiusKm,
          curated: curatedN,
          heritage: heritageN,
        }),
      );
      return;
    }
    setNearMsg(
      known > 0
        ? t('korea.theme.scenicNearSummary', {
            label: nearLabel,
            km: listNearRadiusKm,
            curated: curatedN,
            heritage: heritageN,
            tour: dbN,
          })
        : t('korea.theme.scenicNearEmpty', { km: NEAR_KM }),
    );
  }, [
    nearActive,
    nearLabel,
    listNearRadiusKm,
    curatedNearPool,
    heritageNearPool,
    nearTourPool.length,
    nearTourStatus,
    t,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedId) {
      setSelectedSpot(null);
      return undefined;
    }
    const curated = CURATED_ALL.find((s) => s.id === selectedId);
    if (curated) {
      const seeded = applyLocalScenicContentIdThumb(curated);
      const overlay = lookupLocalScenicMemberOverlayForSpot(seeded);
      const overlayThumb = overlay?.imageUrl;
      const firstImage = resolveLocalScenicRowFirstImage(
        seeded,
        curatedImageByContentId,
      );
      setSelectedSpot(
        firstImage || overlayThumb
          ? {
              ...seeded,
              firstImage: overlayThumb || firstImage,
              imageUrl: overlayThumb || seeded.imageUrl || firstImage,
              galleryUrls: overlay?.galleryUrls || seeded.galleryUrls,
              overview: overlay?.overview || seeded.overview,
              addr1: overlay?.addr1 || seeded.addr1,
              homepage: overlay?.homepage || seeded.homepage,
            }
          : seeded,
      );
      return undefined;
    }
    const heritage = getKoreaHeritageScenicById(selectedId);
    if (heritage) {
      setSelectedSpot(heritage);
      return undefined;
    }
    const fromPage = dbSpotsWithThumbs.find((s) => s.id === selectedId);
    if (fromPage) {
      setSelectedSpot(
        fromPage.firstImage && !fromPage.imageUrl
          ? { ...fromPage, imageUrl: fromPage.firstImage }
          : fromPage,
      );
      return undefined;
    }
    const localScenic = overlayLocalScenicTourMeta(
      resolveLocalScenicListSpotById(selectedId, locale),
      localScenicTourBySpotId.get(String(selectedId)),
    );
    if (localScenic) {
      const contentId = String(localScenic.contentId || '').trim();
      const overlayThumb = lookupLocalScenicMemberOverlayForSpot(localScenic)?.imageUrl;
      const firstImage = resolveLocalScenicRowFirstImage(
        localScenic,
        curatedImageByContentId,
      );
      const base = firstImage
        ? {
            ...localScenic,
            firstImage,
            imageUrl: overlayThumb || localScenic.imageUrl || firstImage,
          }
        : localScenic;
      setSelectedSpot(base);
      if (!/^\d{1,32}$/.test(contentId)) return undefined;
      if (hasLocalScenicCuratedGalleryOverlay(localScenic)) return undefined;
      fetchKoreaTourAttractionById(contentId).then((spot) => {
        if (cancelled || !spot) return;
        const tourImage = overlayThumb || spot.firstImage || spot.imageUrl || null;
        setSelectedSpot({
          ...base,
          firstImage: overlayThumb || tourImage || base.firstImage || null,
          imageUrl: overlayThumb || tourImage || base.imageUrl || null,
          contentId: base.contentId || spot.contentId,
          cat1: base.cat1 || spot.cat1 || null,
          cat2: base.cat2 || spot.cat2 || null,
          cat3: base.cat3 || spot.cat3 || null,
        });
      });
      return undefined;
    }
    const savedRef =
      favoriteList.find((s) => String(s.id) === String(selectedId)) ||
      viewedList.find((s) => String(s.id) === String(selectedId)) ||
      null;
    if (savedRef) setSelectedSpot(savedRef);
    fetchKoreaTourAttractionById(selectedId).then((spot) => {
      if (cancelled) return;
      if (!spot) {
        if (!savedRef) setSelectedSpot(null);
        return;
      }
      setSelectedSpot(
        applyLocalScenicContentIdThumb(
          spot.firstImage && !spot.imageUrl
            ? { ...spot, imageUrl: spot.firstImage }
            : spot,
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [
    selectedId,
    dbSpotsWithThumbs,
    curatedImageByContentId,
    localScenicTourBySpotId,
    favoriteList,
    viewedList,
    locale,
  ]);

  useEffect(() => {
    if (!selectedId) return;
    const id = String(selectedId).trim();
    const hiddenRecord = getKoreaScenicSpotRecordById(id);
    if (hiddenRecord && isScenicSpotHidden(hiddenRecord)) return;
    if (selectedSpot) return;

    const timer = window.setTimeout(() => {
      if (CURATED_ALL.some((s) => String(s.id) === id)) return;
      if (getKoreaHeritageScenicById(id)) return;
      if (resolveLocalScenicListSpotById(id, locale)) return;
      if (dbSpotsWithThumbs.some((s) => String(s.id) === id)) return;
      if (/^\d{1,32}$/.test(id)) return;
      replaceScenicHomeWithoutSpot();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    selectedId,
    selectedSpot,
    locale,
    replaceScenicHomeWithoutSpot,
    dbSpotsWithThumbs,
  ]);

  const setCuratedRegion = useCallback(
    (r) => {
      clearNear();
      const region = resolveRegion(r);
      const next = new URLSearchParams(searchParams);
      next.set('cregion', region);
      // 검색 중에는 권역만 전환 — 기본 시도·hub 시드하면 화엄사 등이 0건으로 가려짐
      if (searchActive) {
        next.delete('carea');
        next.delete('ccluster');
        next.delete('hub');
      } else {
        const def = resolveDefaultCuratedChips(region);
        if (def.areaCode) next.set('carea', def.areaCode);
        else next.delete('carea');
        if (def.clusterId) next.set('ccluster', def.clusterId);
        else next.delete('ccluster');
        if (def.hubId) next.set('hub', def.hubId);
        else next.delete('hub');
      }
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, clearNear, searchActive],
  );

  const setCuratedArea = useCallback(
    (code) => {
      clearNear();
      const normalized = normalizeScenicAreaCode(curatedRegion, code);
      if (!normalized || normalized === curatedArea) return;
      const areaCounts = countKoreaScenicSpotsByTourArea(curatedRegion);
      const clusterDef = pickDefaultClusterId(curatedRegion, normalized);
      const hubDef = pickDefaultCuratedHubId(
        curatedRegion,
        normalized,
        clusterDef,
        areaCounts,
        CURATED_REGION_COUNTS,
      );
      const next = new URLSearchParams(searchParams);
      next.set('carea', normalized);
      if (clusterDef) next.set('ccluster', clusterDef);
      else next.delete('ccluster');
      if (hubDef) next.set('hub', hubDef);
      else next.delete('hub');
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, curatedRegion, curatedArea, clearNear],
  );

  const setCuratedCluster = useCallback(
    (id) => {
      clearNear();
      const normalized = normalizeScenicClusterId(curatedClusterArea, id);
      if (!normalized || normalized === curatedCluster) return;
      const areaCounts = countKoreaScenicSpotsByTourArea(curatedRegion);
      const hubDef = pickDefaultCuratedHubId(
        curatedRegion,
        curatedArea,
        normalized,
        areaCounts,
        CURATED_REGION_COUNTS,
      );
      const next = new URLSearchParams(searchParams);
      next.set('ccluster', normalized);
      if (hubDef) next.set('hub', hubDef);
      else next.delete('hub');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [
      searchParams,
      setSearchParams,
      curatedRegion,
      curatedArea,
      curatedCluster,
      curatedClusterArea,
      clearNear,
    ],
  );

  const setHeritageRegion = useCallback(
    (r) => {
      clearNear();
      const region = resolveRegion(r);
      const next = new URLSearchParams(searchParams);
      next.set('hregion', region);
      // 검색 중에는 권역만 — 기본 시도(광주 등) 시드 시 구례 화엄사 등이 탈락
      if (searchActive) {
        next.delete('harea');
        next.delete('hcat');
      } else {
        const def = resolveDefaultHeritageChips(region);
        if (def.areaCode) next.set('harea', def.areaCode);
        else next.delete('harea');
        if (def.category) next.set('hcat', def.category);
        else next.delete('hcat');
      }
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, clearNear, searchActive],
  );

  const setHeritageArea = useCallback(
    (code) => {
      clearNear();
      const normalized = normalizeScenicAreaCode(heritageRegion, code);
      if (!normalized || normalized === heritageArea) return;
      const areaCounts = countKoreaHeritageScenicByTourArea(heritageRegion);
      const listCount = listCountForRegionArea(
        heritageRegion,
        normalized,
        areaCounts,
        HERITAGE_REGION_COUNTS,
      );
      const catDef = pickDefaultHeritageCategory(
        heritageRegion,
        normalized,
        listCount,
      );
      const next = new URLSearchParams(searchParams);
      next.set('harea', normalized);
      if (catDef) next.set('hcat', catDef);
      else next.delete('hcat');
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, heritageRegion, heritageArea, clearNear],
  );

  const setTourRegion = useCallback(
    (r) => {
      clearNear();
      const region = resolveRegion(r);
      const next = new URLSearchParams(searchParams);
      next.set('tregion', region);
      if (searchActive) {
        next.delete('tarea');
      } else {
        const tourAreaDef = resolveDefaultTourAreaCode(
          region,
          Object.fromEntries(
            listScenicRegionAreas(region).map((a) => [a.code, 1]),
          ),
        );
        if (tourAreaDef) next.set('tarea', tourAreaDef);
        else next.delete('tarea');
      }
      next.delete('cat2');
      next.delete('cat3');
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, clearNear, searchActive],
  );

  const setTourArea = useCallback(
    (code) => {
      clearNear();
      const normalized = normalizeScenicAreaCode(tourRegion, code);
      if (!normalized || normalized === tourArea) return;
      const next = new URLSearchParams(searchParams);
      next.set('tarea', normalized);
      next.delete('cat2');
      next.delete('cat3');
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, tourRegion, tourArea, clearNear],
  );

  const setHub = useCallback(
    (id) => {
      // 내 주변 중에는 hub 칩으로 풀만 좁힘 · near 유지
      if (!nearActive) clearNear();
      const normalized = normalizeScenicHubParam(id);
      if (!normalized || normalized === hubId) return;
      const next = new URLSearchParams(searchParams);
      next.set('hub', normalized);
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, hubId, clearNear, nearActive],
  );

  const setHeritageCategory = useCallback(
    (code) => {
      // 내 주변 중에는 경관 칩으로 풀만 좁힘 · near 유지
      if (!nearActive) clearNear();
      const normalized = normalizeHeritageCategory(code);
      if (!normalized || normalized === heritageCategory) return;
      const next = new URLSearchParams(searchParams);
      next.set('hcat', normalized);
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, heritageCategory, clearNear, nearActive],
  );

  const applyUserLocation = useCallback(
    (lat, lng) => {
      const hubResolved = resolveKoreaAreaFromCoords(lat, lng);
      if (!hubResolved) {
        setNearLabel('');
        setNearOrigin(null);
        setNearMsg(t('korea.common.locDomesticMissScenic'));
        return false;
      }
      const nextRegion =
        scenicRegionForAreaCode(hubResolved.areaCode) || DEFAULT_REGION;
      const nextArea =
        normalizeScenicAreaCode(nextRegion, hubResolved.areaCode) || null;
      const next = new URLSearchParams(searchParams);
      for (const prefix of ['c', 'h', 't']) {
        next.set(`${prefix}region`, nextRegion);
        if (nextArea) next.set(`${prefix}area`, nextArea);
        else next.delete(`${prefix}area`);
      }
      next.delete('region');
      next.delete('area');
      next.delete('hub');
      next.delete('hcat');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
      setNearListLimit(NEAR_LIST_SOFT_MAX);
      setNearRadiusOverride(null);
      setNearOrigin({ lat, lng });
      setNearLabel(hubResolved.hubName || '');
      setNearMsg(t('korea.common.nearListSorting'));
      return true;
    },
    [searchParams, setSearchParams, t],
  );

  const handleNearMe = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearLabel('');
      setNearOrigin(null);
      setNearMsg(t('korea.common.locUnavailable'));
      return;
    }
    setNearBusy(true);
    setNearLabel('');
    setNearMsg(t('korea.common.locChecking'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearBusy(false);
        applyUserLocation(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setNearBusy(false);
        setNearLabel('');
        setNearOrigin(null);
        const code = err?.code;
        if (code === 1) {
          setNearMsg(t('korea.common.locDenied'));
        } else if (code === 3) {
          setNearMsg(t('korea.common.locTimeout'));
        } else {
          setNearMsg(t('korea.common.locFailed'));
        }
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 120_000 },
    );
  }, [applyUserLocation, t]);

  const setCat1 = useCallback(
    (code) => {
      const normalized =
        normalizeTourAttractionCat1(code) || DEFAULT_CAT1;
      if (normalized === cat1) return;
      const next = new URLSearchParams(searchParams);
      next.set('cat1', normalized);
      next.delete('cat2');
      next.delete('cat3');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, cat1],
  );

  /** 검색·내 주변에서 기본 종목(자연)에 0건이면 결과 있는 첫 종목으로 전환 */
  useEffect(() => {
    const poolReady =
      (searchActive && dbSearchActive) ||
      (nearActive && nearTourStatus === 'ok');
    if (!poolReady) return;
    const counts = chipCounts.cat1Counts || {};
    const loaded = TOUR_ATTRACTION_CAT1.some((c) =>
      Number.isFinite(Number(counts[c.code])),
    );
    if (!loaded) return;
    if ((Number(counts[cat1]) || 0) > 0) return;
    const next = TOUR_ATTRACTION_CAT1.find(
      (c) => (Number(counts[c.code]) || 0) > 0,
    );
    if (!next || next.code === cat1) return;
    setCat1(next.code);
  }, [
    searchActive,
    dbSearchActive,
    nearActive,
    nearTourStatus,
    chipCounts.cat1Counts,
    cat1,
    setCat1,
  ]);

  /** 검색·내 주변: 0건 중·소분류가 URL에 남으면 칩은 있고 목록만 빔 */
  useEffect(() => {
    const poolReady =
      (searchActive && dbSearchActive) ||
      (nearActive && nearTourStatus === 'ok');
    if (!poolReady) return;
    const resolved = nextTourCatsWhenCountsZero(cat1, cat2, cat3, chipCounts);
    if (!resolved.changed) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (resolved.cat2) next.set('cat2', resolved.cat2);
        else next.delete('cat2');
        if (resolved.cat3) next.set('cat3', resolved.cat3);
        else next.delete('cat3');
        next.delete('page');
        next.delete('spot');
        return next;
      },
      { replace: true },
    );
  }, [
    searchActive,
    dbSearchActive,
    nearActive,
    nearTourStatus,
    cat1,
    cat2,
    cat3,
    chipCounts.cat2Counts,
    chipCounts.cat3Counts,
    setSearchParams,
  ]);

  /**
   * 검색 중 관광지 권역 자동 전환 — 현 URL 권역에 Tour 0건일 때만.
   * 칩은 건수>0 권역만 노출 → 사용자가 고른 권역(curN>0)은 최다 권역으로 덮어쓰지 않음.
   * (동굴 등 명소·명승 0·관광만 매칭 시 강원→충청 칩이 안 먹는 회귀 방지)
   */
  useEffect(() => {
    if (!searchActive || !dbSearchActive) return;
    const counts = chipCounts.regionCounts || {};
    const loaded = SCENIC_REGION_ORDER.some((r) =>
      Number.isFinite(Number(counts[r])),
    );
    if (!loaded) return;
    const curN = Number(counts[tourRegion]) || 0;
    if (curN > 0) return;
    const next = pickRegionFromTourCounts(counts, tourRegion);
    if (!next || next === tourRegion) return;
    const nextN = Number(counts[next]) || 0;
    if (nextN <= 0) return;
    setTourRegion(next);
  }, [
    searchActive,
    dbSearchActive,
    chipCounts.regionCounts,
    tourRegion,
    setTourRegion,
  ]);

  const setCat2 = useCallback(
    (code) => {
      const normalized = normalizeTourAttractionCat2(cat1, code);
      if (!normalized || normalized === cat2) return;
      const next = new URLSearchParams(searchParams);
      next.set('cat2', normalized);
      next.delete('cat3');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, cat1, cat2],
  );

  const setCat3 = useCallback(
    (code) => {
      const normalized = normalizeTourAttractionCat3(cat1, cat2, code);
      if (!normalized || normalized === cat3) return;
      const next = new URLSearchParams(searchParams);
      next.set('cat3', normalized);
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, cat1, cat2, cat3],
  );

  /** 관광지 종목 중·소분류 기본값 — 칩 건수 로드 후 첫 중분류·길면 소분류 */
  useEffect(() => {
    if (nearActive || searchActive || selectedId) return;
    const resolved = resolveDefaultTourCatChips(cat1, cat2, cat3, chipCounts);
    if (!resolved.changed) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        let changed = false;
        if (resolved.cat2 && next.get('cat2') !== resolved.cat2) {
          next.set('cat2', resolved.cat2);
          changed = true;
        }
        if (resolved.cat3 && next.get('cat3') !== resolved.cat3) {
          next.set('cat3', resolved.cat3);
          changed = true;
        }
        if (!changed) return prev;
        if (!prev.get('spot')) {
          next.delete('spot');
        }
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [
    nearActive,
    searchActive,
    selectedId,
    cat1,
    cat2,
    cat3,
    chipCounts.cat2Counts,
    chipCounts.cat3Counts,
    setSearchParams,
  ]);

  const setPage = useCallback(
    (p) => {
      const next = new URLSearchParams(searchParams);
      if (p <= 1) next.delete('page');
      else next.set('page', String(p));
      next.delete('spot');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const scenicById = useMemo(() => {
    /** @type {Map<string, Record<string, unknown>>} */
    const map = new Map();
    for (const s of CURATED_ALL) {
      if (s?.id) map.set(String(s.id), s);
    }
    for (const s of listKoreaHeritageScenic()) {
      if (s?.id) map.set(String(s.id), s);
    }
    for (const s of dbSpotsWithThumbs) {
      if (s?.id && !map.has(String(s.id))) map.set(String(s.id), s);
    }
    for (const list of listKoreaLocalScenicLists()) {
      for (const member of list.members || []) {
        const s = memberToScenicListSpot(list, member, undefined, locale);
        if (s?.id && !map.has(String(s.id))) map.set(String(s.id), s);
      }
    }
    return map;
  }, [dbSpotsWithThumbs, locale]);

  const refreshFavorites = useCallback(() => {
    const list = loadScenicFavorites();
    setFavoriteList(list);
    setFavoriteIds(new Set(list.map((r) => String(r.id))));
  }, []);

  const handleToggleFavorite = useCallback(
    (spot) => {
      toggleScenicFavorite(spot);
      refreshFavorites();
    },
    [refreshFavorites],
  );

  const openPersonal = useCallback(
    (tab) => {
      setPersonalTab(tab);
      setMapPod((cur) =>
        cur === 'personal' || cur == null ? cur : null,
      );
      clearNear();
      clearSearchFilter();
      const next = new URLSearchParams(searchParams);
      next.delete('spot');
      setSearchParams(next, { replace: true });
      if (tab === 'favorites') refreshFavorites();
      else setViewedList(loadScenicViewed());
    },
    [
      clearNear,
      clearSearchFilter,
      refreshFavorites,
      searchParams,
      setSearchParams,
    ],
  );

  const closePersonal = useCallback(() => {
    setPersonalTab(null);
    setMapPod((cur) => (cur === 'personal' ? null : cur));
  }, []);

  const personalItems = useMemo(() => {
    const refs =
      personalTab === 'favorites'
        ? favoriteList
        : personalTab === 'viewed'
          ? viewedList
          : [];
    return hydrateScenicRefs(refs, scenicById);
  }, [personalTab, favoriteList, viewedList, scenicById]);

  const personalGroups = useMemo(
    () => groupScenicByRegion(personalItems),
    [personalItems],
  );

  const curatedMapModel = useMemo(
    () => buildCuratedMapDrill(CURATED_ALL, curatedMapDrill),
    [curatedMapDrill],
  );

  const heritageMapModel = useMemo(
    () => buildHeritageMapDrill(HERITAGE_ALL, heritageMapDrill),
    [heritageMapDrill],
  );

  const tourMapModel = useMemo(
    () =>
      buildTourMapDrill(tourMapDrill, tourMapCounts, {
        countsReady: tourMapCountsReady,
      }),
    [tourMapDrill, tourMapCounts, tourMapCountsReady],
  );

  const mapNearActive = Boolean(mapNearOrigin && mapPod && mapPod !== 'personal');

  const curatedMapNearRanked = useMemo(() => {
    if (!mapNearOrigin || mapPod !== 'curated') return null;
    return rankNearbyScenicSpots(
      CURATED_ALL,
      mapNearOrigin.lat,
      mapNearOrigin.lng,
      NEAR_KM,
    );
  }, [mapNearOrigin, mapPod]);

  const heritageMapNearRanked = useMemo(() => {
    if (!mapNearOrigin || mapPod !== 'heritage') return null;
    return rankNearbyScenicSpots(
      HERITAGE_ALL,
      mapNearOrigin.lat,
      mapNearOrigin.lng,
      NEAR_KM,
    );
  }, [mapNearOrigin, mapPod]);

  const mapNearRadiusKm = useMemo(() => {
    if (!mapNearActive) return NEAR_KM;
    if (mapPod === 'curated' && curatedMapNearRanked) {
      return pickAdaptiveNearRadiusKm(curatedMapNearRanked);
    }
    if (mapPod === 'heritage' && heritageMapNearRanked) {
      return pickAdaptiveNearRadiusKm(heritageMapNearRanked);
    }
    if (mapPod === 'tour' && mapTourNearPool.length) {
      return pickAdaptiveNearRadiusKm(
        rankNearbyScenicSpots(
          mapTourNearPool,
          mapNearOrigin.lat,
          mapNearOrigin.lng,
          NEAR_KM,
        ),
      );
    }
    return NEAR_KM;
  }, [
    mapNearActive,
    mapPod,
    curatedMapNearRanked,
    heritageMapNearRanked,
    mapTourNearPool,
    mapNearOrigin,
  ]);

  const curatedMapNearChips = useMemo(() => {
    if (!curatedMapNearRanked) return [];
    return nearbySpotMapChips(
      limitNearbyRanked(curatedMapNearRanked, {
        radiusKm: mapNearRadiusKm,
        limit: NEAR_LIST_SOFT_MAX,
      }),
      { locale },
    );
  }, [curatedMapNearRanked, mapNearRadiusKm, locale]);

  const heritageMapNearChips = useMemo(() => {
    if (!heritageMapNearRanked) return [];
    return nearbySpotMapChips(
      limitNearbyRanked(heritageMapNearRanked, {
        radiusKm: mapNearRadiusKm,
        limit: NEAR_LIST_SOFT_MAX,
      }),
      { locale },
    );
  }, [heritageMapNearRanked, mapNearRadiusKm, locale]);

  const tourMapNearChips = useMemo(() => {
    if (!mapNearOrigin || mapPod !== 'tour' || !mapTourNearPool.length) {
      return [];
    }
    const ranked = rankNearbyScenicSpots(
      mapTourNearPool,
      mapNearOrigin.lat,
      mapNearOrigin.lng,
      NEAR_KM,
    );
    return nearbySpotMapChips(
      limitNearbyRanked(ranked, {
        radiusKm: mapNearRadiusKm,
        limit: NEAR_LIST_SOFT_MAX,
      }),
      { locale },
    );
  }, [mapNearOrigin, mapPod, mapTourNearPool, mapNearRadiusKm, locale]);

  /** 관광지 지도 — 내 위치 모드: 주변 풀만 fetch */
  useEffect(() => {
    if (mapPod !== 'tour' || !mapNearOrigin) {
      if (mapPod !== 'tour') {
        setMapTourNearPool([]);
        setMapTourNearStatus('idle');
      }
      return undefined;
    }
    let cancelled = false;
    setMapTourNearStatus('loading');
    fetchKoreaTourAttractionsNear({
      lat: mapNearOrigin.lat,
      lng: mapNearOrigin.lng,
      radiusKm: NEAR_KM,
      limit: NEAR_DB_POOL_LIMIT,
    }).then((res) => {
      if (cancelled) return;
      setMapTourNearPool(res.spots || []);
      setMapTourNearStatus(res.error ? 'error' : 'ok');
    });
    return () => {
      cancelled = true;
    };
  }, [mapPod, mapNearOrigin]);

  /** 관광지 지도 칩 건수 — 드릴 scope 기준(목록 URL 칩과 분리) · 내 위치 중 skip */
  useEffect(() => {
    if (mapPod !== 'tour' || mapNearOrigin) return undefined;
    let cancelled = false;
    setTourMapCountsReady(false);
    const d = normalizeTourMapDrill(tourMapDrill);
    fetchScenicFilterChipCounts({
      region: d.region,
      areaCode: d.area,
      cat1: d.cat1,
      cat2: d.cat2,
      cat3: d.cat3,
    }).then((res) => {
      if (cancelled) return;
      setTourMapCounts({
        regionCounts: res.regionCounts || {},
        areaCounts: res.areaCounts || {},
        cat1Counts: res.cat1Counts || {},
        cat2Counts: res.cat2Counts || {},
        cat3Counts: res.cat3Counts || {},
      });
      setTourMapCountsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [mapPod, tourMapDrill, mapNearOrigin]);

  const tourMapFetchKey = useMemo(() => {
    if (!tourMapModel.showSpotPins || !tourMapModel.fetchFilters) return '';
    const f = tourMapModel.fetchFilters;
    return [
      f.region || '',
      f.areaCode || '',
      f.cat1 || '',
      f.cat2 || '',
      f.cat3 || '',
    ].join('|');
  }, [tourMapModel.showSpotPins, tourMapModel.fetchFilters]);

  /** 관광지 지도 핀 — 리프(소분류) 도달 시에만 · 내 위치 칩 모드에서는 생략 */
  useEffect(() => {
    if (mapPod !== 'tour' || mapNearOrigin) {
      setTourMapPins([]);
      setTourMapPinsStatus('idle');
      return undefined;
    }
    if (!tourMapFetchKey || !tourMapModel.fetchFilters) {
      setTourMapPins([]);
      setTourMapPinsStatus('idle');
      return undefined;
    }
    let cancelled = false;
    setTourMapPinsStatus('loading');
    const f = tourMapModel.fetchFilters;
    fetchKoreaTourAttractions({
      region: f.region,
      areaCode: f.areaCode,
      cat1: f.cat1,
      cat2: f.cat2,
      cat3: f.cat3,
      limit: TOUR_MAP_PIN_LIMIT,
      offset: 0,
    }).then((res) => {
      if (cancelled) return;
      setTourMapPins(res.spots || []);
      setTourMapPinsStatus(res.error ? 'error' : 'ok');
    });
    return () => {
      cancelled = true;
    };
  }, [mapPod, mapNearOrigin, tourMapFetchKey, tourMapModel.fetchFilters]);

  /** 지도 핀 — 명소·명승·관광지는 드릴 리프에서만 · 내 위치는 칩만 · 개인은 목록 */
  const mapItems = useMemo(() => {
    if (mapPod === 'personal') return personalItems;
    if (mapNearActive) return [];
    if (mapPod === 'curated') {
      return curatedMapModel.showSpotPins ? curatedMapModel.scopeSpots : [];
    }
    if (mapPod === 'heritage') {
      return heritageMapModel.showSpotPins ? heritageMapModel.scopeSpots : [];
    }
    if (mapPod === 'tour') {
      return tourMapModel.showSpotPins ? tourMapPins : [];
    }
    return [];
  }, [
    mapPod,
    mapNearActive,
    personalItems,
    curatedMapModel,
    heritageMapModel,
    tourMapModel,
    tourMapPins,
  ]);

  useEffect(() => {
    if (!mapPod) return;
    if (mapNearActive) {
      const nearChips =
        mapPod === 'curated'
          ? curatedMapNearChips
          : mapPod === 'heritage'
            ? heritageMapNearChips
            : mapPod === 'tour'
              ? tourMapNearChips
              : [];
      if (nearChips.length) {
        setMapFocusView(focusViewForMapDrill(nearChips, []));
        return;
      }
      if (mapNearOrigin) {
        setMapFocusView({
          lng: mapNearOrigin.lng,
          lat: mapNearOrigin.lat,
          zoom: 11,
        });
        return;
      }
    }
    if (mapPod === 'curated') {
      setMapFocusView(
        focusViewForMapDrill(
          curatedMapModel.chips,
          curatedMapModel.scopeSpots,
        ),
      );
      return;
    }
    if (mapPod === 'heritage') {
      setMapFocusView(
        focusViewForMapDrill(
          heritageMapModel.chips,
          heritageMapModel.scopeSpots,
        ),
      );
      return;
    }
    if (mapPod === 'tour') {
      setMapFocusView(
        focusViewForMapDrill(tourMapModel.chips, tourMapPins),
      );
      return;
    }
    const view = focusViewFromScenicItems(mapItems);
    setMapFocusView(view || KOREA_SCENIC_MAP_OVERVIEW);
  }, [
    mapPod,
    mapNearActive,
    mapNearOrigin,
    mapItems,
    curatedMapNearChips,
    heritageMapNearChips,
    tourMapNearChips,
    curatedMapModel,
    heritageMapModel,
    tourMapModel,
    tourMapPins,
  ]);

  /** 검색·내 주변은 결과 누락 방지로 세 파드 펼침(다중 펼침 유지) */
  useEffect(() => {
    if (!searchActive && !nearActive) return;
    setOpenPods({ curated: true, heritage: true, tour: true });
  }, [searchActive, nearActive]);

  useEffect(() => {
    if (personalTab == null && mapPod === 'personal') setMapPod(null);
  }, [personalTab, mapPod]);

  const syncCuratedMapDrillToUrl = useCallback(
    (drill) => {
      const d = normalizeScenicMapDrill(drill);
      if (!d.region) return;
      const next = new URLSearchParams(searchParams);
      next.set('cregion', d.region);
      if (d.area) next.set('carea', d.area);
      else next.delete('carea');
      if (d.cluster) next.set('ccluster', d.cluster);
      else next.delete('ccluster');
      if (d.hub) next.set('hub', d.hub);
      else next.delete('hub');
      next.delete('region');
      next.delete('area');
      next.delete('spot');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const syncHeritageMapDrillToUrl = useCallback(
    (drill) => {
      const d = normalizeHeritageMapDrill(drill);
      if (!d.region) return;
      const next = new URLSearchParams(searchParams);
      next.set('hregion', d.region);
      if (d.area) next.set('harea', d.area);
      else next.delete('harea');
      if (d.category) next.set('hcat', d.category);
      else next.delete('hcat');
      next.delete('spot');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const syncTourMapDrillToUrl = useCallback(
    (drill, fetchFilters = null) => {
      const d = normalizeTourMapDrill(drill);
      const region = d.region || fetchFilters?.region || null;
      if (!region) return;
      const area = d.area || fetchFilters?.areaCode || null;
      const nextCat1 = d.cat1 || fetchFilters?.cat1 || null;
      const nextCat2 = d.cat2 || fetchFilters?.cat2 || null;
      const nextCat3 = d.cat3 || fetchFilters?.cat3 || null;
      const next = new URLSearchParams(searchParams);
      next.set('tregion', region);
      if (area) next.set('tarea', area);
      else next.delete('tarea');
      if (nextCat1) next.set('cat1', nextCat1);
      else next.delete('cat1');
      if (nextCat2) next.set('cat2', nextCat2);
      else next.delete('cat2');
      if (nextCat3) next.set('cat3', nextCat3);
      else next.delete('cat3');
      next.delete('page');
      next.delete('spot');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const syncActiveMapDrillToUrl = useCallback(() => {
    if (mapPod === 'curated') syncCuratedMapDrillToUrl(curatedMapDrill);
    else if (mapPod === 'heritage') {
      syncHeritageMapDrillToUrl(heritageMapDrill);
    } else if (mapPod === 'tour') {
      syncTourMapDrillToUrl(tourMapDrill, tourMapModel.fetchFilters);
    }
  }, [
    mapPod,
    curatedMapDrill,
    heritageMapDrill,
    tourMapDrill,
    tourMapModel.fetchFilters,
    syncCuratedMapDrillToUrl,
    syncHeritageMapDrillToUrl,
    syncTourMapDrillToUrl,
  ]);

  const closeMap = useCallback(() => {
    syncActiveMapDrillToUrl();
    setMapPod(null);
  }, [syncActiveMapDrillToUrl]);

  const togglePodOpen = useCallback(
    (pod) => {
      setOpenPods((prev) => {
        const nextOpen = !prev[pod];
        if (!nextOpen && mapPod === pod) {
          syncActiveMapDrillToUrl();
          setMapPod(null);
        }
        return { ...prev, [pod]: nextOpen };
      });
    },
    [mapPod, syncActiveMapDrillToUrl],
  );

  const togglePodMap = useCallback(
    (pod) => {
      if (mapPod === pod) {
        syncActiveMapDrillToUrl();
        clearMapNear();
        setMapPod(null);
        return;
      }
      clearMapNear();
      if (pod !== 'personal') {
        setOpenPods((prev) => (prev[pod] ? prev : { ...prev, [pod]: true }));
      }
      if (pod === 'curated') {
        setCuratedMapDrill({ ...EMPTY_SCENIC_MAP_DRILL });
      } else if (pod === 'heritage') {
        setHeritageMapDrill({ ...EMPTY_HERITAGE_MAP_DRILL });
      } else if (pod === 'tour') {
        setTourMapDrill({ ...EMPTY_TOUR_MAP_DRILL });
        setTourMapCounts({
          regionCounts: {},
          areaCounts: {},
          cat1Counts: {},
          cat2Counts: {},
          cat3Counts: {},
        });
        setTourMapCountsReady(false);
        setTourMapPins([]);
      }
      setMapSessionKey((k) => k + 1);
      requestAnimationFrame(() => {
        mainScrollRef.current?.scrollTo({ top: 0 });
      });
      setMapPod(pod);
    },
    [mapPod, syncActiveMapDrillToUrl, clearMapNear],
  );

  const handleCuratedMapDrillChip = useCallback((chip) => {
    clearMapNear();
    setCuratedMapDrill((prev) => drillDownScenicMap(prev, chip));
  }, [clearMapNear]);

  const handleCuratedMapDrillUp = useCallback(() => {
    if (mapNearActive) {
      clearMapNear();
      return;
    }
    setCuratedMapDrill((prev) => drillUpScenicMap(prev));
  }, [mapNearActive, clearMapNear]);

  const handleCuratedMapDrillCrumb = useCallback(
    (index) => {
      if (mapNearActive) {
        clearMapNear();
        if (index <= 0) {
          setCuratedMapDrill({ ...EMPTY_SCENIC_MAP_DRILL });
        }
        return;
      }
      const crumb = curatedMapModel.crumbs[index];
      if (!crumb) return;
      setCuratedMapDrill(normalizeScenicMapDrill(crumb.drill));
    },
    [curatedMapModel.crumbs, mapNearActive, clearMapNear],
  );

  const handleHeritageMapDrillChip = useCallback((chip) => {
    clearMapNear();
    setHeritageMapDrill((prev) => drillDownHeritageMap(prev, chip));
  }, [clearMapNear]);

  const handleHeritageMapDrillUp = useCallback(() => {
    if (mapNearActive) {
      clearMapNear();
      return;
    }
    setHeritageMapDrill((prev) => drillUpHeritageMap(prev));
  }, [mapNearActive, clearMapNear]);

  const handleHeritageMapDrillCrumb = useCallback(
    (index) => {
      if (mapNearActive) {
        clearMapNear();
        if (index <= 0) {
          setHeritageMapDrill({ ...EMPTY_HERITAGE_MAP_DRILL });
        }
        return;
      }
      const crumb = heritageMapModel.crumbs[index];
      if (!crumb) return;
      setHeritageMapDrill(normalizeHeritageMapDrill(crumb.drill));
    },
    [heritageMapModel.crumbs, mapNearActive, clearMapNear],
  );

  const handleTourMapDrillChip = useCallback((chip) => {
    clearMapNear();
    setTourMapDrill((prev) => drillDownTourMap(prev, chip));
  }, [clearMapNear]);

  const handleTourMapDrillUp = useCallback(() => {
    if (mapNearActive) {
      clearMapNear();
      return;
    }
    setTourMapDrill((prev) => drillUpTourMap(prev));
  }, [mapNearActive, clearMapNear]);

  const handleTourMapDrillCrumb = useCallback(
    (index) => {
      if (mapNearActive) {
        clearMapNear();
        if (index <= 0) {
          setTourMapDrill({ ...EMPTY_TOUR_MAP_DRILL });
        }
        return;
      }
      const crumb = tourMapModel.crumbs[index];
      if (!crumb) return;
      setTourMapDrill(normalizeTourMapDrill(crumb.drill));
    },
    [tourMapModel.crumbs, mapNearActive, clearMapNear],
  );

  const handleMapLocateSuccess = useCallback((coords) => {
    const lat = Number(coords?.lat);
    const lng = Number(coords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setMapNearOrigin({ lat, lng });
  }, []);

  const activeMapDrillChips = useMemo(() => {
    if (mapNearActive) {
      if (mapPod === 'curated') return curatedMapNearChips;
      if (mapPod === 'heritage') return heritageMapNearChips;
      if (mapPod === 'tour') return tourMapNearChips;
      return [];
    }
    if (mapPod === 'curated') return curatedMapModel.chips;
    if (mapPod === 'heritage') return heritageMapModel.chips;
    if (mapPod === 'tour') return tourMapModel.chips;
    return null;
  }, [
    mapNearActive,
    mapPod,
    curatedMapNearChips,
    heritageMapNearChips,
    tourMapNearChips,
    curatedMapModel,
    heritageMapModel,
    tourMapModel,
  ]);

  const activeMapDrillCrumbs = useMemo(() => {
    if (mapNearActive) {
      return [
        { id: 'root', label: t('korea.common.category') },
        {
          id: 'near',
          label: t('korea.common.nearRadius', { km: mapNearRadiusKm }),
        },
      ];
    }
    if (mapPod === 'curated') return curatedMapModel.crumbs;
    if (mapPod === 'heritage') return heritageMapModel.crumbs;
    if (mapPod === 'tour') return tourMapModel.crumbs;
    return null;
  }, [
    mapNearActive,
    mapNearRadiusKm,
    mapPod,
    curatedMapModel,
    heritageMapModel,
    tourMapModel,
    t,
  ]);

  const activeMapDrillLevelLabel = useMemo(() => {
    if (mapNearActive) {
      if (mapPod === 'tour' && mapTourNearStatus === 'loading') {
        return t('korea.common.nearLoading');
      }
      return t('korea.common.nearRadius', { km: mapNearRadiusKm });
    }
    if (mapPod === 'curated') {
      return localizedDrillLevelLabel(t, curatedMapModel.levelLabel);
    }
    if (mapPod === 'heritage') {
      return localizedDrillLevelLabel(t, heritageMapModel.levelLabel);
    }
    if (mapPod === 'tour') {
      if (tourMapModel.showSpotPins && tourMapPinsStatus === 'loading') {
        return t('korea.common.loading');
      }
      return localizedDrillLevelLabel(t, tourMapModel.levelLabel);
    }
    return '';
  }, [
    mapNearActive,
    mapNearRadiusKm,
    mapTourNearStatus,
    mapPod,
    curatedMapModel,
    heritageMapModel,
    tourMapModel,
    tourMapPinsStatus,
    t,
  ]);

  const activeMapShowSpotPins = useMemo(() => {
    if (mapNearActive) return false;
    if (mapPod === 'curated') return curatedMapModel.showSpotPins;
    if (mapPod === 'heritage') return heritageMapModel.showSpotPins;
    if (mapPod === 'tour') return tourMapModel.showSpotPins;
    return true;
  }, [mapNearActive, mapPod, curatedMapModel, heritageMapModel, tourMapModel]);

  const handleActiveMapDrillUp = useCallback(() => {
    if (mapPod === 'curated') handleCuratedMapDrillUp();
    else if (mapPod === 'heritage') handleHeritageMapDrillUp();
    else if (mapPod === 'tour') handleTourMapDrillUp();
  }, [
    mapPod,
    handleCuratedMapDrillUp,
    handleHeritageMapDrillUp,
    handleTourMapDrillUp,
  ]);

  const handleActiveMapDrillCrumb = useCallback(
    (index) => {
      if (mapPod === 'curated') handleCuratedMapDrillCrumb(index);
      else if (mapPod === 'heritage') handleHeritageMapDrillCrumb(index);
      else if (mapPod === 'tour') handleTourMapDrillCrumb(index);
    },
    [
      mapPod,
      handleCuratedMapDrillCrumb,
      handleHeritageMapDrillCrumb,
      handleTourMapDrillCrumb,
    ],
  );

  const openSpot = useCallback(
    (id) => {
      const key = String(id || '').trim();
      if (!key) return;
      const live = scenicById.get(key);
      const fromMerged = curatedSpotsWithLocalScenic.find(
        (s) => String(s.id) === key,
      );
      const fromLocal = overlayLocalScenicTourMeta(
        resolveLocalScenicListSpotById(key, locale),
        localScenicTourBySpotId.get(key),
      );
      const fromPersonal = personalItems.find((s) => String(s.id) === key);
      const fromMap = mapItems.find((s) => String(s.id) === key);
      const fromTourNear = mapTourNearPool.find((s) => String(s.id) === key);
      const refSpot =
        live ||
        fromMerged ||
        fromLocal ||
        fromPersonal ||
        fromMap ||
        fromTourNear ||
        { id: key, name: key };
      setViewedList(pushScenicViewed(refSpot));
      const next = new URLSearchParams(searchParams);
      next.set('spot', key);
      setSearchParams(next, { replace: false });
    },
    [
      curatedSpotsWithLocalScenic,
      locale,
      localScenicTourBySpotId,
      mapItems,
      mapTourNearPool,
      personalItems,
      scenicById,
      searchParams,
      setSearchParams,
    ],
  );

  const handleActiveMapDrillChip = useCallback(
    (chip) => {
      if (chip?.kind === 'spot' && chip.spotId) {
        openSpot(chip.spotId);
        return;
      }
      if (mapNearActive) clearMapNear();
      if (mapPod === 'curated') handleCuratedMapDrillChip(chip);
      else if (mapPod === 'heritage') handleHeritageMapDrillChip(chip);
      else if (mapPod === 'tour') handleTourMapDrillChip(chip);
    },
    [
      mapPod,
      mapNearActive,
      clearMapNear,
      handleCuratedMapDrillChip,
      handleHeritageMapDrillChip,
      handleTourMapDrillChip,
      openSpot,
    ],
  );

  const closeModal = useCallback(() => {
    const returnToParam = searchParams.get('returnTo');
    const returnToFromState =
      location.state &&
      typeof location.state === 'object' &&
      'returnTo' in location.state &&
      typeof location.state.returnTo === 'string'
        ? location.state.returnTo
        : null;
    let storedReturnTo = null;
    try {
      storedReturnTo = sessionStorage.getItem('gateo:scenic-gateway-return-to');
    } catch {
      /* private mode */
    }

    const targetReturnTo = returnToParam || returnToFromState || storedReturnTo;

    if (
      typeof targetReturnTo === 'string' &&
      targetReturnTo.startsWith('/') &&
      !targetReturnTo.startsWith('//')
    ) {
      try {
        sessionStorage.removeItem('gateo:scenic-gateway-return-to');
      } catch {
        /* private mode */
      }
      navigate(targetReturnTo, { replace: true });
      return;
    }

    const next = new URLSearchParams(searchParams);
    next.delete('spot');
    next.delete('returnTo');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, location.state, navigate]);

  const totalPages = nearActive
    ? 1
    : Math.max(1, Math.ceil(dbCount / PAGE_SIZE));
  const modalSpot = toModalSpot(selectedSpot, locale);
  const activeCat1Label =
    localizedTourCategoryLabel(
      locale,
      cat1,
      TOUR_ATTRACTION_CAT1.find((c) => c.code === cat1)?.label,
    ) || t('korea.theme.cat1Fallback');
  const activeCat2Label =
    localizedTourCategoryLabel(
      locale,
      cat2,
      cat2Chips.find((c) => c.code === cat2)?.label,
    ) || t('korea.theme.cat2Fallback');
  const listHeadline = nearActive
    ? t('korea.common.nearAround', { label: nearLabel })
    : t('korea.theme.scenicTitle');
  const catalogHeadingLabel = searchActive
    ? t('korea.common.searchPrefix', { query: searchFilter })
    : catalogHeading;

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-stone-100 text-stone-900">
      <SEO
        title={t('korea.theme.scenicTitle')}
        description={t('korea.theme.scenicSeoDescription')}
        url={RETURN_TO}
      />
      <style>{`
        /* OS 오버레이 스크롤바는 숨기고, FilterChipRow 커스텀 바가 항시 시인 */
        .korea-scenic-chip-row {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .korea-scenic-chip-row::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }
      `}</style>

      <header className="relative z-30 shrink-0 border-b border-stone-200/80 bg-stone-100/95 pt-[max(0.5rem,env(safe-area-inset-top,0px))] backdrop-blur-md">
        <div className="mx-auto w-full max-w-3xl px-3 pb-2.5 md:px-5 lg:max-w-6xl lg:px-8 xl:max-w-7xl">
          <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white px-3 py-2.5 shadow-sm md:px-4">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                  Korea · Scenic
                </p>
                <div className="flex min-w-0 items-center gap-1.5">
                  <h1 className="min-w-0 truncate text-base font-extrabold tracking-tight md:text-lg lg:text-xl">
                    {listHeadline}
                  </h1>
                  <GateoOffHomeSitemapMenu variant="light" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <form
                  ref={pcSearchRootRef}
                  className="relative hidden w-56 xl:w-64 lg:block"
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitSearch();
                  }}
                >
                  <label className="sr-only" htmlFor="korea-scenic-search-pc">
                    {t('korea.theme.scenicSearchLabel')}
                  </label>
                  <div
                    className={`flex w-full items-center gap-2 rounded-full border px-3 py-1.5 ${
                      searchActive
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-stone-200 bg-stone-50 focus-within:border-amber-400 focus-within:bg-white'
                    }`}
                  >
                    <Search
                      size={15}
                      className="shrink-0 text-stone-500"
                      aria-hidden="true"
                    />
                    <input
                      id="korea-scenic-search-pc"
                      type="search"
                      value={searchDraft}
                      onChange={onSearchInputChange}
                      onFocus={openSearchSuggestions}
                      onBlur={closeSearchSuggestionsSoon}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          setSearchSuggestOpen(false);
                          if (searchActive) closeSearch();
                          else e.currentTarget.blur();
                        }
                      }}
                      placeholder={
                        searchApplied
                          ? t('korea.common.searchPrefix', { query: searchApplied })
                          : t('korea.theme.scenicSearchPlaceholder')
                      }
                      autoComplete="off"
                      className="min-w-0 flex-1 bg-transparent text-sm text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                    {searchActive ? (
                      <button
                        type="button"
                        onClick={closeSearch}
                        aria-label={t('korea.common.searchCloseResults')}
                        title={t('korea.common.searchCloseResults')}
                        className="shrink-0 flex h-6 w-6 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/80 hover:text-stone-800"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  <RecentSearchSuggestions
                    items={recentSearches}
                    draft={searchDraft}
                    visible={searchSuggestOpen}
                    onSelect={(keyword) => commitSearch(keyword)}
                    onRemove={(keyword) =>
                      setRecentSearches(
                        removeRecentSearch(SCENIC_RECENT_SEARCH_KEY, keyword),
                      )
                    }
                    onClearAll={() =>
                      setRecentSearches(
                        clearRecentSearches(SCENIC_RECENT_SEARCH_KEY),
                      )
                    }
                    className="absolute left-0 right-0 top-[calc(100%+0.35rem)] z-50"
                  />
                </form>
                <button
                  ref={mobileSearchToggleRef}
                  type="button"
                  onClick={() => {
                    if (searchOpen || searchActive) {
                      closeSearch();
                      return;
                    }
                    // 클릭 제스처 안에서 mount+focus (setTimeout/useEffect는 모바일 키보드 차단)
                    flushSync(() => {
                      setSearchOpen(true);
                      openSearchSuggestions();
                    });
                    mobileSearchInputRef.current?.focus();
                  }}
                  aria-label={
                    searchOpen || searchActive
                      ? t('korea.theme.scenicSearchClose')
                      : t('korea.theme.scenicSearchOpen')
                  }
                  aria-pressed={searchOpen || searchActive}
                  title={
                    searchOpen || searchActive
                      ? t('korea.theme.scenicSearchClose')
                      : t('korea.theme.scenicSearchOpen')
                  }
                  className={`flex h-9 w-9 items-center justify-center rounded-full border lg:hidden ${
                    searchOpen || searchActive
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {searchOpen || searchActive ? (
                    <X size={15} aria-hidden="true" />
                  ) : (
                    <Search size={15} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    personalTab
                      ? closePersonal()
                      : openPersonal('favorites')
                  }
                  aria-label={t('korea.common.favoritesViewed')}
                  aria-pressed={personalTab != null}
                  title={t('korea.common.favoritesViewed')}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border ${
                    personalTab != null
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Star
                    size={15}
                    className={
                      personalTab != null || favoriteIds.size > 0
                        ? 'fill-amber-400 text-amber-500'
                        : ''
                    }
                    aria-hidden="true"
                  />
                </button>
                <ThemeModuleBackButton onlyWhenBack />
                {mapOpen ? (
                  <button
                    type="button"
                    onClick={closeMap}
                    aria-label={t('korea.common.mapCloseList')}
                    title={t('korea.common.mapToList')}
                    className="flex items-center gap-1 rounded-full border border-amber-400 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                  >
                    <X size={14} aria-hidden="true" />
                    {t('korea.common.close')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    aria-label={t('korea.common.home')}
                    title={t('korea.common.home')}
                    className="flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                  >
                    <Home size={14} aria-hidden="true" />
                    {t('korea.common.home')}
                  </button>
                )}
              </div>
            </div>
            <FestivalHubSwitch current="scenic" />
            {searchOpen ? (
              <div ref={mobileSearchRootRef} className="relative mt-2 lg:hidden">
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitSearch();
                  }}
                >
                  <label className="sr-only" htmlFor="korea-scenic-search">
                    {t('korea.theme.scenicSearchLabel')}
                  </label>
                  <input
                    ref={mobileSearchInputRef}
                    id="korea-scenic-search"
                    type="search"
                    value={searchDraft}
                    onChange={onSearchInputChange}
                    onFocus={openSearchSuggestions}
                    onBlur={closeSearchSuggestionsSoon}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        setSearchSuggestOpen(false);
                        setSearchOpen(false);
                      }
                    }}
                    placeholder={
                      searchApplied
                        ? t('korea.common.searchPrefix', { query: searchApplied })
                        : t('korea.theme.scenicSearchPlaceholder')
                    }
                    autoComplete="off"
                    enterKeyHint="search"
                    className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-base text-stone-900 placeholder:text-stone-400 outline-none focus:border-amber-400 focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-600 hover:bg-stone-100"
                  >
                    {t('korea.common.searchSubmit')}
                  </button>
                </form>
                <RecentSearchSuggestions
                  items={recentSearches}
                  draft={searchDraft}
                  visible={searchSuggestOpen}
                  onSelect={(keyword) => commitSearch(keyword)}
                  onRemove={(keyword) =>
                    setRecentSearches(
                      removeRecentSearch(SCENIC_RECENT_SEARCH_KEY, keyword),
                    )
                  }
                  onClearAll={() =>
                    setRecentSearches(
                      clearRecentSearches(SCENIC_RECENT_SEARCH_KEY),
                    )
                  }
                  className="absolute left-0 right-0 top-[calc(100%+0.35rem)] z-50"
                />
              </div>
            ) : null}
            <ThemeNavBackHint />
          </div>
        </div>
      </header>

      <div
        className={
          searchActive
            ? 'relative z-20 flex min-h-0 flex-1 flex-col bg-stone-900/40 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))]'
            : 'contents'
        }
        onClick={searchActive ? closeSearch : undefined}
        role={searchActive ? 'presentation' : undefined}
      >
        <main
          ref={searchActive ? undefined : mainScrollRef}
          className={
            searchActive
              ? 'relative mx-auto flex h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white text-stone-900 shadow-2xl md:rounded-3xl lg:max-w-6xl xl:max-w-7xl'
              : 'min-h-0 flex-1 overflow-y-auto'
          }
          onClick={searchActive ? (e) => e.stopPropagation() : undefined}
          role={searchActive ? 'dialog' : undefined}
          aria-modal={searchActive ? true : undefined}
          aria-labelledby={
            searchActive ? 'korea-scenic-search-modal-title' : undefined
          }
        >
          {searchActive ? (
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-stone-200/80 px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">
                  {t('korea.common.searchSubmit')}
                </p>
                <h2
                  id="korea-scenic-search-modal-title"
                  className="mt-0.5 text-base font-extrabold tracking-tight text-stone-900 break-keep sm:text-lg"
                >
                  {t('korea.theme.scenicSearchResults', { query: searchFilter })}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeSearch}
                aria-label={t('korea.common.searchCloseResults')}
                title={t('korea.common.searchCloseResults')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <div
            ref={searchActive ? mainScrollRef : undefined}
            className={
              searchActive ? 'min-h-0 flex-1 overflow-y-auto' : undefined
            }
          >
            <div className="page-scroll-end-pad mx-auto w-full max-w-3xl space-y-8 px-3 pt-6 md:px-5 lg:max-w-6xl lg:px-8 xl:max-w-7xl">
              {!searchActive && personalTab == null ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleNearMe}
                      disabled={nearBusy}
                      aria-label={t('korea.theme.scenicNearLoad')}
                      title={t('korea.common.nearMe')}
                      aria-pressed={nearActive}
                      className={`shrink-0 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold disabled:opacity-60 ${
                        nearActive
                          ? KOREA_NEAR_ME_FILLED_ACTIVE
                          : KOREA_NEAR_ME_FILLED_IDLE
                      }`}
                    >
                      {nearBusy ? (
                        <Loader2
                          size={14}
                          className="animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <LocateFixed size={14} aria-hidden="true" />
                      )}
                      {t('korea.common.nearMe')}
                    </button>
                  </div>
                  {nearMsg ? (
                    <div
                      role="status"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2"
                    >
                      <p className="text-[12px] font-bold leading-snug text-amber-950 break-keep">
                        {nearMsg}
                      </p>
                      {!nearBusy ? (
                        <button
                          type="button"
                          onClick={clearNear}
                          className="shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold text-amber-800/70 hover:bg-amber-100/80"
                        >
                          {t('korea.common.close')}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

          {personalTab != null ? (
            <section
              aria-label={t('korea.theme.scenicMyListAria')}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold tracking-tight text-stone-900 md:text-base">
                    {personalTab === 'favorites'
                      ? t('korea.common.favorites')
                      : t('korea.common.viewed')}
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    {t('korea.theme.scenicPersonalMeta', {
                      count: personalItems.length,
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <ScenicListViewControls
                    cardGrid={cardGrid}
                    onSetLegacyList={setScenicLegacyList}
                    listLarge={listLarge}
                    onToggleLarge={() => setListLarge((v) => !v)}
                  />
                  <button
                    type="button"
                    onClick={() => togglePodMap('personal')}
                    aria-label={
                      mapPod === 'personal'
                        ? t('korea.common.mapToList')
                        : t('korea.theme.scenicFavMap')
                    }
                    title={
                      mapPod === 'personal'
                        ? t('korea.common.list')
                        : t('korea.common.map')
                    }
                    aria-pressed={mapPod === 'personal'}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      mapPod === 'personal'
                        ? 'border-amber-400/90 bg-amber-50 text-amber-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <MapIcon size={13} aria-hidden="true" />
                    {mapPod === 'personal'
                      ? t('korea.common.list')
                      : t('korea.common.map')}
                  </button>
                  <button
                    type="button"
                    onClick={closePersonal}
                    className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                  >
                    {t('korea.theme.scenicBackToList')}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => openPersonal('favorites')}
                  className={
                    personalTab === 'favorites'
                      ? 'inline-flex items-center gap-1 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950'
                      : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-50'
                  }
                >
                  {t('korea.common.favorites')}
                  <span
                    className={koreaFilterChipCountClass(
                      personalTab === 'favorites',
                    )}
                  >
                    {favoriteList.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openPersonal('viewed')}
                  className={
                    personalTab === 'viewed'
                      ? 'inline-flex items-center gap-1 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950'
                      : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-50'
                  }
                >
                  {t('korea.common.viewed')}
                  <span
                    className={koreaFilterChipCountClass(
                      personalTab === 'viewed',
                    )}
                  >
                    {viewedList.length}
                  </span>
                </button>
              </div>
              {personalItems.length === 0 ? (
                <p className="text-sm text-stone-500 break-keep">
                  {personalTab === 'favorites'
                    ? t('korea.theme.scenicEmptyFavorites')
                    : t('korea.theme.scenicEmptyViewed')}
                </p>
              ) : (
                <div className="space-y-4">
                  {personalGroups.map((group) => (
                    <div key={group.id} className="space-y-2">
                      <p className="px-0.5 text-[11px] font-bold tracking-wide text-stone-500">
                        {group.label}
                        <span className="ml-1 font-normal opacity-70">
                          {group.items.length}
                        </span>
                      </p>
                      {cardGrid ? (
                        <ScenicSpotCardGrid
                          spots={group.items}
                          onOpen={openSpot}
                          favoriteIds={favoriteIds}
                          viewedIds={viewedIds}
                          onToggleFavorite={handleToggleFavorite}
                          locale={locale}
                          activeId={selectedId}
                        />
                      ) : (
                      <ul className={listLarge ? 'space-y-3' : 'space-y-2'}>
                        {group.items.map((spot) => (
                          <li key={`p-${spot.id}`}>
                            <ScenicListRow
                              spot={spot}
                              large={listLarge}
                              onOpen={openSpot}
                              favorited={favoriteIds.has(String(spot.id))}
                              onToggleFavorite={handleToggleFavorite}
                              locale={locale}
                            />
                          </li>
                        ))}
                      </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
          <section aria-labelledby="korea-scenic-curated-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => togglePodOpen('curated')}
                aria-expanded={openPods.curated}
                aria-controls="korea-scenic-curated-body"
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-stone-700"
              >
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-stone-500 transition-transform ${
                    openPods.curated ? '' : '-rotate-90'
                  }`}
                  aria-hidden="true"
                />
                <Landmark size={18} className="shrink-0 text-amber-700" aria-hidden="true" />
                <h2
                  id="korea-scenic-curated-heading"
                  className="text-sm font-bold tracking-tight md:text-base"
                >
                  {t('korea.theme.scenicSectionCurated')}
                </h2>
                <span className="text-xs font-semibold text-stone-500 tabular-nums">
                  {t('korea.theme.spotCount', {
                    count: curatedSpots.length.toLocaleString(
                      i18n.language?.startsWith('en') ? 'en-US' : 'ko-KR',
                    ),
                  })}
                </span>
              </button>
              {openPods.curated ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <ScenicListViewControls
                    cardGrid={cardGrid}
                    onSetLegacyList={setScenicLegacyList}
                    listLarge={listLarge}
                    onToggleLarge={() => setListLarge((v) => !v)}
                  />
                  <button
                    type="button"
                    onClick={() => togglePodMap('curated')}
                    aria-label={
                      mapPod === 'curated'
                        ? t('korea.theme.scenicToCuratedList')
                        : t('korea.theme.scenicToCuratedMap')
                    }
                    title={
                      mapPod === 'curated'
                        ? t('korea.theme.scenicPodCurated')
                        : t('korea.common.map')
                    }
                    aria-pressed={mapPod === 'curated'}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      mapPod === 'curated'
                        ? 'border-amber-400/90 bg-amber-50 text-amber-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <MapIcon size={13} aria-hidden="true" />
                    {mapPod === 'curated'
                      ? t('korea.theme.scenicPodCurated')
                      : t('korea.common.map')}
                  </button>
                </div>
              ) : null}
            </div>
            {openPods.curated ? (
            <div id="korea-scenic-curated-body" className="space-y-4">
            {curatedSpots.length > 0 ? (
              <p className="text-sm leading-relaxed text-stone-600 break-keep">
                {t('korea.theme.scenicCuratedDisclaimer', {
                  defaultValue: koreaScenicSpotsDisclaimer(),
                })}
              </p>
            ) : null}

            {showCuratedFilterChips ? (
              <div className="space-y-2">
                {!nearActive &&
                (!searchActive || curatedRegionChipsVisible.length > 1) &&
                curatedRegionChipsVisible.length > 0 ? (
                  <FilterChipRow aria-label={t('korea.theme.scenicFilterCuratedRegion')}>
                    {curatedRegionChipsVisible.map((r) => {
                      const active = curatedRegion === r;
                      const pinKey = `c-r-${r}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setCuratedRegion(r),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-50'
                          }
                        >
                          <FilterChipLabel
                            label={r}
                            count={curatedRegionCountsForChips[r]}
                            locale={locale}
                            chipMeta={{ kind: 'major' }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
                {curatedAreaChipsForRow.length > 0 ? (
                  <FilterChipRow
                    aria-label={t('korea.theme.scenicFilterCuratedArea')}
                    className="pl-0.5"
                  >
                    {curatedAreaChipsForRow.map((chip) => {
                      const active = curatedArea === chip.code;
                      const pinKey = `c-a-${chip.code}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setCuratedArea(chip.code),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-stone-400 bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold text-white'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-100'
                          }
                        >
                          <FilterChipLabel
                            label={chip.label}
                            count={curatedAreaCounts[chip.code]}
                            locale={locale}
                            chipMeta={{ kind: 'area', code: chip.code }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
                {curatedClusterChipsForRow.length > 0 ? (
                  <FilterChipRow
                    aria-label={t('korea.theme.scenicFilterCuratedCluster')}
                    className="pl-0.5"
                  >
                    {curatedClusterChipsForRow.map((chip) => {
                      const active = curatedCluster === chip.id;
                      const pinKey = `c-c-${chip.id}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setCuratedCluster(chip.id),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-stone-500 bg-stone-700 px-2.5 py-0.5 text-[11px] font-bold text-white'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-100'
                          }
                        >
                          <FilterChipLabel
                            label={chip.label}
                            count={chip.count}
                            locale={locale}
                            chipMeta={{ kind: 'cluster', clusterId: chip.id }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
                {curatedHubChipsForRow.length > 0 ? (
                  <FilterChipRow
                    aria-label={t('korea.theme.scenicFilterCuratedHub')}
                    className="pl-1"
                  >
                    {curatedHubChipsForRow.map((chip) => {
                      const active = hubId === chip.hubId;
                      const pinKey = `c-h-${chip.hubId}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setHub(chip.hubId),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-amber-500/80 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-950'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-600 hover:bg-stone-50'
                          }
                        >
                          <FilterChipLabel
                            label={chip.label}
                            count={chip.count}
                            locale={locale}
                            chipMeta={{
                              kind: 'hub',
                              code: chip.hubId,
                              hub: resolveCityAttractionHub(chip.hubId),
                            }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
              </div>
            ) : null}

            {cardGrid ? (
              <ScenicSpotCardGrid
                spots={curatedSpotsWithLocalScenicThumbs}
                kmById={curatedKmById}
                onOpen={openSpot}
                favoriteIds={favoriteIds}
                viewedIds={viewedIds}
                onToggleFavorite={handleToggleFavorite}
                locale={locale}
                restLabel={t('korea.theme.scenicSectionCuratedRest')}
                activeId={selectedId}
              />
            ) : (
            <ul
              className={`${listLarge ? 'space-y-3' : 'space-y-2'} [overflow-anchor:none]`}
            >
              {curatedSpotsWithLocalScenicThumbs.map((spot, index) => {
                const groupTitle = String(spot.groupTitle || '').trim();
                const prevSpot = curatedSpotsWithLocalScenicThumbs[index - 1];
                const prevGroup = String(prevSpot?.groupTitle || '').trim();
                const showGroup = Boolean(groupTitle) && groupTitle !== prevGroup;
                const showRestGroup = !groupTitle && Boolean(prevGroup);
                return (
                <li key={`c-${spot.id}`} className="[overflow-anchor:none]">
                  {showGroup ? (
                    <div className="flex items-center gap-2 pb-2 pt-2 text-[12px] font-bold tracking-wide text-stone-700 break-keep">
                      <span className="inline-flex items-center rounded-md bg-amber-100/90 px-2 py-0.5 text-[11px] font-extrabold text-amber-950 border border-amber-300/80">
                        {groupTitle}
                      </span>
                      <span className="h-px flex-1 bg-stone-200/90" />
                    </div>
                  ) : null}
                  {showRestGroup ? (
                    <div className="flex items-center gap-2 pb-2 pt-3 text-[12px] font-bold tracking-wide text-stone-600 break-keep">
                      <span className="inline-flex items-center rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700 border border-stone-200/80">
                        {t('korea.theme.scenicSectionCuratedRest')}
                      </span>
                      <span className="h-px flex-1 bg-stone-200/90" />
                    </div>
                  ) : null}
                  <ScenicListRow
                    spot={spot}
                    large={listLarge}
                    distanceKm={curatedKmById.get(String(spot.id))}
                    onOpen={openSpot}
                    favorited={favoriteIds.has(String(spot.id))}
                    onToggleFavorite={handleToggleFavorite}
                    locale={locale}
                  />
                </li>
                );
              })}
            </ul>
            )}
            {nearActive && (curatedNearHiddenCount > 0 || nearCanWidenRadius) ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {curatedNearHiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setNearListLimit((n) => n + NEAR_LIST_SOFT_MAX)
                    }
                    className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-xs font-bold text-stone-900 hover:bg-amber-100"
                  >
                    {t('korea.theme.scenicShowMoreCurated', {
                      count: curatedNearHiddenCount,
                    })}
                  </button>
                ) : null}
                {nearCanWidenRadius ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = nextNearRadiusStepKm(listNearRadiusKm);
                      if (next == null) return;
                      setNearRadiusOverride(next);
                      setNearListLimit(NEAR_LIST_SOFT_MAX);
                    }}
                    className="inline-flex items-center rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
                  >
                    {t('korea.theme.scenicExpandRadius', {
                      km: nextNearRadiusStepKm(listNearRadiusKm),
                    })}
                  </button>
                ) : null}
              </div>
            ) : null}
            {curatedSpotsWithLocalScenicThumbs.length === 0 ? (
              <p className="text-sm text-stone-500 break-keep">
                {searchActive
                  ? (curatedSearchPool?.length || 0) > 0
                    ? t('korea.theme.scenicEmptyCuratedSearchChip', {
                        query: searchFilter,
                      })
                    : t('korea.theme.scenicEmptyCuratedSearch', {
                        query: searchFilter,
                      })
                  : nearActive
                    ? (curatedNearPool?.length || 0) > 0
                      ? t('korea.theme.scenicEmptyCuratedNearChip', {
                          km: listNearRadiusKm,
                        })
                      : t('korea.theme.scenicEmptyCuratedNear', { km: NEAR_KM })
                    : hubId
                      ? t('korea.theme.scenicEmptyCuratedHub', {
                          hub:
                            hubName ||
                            t('korea.theme.scenicEmptyCuratedHubFallback'),
                        })
                      : curatedArea
                        ? t('korea.theme.scenicEmptyCuratedArea')
                        : t('korea.theme.scenicEmptyCuratedRegion')}
              </p>
            ) : null}
            </div>
            ) : null}
          </section>

          <section aria-labelledby="korea-scenic-heritage-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => togglePodOpen('heritage')}
                aria-expanded={openPods.heritage}
                aria-controls="korea-scenic-heritage-body"
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-stone-800"
              >
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-stone-500 transition-transform ${
                    openPods.heritage ? '' : '-rotate-90'
                  }`}
                  aria-hidden="true"
                />
                <Mountain
                  size={18}
                  className="shrink-0 text-emerald-800"
                  aria-hidden="true"
                />
                <h2
                  id="korea-scenic-heritage-heading"
                  className="text-sm font-bold tracking-tight md:text-base"
                >
                  {t('korea.theme.scenicSectionHeritage')}
                </h2>
                <span className="text-xs font-semibold text-stone-500 tabular-nums">
                  {t('korea.theme.spotCount', {
                    count: heritageSpots.length.toLocaleString(
                      i18n.language?.startsWith('en') ? 'en-US' : 'ko-KR',
                    ),
                  })}
                  {heritageSpots.length !== HERITAGE_TOTAL
                    ? t('korea.theme.nationwideSuffix', {
                        count: HERITAGE_TOTAL.toLocaleString(
                          i18n.language?.startsWith('en') ? 'en-US' : 'ko-KR',
                        ),
                      })
                    : ''}
                </span>
              </button>
              {openPods.heritage ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <ScenicListViewControls
                    cardGrid={cardGrid}
                    onSetLegacyList={setScenicLegacyList}
                    listLarge={listLarge}
                    onToggleLarge={() => setListLarge((v) => !v)}
                  />
                  <button
                    type="button"
                    onClick={() => togglePodMap('heritage')}
                    aria-label={
                      mapPod === 'heritage'
                        ? t('korea.theme.scenicToHeritageList')
                        : t('korea.theme.scenicToHeritageMap')
                    }
                    title={
                      mapPod === 'heritage'
                        ? t('korea.theme.scenicPodHeritage')
                        : t('korea.common.map')
                    }
                    aria-pressed={mapPod === 'heritage'}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      mapPod === 'heritage'
                        ? 'border-amber-400/90 bg-amber-50 text-amber-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <MapIcon size={13} aria-hidden="true" />
                    {mapPod === 'heritage'
                      ? t('korea.theme.scenicPodHeritage')
                      : t('korea.common.map')}
                  </button>
                </div>
              ) : null}
            </div>
            {openPods.heritage ? (
            <div id="korea-scenic-heritage-body" className="space-y-4">
            <p className="text-xs text-stone-500 break-keep">
              {t('korea.theme.scenicHeritageDisclaimer', {
                defaultValue: koreaHeritageScenicDisclaimer(),
              })}
            </p>

            {showHeritageFilterChips ? (
              <div className="space-y-2">
                {!nearActive &&
                (!searchActive || heritageRegionChipsVisible.length > 1) &&
                heritageRegionChipsVisible.length > 0 ? (
                  <FilterChipRow aria-label={t('korea.theme.scenicFilterHeritageRegion')}>
                    {heritageRegionChipsVisible.map((r) => {
                      const active = heritageRegion === r;
                      const pinKey = `h-r-${r}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setHeritageRegion(r),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-50'
                          }
                        >
                          <FilterChipLabel
                            label={r}
                            count={heritageRegionCountsForChips[r]}
                            locale={locale}
                            chipMeta={{ kind: 'major' }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
                {heritageAreaChipsForRow.length > 0 ? (
                  <FilterChipRow
                    aria-label={t('korea.theme.scenicFilterHeritageArea')}
                    className="pl-0.5"
                  >
                    {heritageAreaChipsForRow.map((chip) => {
                      const active = heritageArea === chip.code;
                      const pinKey = `h-a-${chip.code}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setHeritageArea(chip.code),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-stone-400 bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold text-white'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-100'
                          }
                        >
                          <FilterChipLabel
                            label={chip.label}
                            count={heritageAreaCounts[chip.code]}
                            locale={locale}
                            chipMeta={{ kind: 'area', code: chip.code }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
                {heritageCategoryChipsForRow.length > 0 ? (
                  <FilterChipRow
                    aria-label={t('korea.theme.scenicFilterHeritageCategory')}
                    className="pl-1"
                  >
                    {heritageCategoryChipsForRow.map((chip) => {
                      const active = heritageCategory === chip.code;
                      const pinKey = `h-c-${chip.code}`;
                      return (
                        <button
                          key={pinKey}
                          type="button"
                          data-chip-pin={pinKey}
                          onClick={(e) =>
                            runWithChipScrollPin(e.currentTarget, () =>
                              setHeritageCategory(chip.code),
                            )
                          }
                          aria-pressed={active}
                          className={
                            active
                              ? 'inline-flex items-center gap-1 rounded-full border border-amber-500/80 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-950'
                              : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-600 hover:bg-stone-50'
                          }
                        >
                          <FilterChipLabel
                            label={chip.label}
                            count={chip.count}
                            locale={locale}
                            chipMeta={{ kind: 'heritage' }}
                            active={active}
                          />
                        </button>
                      );
                    })}
                  </FilterChipRow>
                ) : null}
              </div>
            ) : null}

            {heritageSpots.length === 0 ? (
              <p className="text-sm text-stone-500 break-keep">
                {searchActive
                  ? (heritageSearchPool?.length || 0) > 0
                    ? t('korea.theme.scenicEmptyHeritageSearchChip', {
                        query: searchFilter,
                      })
                    : t('korea.theme.scenicEmptyHeritageSearch', {
                        query: searchFilter,
                      })
                  : nearActive
                    ? (heritageNearPool?.length || 0) > 0
                      ? t('korea.theme.scenicEmptyHeritageNearChip', {
                          km: NEAR_KM,
                        })
                      : t('korea.theme.scenicEmptyHeritageNear', { km: NEAR_KM })
                    : heritageCategory
                      ? t('korea.theme.scenicEmptyHeritageCategory')
                      : t('korea.theme.scenicEmptyHeritageRegion')}
              </p>
            ) : cardGrid ? (
              <ScenicSpotCardGrid
                spots={heritageSpots}
                kmById={heritageKmById}
                onOpen={openSpot}
                favoriteIds={favoriteIds}
                viewedIds={viewedIds}
                onToggleFavorite={handleToggleFavorite}
                locale={locale}
                activeId={selectedId}
              />
            ) : (
              <ul
                className={`${listLarge ? 'space-y-3' : 'space-y-2'} [overflow-anchor:none]`}
              >
                {heritageSpots.map((spot) => (
                  <li key={`h-${spot.id}`} className="[overflow-anchor:none]">
                    <ScenicListRow
                      spot={spot}
                      large={listLarge}
                      distanceKm={heritageKmById.get(String(spot.id))}
                      onOpen={openSpot}
                      favorited={favoriteIds.has(String(spot.id))}
                      onToggleFavorite={handleToggleFavorite}
                      locale={locale}
                    />
                  </li>
                ))}
              </ul>
            )}
            {nearActive &&
            heritageSpots.length > 0 &&
            (heritageNearHiddenCount > 0 || nearCanWidenRadius) ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {heritageNearHiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setNearListLimit((n) => n + NEAR_LIST_SOFT_MAX)
                    }
                    className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-xs font-bold text-stone-900 hover:bg-amber-100"
                  >
                    {t('korea.theme.scenicShowMoreHeritage', {
                      count: heritageNearHiddenCount,
                    })}
                  </button>
                ) : null}
              </div>
            ) : null}
            </div>
            ) : null}
          </section>

          <section aria-labelledby="korea-scenic-db-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => togglePodOpen('tour')}
                aria-expanded={openPods.tour}
                aria-controls="korea-scenic-tour-body"
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-stone-800"
              >
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-stone-500 transition-transform ${
                    openPods.tour ? '' : '-rotate-90'
                  }`}
                  aria-hidden="true"
                />
                <MapPin
                  size={18}
                  className="shrink-0 text-sky-800"
                  aria-hidden="true"
                />
                <h2
                  id="korea-scenic-db-heading"
                  className="text-sm font-bold tracking-tight md:text-base"
                >
                  {catalogHeadingLabel}
                </h2>
                {nearActive
                  ? dbStatus !== 'loading' && (
                      <span className="text-xs font-semibold text-stone-500 tabular-nums">
                        {t('korea.theme.scenicTourSorted', {
                          count: dbCount.toLocaleString(
                            i18n.language?.startsWith('en') ? 'en-US' : 'ko-KR',
                          ),
                        })}
                      </span>
                    )
                  : scopeCount > 0 || dbStatus === 'ok' || dbCount > 0 ? (
                      <span className="text-xs font-semibold text-stone-500 tabular-nums">
                        {(scopeCount > 0 ? scopeCount : dbCount).toLocaleString(
                          i18n.language?.startsWith('en') ? 'en-US' : 'ko-KR',
                        )}
                        {totalPages > 1 ? ` · ${page}/${totalPages}` : ''}
                      </span>
                    ) : null}
              </button>
              {openPods.tour ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <ScenicListViewControls
                    cardGrid={cardGrid}
                    onSetLegacyList={setScenicLegacyList}
                    listLarge={listLarge}
                    onToggleLarge={() => setListLarge((v) => !v)}
                  />
                  <button
                    type="button"
                    onClick={() => togglePodMap('tour')}
                    aria-label={
                      mapPod === 'tour'
                        ? t('korea.theme.scenicToTourList')
                        : t('korea.theme.scenicToTourMap')
                    }
                    title={
                      mapPod === 'tour'
                        ? t('korea.theme.scenicPodTour')
                        : t('korea.common.map')
                    }
                    aria-pressed={mapPod === 'tour'}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      mapPod === 'tour'
                        ? 'border-amber-400/90 bg-amber-50 text-amber-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <MapIcon size={13} aria-hidden="true" />
                    {mapPod === 'tour'
                      ? t('korea.theme.scenicPodTour')
                      : t('korea.common.map')}
                  </button>
                </div>
              ) : null}
            </div>
            {openPods.tour ? (
            <div id="korea-scenic-tour-body" className="space-y-4">
            <p className="text-xs text-stone-500 break-keep">
              {t('korea.theme.scenicTourAttribution')}
            </p>

            {showTourFilterChips ? (
            <div className="space-y-2">
              {!nearActive &&
              (!searchActive || tourRegionChipsVisible.length > 1) &&
              tourRegionChipsVisible.length > 0 ? (
                <FilterChipRow aria-label={t('korea.theme.scenicFilterTourRegion')}>
                  {tourRegionChipsVisible.map((r) => {
                    const active = tourRegion === r;
                    const pinKey = `t-r-${r}`;
                    return (
                      <button
                        key={pinKey}
                        type="button"
                        data-chip-pin={pinKey}
                        onClick={(e) =>
                          runWithChipScrollPin(e.currentTarget, () =>
                            setTourRegion(r),
                          )
                        }
                        aria-pressed={active}
                        className={
                          active
                            ? 'inline-flex items-center gap-1 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950'
                            : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-50'
                        }
                      >
                        <FilterChipLabel
                          label={r}
                          count={chipCounts.regionCounts?.[r]}
                          locale={locale}
                          chipMeta={{ kind: 'major' }}
                          active={active}
                        />
                      </button>
                    );
                  })}
                </FilterChipRow>
              ) : null}
              {tourAreaChipsForRow.length > 0 ? (
                <FilterChipRow
                  aria-label={t('korea.theme.scenicFilterTourArea')}
                  className="pl-0.5"
                >
                  {tourAreaChipsForRow.map((chip) => {
                    const active = tourArea === chip.code;
                    const pinKey = `t-a-${chip.code}`;
                    return (
                      <button
                        key={pinKey}
                        type="button"
                        data-chip-pin={pinKey}
                        onClick={(e) =>
                          runWithChipScrollPin(e.currentTarget, () =>
                            setTourArea(chip.code),
                          )
                        }
                        aria-pressed={active}
                        className={
                          active
                            ? 'inline-flex items-center gap-1 rounded-full border border-stone-400 bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold text-white'
                            : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-100'
                        }
                      >
                        <FilterChipLabel
                          label={chip.label}
                          count={tourAreaCounts[chip.code]}
                          locale={locale}
                          chipMeta={{ kind: 'area', code: chip.code }}
                          active={active}
                        />
                      </button>
                    );
                  })}
                </FilterChipRow>
              ) : null}
              {(nearActive ||
                !searchActive ||
                tourCat1ChipsVisible.length > 1) &&
              tourCat1ChipsVisible.length > 0 ? (
                <FilterChipRow aria-label={t('korea.theme.scenicFilterTourCat1')}>
                  {tourCat1ChipsVisible.map((chip) => {
                    const active = cat1 === chip.code;
                    const pinKey = `t-c1-${chip.code}`;
                    return (
                      <button
                        key={pinKey}
                        type="button"
                        data-chip-pin={pinKey}
                        onClick={(e) =>
                          runWithChipScrollPin(e.currentTarget, () =>
                            setCat1(chip.code),
                          )
                        }
                        aria-pressed={active}
                        className={
                          active
                            ? 'inline-flex items-center gap-1 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950'
                            : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-50'
                        }
                      >
                        <FilterChipLabel
                          label={chip.label}
                          count={chipCounts.cat1Counts[chip.code]}
                          locale={locale}
                          chipMeta={{ kind: 'tourCat', code: chip.code }}
                          active={active}
                        />
                      </button>
                    );
                  })}
                </FilterChipRow>
              ) : null}
              {(nearActive ||
                !searchActive ||
                tourCat2ChipsVisible.length > 1) &&
              tourCat2ChipsVisible.length > 0 ? (
                <FilterChipRow
                  aria-label={t('korea.theme.scenicFilterTourCatMid', {
                    label: activeCat1Label,
                  })}
                  className="pl-0.5"
                >
                  {tourCat2ChipsVisible.map((chip) => {
                    const active = cat2 === chip.code;
                    const pinKey = `t-c2-${chip.code}`;
                    return (
                      <button
                        key={pinKey}
                        type="button"
                        data-chip-pin={pinKey}
                        onClick={(e) =>
                          runWithChipScrollPin(e.currentTarget, () =>
                            setCat2(chip.code),
                          )
                        }
                        aria-pressed={active}
                        className={
                          active
                            ? 'inline-flex items-center gap-1 rounded-full border border-stone-400 bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold text-white'
                            : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-100'
                        }
                      >
                        <FilterChipLabel
                          label={chip.label}
                          count={chipCounts.cat2Counts[chip.code]}
                          locale={locale}
                          chipMeta={{ kind: 'tourCat', code: chip.code }}
                          active={active}
                        />
                      </button>
                    );
                  })}
                </FilterChipRow>
              ) : null}
              {(nearActive ||
                !searchActive ||
                tourCat3ChipsVisible.length > 1) &&
              tourCat3ChipsVisible.length > 0 ? (
                <FilterChipRow
                  aria-label={t('korea.theme.scenicFilterTourCatSub', {
                    label: activeCat2Label,
                  })}
                  className="pl-1"
                >
                  {tourCat3ChipsVisible.map((chip) => {
                    const active = cat3 === chip.code;
                    const pinKey = `t-c3-${chip.code}`;
                    return (
                      <button
                        key={pinKey}
                        type="button"
                        data-chip-pin={pinKey}
                        onClick={(e) =>
                          runWithChipScrollPin(e.currentTarget, () =>
                            setCat3(chip.code),
                          )
                        }
                        aria-pressed={active}
                        className={
                          active
                            ? 'inline-flex items-center gap-1 rounded-full border border-amber-500/80 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-950'
                            : 'inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-600 hover:bg-stone-50'
                        }
                      >
                        <FilterChipLabel
                          label={chip.label}
                          count={chipCounts.cat3Counts[chip.code]}
                          locale={locale}
                          chipMeta={{ kind: 'tourCat', code: chip.code }}
                          active={active}
                        />
                      </button>
                    );
                  })}
                </FilterChipRow>
              ) : null}
            </div>
            ) : null}

            {dbStatus === 'loading' ? (
              <p className="text-sm text-stone-500 break-keep">{t('korea.common.loading')}</p>
            ) : null}
            {dbStatus === 'error' ? (
              <p className="text-sm text-stone-500 break-keep">
                {t('korea.theme.scenicCatalogLoadError')}
                {dbError ? ` (${dbError})` : ''}.
              </p>
            ) : null}
            {dbStatus === 'empty' &&
            !(
              searchActive &&
              (tourCat1ChipsVisible.length > 0 ||
                tourCat2ChipsVisible.length > 0 ||
                tourCat3ChipsVisible.length > 0)
            ) ? (
              <p className="text-sm text-stone-500 break-keep">
                {searchActive
                  ? t('korea.theme.scenicEmptyTourSearchChip', {
                      query: searchFilter,
                    })
                  : nearActive
                    ? (nearTourPool.length || 0) > 0
                      ? t('korea.theme.scenicEmptyTourNearChip', { km: NEAR_KM })
                      : t('korea.theme.scenicEmptyTourNear', { km: NEAR_KM })
                    : t('korea.theme.scenicEmptyTour')}
              </p>
            ) : null}

            {dbSpots.length > 0 ? (
              cardGrid ? (
                <ScenicSpotCardGrid
                  spots={dbSpotsWithThumbs}
                  kmById={dbKmById}
                  onOpen={openSpot}
                  favoriteIds={favoriteIds}
                  viewedIds={viewedIds}
                  onToggleFavorite={handleToggleFavorite}
                  locale={locale}
                  activeId={selectedId}
                />
              ) : (
              <ul
                className={`${listLarge ? 'space-y-3' : 'space-y-2'} [overflow-anchor:none]`}
              >
                {dbSpotsWithThumbs.map((spot) => (
                  <li key={`d-${spot.id}`} className="[overflow-anchor:none]">
                    <ScenicListRow
                      spot={spot}
                      large={listLarge}
                      distanceKm={dbKmById.get(String(spot.id))}
                      onOpen={openSpot}
                      favorited={favoriteIds.has(String(spot.id))}
                      onToggleFavorite={handleToggleFavorite}
                      locale={locale}
                    />
                  </li>
                ))}
              </ul>
              )
            ) : null}

            {nearActive &&
            dbSpots.length > 0 &&
            dbSpots.length >= nearListLimit &&
            nearTourPool.length > dbSpots.length ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setNearListLimit((n) =>
                      Math.min(n + NEAR_LIST_SOFT_MAX, NEAR_DB_LIST_HARD_MAX),
                    )
                  }
                  className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-xs font-bold text-stone-900 hover:bg-amber-100"
                >
                  {t('korea.theme.scenicTourShowMore')}
                </button>
              </div>
            ) : null}

            {!nearActive && totalPages > 1 && dbSpots.length > 0 ? (
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 disabled:opacity-40"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  {t('korea.theme.paginationPrev')}
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 disabled:opacity-40"
                >
                  {t('korea.theme.paginationNext')}
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            ) : null}
            </div>
            ) : null}
          </section>
            </>
          )}
            </div>
          </div>
        </main>
      </div>

      <button
        type="button"
        aria-label={t('korea.common.scrollToTop')}
        onClick={() => {
          mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className={`fixed bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))] right-3 z-40 flex h-11 items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500 px-3.5 text-white shadow-[0_4px_18px_rgba(245,158,11,0.45)] transition-all duration-300 md:hidden ${
          showScrollTop && !selectedId && !mapOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp
          size={18}
          strokeWidth={2.5}
          className="shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-bold">{t('korea.common.scrollToTop')}</span>
      </button>

      {mapOpen ? (
        <div className="fixed inset-0 z-20 overflow-hidden bg-[#1b1410] pt-[max(4.5rem,calc(env(safe-area-inset-top)+4rem))]">
          <KoreaScenicMap
            className="absolute inset-0 h-full w-full"
            items={mapItems}
            activeSpotId={selectedId ? String(selectedId) : ''}
            focusView={mapFocusView}
            historyKey={
              mapPod === 'curated'
                ? `${mapSessionKey}:curated:${curatedMapDrill.region || ''}:${curatedMapDrill.area || ''}:${curatedMapDrill.cluster || ''}:${curatedMapDrill.hub || ''}`
                : mapPod === 'heritage'
                  ? `${mapSessionKey}:heritage:${heritageMapDrill.region || ''}:${heritageMapDrill.area || ''}:${heritageMapDrill.category || ''}`
                  : mapPod === 'tour'
                    ? `${mapSessionKey}:tour:${tourMapDrill.region || ''}:${tourMapDrill.area || ''}:${tourMapDrill.cat1 || ''}:${tourMapDrill.cat2 || ''}:${tourMapDrill.cat3 || ''}`
                    : `${mapSessionKey}:${mapPod}:${personalTab || ''}:${searchFilter}:${hubId || ''}`
            }
            layoutKey={`immersive:${mapPod}`}
            onSelectPoint={(spotId) => openSpot(spotId)}
            drillChips={activeMapDrillChips}
            onSelectDrillChip={
              activeMapDrillChips ? handleActiveMapDrillChip : undefined
            }
            drillCrumbs={activeMapDrillCrumbs}
            onDrillCrumb={
              activeMapDrillCrumbs ? handleActiveMapDrillCrumb : undefined
            }
            onDrillUp={
              activeMapDrillCrumbs ? handleActiveMapDrillUp : undefined
            }
            drillLevelLabel={activeMapDrillLevelLabel}
            showSpotPins={activeMapShowSpotPins}
            userLocation={
              mapNearOrigin
                ? { lng: mapNearOrigin.lng, lat: mapNearOrigin.lat }
                : null
            }
            locateActive={mapNearActive}
            onLocateSuccess={handleMapLocateSuccess}
            onClearLocate={clearMapNear}
            locale={locale}
          />
        </div>
      ) : null}

      {modalSpot ? (
        <ThemeSpotDetailModal
          spot={modalSpot}
          eyebrow={
            modalSpot?.source === 'cha'
              ? t('korea.common.heritageDetail')
              : t('korea.common.spotDetail')
          }
          returnTo={listReturnTo}
          onClose={closeModal}
          overlayZClass={
            searchActive || mapOpen ? 'z-[60]' : 'z-[55]'
          }
          favorited={
            modalSpot?.id != null && favoriteIds.has(String(modalSpot.id))
          }
          onToggleFavorite={handleToggleFavorite}
          mooniFab
        />
      ) : null}
    </div>
  );
}
