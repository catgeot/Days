/** place_stats 갤러리 단일 writer. 직접 upsert/update/insert 금지. */

import {
  gateCanonicalPlaceWriteKey,
  gateCanonicalPlaceWriteKeyWithAlias,
} from '../place/placeWriteGateLookup.js';

export const GALLERY_PERSIST_MODES = Object.freeze([
  'replace',
  'merge_keep_hero',
  'append',
  'thumb',
]);

export const GALLERY_REPORT_REASONS = Object.freeze([
  'irrelevant',
  'inappropriate',
  'low_quality',
  'copyright',
  'other',
]);

/**
 * 로드된 place_stats 행이 있으면 그 place_id.
 * 행이 없을 때만 canonical id(첫 방문 생성). 한글 alias로 바꾸지 않는다.
 */
export function resolveGalleryPersistPlaceId(loadedPlaceId, canonicalPlaceId) {
  const loaded = String(loadedPlaceId || '').trim();
  if (loaded) return loaded;
  return String(canonicalPlaceId || '').trim();
}

/**
 * replace: 숨김 필터를 적용하지 않은 storage 전체.
 * merge_keep_hero / append: fresh만. thumb: null.
 * view(숨긴 id를 뺀 목록)를 넘기면 그 사용자의 숨김이 공유 갤러리에 퍼진다.
 */
export function imagesForGalleryPersist(mode, { storage, fresh } = {}) {
  if (mode === 'thumb') return null;
  if (mode === 'merge_keep_hero' || mode === 'append') {
    return Array.isArray(fresh) ? fresh : [];
  }
  return Array.isArray(storage) ? storage : [];
}

/** Ids that appeared after a load-more merge. Already stored ids stay out of append. */
export function freshGalleryImagesForAppend(beforeImages, afterImages) {
  const beforeIds = new Set(
    (Array.isArray(beforeImages) ? beforeImages : [])
      .map((img) => img?.id)
      .filter((id) => id != null && id !== ''),
  );
  return (Array.isArray(afterImages) ? afterImages : []).filter(
    (img) => img?.id != null && img.id !== '' && !beforeIds.has(img.id),
  );
}

export function galleryPersistDropsStoredImages(payloadImages, storage) {
  const payloadIds = new Set((payloadImages || []).map((img) => img?.id).filter(Boolean));
  return (storage || []).some((img) => img?.id && !payloadIds.has(img.id));
}

function galleryPersistImagePersistUrls(img) {
  if (!img || typeof img !== 'object') {
    return { small: '', regular: '', full: '' };
  }
  const urls = img.urls || {};
  return {
    small: String(urls.small ?? '').trim(),
    regular: String(urls.regular ?? '').trim(),
    full: String(urls.full ?? '').trim(),
  };
}

function galleryPersistPersistUrlsEqual(a, b) {
  return a.small === b.small && a.regular === b.regular && a.full === b.full;
}

function galleryPersistNormalizedEntries(images) {
  return (Array.isArray(images) ? images : [])
    .map((img) => ({
      id: String(img?.id ?? '').trim(),
      urls: galleryPersistImagePersistUrls(img),
    }))
    .filter((entry) => entry.id);
}

/** place_stats gallery_urls → baseline ref (빈 목록이면 null). isStale() 통과 후에만 호출. */
export function loadedStatsGalleryRefFromDbRow(galleryUrls) {
  if (Array.isArray(galleryUrls) && galleryUrls.length > 0) return galleryUrls;
  return null;
}

/**
 * DB place_stats 행 → persist baseline 스냅샷. isStale 이면 apply:false (ref·place_id 갱신 없음).
 * @returns {{ apply: false } | { apply: true, loadedPlaceId: string, galleryBaseline: unknown[] | null }}
 */
export function resolveLoadedStatsPersistSnapshot(dbData, isStaleRun) {
  if (isStaleRun) return { apply: false };
  const loadedPlaceId = dbData?.place_id ? String(dbData.place_id).trim() : '';
  return {
    apply: true,
    loadedPlaceId,
    galleryBaseline: loadedStatsGalleryRefFromDbRow(dbData?.gallery_urls),
  };
}

export function isTourApiGalleryImage(img) {
  if (!img || typeof img !== 'object') return false;
  if (img.source === 'tourapi') return true;
  return String(img.id ?? '').startsWith('tourapi');
}

