// src/components/PlaceCard/hooks/usePlaceGallery.js
// 🚨 [Fix/New] 수정 이유:
// 1. [Maintain] saveToSmartCache 내 QuotaExceededError 예외 처리 및 자동 청소(Auto-Purge) 로직 '유지' (앱 크래시 완벽 방어)
// 2. [Maintain] Unsplash API 최종 실패 시 기본 대체 이미지를 제공하는 3차 방어막(Fallback) '유지'
// 3. 🚨 [Subtraction] 영문 매핑 사전(FALLBACK_DICTIONARY) '제거' -> 기형적인 로직을 버리고 citiesData.js의 원본 데이터(name_en)를 직접 참조하도록 아키텍처 원복
// 4. 🚨 [New] Unsplash 프로덕션 승인 요건: 다운로드 트래킹(download_location) 호출 및 실제 파일 다운로드 로직(handleDownload) 추가
// 5. 갤러리 사진 숨기기(로컬) · 신고(insert) · 관리자 제거는 gallery-moderate

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { apiClient } from '../../../pages/Home/lib/apiClient';
import { TRAVEL_SPOTS } from '../../../pages/Home/data/travelSpots';
import { citiesData } from '../../../pages/Home/data/citiesData';
import { supabase } from '../../../shared/api/supabase';
import { trackGalleryPhotoReport } from '../../../shared/analytics/galleryPhotoReport';
import {
  GALLERY_REPORT_REASONS,
  buildPersistPlaceGalleryArgs,
  commitGalleryPersistRpc,
  droppedGalleryIds,
  galleryAdminFromProbe,
  galleryModerateFailureReason,
  galleryPersistDropsStoredImages,
  galleryReportErrorReason,
  imagesForGalleryPersist,
  freshGalleryImagesForAppend,
  isThinStockOnlyGallery,
  emptyGalleryExclusionSets,
  galleryExclusionKeySets,
  galleryImageUrl,
  galleryUrlKey,
  resolveGalleryPersistPlaceId,
  resolveLoadedStatsPersistSnapshot,
  skipPersistPlaceGalleryReplaceReason,
  sessionCacheAfterDroppedIds,
  unionGalleryExclusionSets,
  withoutDroppedGalleryImages,
  withoutExcludedGalleryImages,
} from '../../../shared/api/placeGalleryPersist';
import { buildPlaceDbIdCandidates, getPlaceStableKey, getPlaceStatsId } from '../../../utils/travelSpotResolve';
import { isPlaceGalleryPhotoCreditEnabled } from '../../../utils/placeGalleryPhotoCreditFlag';
import {
  resolveTourApiPlace,
  shouldUseTourApiGalleryForPlace,
} from '../../../utils/tourApiMatch';
import { resolveTourGalleryContentId } from '../../../utils/gateoManualTourContentId.js';
import {
  fetchUnsplashStockForGallery,
  galleryLoadFailedAfterEmptyFetch,
} from '../../../utils/galleryFetchEmptyOutcome.js';
import { lookupKoreaTourAttractionByTitle } from '../../../pages/Home/lib/koreaTourAttractions';
import {
  lookupLocalScenicMemberOverlayForSpot,
  lookupLocalScenicPhotoByContentId,
} from '../../../pages/Home/lib/koreaLocalScenicLists';
import { getVisibleKoreaScenicSpotByPlaceSlug } from '../../../pages/Home/lib/placeScenicGateway.js';
import { resolveScenicGalleryUrlsIfEnabled } from '../../../pages/Home/lib/placeScenicPlaceLinksRollout';
import {
  buildKoreaScenicSsotGalleryImage,
  galleryCacheHasScenicSsotUrl,
  partitionGalleryOfficialBeforeStock,
  prependScenicSsotHeroes,
  scenicSsotUrlIsSelfHosted,
  shouldSuppressKoreanScenicGalleryStock,
  stripGalleryStockImages,
} from '../../../utils/galleryKoreanOfficialStock.js';
import { fetchTourApiGallery } from '../../../utils/fetchTourApiGallery';
import { isSparseTourApiGallery } from '../../../utils/tourApiPhotoRank';
import { filterOutSinglePersonPortraits, pickPlaceStatsGalleryRow } from '../../../utils/galleryPortraitFilter';
import { pickKoreanNameGallery } from '../../../utils/placeStatsNameGallery.js';
import { lookupTourContentIdByName } from '../../../utils/tourKeywordPick.js';
import { resolveGalleryStockQuery, isLatinPlaceName } from '../../../pages/Home/lib/uiPlaceAssetQuery.js';
import {
  GALLERY_MAX_IMAGES,
  capPersistedGalleryImages,
  filterGalleryImagesForPersist,
  filterGalleryIncomingForSave,
  galleryReplaceOmitsOnlyAllowed,
  galleryTargetRequiresPositivePersist,
  galleryUnsplashSearchQuery,
  planThinStockGalleryPersist,
  resolveGallerySaveTarget,
  unsplashGallerySearchPage,
} from '../../../utils/gallerySaveGuard.js';
import { isLegacyMishealPlaceStatsId } from '../../../pages/Home/lib/legacyMishealPlaceSlugs.js';
import { KO_GALLERY_QUERY_OVERRIDES } from '../../../pages/Home/lib/koreaPlaceMatchDictionary.js';
import { isJoseonRoyalTombGallerySlug } from '../../../pages/Home/lib/joseonRoyalTombsSearch.js';
import { curatedPlaceGallery } from '../../../data/curatedPlaceGalleries.js';
import { useLocale } from '../../../i18n/LocaleProvider';
import { applyPlaceGalleryPhotoOrderOverrides } from '../../../utils/placeGalleryPhotoOrderOverrides.js';
import {
  GALLERY_SWR_TTL_MS,
  addGalleryHiddenId,
  filterHiddenGalleryIncoming,
  gallerySwrStampKey,
  mergeGalleryFreshKeepHero,
  readGalleryHiddenIds,
  shouldRunGalleryStockSwr,
} from '../../../utils/galleryCachePolicy';
import {
  clearGalleryAttributionReturnState,
  consumeGalleryAttributionReturnState,
  findImageForReturnState,
  readGalleryAttributionReturnState,
} from '../common/galleryAttributionNavigation';

/** v1.25 — client save guard · stable hidden-id localStorage keys */
const CACHE_VERSION = 'v1.25';
const CACHE_TTL = 1000 * 60 * 60 * 24;

/** fetchPexelsBatch 1회 호출당 최대 신규 장수 */
const GALLERY_PEXELS_BATCH_LIMIT = 20;

// 🚨 [Fix] 오지/자연경관 등 citiesData에 영문명이 없는 경우를 위한 Fallback Dictionary 복구
const FALLBACK_DICTIONARY = {
  "에베레스트": "Mount Everest",
  "에베레스트 베이스캠프": "Everest Base Camp",
  "트리스탄 다 쿠냐": "Tristan da Cunha",
  "칼라 타파르": "Kala Patthar",
  "남극점": "South Pole",
  "맥머도 기지": "McMurdo Station",
  "세종과학기지": "King Sejong Station",
  "장보고과학기지": "Jang Bogo Station",
  "아문센-스콧 남극점 기지": "Amundsen-Scott South Pole Station",
  "파타고니아": "Patagonia",
  "우수아이아": "Ushuaia",
  "사하라 사막": "Sahara Desert",
  "아마존 분지": "Amazon Basin",
  "갈라파고스": "Galapagos Islands",
  "이스터 섬": "Easter Island",
  "사바": "Sabah",
  "사바섬": "Sabah",
  "세렝게티": "Serengeti",
  "통가": "Tonga",
  "투발루": "Tuvalu",
  "키리바시": "Kiribati",
  "팔라우": "Palau",
  "바누아투": "Vanuatu",
  "피지": "Fiji",
  "나이아가라 폭포": "Niagara Falls",
  "나이아가라": "Niagara Falls",
  "나이야 가라": "Niagara Falls"
};

/** 지명 단독 검색 시 결과가 빈약한 장소 — 국가/광역 키워드로 대체 */
const GALLERY_QUERY_OVERRIDES = {
  yap: {
    primary: 'Federated States of Micronesia',
    backup: 'Micronesia island tropical ocean landscape',
  },
  /**
   * "Clark Philippines"는 마닐라·비사야·바탄 스톡이 섞인다.
   * 클락 프리포트·앙헬레스·팜팡가·CRK로 좁힌다. 마닐라·비사야·바탄·세부·보라카이는 넣지 않는다.
   */
  clark: {
    primary: 'Clark Freeport Pampanga Philippines',
    backup: 'Clark International Airport Angeles City Pampanga',
  },
  ...KO_GALLERY_QUERY_OVERRIDES,
};

/** 쿼리 오버라이드가 있어도 place_stats를 쓰는 slug — 오버라이드만으로 DB 생략 금지 */
const GALLERY_DB_SKIP_SLUGS = new Set(['yap', 'gongjicheon']);

/** Pexels 백필·더보기용 보조 검색어 (Unsplash primary는 건드리지 않음) */
const GALLERY_PEXELS_EXTRA_QUERIES = {
  'whakarewarewa-village': [
    'Whakarewarewa geothermal village',
    'Rotorua Maori village New Zealand',
  ],
};

/** Unsplash primary·backup 0건일 때만 시도 — primary 오버라이드 금지(slug DB 회귀 방지) */
const GALLERY_UNSPLASH_EXTRA_QUERIES = {
  'whakarewarewa-village': [
    'Rotorua Maori village New Zealand',
    'Whakarewarewa geothermal village',
  ],
};

const GALLERY_THIN_STOCK_REFETCH_MAX = 7;

const GALLERY_REFRESH_COOLDOWN_MS = 30_000;
/** place_stats / Unsplash 등 TourAPI 이후 단계 hang 시 스켈레톤 고착 방지 */
const GALLERY_LOAD_SAFETY_MS = 28_000;
const PLACE_STATS_QUERY_MS = 8_000;
const SCENIC_GALLERY_URL_VERIFY_MS = 8_000;