export function isOfficialGalleryImage(img) {
  if (!img || typeof img !== 'object') return false;
  const source = String(img.source ?? '').trim();
  if (source === 'local-scenic-official' || source === 'korea-scenic-ssot') return true;
  return String(img.id ?? '').startsWith('local-scenic-official-');
}

function isPexelsGalleryImage(img) {
  if (!img || typeof img !== 'object') return false;
  if (img.source === 'pexels') return true;
  return String(img.id ?? '').startsWith('pexels');
}

function isUnsplashGalleryImage(img) {
  if (!img || typeof img !== 'object') return false;
  if (img.source === 'unsplash') return true;
  const url = String(img.urls?.small || img.urls?.regular || '').trim();
  return url.includes('images.unsplash.com');
}

export function isStockGalleryImage(img) {
  return isPexelsGalleryImage(img) || isUnsplashGalleryImage(img);
}

/** place_stats가 TourAPI 위주면 soft는 스톡 API로 갱신(절약은 세션·스톡 DB 히트) — usePlaceGallery 와 동일 기준 */
export function isTourApiDominantGallery(images) {
  const list = Array.isArray(images) ? images.filter(Boolean) : [];
  if (list.length === 0) return false;
  const tourCount = list.filter(isTourApiGalleryImage).length;
  return tourCount / list.length >= 0.5;
}

/**
 * 1–max장이고 Pexels가 없으며 TourAPI가 과반이 아닐 때만 true.
 * Pexels가 한 장이라도 있으면 얇은 재조회 대상이 아니다.
 */
export function isThinStockOnlyGallery(images, max = 7) {
  const list = Array.isArray(images) ? images.filter(Boolean) : [];
  const limit = Math.floor(Number(max));
  if (!list.length || !Number.isFinite(limit) || list.length > limit) return false;
  if (list.some(isPexelsGalleryImage)) return false;
  return !isTourApiDominantGallery(list);
}

export function galleryPersistReplaceSameAsStored(storedBaseline, payloadImages) {
  const stored = galleryPersistNormalizedEntries(storedBaseline);
  if (!stored.length) return false;
  const payload = galleryPersistNormalizedEntries(payloadImages);
  if (stored.length !== payload.length) return false;
  for (let i = 0; i < stored.length; i += 1) {
    if (stored[i].id !== payload[i].id) return false;
    if (!galleryPersistPersistUrlsEqual(stored[i].urls, payload[i].urls)) return false;
  }
  return true;
}

/**
 * payload id·URL 열이 DB gallery_urls 앞쪽과 같고 길이만 짧으면 tail-only shrink (107→24 Tour 등).
 */
export function galleryPersistReplaceWouldShrinkStoredTailOnly(storedBaseline, payloadImages) {
  const stored = galleryPersistNormalizedEntries(storedBaseline);
  const payload = galleryPersistNormalizedEntries(payloadImages);
  if (!stored.length || !payload.length || payload.length >= stored.length) return false;
  for (let i = 0; i < payload.length; i += 1) {
    if (payload[i].id !== stored[i].id) return false;
    if (!galleryPersistPersistUrlsEqual(payload[i].urls, stored[i].urls)) return false;
  }
  return true;
}

/**
 * replace RPC 생략 — 화면·캐시는 그대로, DB 쓰기만 막음.
 * @returns {'unchanged' | 'tour_to_stock_only' | null}
 */
export function skipPersistPlaceGalleryReplaceReason(storedBaseline, payloadImages) {
  if (!Array.isArray(payloadImages) || payloadImages.length === 0) return null;
  if (galleryPersistReplaceSameAsStored(storedBaseline, payloadImages)) {
    return 'unchanged';
  }
  if (galleryPersistReplaceWouldShrinkStoredTailOnly(storedBaseline, payloadImages)) {
    return 'unchanged';
  }
  const baseline = Array.isArray(storedBaseline) ? storedBaseline.filter(Boolean) : [];
  if (!baseline.length || !isTourApiDominantGallery(baseline)) return null;
  const hasTourOrOfficial = payloadImages.some(
    (img) => isTourApiGalleryImage(img) || isOfficialGalleryImage(img),
  );
  if (hasTourOrOfficial) return null;
  if (payloadImages.every((img) => isStockGalleryImage(img))) {
    return 'tour_to_stock_only';
  }
  return null;
}

export function buildPersistPlaceGalleryArgs({ placeId, mode, images, imageUrl }) {
  return {
    p_place_id: placeId,
    p_mode: mode,
    p_images: mode === 'thumb' ? null : images ?? null,
    p_image_url: imageUrl ?? null,
  };
}

/** Single persist_place_gallery call. `rpc` is supabase.rpc or a test double. */
export async function commitGalleryPersistRpc(rpc, args, supabaseClient) {
  if (!rpc || !args) return null;
  const gated = supabaseClient
    ? await gateCanonicalPlaceWriteKeyWithAlias(supabaseClient, args.p_place_id)
    : gateCanonicalPlaceWriteKey(args.p_place_id);
  if (!gated.ok) return null;
  return rpc('persist_place_gallery', { ...args, p_place_id: gated.slug });
}

export function droppedGalleryIds(data) {
  const raw = data?.dropped_ids;
  if (!Array.isArray(raw)) return [];
  return raw.map((id) => String(id)).filter(Boolean);
}

export function withoutDroppedGalleryImages(storage, droppedIds) {
  const drop = new Set((droppedIds || []).map((id) => String(id)));
  if (!drop.size) return Array.isArray(storage) ? storage : [];
  return (storage || []).filter((img) => !drop.has(String(img?.id)));
}

export function sessionCacheAfterDroppedIds(cachedImages, droppedIds) {
  const images = withoutDroppedGalleryImages(cachedImages, droppedIds);
  const before = Array.isArray(cachedImages) ? cachedImages.length : 0;
  return { images, changed: images.length !== before };
}

export function galleryReportErrorReason(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  if (code === '23505') return 'duplicate';
  if (code === '42501') return 'login';
  if (code === '23503') return 'missing_photo';
  if (
    code === 'PGRST205'
    || code === '42P01'
    || code === 'PGRST204'
    || /could not find the table/i.test(message)
    || (/gallery_photo_reports/.test(message) && /schema cache|does not exist/i.test(message))
  ) {
    return 'unavailable';
  }
  return 'error';
}

/** 늦은 응답은 null. 에러·비관리자는 false (버튼 숨김). */
export function galleryAdminFromProbe({ seq, latestSeq, hasUser, error, data }) {
  if (seq !== latestSeq) return null;
  if (!hasUser || error || data !== true) return false;
  return true;
}

export function galleryModerateFailureReason(error, data) {
  if (!error && data?.ok !== false) return null;
  const status = Number(error?.context?.status || error?.status || 0);
  const code = String(error?.code || data?.code || '');
  if (status === 403 || code === '42501' || code === '403') return 'forbidden';
  return 'error';
}

/** gallery_url_key 와 동일 — host + path, query/fragment 제외. */
export function galleryUrlKey(url) {
  const raw = String(url || '').trim();
  if (!/^https:\/\/[a-z0-9.-]+/i.test(raw)) return '';
  const host = raw.match(/^https:\/\/([A-Za-z0-9.-]+)/i)?.[1]?.toLowerCase() || '';
  const path = raw.match(/^https:\/\/[A-Za-z0-9.-]+(?::443)?(\/[^?#]*)/i)?.[1] || '/';
  return host ? host + path : '';
}

export function emptyGalleryExclusionSets() {
  return { ids: new Set(), urlKeys: new Set() };
}

export function galleryExclusionKeySets(rows) {
  const ids = new Set();
  const urlKeys = new Set();
  for (const row of rows || []) {
    const id = String(row?.image_id || '').trim();
    const key = String(row?.image_url_key || '').trim();
    if (id) ids.add(id);
    if (key) urlKeys.add(key);
  }
  return { ids, urlKeys };
}

export function unionGalleryExclusionSets(a, b) {
  return {
    ids: new Set([...(a?.ids || []), ...(b?.ids || [])]),
    urlKeys: new Set([...(a?.urlKeys || []), ...(b?.urlKeys || [])]),
  };
}

export function galleryImageUrl(image) {
  return String(image?.urls?.regular || image?.urls?.small || '').trim();
}

export function withoutExcludedGalleryImages(images, sets) {
  const list = Array.isArray(images) ? images : [];
  if (!sets || (sets.ids?.size || 0) + (sets.urlKeys?.size || 0) === 0) return list;
  return list.filter((img) => {
    const id = String(img?.id || '');
    if (id && sets.ids.has(id)) return false;
    const key = galleryUrlKey(galleryImageUrl(img));
    return !(key && sets.urlKeys.has(key));
  });
}