/** SSOT scenic URLs — load probe before gallery cache (broken CDN links). */
function probeLoadableImageUrl(url, timeoutMs = SCENIC_GALLERY_URL_VERIFY_MS) {
  return new Promise((resolve) => {
    const src = String(url || '').trim();
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      img.src = '';
      resolve(ok ? src : null);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = src;
  });
}

async function filterLoadableScenicGalleryUrls(urls) {
  const list = Array.isArray(urls) ? urls : [];
  if (!list.length) return [];
  const trusted = list.filter((url) => scenicSsotUrlIsSelfHosted(url));
  const toProbe = list.filter((url) => !scenicSsotUrlIsSelfHosted(url));
  const probed = toProbe.length
    ? (await Promise.all(toProbe.map((url) => probeLoadableImageUrl(url)))).filter(Boolean)
    : [];
  return [...trusted, ...probed];
}

function tourOfficialGalleryFromPin(...locs) {
  for (const loc of locs) {
    if (!loc || typeof loc !== 'object') continue;
    if (Array.isArray(loc.galleryUrls) && loc.galleryUrls.length >= 1) {
      return loc.galleryUrls.map((url) => String(url || '').trim()).filter(Boolean);
    }
    const img = String(loc.imageUrl || loc.thumbUrl || '').trim();
    if (img) return [img];
  }
  return [];
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timeout ${ms}ms`)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function isTourApiGalleryImage(img) {
  if (!img || typeof img !== 'object') return false;
  if (img.source === 'tourapi') return true;
  return String(img.id ?? '').startsWith('tourapi');
}

function filterGalleryForTourApiPolicy(images, allowTourApi) {
  if (allowTourApi || !Array.isArray(images)) return images;
  return images.filter((img) => !isTourApiGalleryImage(img));
}

/** place_stats가 TourAPI 위주면 soft는 스톡 API로 갱신(절약은 세션·스톡 DB 히트) */
function isTourApiDominantGallery(images) {
  const list = Array.isArray(images) ? images.filter(Boolean) : [];
  if (list.length === 0) return false;
  const tourCount = list.filter(isTourApiGalleryImage).length;
  return tourCount / list.length >= 0.5;
}

function resolveGalleryStablePlaceKey(locationSource) {
  if (!locationSource) return '';
  if (typeof locationSource === 'object') {
    return (
      getPlaceStableKey(locationSource) ||
      String(locationSource.slug || locationSource.id || locationSource.name || '').trim()
    );
  }
  return String(locationSource).trim();
}

function isPexelsGalleryImage(img) {
  if (!img || typeof img !== 'object') return false;
  if (img.source === 'pexels') return true;
  return String(img.id ?? '').startsWith('pexels');
}

function galleryHasPexels(images) {
  return Array.isArray(images) && images.some(isPexelsGalleryImage);
}

function galleryRemainingSlots(images, max = GALLERY_MAX_IMAGES) {
  const len = Array.isArray(images) ? images.filter(Boolean).length : 0;
  return Math.max(0, max - len);
}

function capGalleryImages(images, max = GALLERY_MAX_IMAGES) {
  const list = Array.isArray(images) ? images.filter(Boolean) : [];
  return list.length <= max ? list : list.slice(0, max);
}

function needsPexelsBackfill(images, thumbnailOnly, suppressStock = false) {
  if (thumbnailOnly || suppressStock) return false;
  if (!Array.isArray(images) || images.length === 0) return false;
  if (galleryRemainingSlots(images) <= 0) return false;
  return !galleryHasPexels(images);
}

function shouldMergePexelsStock({
  thumbnailOnly,
  forceRefresh,
  results,
  existingImages,
  suppressStock = false,
}) {
  if (thumbnailOnly || suppressStock) return false;
  if (galleryRemainingSlots(existingImages) <= 0) return false;
  const existing = Array.isArray(existingImages) ? existingImages : [];
  const batch = Array.isArray(results) ? results : [];
  if (forceRefresh) return true;
  if (!galleryHasPexels(existing) && !galleryHasPexels(batch)) return true;
  return batch.length <= 15;
}

function isThinStockGallery(images) {
  return isThinStockOnlyGallery(images, GALLERY_THIN_STOCK_REFETCH_MAX);
}

function resolvePexelsQueries(primaryQuery, backupQuery, koreanName, spotSlug) {
  const extras = spotSlug ? (GALLERY_PEXELS_EXTRA_QUERIES[spotSlug] || []) : [];
  const extraName = isLatinPlaceName(koreanName) ? koreanName : '';
  return [...new Set([primaryQuery, backupQuery, ...extras, extraName].filter(Boolean))];
}

async function fetchPlaceUnsplash(accessKey, query, page) {
  const { images } = await fetchUnsplashStockForGallery(accessKey, query, page);
  return images;
}

function mergeGalleryAppend(existing, incoming, max = GALLERY_MAX_IMAGES) {
  const cappedExisting = capGalleryImages(existing, max);
  const existingIds = new Set(cappedExisting.map((img) => img.id));
  const fresh = (incoming || []).filter((img) => img?.id && !existingIds.has(img.id));
  if (!fresh.length) return { merged: cappedExisting, added: 0 };
  const slots = galleryRemainingSlots(cappedExisting, max);
  if (slots <= 0) return { merged: cappedExisting, added: 0 };
  const toAdd = fresh.slice(0, slots);
  return { merged: [...cappedExisting, ...toAdd], added: toAdd.length };
}

function readGallerySwrAt(placeKey) {
  if (!placeKey) return 0;
  try {
    const n = Number(localStorage.getItem(gallerySwrStampKey(CACHE_VERSION, placeKey)));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function writeGallerySwrAt(placeKey, at = Date.now()) {
  if (!placeKey) return;
  try {
    localStorage.setItem(gallerySwrStampKey(CACHE_VERSION, placeKey), String(at));
  } catch {
    /* quota — next visit may SWR again */
  }
}

function readHiddenGalleryIds(placeKey) {
  if (!placeKey) return new Set();
  try {
    return readGalleryHiddenIds(placeKey, localStorage);
  } catch {
    return new Set();
  }
}

function addHiddenGalleryId(placeKey, imageId) {
  if (!placeKey || !imageId) return false;
  try {
    return addGalleryHiddenId(placeKey, imageId, localStorage);
  } catch {
    return false;
  }
}

async function fetchPexelsBatch(apiKey, queries, page, limit = GALLERY_PEXELS_BATCH_LIMIT) {
  const seenPexelsIds = new Set();
  const merged = [];
  for (const query of queries) {
    if (merged.length >= limit) break;
    const images = await apiClient.fetchPexelsImages(apiKey, query, page);
    if (!images?.length) continue;
    for (const img of images) {
      if (merged.length >= limit) break;
      if (!seenPexelsIds.has(img.id)) {
        seenPexelsIds.add(img.id);
        merged.push(img);
      }
    }
  }
  return merged;
}

export const usePlaceGallery = (locationSource, options = {}) => {
  const { enabled = true, thumbnailOnly = false } = options;
  const { locale } = useLocale();
  const [images, setImages] = useState([]);
  /** 장소가 있으면 fetch 전까지도 true — TourAPI 대기 중 빈 블랙 화면 방지 */
  const [isImgLoading, setIsImgLoading] = useState(
    () => Boolean(enabled && locationSource),
  );
  /** 더보기(append) 전용 — 기존 그리드를 스켈레톤으로 바꾸지 않음 */
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedImg, setSelectedImg] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isGalleryAdmin, setIsGalleryAdmin] = useState(false);

  const adminProbeSeqRef = useRef(0);
  useEffect(() => {
    let cancel = false;
    const applyAdminProbe = (session) => {
      const seq = ++adminProbeSeqRef.current;
      const hasUser = Boolean(session?.user);
      if (!hasUser) {
        const next = galleryAdminFromProbe({
          seq,
          latestSeq: adminProbeSeqRef.current,
          hasUser: false,
          error: null,
          data: null,
        });
        if (!cancel && next !== null) setIsGalleryAdmin(next);
        return;
      }
      void supabase.rpc('am_i_app_admin', { p_scope: 'gallery' }).then(({ data, error }) => {
        const next = galleryAdminFromProbe({
          seq,
          latestSeq: adminProbeSeqRef.current,
          hasUser: true,
          error,
          data,
        });
        if (cancel || next === null) return;
        setIsGalleryAdmin(next);
      });
    };
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      applyAdminProbe(session);
    });
    return () => {
      cancel = true;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  /** 같은 영문 쿼리를 쓰는 서로 다른 장소 구분 + in-flight 요청 무효화 */
  const lastFetchKeyRef = useRef(null);
  const galleryLoadSeqRef = useRef(0);
  /** 공유 upsert·관리자 PATCH용 — 숨김 필터 미적용(storage) */
  const allImagesRef = useRef([]);
  const unsplashPageRef = useRef(1);
  const pexelsPageRef = useRef(0);
  const currentKoreanNameRef = useRef('');
  const currentQueryRef = useRef('');
  const currentPlaceKeyRef = useRef('');
  /** pickPlaceStatsGalleryRow가 고른 행. alias(dbStatsId)로 쓰지 않는다. */
  const loadedStatsPlaceIdRef = useRef('');
  const galleryExclusionRef = useRef(emptyGalleryExclusionSets());
  const exclusionPlaceRef = useRef('');
  const exclusionLoadSeqRef = useRef(0);
  const loadGalleryExclusionsRef = useRef(async () => {});
  /** place_stats SELECT gallery_urls — replace no-op·Tour→스톡 덮어쓰기 방지 */
  const loadedStatsGalleryRef = useRef(null);
  const canonicalStatsIdRef = useRef('');
  /** 여행지(slug/id)별 갤러리 새로고침 쿨타임 — 장소 전환 시 다른 여행지에 영향 없음 */
  const lastRefreshAtByPlaceRef = useRef(new Map());

  const ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY;
  const PEXELS_KEY = import.meta.env.VITE_PEXELS_API_KEY;

  const sourceName = locationSource && typeof locationSource === 'object' ? locationSource.name : locationSource;
  const sourceId = locationSource && typeof locationSource === 'object' ? locationSource.id : null;
  const stablePlaceKey = useMemo(
    () => resolveGalleryStablePlaceKey(locationSource),
    [
      typeof locationSource === 'object' && locationSource
        ? getPlaceStableKey(locationSource) || locationSource.slug || locationSource.id || locationSource.name
        : locationSource,
    ],
  );

  const loadFromSmartCache = (key) => {
    const cachedItem = sessionStorage.getItem(key);
    if (!cachedItem) return null;
    try {
      const parsed = JSON.parse(cachedItem);
      if (parsed.version !== CACHE_VERSION) {
        sessionStorage.removeItem(key);
        return null;
      }
      if (Date.now() - parsed.timestamp > CACHE_TTL) {
        sessionStorage.removeItem(key);
        return null;
      }
      return parsed.data;
    } catch {
      sessionStorage.removeItem(key);
      return null;
    }
  };

  const saveToSmartCache = (key, data) => {
    const payload = { version: CACHE_VERSION, timestamp: Date.now(), data: data };
    try {
      sessionStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.message.includes('quota')) {
        console.warn('⚠️ SessionStorage full. Auto-Purging gallery caches...');

        const keysToRemove = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith('days_gallery_')) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach(k => sessionStorage.removeItem(k));

        try {
          sessionStorage.setItem(key, JSON.stringify(payload));
        } catch (retryError) {
          console.error('🚨 Cache save failed post-purge. Skipping cache.', retryError);
        }
      } else {
        console.error('🚨 Unexpected Cache Error:', e);
      }
    }
  };

  const syncGalleryViewFromStorage = useCallback((placeKey = currentPlaceKeyRef.current) => {
    const view = filterHiddenGalleryIncoming(
      allImagesRef.current,
      readHiddenGalleryIds(placeKey),
    );
    setImages(view);
    return view;
  }, []);

  // storage 갱신 후 view만 숨김 필터 적용 (upsert는 allImagesRef = storage)
  const galleryOrderSlug = useMemo(() => {
    if (typeof locationSource === 'object' && locationSource?.slug) {
      return String(locationSource.slug).trim().toLowerCase();
    }
    return '';
  }, [
    typeof locationSource === 'object' && locationSource
      ? String(locationSource.slug || '').trim().toLowerCase()
      : '',
  ]);

  const processAndSetImages = useCallback(
    (rawImages) => {
      rawImages = applyPlaceGalleryPhotoOrderOverrides(galleryOrderSlug, rawImages, {
        locale,
      });
      // Pexels 보강은 화면에만 있고 place_stats에는 없다. 관리자 제거는 exclusion으로 다시 붙지 않게 한다.
      const storage = capGalleryImages(
        filterOutSinglePersonPortraits(
          withoutExcludedGalleryImages(rawImages, galleryExclusionRef.current),
        ),
      );
      if (!storage.length) {
        allImagesRef.current = [];
        setImages([]);
        return storage;
      }
      allImagesRef.current = storage;
      syncGalleryViewFromStorage(currentPlaceKeyRef.current);
      return storage;
    },
    [syncGalleryViewFromStorage, galleryOrderSlug, locale],
  );

  loadGalleryExclusionsRef.current = async (placeId) => {
    const id = String(placeId || '').trim();
    if (!id) return;
    if (exclusionPlaceRef.current !== id) {
      galleryExclusionRef.current = emptyGalleryExclusionSets();
      exclusionPlaceRef.current = id;
    }
    const seq = ++exclusionLoadSeqRef.current;
    const { data, error } = await supabase.rpc('gallery_active_exclusion_keys', {
      p_place_id: id,
    });
    if (seq !== exclusionLoadSeqRef.current || exclusionPlaceRef.current !== id) return;
    if (error) return;
    galleryExclusionRef.current = unionGalleryExclusionSets(
      galleryExclusionKeySets(data),
      galleryExclusionRef.current,
    );
    const next = withoutExcludedGalleryImages(allImagesRef.current, galleryExclusionRef.current);
    if (next.length === allImagesRef.current.length) return;
    processAndSetImages(allImagesRef.current);
    if (thumbnailOnly) return;
    const placeKeyPart = currentPlaceKeyRef.current;
    const primaryQuery = currentQueryRef.current;
    if (!placeKeyPart || !primaryQuery) return;
    saveToSmartCache(
      `days_gallery_${encodeURIComponent(placeKeyPart)}_${primaryQuery}`,
      allImagesRef.current,
    );
  };

  const fetchImages = useCallback(async (forceRefresh = false) => {
    if (!locationSource) {
      setIsImgLoading(false);
      setIsRefreshing(false);
      setLoadFailed(false);
      return;
    }

    let targetSpot = locationSource;

    if (typeof locationSource === 'string') {
        let found = TRAVEL_SPOTS.find(s => s.name === locationSource);
        if (!found) found = citiesData.find(s => s.name === locationSource);
        if (found) targetSpot = found;
    } else if (typeof locationSource === 'object') {
      if (!locationSource.name_en) {
        let foundInMaster = TRAVEL_SPOTS.find(s =>
          s.name === sourceName || (sourceId && s.id === sourceId)
        );
        if (!foundInMaster) {
           foundInMaster = citiesData.find(s => s.name === sourceName);
        }
        if (foundInMaster) targetSpot = foundInMaster;
      }
    }

    let primaryQuery = '';
    let backupQuery = '';
    let koreanName = '';

    if (typeof targetSpot === 'object') {
        const locCat = typeof locationSource === 'object' ? locationSource : null;
        const resolved = resolveGalleryStockQuery(
          {
            ...targetSpot,
            galleryRegionSpot:
              targetSpot.galleryRegionSpot || locCat?.galleryRegionSpot || null,
            placeCategory: targetSpot.placeCategory || locCat?.placeCategory,
            tourCategory: targetSpot.tourCategory || locCat?.tourCategory,
            parentCity: targetSpot.parentCity || locCat?.parentCity,
            stayAdmin: targetSpot.stayAdmin || locCat?.stayAdmin,
          },
          FALLBACK_DICTIONARY,
        );
        primaryQuery = resolved.primaryQuery;
        backupQuery = resolved.backupQuery;
        koreanName = resolved.koreanName;
    } else {
        const resolved = resolveGalleryStockQuery({ name: String(targetSpot) }, FALLBACK_DICTIONARY);
        primaryQuery = resolved.primaryQuery;
        koreanName = resolved.koreanName;
    }

    primaryQuery = primaryQuery.trim();
    const slugOverride =
      typeof targetSpot === 'object' && targetSpot?.slug
        ? GALLERY_QUERY_OVERRIDES[targetSpot.slug]
        : null;
    const spotSlugForDb =
      typeof targetSpot === 'object' && targetSpot?.slug
        ? String(targetSpot.slug).trim().toLowerCase()
        : '';
    const curatedSlug =
      spotSlugForDb ||
      (typeof locationSource === 'object' && locationSource?.slug
        ? String(locationSource.slug).trim().toLowerCase()
        : '');
    const curatedImages = curatedPlaceGallery(curatedSlug);
    if (curatedImages) {
      currentPlaceKeyRef.current = curatedSlug;
      processAndSetImages(curatedImages);
      lastFetchKeyRef.current = `curated|${curatedSlug}`;
      setIsImgLoading(false);
      setIsRefreshing(false);
      setLoadFailed(false);
      return;
    }
    const joseonTombGallery = isJoseonRoyalTombGallerySlug(spotSlugForDb);
    if (slugOverride) {
      primaryQuery = slugOverride.primary;
      backupQuery = slugOverride.backup || backupQuery;
    }
    const galleryTarget = resolveGallerySaveTarget(
      typeof targetSpot === 'object' ? targetSpot : { name: String(targetSpot || koreanName || '') },
      spotSlugForDb,
    );
    const unsplashQuery = galleryUnsplashSearchQuery(primaryQuery, galleryTarget);
    const unsplashBackupQuery = galleryUnsplashSearchQuery(backupQuery, galleryTarget);

    // 라틴 스톡 쿼리가 없어도 place_stats·TourAPI는 계속한다. 빈 쿼리 Unsplash는 인물 오탐.
    if (!primaryQuery && !String(koreanName || '').trim()) {
      setIsImgLoading(false);
      setIsRefreshing(false);
      setLoadFailed(false);
      return;
    }

    const placeKey =
      typeof locationSource === 'object' && locationSource
        ? getPlaceStableKey(locationSource)
        : typeof targetSpot === 'object' && targetSpot
          ? String(targetSpot.slug || targetSpot.id || targetSpot.name || '').trim()
          : String(koreanName || primaryQuery).trim();
    const stablePlaceKey = placeKey || koreanName || primaryQuery;
    const dbStatsId =
      typeof locationSource === 'object' && locationSource
        ? getPlaceStatsId(locationSource)
        : koreanName;
    const dbCandidates =
      typeof locationSource === 'object' && locationSource
        ? buildPlaceDbIdCandidates(locationSource)
        : koreanName
          ? [koreanName]
          : [];
    const fetchKey = `${stablePlaceKey}|${primaryQuery}`;

    // 상태 저장을 통한 삭제 시 활용
    currentPlaceKeyRef.current = stablePlaceKey;
    currentKoreanNameRef.current = dbStatsId || koreanName;
    currentQueryRef.current = primaryQuery;
    const nextCanonicalId = String(dbStatsId || '').trim();
    if (canonicalStatsIdRef.current !== nextCanonicalId) {
      loadedStatsPlaceIdRef.current = '';
      loadedStatsGalleryRef.current = null;
    }
    canonicalStatsIdRef.current = nextCanonicalId;
    void loadGalleryExclusionsRef.current(
      resolveGalleryPersistPlaceId(loadedStatsPlaceIdRef.current, nextCanonicalId),
    );

    const CACHE_KEY = thumbnailOnly
      ? `days_gallery_thumb_${encodeURIComponent(stablePlaceKey)}`
      : `days_gallery_${encodeURIComponent(stablePlaceKey)}_${primaryQuery}`;

    // 이미 성공한 동일 키 + 이미지가 있을 때만 스킵 (시작 전 마킹하면 hang 후 재시도 불가)
    if (
      !forceRefresh &&
      lastFetchKeyRef.current === fetchKey &&
      allImagesRef.current.length > 0
    ) {
      processAndSetImages(allImagesRef.current);
      setIsImgLoading(false);
      setIsRefreshing(false);
      setLoadFailed(false);
      return;
    }

    const runId = ++galleryLoadSeqRef.current;
    const hadImagesAtStart = allImagesRef.current.length > 0;
    let safetyTimer = null;

    if (forceRefresh) {
      // 더보기: 기존 TourAPI/캐시 사진을 유지한 채 Unsplash만 append
      setIsRefreshing(true);
      if (!hadImagesAtStart) setIsImgLoading(true);
    } else {
      setIsImgLoading(true);
      setIsRefreshing(false);
      setImages([]);
      setLoadFailed(false);
    }

    const tourPlaceCandidate =
      typeof targetSpot === 'object' && targetSpot
        ? targetSpot
        : typeof locationSource === 'object' && locationSource
          ? locationSource
          : { name: koreanName, slug: stablePlaceKey };
    const tourPlaceWithCategory =
      typeof tourPlaceCandidate === 'object' && tourPlaceCandidate
        ? {
            ...tourPlaceCandidate,
            ...(typeof locationSource === 'object' && locationSource?.placeCategory
              ? {
                  placeCategory:
                    tourPlaceCandidate.placeCategory || locationSource.placeCategory,
                  tourCategory: tourPlaceCandidate.tourCategory || locationSource.tourCategory,
                  contentId: tourPlaceCandidate.contentId || locationSource.contentId,
                  parentCity: tourPlaceCandidate.parentCity || locationSource.parentCity,
                  stayAdmin: tourPlaceCandidate.stayAdmin || locationSource.stayAdmin,
                }
              : {}),
          }
        : tourPlaceCandidate;
    const resolvedTourMapping =
      resolveTourApiPlace(tourPlaceWithCategory) ||
      (typeof locationSource === 'object' ? resolveTourApiPlace(locationSource) : null) ||
      (koreanName ? resolveTourApiPlace(koreanName) : null);
    const tourGalleryLocations = [
      typeof targetSpot === 'object' && targetSpot ? targetSpot : null,
      typeof locationSource === 'object' && locationSource ? locationSource : null,
    ];
    const allowTourApiGallery = shouldUseTourApiGalleryForPlace(
      tourGalleryLocations,
      resolvedTourMapping,
    );
    let tourMapping = allowTourApiGallery ? resolvedTourMapping : null;
    if (allowTourApiGallery && !tourMapping?.contentId) {
      const loc =
        (typeof targetSpot === 'object' && targetSpot) ||
        (typeof locationSource === 'object' && locationSource) ||
        null;
      const hubId = String(loc?.hubId || '').trim();
      const placeName = String(loc?.name || koreanName || '').trim();
      if (hubId && placeName) {
        const row = await lookupKoreaTourAttractionByTitle({
          title: placeName,
          hubId,
        });
        const foundId = String(row?.contentId || '').trim();
        if (/^\d{1,32}$/.test(foundId)) {
          tourMapping = {
            slug: tourMapping?.slug || null,
            photoKeyword: tourMapping?.photoKeyword || placeName.slice(0, 80),
            photoKeywords: tourMapping?.photoKeywords || [
              `${placeName} 전경`.slice(0, 80),
            ],
            contentId: foundId,
            title: tourMapping?.title || placeName,
            curated: Boolean(tourMapping?.curated),
          };
        }
      }
      if (!tourMapping?.contentId && placeName) {
        const foundId = await lookupTourContentIdByName(placeName);
        if (/^\d{1,32}$/.test(foundId)) {
          tourMapping = {
            slug: tourMapping?.slug || null,
            photoKeyword: tourMapping?.photoKeyword || placeName.slice(0, 80),
            photoKeywords: tourMapping?.photoKeywords || [
              `${placeName} 전경`.slice(0, 80),
            ],
            contentId: foundId,
            title: tourMapping?.title || placeName,
            curated: Boolean(tourMapping?.curated),
          };
        }
      }
    }
    const galleryTourContentId = resolveTourGalleryContentId(tourMapping?.contentId);
    const hasOfficialTourContentId = Boolean(galleryTourContentId);

    const localScenicOverlay = lookupLocalScenicMemberOverlayForSpot(
      typeof tourPlaceWithCategory === 'object' && tourPlaceWithCategory
        ? {
            hubId: tourPlaceWithCategory.hubId || locationSource?.hubId,
            attractionName: koreanName,
            name: koreanName,
          }
        : null,
    );
    const contentThumb = lookupLocalScenicPhotoByContentId(
      tourMapping?.contentId ||
        (typeof locationSource === 'object' ? locationSource?.contentId : null),
    );
    const koreaScenicSpotGallery = resolveScenicGalleryUrlsIfEnabled(locationSource);
    const scenicSpotForGallery = spotSlugForDb
      ? getVisibleKoreaScenicSpotByPlaceSlug(spotSlugForDb)
      : null;
    const pinOfficialGallery = tourOfficialGalleryFromPin(
      typeof locationSource === 'object' ? locationSource : null,
      typeof targetSpot === 'object' ? targetSpot : null,
    );
    const localScenicOfficialGallery =
      Array.isArray(localScenicOverlay?.galleryUrls) &&
      localScenicOverlay.galleryUrls.length >= 1
        ? localScenicOverlay.galleryUrls
        : Array.isArray(contentThumb?.galleryUrls) && contentThumb.galleryUrls.length >= 1
          ? contentThumb.galleryUrls
          : koreaScenicSpotGallery.length >= 1
            ? koreaScenicSpotGallery
            : pinOfficialGallery.length >= 1
              ? pinOfficialGallery
              : null;

    const clearSafety = () => {
      if (safetyTimer != null) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
    };

    const isStale = () => {
      if (runId === galleryLoadSeqRef.current) return false;
      clearSafety();
      return true;
    };

    const markFetchDone = () => {
      if (runId === galleryLoadSeqRef.current) {
        lastFetchKeyRef.current = fetchKey;
      }
    };

    const finishLoading = () => {
      if (isStale()) return;
      clearSafety();
      setIsImgLoading(false);
      setIsRefreshing(false);
    };

    safetyTimer = setTimeout(() => {
      if (runId !== galleryLoadSeqRef.current) return;
      console.warn('⚠️ Gallery load safety timeout — releasing skeleton');
      if (allImagesRef.current.length > 0) {
        processAndSetImages(allImagesRef.current);
      }
      markFetchDone();
      finishLoading();
    }, GALLERY_LOAD_SAFETY_MS);

    const restorePreservedImages = () => {
      if (isStale()) return;
      if (allImagesRef.current.length > 0) {
        processAndSetImages(allImagesRef.current);
      }
    };

    const pexelsQueries = resolvePexelsQueries(primaryQuery, backupQuery, koreanName, spotSlugForDb);
    let thinStockStored = null;
    const overseasPersist = galleryTargetRequiresPositivePersist(galleryTarget);

    const persistGallery = (mode, images, imageUrl) => {
      const placeId = resolveGalleryPersistPlaceId(
        loadedStatsPlaceIdRef.current,
        canonicalStatsIdRef.current,
      );
      if (!placeId) return;
      let payloadMode = mode;
      let payloadImages = imagesForGalleryPersist(
        payloadMode,
        payloadMode === 'replace' ? { storage: images } : { fresh: images },
      );
      if (
        payloadMode === 'replace' &&
        !thumbnailOnly &&
        thinStockStored?.length &&
        overseasPersist
      ) {
        const plan = planThinStockGalleryPersist({
          stored: thinStockStored,
          incoming: images,
          target: galleryTarget,
          max: GALLERY_MAX_IMAGES,
        });
        if (plan.mode !== 'merge_keep_hero' || !plan.images.length) return;
        payloadMode = plan.mode;
        payloadImages = plan.images;
      } else if (payloadMode !== 'thumb' && overseasPersist) {
        payloadImages = filterGalleryImagesForPersist(payloadImages, galleryTarget);
      }
      if (payloadMode !== 'thumb' && Array.isArray(payloadImages)) {
        payloadImages = capPersistedGalleryImages(payloadImages, GALLERY_MAX_IMAGES);
        if (payloadMode === 'merge_keep_hero' || payloadMode === 'append') {
          const baseLen = Array.isArray(loadedStatsGalleryRef.current)
            ? loadedStatsGalleryRef.current.length
            : 0;
          const room = Math.max(0, GALLERY_MAX_IMAGES - Math.min(baseLen, GALLERY_MAX_IMAGES));
          payloadImages = payloadImages.slice(0, room);
        }
      }
      if (
        payloadMode === 'replace' &&
        galleryPersistDropsStoredImages(payloadImages, allImagesRef.current) &&
        !galleryReplaceOmitsOnlyAllowed(
          payloadImages,
          allImagesRef.current,
          galleryTarget,
          GALLERY_MAX_IMAGES,
        )
      ) {
        console.error('⚠️ persist_place_gallery refused: storage list was filtered');
        return;
      }
      if (payloadMode === 'replace') {
        const skipReason = skipPersistPlaceGalleryReplaceReason(
          loadedStatsGalleryRef.current,
          payloadImages,
        );
        if (skipReason) return;
      }
      if (payloadMode !== 'thumb' && (!Array.isArray(payloadImages) || payloadImages.length === 0)) return;
      if (payloadMode === 'thumb' && !imageUrl) return;
      const args = buildPersistPlaceGalleryArgs({
        placeId,
        mode: payloadMode,
        images: payloadImages,
        imageUrl,
      });
      const runAtCall = runId;
      commitGalleryPersistRpc(
        (name, rpcArgs) => supabase.rpc(name, rpcArgs),
        args,
        supabase,
      ).then((result) => {
        const { data, error } = result || {};
        if (error) {
          if (runAtCall === galleryLoadSeqRef.current) {
            console.error('⚠️ persist_place_gallery', payloadMode, error);
          }
          return;
        }
        const dropped = droppedGalleryIds(data);
        if (!dropped.length) return;
        const cached = loadFromSmartCache(CACHE_KEY);
        if (cached?.length) {
          const nextCache = sessionCacheAfterDroppedIds(cached, dropped);
          if (nextCache.changed) saveToSmartCache(CACHE_KEY, nextCache.images);
        }
        if (runAtCall !== galleryLoadSeqRef.current) return;
        const next = withoutDroppedGalleryImages(allImagesRef.current, dropped);
        if (next.length === allImagesRef.current.length) return;
        allImagesRef.current = next;
        syncGalleryViewFromStorage();
        saveToSmartCache(CACHE_KEY, next);
      });
    };

    const runStockSwr = async () => {
      if (suppressKoreanScenicStock(allImagesRef.current)) return;
      if (
        !shouldRunGalleryStockSwr({
          thumbnailOnly,
          lastSwrAt: readGallerySwrAt(stablePlaceKey),
          isTourDominant: isTourApiDominantGallery(allImagesRef.current),
          imageCount: allImagesRef.current.length,
          ttlMs: GALLERY_SWR_TTL_MS,
        })
      ) {
        return;
      }
      if (!ACCESS_KEY || !primaryQuery) {
        writeGallerySwrAt(stablePlaceKey);
        return;
      }
      try {
        let results = await fetchPlaceUnsplash(ACCESS_KEY, unsplashQuery, 1);
        if (runId !== galleryLoadSeqRef.current) return;
        if (results.length === 0 && unsplashBackupQuery) {
          results = await fetchPlaceUnsplash(ACCESS_KEY, unsplashBackupQuery, 1);
        }
        if (runId !== galleryLoadSeqRef.current) return;
        results = filterGalleryIncomingForSave(results, galleryTarget);
        const beforeIds = new Set((allImagesRef.current || []).map((img) => img?.id).filter(Boolean));
        const { merged, added } = mergeGalleryFreshKeepHero(
          allImagesRef.current,
          results,
          GALLERY_MAX_IMAGES,
        );
        writeGallerySwrAt(stablePlaceKey);
        if (added === 0) {
          console.log('✅ Gallery SWR — 신규 사진 없음 (hero 유지)');
          return;
        }
        processAndSetImages(merged);
        saveToSmartCache(CACHE_KEY, allImagesRef.current);
        const fresh = allImagesRef.current.filter((img) => img?.id && !beforeIds.has(img.id));
        persistGallery('merge_keep_hero', fresh);
        console.log(`✅ Gallery SWR ${added}장 병합 (hero 유지)`);
      } catch (err) {
        console.warn('⚠️ Gallery SWR miss — DB/session 유지', err);
      }
    };

    const afterInstantGallery = () => {
      if (joseonTombGallery) return;
      const backfillRunId = runId;
      const stockSuppressed = suppressKoreanScenicStock(allImagesRef.current);
      const startSwr = () => {
        if (backfillRunId !== galleryLoadSeqRef.current || stockSuppressed) return;
        void runStockSwr();
      };
      if (needsPexelsBackfill(allImagesRef.current, thumbnailOnly, stockSuppressed)) {
        pexelsPageRef.current += 1;
        void fetchPexelsBatch(
          PEXELS_KEY,
          pexelsQueries,
          pexelsPageRef.current,
          Math.min(GALLERY_PEXELS_BATCH_LIMIT, galleryRemainingSlots(allImagesRef.current)),
        )
          .then((pexelsImages) => {
            if (backfillRunId !== galleryLoadSeqRef.current || !pexelsImages.length) return;
            const { merged, added } = mergeGalleryAppend(allImagesRef.current, pexelsImages);
            if (added === 0) return;
            processAndSetImages(merged);
            saveToSmartCache(CACHE_KEY, allImagesRef.current);
            console.log(`✅ Pexels backfill ${added}장 병합 (캐시 히트 후)`);
          })
          .catch((err) => console.error('⚠️ Pexels backfill error:', err))
          .finally(startSwr);
        return;
      }
      startSwr();
    };

    let tourSeed = [];
    /** sparse/thin DB Tour — live refetch 실패 시 최소 1장 복구(흥정계곡 등) */
    let dbGallerySliceFallback = null;
    let gallerySourceHadError = false;
    const noteGallerySourceError = () => {
      gallerySourceHadError = true;
    };
    const fetchUnsplashTracked = async (accessKey, query, page) => {
      const outcome = await fetchUnsplashStockForGallery(accessKey, query, page);
      if (outcome.hadError) noteGallerySourceError();
      return outcome.images;
    };

    const scenicSsotGalleryOnly =
      koreaScenicSpotGallery.length >= 1 &&
      !(Array.isArray(localScenicOverlay?.galleryUrls) && localScenicOverlay.galleryUrls.length >= 1) &&
      !(Array.isArray(contentThumb?.galleryUrls) && contentThumb.galleryUrls.length >= 1);

    const scenicSsotWouldBlockOfficialTour =
      scenicSsotGalleryOnly && hasOfficialTourContentId;

  const applyKoreanScenicGalleryOrdering = (rawImages) => {
    let next = Array.isArray(rawImages) ? rawImages.filter(Boolean) : [];
    if (shouldSuppressKoreanScenicGalleryStock(next, allowTourApiGallery)) {
      next = stripGalleryStockImages(next);
    }
    return partitionGalleryOfficialBeforeStock(next);
  };

  const suppressKoreanScenicStock = (images) =>
    shouldSuppressKoreanScenicGalleryStock(images, allowTourApiGallery);

    if (!forceRefresh && localScenicOfficialGallery && !scenicSsotWouldBlockOfficialTour) {
      let officialUrls = localScenicOfficialGallery;
      if (scenicSsotGalleryOnly) {
        officialUrls = await filterLoadableScenicGalleryUrls(localScenicOfficialGallery);
      }
      if (officialUrls.length >= 1) {
        const officialImages = officialUrls
          .map((url, idx) =>
            buildKoreaScenicSsotGalleryImage(url, {
              stablePlaceKey,
              idx,
              koreanName,
              scenicSpot: scenicSpotForGallery,
              idSuffix: scenicSsotGalleryOnly ? '' : '-local',
            }),
          )
          .filter(Boolean)
          .map((img, idx) =>
            scenicSsotGalleryOnly
              ? img
              : { ...img, id: `local-scenic-official-${stablePlaceKey}-${idx}`, source: 'local-scenic-official' },
          );
        processAndSetImages(applyKoreanScenicGalleryOrdering(officialImages));
        saveToSmartCache(CACHE_KEY, allImagesRef.current);
        markFetchDone();
        finishLoading();
        writeGallerySwrAt(stablePlaceKey);
        return undefined;
      }
    }

    if (!forceRefresh) {
      unsplashPageRef.current = 1;
      pexelsPageRef.current = 0;
      const validCache = loadFromSmartCache(CACHE_KEY);
      const stockCacheBlocksOfficialTour =
        validCache &&
        validCache.length > 0 &&
        hasOfficialTourContentId &&
        !isTourApiDominantGallery(validCache);
      const cacheMissingScenicSsotHero =
        validCache &&
        validCache.length > 0 &&
        koreaScenicSpotGallery.length > 0 &&
        !galleryCacheHasScenicSsotUrl(validCache, koreaScenicSpotGallery);
      if (stockCacheBlocksOfficialTour || cacheMissingScenicSsotHero) {
        console.warn(
          stockCacheBlocksOfficialTour
            ? '⚠️ session cache stock-only with official Tour contentId — live TourAPI refetch'
            : '⚠️ session cache missing scenic SSOT hero — live refetch',
        );
      }
      if (
        validCache &&
        validCache.length > 0 &&
        !isThinStockGallery(validCache) &&
        !isSparseTourApiGallery(validCache) &&
        !stockCacheBlocksOfficialTour &&
        !cacheMissingScenicSsotHero
      ) {
        if (isStale()) return;
        let cached = prependScenicSsotHeroes(validCache, koreaScenicSpotGallery, {
          stablePlaceKey,
          koreanName,
          scenicSpot: scenicSpotForGallery,
          idSuffix: '-cache',
        });
        cached = applyKoreanScenicGalleryOrdering(cached);
        processAndSetImages(cached);
        if (allImagesRef.current.length === 0) {
          console.warn('⚠️ session cache all portraits — live Unsplash/Pexels refetch');
        } else {
          saveToSmartCache(CACHE_KEY, allImagesRef.current);
          markFetchDone();
          finishLoading();
          afterInstantGallery();
          return;
        }
      }
      if (validCache?.length > 0 && isThinStockGallery(validCache)) {
        console.warn('⚠️ session cache thin stock — live Unsplash/Pexels refetch');
      }

      // 2) DB 선조회 — 히트면 즉시 표시(LIVE 대기 없음). 갤러리 탭은 7일 스톡 SWR(hero·image_url 유지).
      // 더보기(forceRefresh)는 이 블록을 건너뛴다. 7일 SWR 시각은 더보기에서 갱신하지 않는다.
      // thumbnailOnly는 SWR/Pexels 없음.
      const skipPlaceStatsGallery =
        GALLERY_DB_SKIP_SLUGS.has(spotSlugForDb) || joseonTombGallery;
      if (!skipPlaceStatsGallery && dbCandidates.length) {
        try {
          const dbSelect = thumbnailOnly
            ? 'place_id, image_url, gallery_urls'
            : 'place_id, gallery_urls';
          const { data: dbRows, error: dbError } = await withTimeout(
            supabase
              .from('place_stats')
              .select(dbSelect)
              .in('place_id', dbCandidates)
              .limit(8),
            PLACE_STATS_QUERY_MS,
            'place_stats gallery',
          );

          let dbData = pickPlaceStatsGalleryRow(dbRows, dbStatsId);
          if (!dbData?.gallery_urls?.length && koreanName) {
            const { data: nameRows, error: nameError } = await withTimeout(
              supabase
                .from('place_stats')
                .select(dbSelect)
                .eq('name_ko', koreanName)
                .limit(8),
              PLACE_STATS_QUERY_MS,
              'place_stats name_ko gallery',
            );
            if (!nameError) {
              const named = pickKoreanNameGallery(nameRows, koreanName);
              if (named?.gallery_urls?.length) dbData = named;
            }
          }
          const statsSnapshot = resolveLoadedStatsPersistSnapshot(dbData, isStale());
          if (!statsSnapshot.apply) return;
          if (statsSnapshot.loadedPlaceId) {
            loadedStatsPlaceIdRef.current = statsSnapshot.loadedPlaceId;
            void loadGalleryExclusionsRef.current(
              resolveGalleryPersistPlaceId(
                statsSnapshot.loadedPlaceId,
                canonicalStatsIdRef.current,
              ),
            );
          }
          loadedStatsGalleryRef.current = statsSnapshot.galleryBaseline;

          if (!dbError && dbData) {
            if (thumbnailOnly && dbData.image_url) {
              const thumb = {
                id: 'db-thumb',
                urls: { small: dbData.image_url, regular: dbData.image_url },
              };
              const shownThumb = processAndSetImages([thumb]);
              saveToSmartCache(CACHE_KEY, shownThumb);
              markFetchDone();
              finishLoading();
              return;
            }
            if (dbData.gallery_urls && dbData.gallery_urls.length > 0) {
              const rawGallerySlice = thumbnailOnly
                ? dbData.gallery_urls.slice(0, 1)
                : dbData.gallery_urls;
              const gallerySlice = filterGalleryForTourApiPolicy(
                rawGallerySlice,
                allowTourApiGallery,
              );
              if (
                !allowTourApiGallery &&
                rawGallerySlice.length > 0 &&
                gallerySlice.length === 0
              ) {
                console.warn(
                  '⚠️ place_stats TourAPI-only gallery stripped for overseas — live refetch',
                );
              } else if (
                !allowTourApiGallery &&
                gallerySlice.length < rawGallerySlice.length
              ) {
                console.warn(
                  '⚠️ place_stats mixed gallery — TourAPI rows stripped for overseas',
                );
              }
              if (gallerySlice.length === 0) {
                /* fall through to live stock */
              } else {
              const tourDominant = isTourApiDominantGallery(gallerySlice);
              if (
                allowTourApiGallery &&
                !hasOfficialTourContentId &&
                tourDominant
              ) {
                console.warn(
                  '⚠️ place_stats TourAPI-heavy — soft stock refresh (skip DB short-circuit)',
                );
              } else if (
                allowTourApiGallery &&
                tourMapping?.curated &&
                !hasOfficialTourContentId &&
                !tourDominant
              ) {
                // curated hub(양구 등): Unsplash 오매칭이 DB에 고착되면 TourAPI를 못 탐
                console.warn(
                  '⚠️ place_stats stock-heavy curated — prefer TourAPI (skip DB short-circuit)',
                );
              } else if (allowTourApiGallery && hasOfficialTourContentId && !tourDominant) {
                console.warn(
                  '⚠️ place_stats stock gallery — official Tour contentId (skip DB short-circuit)',
                );
              } else if (isThinStockGallery(gallerySlice)) {
                thinStockStored = gallerySlice;
                console.warn(
                  '⚠️ place_stats thin stock-only gallery — live Unsplash/Pexels refetch',
                );
              } else if (isSparseTourApiGallery(gallerySlice)) {
                console.warn(
                  '⚠️ place_stats sparse Tour facility gallery — live refetch',
                );
                if (gallerySlice.length > 0) {
                  dbGallerySliceFallback = gallerySlice;
                }
              } else if (
                isLegacyMishealPlaceStatsId(dbData.place_id) &&
                !tourDominant
              ) {
                console.warn(
                  '⚠️ legacy misheal place_stats stock gallery — prefer TourAPI/stock valley query',
                );
              } else {
                let slice = prependScenicSsotHeroes(gallerySlice, koreaScenicSpotGallery, {
                  stablePlaceKey,
                  koreanName,
                  scenicSpot: scenicSpotForGallery,
                  idSuffix: '-db',
                });
                slice = applyKoreanScenicGalleryOrdering(slice);
                processAndSetImages(slice);
                if (allImagesRef.current.length === 0) {
                  console.warn(
                    '⚠️ place_stats all portraits — live Unsplash/Pexels refetch',
                  );
                } else {
                  saveToSmartCache(CACHE_KEY, allImagesRef.current);
                  unsplashPageRef.current = 1;
                  pexelsPageRef.current = 0;
                  markFetchDone();
                  finishLoading();
                  afterInstantGallery();
                  return;
                }
              }
              }
            }
          }
        } catch {
          console.warn(`⚠️ Supabase Cache Miss or Error for ${dbStatsId || koreanName}. Proceeding to API.`);
        }
      }

      // 3) TourAPI LIVE — 국내 공식 contentId 또는 curated hub photoKeyword (DB miss)
      // Unsplash 「Yanggu」오매칭이 soft(스톡0)보다 먼저 막히지 않게 curated는 여기 우선.
      if (
        allowTourApiGallery &&
        tourMapping?.photoKeyword &&
        (hasOfficialTourContentId || tourMapping.curated)
      ) {
        try {
          const tourFetch = await fetchTourApiGallery({
            photoKeyword: tourMapping.photoKeyword,
            photoKeywords: tourMapping.photoKeywords,
            title: tourMapping.title,
            contentId: galleryTourContentId,
            page: 1,
            thumbnailOnly,
            skipProbe: Boolean(galleryTourContentId),
          });
          let tourImages = tourFetch?.images || [];
          if (tourFetch?.sourceHadError) noteGallerySourceError();
          if (isStale()) return;
          if (tourImages.length > 0) {
            if (koreaScenicSpotGallery.length > 0) {
              const scenicUrls = await filterLoadableScenicGalleryUrls(
                koreaScenicSpotGallery,
              );
              tourImages = prependScenicSsotHeroes(tourImages, scenicUrls, {
                stablePlaceKey,
                koreanName,
                scenicSpot: scenicSpotForGallery,
                idSuffix: '-prepend',
              });
            }
            tourImages = applyKoreanScenicGalleryOrdering(tourImages);
            const skipStock =
              thumbnailOnly ||
              !isSparseTourApiGallery(tourImages) ||
              suppressKoreanScenicStock(tourImages);
            processAndSetImages(tourImages);
            saveToSmartCache(CACHE_KEY, allImagesRef.current);
            if (skipStock) {
              markFetchDone();
              if (loadedStatsPlaceIdRef.current || canonicalStatsIdRef.current) {
                const thumbnailToSave =
                  allImagesRef.current[0]?.urls?.small || allImagesRef.current[0]?.urls?.regular || '';
                if (thumbnailOnly) {
                  if (thumbnailToSave) persistGallery('thumb', null, thumbnailToSave);
                } else {
                  persistGallery('replace', allImagesRef.current);
                }
              }
              finishLoading();
              writeGallerySwrAt(stablePlaceKey);
              return;
            }
            tourSeed = tourImages;
          }
        } catch (tourErr) {
          noteGallerySourceError();
          console.warn('⚠️ TourAPI gallery miss — fallback Unsplash/Pexels', tourErr);
        }
      }
    } else {
      // 더보기: TourAPI page2는 중복·공허한 경우가 많아 건너뛰고 Unsplash/Pexels만 append
      unsplashPageRef.current += 1;
      console.log(
        `🔄 더 많은 사진: 기존 ${allImagesRef.current.length}장 유지 · Unsplash/Pexels append (${unsplashQuery}, unsplash p${unsplashPageRef.current})`,
      );
    }

    if (joseonTombGallery) {
      if (allImagesRef.current.length > 0) {
        markFetchDone();
        finishLoading();
        writeGallerySwrAt(stablePlaceKey);
        return;
      }
      markFetchDone();
      finishLoading();
      setLoadFailed(true);
      return;
    }

    try {
      let results = [];

      const mergedOfficialBase = () => [
        ...(allImagesRef.current || []),
        ...(tourSeed || []),
      ];
      if (
        !forceRefresh &&
        !thumbnailOnly &&
        mergedOfficialBase().length > 0 &&
        shouldSuppressKoreanScenicGalleryStock(mergedOfficialBase(), allowTourApiGallery)
      ) {
        let merged = prependScenicSsotHeroes(mergedOfficialBase(), koreaScenicSpotGallery, {
          stablePlaceKey,
          koreanName,
          scenicSpot: scenicSpotForGallery,
          idSuffix: '-official-only',
        });
        merged = applyKoreanScenicGalleryOrdering(merged);
        if (isStale()) return;
        processAndSetImages(merged);
        saveToSmartCache(CACHE_KEY, allImagesRef.current);
        if (loadedStatsPlaceIdRef.current || canonicalStatsIdRef.current) {
          persistGallery('replace', allImagesRef.current);
        }
        markFetchDone();
        finishLoading();
        writeGallerySwrAt(stablePlaceKey);
        return;
      }

      if (unsplashQuery && ACCESS_KEY) {
        results = await fetchUnsplashTracked(ACCESS_KEY, unsplashQuery, unsplashPageRef.current);
        if (isStale()) return;

        if (results.length === 0 && unsplashBackupQuery) {
          results = await fetchUnsplashTracked(ACCESS_KEY, unsplashBackupQuery, unsplashPageRef.current);
        }
        if (results.length === 0 && spotSlugForDb) {
          const unsplashExtras = GALLERY_UNSPLASH_EXTRA_QUERIES[spotSlugForDb] || [];
          for (const extraQuery of unsplashExtras) {
            if (results.length > 0) break;
            results = await fetchUnsplashTracked(
              ACCESS_KEY,
              galleryUnsplashSearchQuery(extraQuery, galleryTarget),
              unsplashPageRef.current,
            );
          }
        }
        if (isStale()) return;
      } else if (primaryQuery) {
        console.warn('⚠️ VITE_UNSPLASH_ACCESS_KEY missing — Unsplash skipped (Pexels may still run)');
      }

      // 썸네일 모드: Pexels 생략. 갤러리에 Pexels가 없으면 Unsplash 15장 초과여도 Pexels 시도
      const stockSuppressedForFetch = suppressKoreanScenicStock([
        ...(allImagesRef.current || []),
        ...(tourSeed || []),
        ...results,
      ]);
      if (
        shouldMergePexelsStock({
          thumbnailOnly,
          forceRefresh,
          results,
          existingImages: allImagesRef.current,
          suppressStock: stockSuppressedForFetch,
        })
      ) {
        try {
          pexelsPageRef.current += 1;
          const pexelsLimit = Math.min(
            GALLERY_PEXELS_BATCH_LIMIT,
            galleryRemainingSlots(
              forceRefresh
                ? allImagesRef.current
                : capGalleryImages([...(allImagesRef.current || []), ...results]),
            ),
          );
          const mergedPexels = await fetchPexelsBatch(
            PEXELS_KEY,
            pexelsQueries,
            pexelsPageRef.current,
            pexelsLimit,
          );
          if (mergedPexels.length > 0) {
            results = capGalleryImages([...results, ...mergedPexels]);
            console.log(`✅ Pexels 이미지 ${mergedPexels.length}개 병합 완료. 총 ${results.length}개`);
          }
        } catch (pexelsError) {
          noteGallerySourceError();
          console.error('⚠️ Pexels API Error:', pexelsError);
        }
      }

      if (isStale()) return;
      results = filterGalleryIncomingForSave(results, galleryTarget);

      // 5) soft 국내: 스톡 0일 때만 TourAPI (해외·공식 contentId 경로 제외)
      if (
        !forceRefresh &&
        results.length === 0 &&
        allowTourApiGallery &&
        !hasOfficialTourContentId &&
        tourMapping?.photoKeyword
      ) {
        try {
          const tourFetch = await fetchTourApiGallery({
            photoKeyword: tourMapping.photoKeyword,
            photoKeywords: tourMapping.photoKeywords,
            title: tourMapping.title,
            contentId: galleryTourContentId,
            page: 1,
            thumbnailOnly,
            skipProbe: Boolean(galleryTourContentId),
          });
          const tourImages = tourFetch?.images || [];
          if (tourFetch?.sourceHadError) noteGallerySourceError();
          if (isStale()) return;
          if (tourImages.length > 0) {
            results = tourImages;
            console.log(`✅ TourAPI soft fallback ${tourImages.length}장 (${tourMapping.photoKeyword})`);
          }
        } catch (tourErr) {
          noteGallerySourceError();
          console.warn('⚠️ TourAPI soft fallback miss', tourErr);
        }
        results = filterGalleryIncomingForSave(results, galleryTarget);
      }

      // 🚨 [New] 강제 새로고침에서 결과를 얻지 못했다면 기존 캐시/상태 보존
      if (forceRefresh && results.length === 0) {
        console.warn(`⚠️ 더 이상 가져올 이미지가 없습니다 (Unsplash p${unsplashPageRef.current}). 이전 상태 유지.`);
        unsplashPageRef.current = Math.max(1, unsplashPageRef.current - 1);
        pexelsPageRef.current = Math.max(0, pexelsPageRef.current - 1);
        restorePreservedImages();
        return;
      }

      if (!ACCESS_KEY && results.length === 0) {
        if (forceRefresh) {
          unsplashPageRef.current = Math.max(1, unsplashPageRef.current - 1);
          pexelsPageRef.current = Math.max(0, pexelsPageRef.current - 1);
          restorePreservedImages();
        } else if (tourSeed.length > 0) {
          /* Tour 선드롭 유지 */
        } else if (!isStale()) {
          processAndSetImages([]);
          setLoadFailed(
            galleryLoadFailedAfterEmptyFetch({
              sourceHadError: gallerySourceHadError,
              imageCount: 0,
            }),
          );
        }
        return;
      }

      if (results.length > 0) {
        if (thumbnailOnly) {
          results = [results[0]];
        }
        let finalResults = capGalleryImages(results);
        if (!thumbnailOnly && tourSeed.length > 0 && !forceRefresh) {
          finalResults = mergeGalleryAppend(tourSeed, results).merged;
        }
        if (!thumbnailOnly && forceRefresh && allImagesRef.current && allImagesRef.current.length > 0) {
          const { merged, added } = mergeGalleryAppend(allImagesRef.current, results);
          if (added === 0) {
            console.warn(
              `⚠️ 더보기: 신규 사진 없음 (Unsplash p${unsplashPageRef.current}, Pexels p${pexelsPageRef.current})`,
            );
            unsplashPageRef.current = Math.max(1, unsplashPageRef.current - 1);
            pexelsPageRef.current = Math.max(0, pexelsPageRef.current - 1);
            restorePreservedImages();
            return;
          }
          finalResults = merged;
        }
        if (
          !thumbnailOnly &&
          !forceRefresh &&
          thinStockStored?.length &&
          overseasPersist
        ) {
          finalResults = mergeGalleryAppend(thinStockStored, finalResults).merged;
        }

        if (isStale()) return;

        const imagesBeforePersist = allImagesRef.current;
        if (!forceRefresh && allowTourApiGallery) {
          finalResults = prependScenicSsotHeroes(finalResults, koreaScenicSpotGallery, {
            stablePlaceKey,
            koreanName,
            scenicSpot: scenicSpotForGallery,
            idSuffix: '-merge',
          });
          finalResults = applyKoreanScenicGalleryOrdering(finalResults);
        }
        processAndSetImages(finalResults);
        saveToSmartCache(CACHE_KEY, allImagesRef.current);

        const canPersistGallery = loadedStatsPlaceIdRef.current || canonicalStatsIdRef.current;
        if (forceRefresh) {
          // 새로 붙은 사진만 append. replace로 큐레이션을 덮지 않고, 7일 SWR 시각도 밀지 않는다.
          if (!thumbnailOnly && canPersistGallery) {
            const appended = freshGalleryImagesForAppend(imagesBeforePersist, allImagesRef.current);
            if (appended.length) persistGallery('append', appended);
          }
        } else if (allImagesRef.current.length > 0 && canPersistGallery) {
          const thumbnailToSave = allImagesRef.current[0]?.urls?.small || allImagesRef.current[0]?.urls?.regular || '';
          if (thumbnailOnly) {
            if (thumbnailToSave) persistGallery('thumb', null, thumbnailToSave);
          } else {
            persistGallery('replace', allImagesRef.current);
          }
        }
        if (!forceRefresh) writeGallerySwrAt(stablePlaceKey);
      } else if (!forceRefresh && overseasPersist && thinStockStored?.length && !isStale()) {
        processAndSetImages(thinStockStored);
        saveToSmartCache(CACHE_KEY, allImagesRef.current);
        if (allImagesRef.current.length > 0) {
          markFetchDone();
          finishLoading();
          writeGallerySwrAt(stablePlaceKey);
        }
      } else if (tourSeed.length > 0 && !forceRefresh) {
        console.warn('⚠️ 스톡 0 — Tour 선드롭 유지');
      } else if (
        !forceRefresh &&
        dbGallerySliceFallback?.length &&
        allImagesRef.current.length === 0 &&
        !isStale()
      ) {
        console.warn('⚠️ live gallery miss — sparse place_stats Tour fallback');
        processAndSetImages(dbGallerySliceFallback);
        saveToSmartCache(CACHE_KEY, allImagesRef.current);
        if (allImagesRef.current.length > 0) {
          markFetchDone();
          finishLoading();
          afterInstantGallery();
        } else {
          setLoadFailed(
            galleryLoadFailedAfterEmptyFetch({
              sourceHadError: gallerySourceHadError,
              imageCount: 0,
            }),
          );
        }
      } else {
        const scenicFallbackUrls = await filterLoadableScenicGalleryUrls(
          resolveScenicGalleryUrlsIfEnabled(locationSource),
        );
        if (!isStale() && scenicFallbackUrls.length > 0) {
          const scenicImages = scenicFallbackUrls.map((url, idx) => ({
            id: `korea-scenic-ssot-${stablePlaceKey}-${idx}`,
            urls: { small: url, regular: url },
            alt_description: koreanName,
            source: 'korea-scenic-ssot',
          }));
          processAndSetImages(scenicImages);
          saveToSmartCache(CACHE_KEY, allImagesRef.current);
          markFetchDone();
          finishLoading();
          writeGallerySwrAt(stablePlaceKey);
        } else {
          const loadFailed = galleryLoadFailedAfterEmptyFetch({
            sourceHadError: gallerySourceHadError,
            imageCount: 0,
          });
          console.warn(
            loadFailed
              ? '⚠️ Gallery sources had errors with no images.'
              : '⚠️ Gallery sources completed with no images (empty state).',
          );
          if (!isStale()) {
            processAndSetImages([]);
            setLoadFailed(loadFailed);
          }
        }
      }
    } catch (error) {
      console.error("Gallery API Error:", error);
      if (forceRefresh) {
        unsplashPageRef.current = Math.max(1, unsplashPageRef.current - 1);
        pexelsPageRef.current = Math.max(0, pexelsPageRef.current - 1);
        restorePreservedImages();
        if (!isStale() && allImagesRef.current.length === 0) setLoadFailed(true);
      } else if (!isStale()) {
        processAndSetImages([]);
        setLoadFailed(true);
      }
    } finally {
      markFetchDone();
      finishLoading();
    }

  }, [ACCESS_KEY, PEXELS_KEY, sourceName, sourceId, locationSource, processAndSetImages, thumbnailOnly]);

  useEffect(() => {
    if (!enabled) {
      setIsImgLoading(false);
      setIsRefreshing(false);
      return undefined;
    }
    // fetchImages 진입 전 페인트에서도 스켈레톤 유지 (TourAPI 지연 블랙스크린 방지)
    if (stablePlaceKey) {
      setIsImgLoading(true);
      setIsRefreshing(false);
    }
    fetchImages();
    // stablePlaceKey — 장소 전환 시에만 재조회 (location 객체 참조만 바뀌는 hydration은 무시)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, stablePlaceKey]);

  /** 여행지 전환 시에만 확대 뷰 닫기 — fetchImages identity·객체 참조 변경 시 닫지 않음 */
  const prevStablePlaceKeyRef = useRef(stablePlaceKey);
  useEffect(() => {
    const prev = prevStablePlaceKeyRef.current;
    prevStablePlaceKeyRef.current = stablePlaceKey;
    if (prev && stablePlaceKey && prev !== stablePlaceKey) {
      setSelectedImg(null);
    }
  }, [stablePlaceKey]);

  /** 모바일 출처 같은 탭 복귀 — 새로고침 시 확대 뷰 복원 */
  useEffect(() => {
    if (!enabled || !stablePlaceKey || images.length === 0) return undefined;

    const pending = consumeGalleryAttributionReturnState(stablePlaceKey, 'gallery');
    if (!pending) return undefined;

    const img = findImageForReturnState(images, pending);
    if (img) {
      setSelectedImg(img);
    }
    return undefined;
  }, [enabled, stablePlaceKey, images]);

  /** bfcache 복귀 시 React 상태 유지 — pending sessionStorage만 정리 */
  useEffect(() => {
    if (!enabled || !stablePlaceKey) return undefined;

    const onPageShow = (event) => {
      if (!event.persisted) return;
      const pending = readGalleryAttributionReturnState();
      if (!pending || pending.placeKey !== stablePlaceKey) return;
      if ((pending.context || 'gallery') !== 'gallery') return;
      clearGalleryAttributionReturnState();
    };

    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [enabled, stablePlaceKey]);

  // 🚨 [New] 트래킹 API 호출 및 안전한 다운로드(Blob 방식) 핸들러 구현 (Fire & Forget 구조)
  const handleDownload = useCallback(async (imageObj) => {
    if (!imageObj || !ACCESS_KEY) return;

    // 1. Unsplash 가이드라인: download_location 엔드포인트 호출 (조회수/다운로드수 반영)
    if (imageObj.links?.download_location) {
      try {
        fetch(imageObj.links.download_location, {
          headers: { Authorization: `Client-ID ${ACCESS_KEY}` }
        }).catch(e => console.error("⚠️ Tracking API silently failed:", e));
      } catch {
        // 비관적 설계: 트래킹 실패가 사용자 다운로드를 막지 않도록 방치
      }
    }

    // 2. 실제 파일 다운로드 (CORS 문제 방지를 위한 Blob 변환 후 강제 다운로드)
    try {
      const imageUrl = imageObj.urls?.full || imageObj.urls?.regular;
      if (!imageUrl) return;

      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = blobUrl;

      const authorName = imageObj.user?.name ? imageObj.user.name.replace(/\s+/g, '_') : 'GATEO';
      const idStr = imageObj.id?.toString() || '';
      const sourceSuffix = idStr.startsWith('pexels')
        ? 'pexels'
        : idStr.startsWith('tourapi') || imageObj.source === 'tourapi'
          ? 'tourapi'
          : 'unsplash';
      a.download = `${authorName}_${sourceSuffix}.jpg`;

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("🚨 Image download failed. Falling back to new tab.", error);
      // Fallback: Blob 다운로드 실패 시 새 창으로 열기
      if (imageObj.urls?.full) window.open(imageObj.urls.full, '_blank');
    }
  }, [ACCESS_KEY]);

  /** 깨진 이미지 — 세션 캐시만 갱신 (DB 영구삭제 아님) */
  const handleDropBrokenImage = useCallback((imageToDrop) => {
    if (!imageToDrop?.id) return;
    const newStorage = allImagesRef.current.filter((img) => img.id !== imageToDrop.id);
    if (newStorage.length === allImagesRef.current.length) return;
    allImagesRef.current = newStorage;
    const view = syncGalleryViewFromStorage();
    if (selectedImg?.id === imageToDrop.id) {
      setSelectedImg(view[0] || null);
    }
    const koreanName = currentKoreanNameRef.current;
    const primaryQuery = currentQueryRef.current;
    const placeKeyPart = currentPlaceKeyRef.current || koreanName || primaryQuery;
    const CACHE_KEY = `days_gallery_${encodeURIComponent(placeKeyPart)}_${primaryQuery}`;
    saveToSmartCache(CACHE_KEY, newStorage);
  }, [selectedImg, syncGalleryViewFromStorage]);

  const handleHideGalleryImage = useCallback(
    (imageToHide) => {
      if (!imageToHide?.id) return { ok: false, reason: 'missing' };
      const placeKey = currentPlaceKeyRef.current;
      const hidden = readHiddenGalleryIds(placeKey);
      if (!hidden.has(imageToHide.id)) {
        const saved = addHiddenGalleryId(placeKey, imageToHide.id);
        if (!saved) return { ok: false, reason: 'storage' };
      }
      const view = syncGalleryViewFromStorage(placeKey);
      if (selectedImg?.id === imageToHide.id) {
        setSelectedImg(view[0] || null);
      }
      return { ok: true };
    },
    [selectedImg, syncGalleryViewFromStorage],
  );

  const handleReportGalleryImage = useCallback(async (imageToReport, reason) => {
    if (!imageToReport?.id) {
      return { ok: false, reason: 'missing_ids' };
    }
    if (!GALLERY_REPORT_REASONS.includes(reason)) {
      return { ok: false, reason: 'bad_reason' };
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) {
      return { ok: false, reason: 'login' };
    }
    const placeId = resolveGalleryPersistPlaceId(
      loadedStatsPlaceIdRef.current,
      canonicalStatsIdRef.current,
    );
    if (!placeId) return { ok: false, reason: 'missing_ids' };
    const imageUrl = imageToReport.urls?.regular || imageToReport.urls?.small || null;
    const { error } = await supabase.from('gallery_photo_reports').insert({
      place_id: placeId,
      image_id: String(imageToReport.id),
      image_url: imageUrl,
      reason,
    });
    if (error) {
      const why = galleryReportErrorReason(error);
      if (why === 'error') console.warn('gallery report failed', error);
      return { ok: false, reason: why };
    }
    trackGalleryPhotoReport({
      placeId,
      imageId: imageToReport.id,
      source: imageToReport.source,
    });
    return { ok: true };
  }, []);

  const removeImageFromGalleryStorage = useCallback(
    (imageToRemove) => {
      if (!imageToRemove?.id) return null;
      const newStorage = allImagesRef.current.filter((img) => img.id !== imageToRemove.id);
      if (newStorage.length === allImagesRef.current.length) return null;
      allImagesRef.current = newStorage;

      const koreanName = currentKoreanNameRef.current;
      const primaryQuery = currentQueryRef.current;
      const placeKeyPart = currentPlaceKeyRef.current || koreanName || primaryQuery;
      const CACHE_KEY = `days_gallery_${encodeURIComponent(placeKeyPart)}_${primaryQuery}`;
      saveToSmartCache(CACHE_KEY, newStorage);
      syncGalleryViewFromStorage();
      return newStorage;
    },
    [syncGalleryViewFromStorage],
  );

  const handleAdminRemoveGalleryImage = useCallback(
    async (imageToRemove) => {
      if (!isGalleryAdmin || !imageToRemove?.id) return { ok: false, reason: 'forbidden' };
      const placeId = resolveGalleryPersistPlaceId(
        loadedStatsPlaceIdRef.current,
        canonicalStatsIdRef.current,
      );
      if (!placeId) return { ok: false, reason: 'missing' };
      const imageUrl = galleryImageUrl(imageToRemove) || null;
      const { data, error } = await supabase.functions.invoke('gallery-moderate', {
        body: {
          action: 'remove',
          placeId,
          imageId: String(imageToRemove.id),
          imageUrl,
        },
      });
      const failure = galleryModerateFailureReason(error, data);
      if (failure) {
        console.error('🚨 gallery-moderate remove failed', error || data);
        return { ok: false, reason: failure };
      }
      if (exclusionPlaceRef.current !== placeId) {
        galleryExclusionRef.current = emptyGalleryExclusionSets();
        exclusionPlaceRef.current = placeId;
      }
      galleryExclusionRef.current.ids.add(String(imageToRemove.id));
      const urlKey = galleryUrlKey(imageUrl);
      if (urlKey) galleryExclusionRef.current.urlKeys.add(urlKey);
      return removeImageFromGalleryStorage(imageToRemove)
        ? { ok: true }
        : { ok: false, reason: 'missing' };
    },
    [removeImageFromGalleryStorage, isGalleryAdmin],
  );

  const handleRetryLoad = useCallback(() => {
    lastFetchKeyRef.current = null;
    allImagesRef.current = [];
    const placeKey = currentPlaceKeyRef.current;
    if (placeKey && typeof sessionStorage !== 'undefined') {
      const encoded = encodeURIComponent(placeKey);
      const prefixes = [
        `days_gallery_${encoded}_`,
        `days_gallery_thumb_${encoded}`,
      ];
      const keysToRemove = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (!k || !k.startsWith('days_gallery_')) continue;
        if (k.includes(encoded) || prefixes.some((p) => k.startsWith(p))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => sessionStorage.removeItem(k));
    }
    setLoadFailed(false);
    fetchImages(false);
  }, [fetchImages]);

  const handleRefresh = useCallback(() => {
    const placeKey =
      resolveGalleryStablePlaceKey(locationSource) || currentPlaceKeyRef.current;
    if (!placeKey) return false;
    if (allImagesRef.current.length >= GALLERY_MAX_IMAGES) return false;

    const now = Date.now();
    const lastAt = lastRefreshAtByPlaceRef.current.get(placeKey) || 0;
    if (now - lastAt < GALLERY_REFRESH_COOLDOWN_MS) {
      return false;
    }
    lastRefreshAtByPlaceRef.current.set(placeKey, now);
    fetchImages(true);
    return true;
  }, [fetchImages, locationSource]);

  const getRefreshCooldownRemaining = useCallback(() => {
    const placeKey =
      resolveGalleryStablePlaceKey(locationSource) || currentPlaceKeyRef.current;
    if (!placeKey) return 0;

    const lastAt = lastRefreshAtByPlaceRef.current.get(placeKey) || 0;
    const elapsed = Date.now() - lastAt;
    const remaining = GALLERY_REFRESH_COOLDOWN_MS - elapsed;
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  }, [locationSource]);

  // 반환 객체
  return {
    images,
    isImgLoading,
    isRefreshing,
    loadFailed,
    selectedImg,
    setSelectedImg,
    handleDownload,
    handleHideGalleryImage,
    handleReportGalleryImage,
    handleAdminRemoveGalleryImage,
    isGalleryAdmin,
    handleDropBrokenImage,
    handleRefresh,
    handleRetryLoad,
    getRefreshCooldownRemaining,
    refreshCooldownSec: GALLERY_REFRESH_COOLDOWN_MS / 1000,
    galleryMaxImages: GALLERY_MAX_IMAGES,
    galleryAtMax: images.length >= GALLERY_MAX_IMAGES,
    photoCreditEnabled: isPlaceGalleryPhotoCreditEnabled(),
  };
};
