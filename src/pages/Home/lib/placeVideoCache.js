import { filterBlockedPlaceVideos } from '../../../../supabase/functions/_shared/videoBlocklist.mjs';
import {
  buildPlaceVideoRelevanceAnchor,
  filterRelevantPlaceVideos,
} from '../../../../supabase/functions/_shared/placeVideoRelevance.mjs';

const METADATA_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Empty `videos:[]` older than this is treated as cache miss (client may search again). */
export const PLACE_VIDEO_EMPTY_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function isStaleEmptyPlaceVideoCache(row, now = Date.now()) {
  if (!row || !Array.isArray(row.videos) || row.videos.length > 0) return false;
  const updated = Date.parse(row.last_updated || '');
  if (!Number.isFinite(updated)) return true;
  return now - updated > PLACE_VIDEO_EMPTY_CACHE_MAX_AGE_MS;
}

export function isMetadataExpired(lastUpdated, now = Date.now()) {
  if (!lastUpdated) return false;
  const t = Date.parse(lastUpdated);
  if (!Number.isFinite(t)) return false;
  return now - t > METADATA_TTL_MS;
}

/** Search backoff: next_retry_at in the future blocks refetch even when metadata expired. */
export function isRetryBlockingRefetch(row, now = Date.now()) {
  if (!row || row.next_retry_at == null || row.next_retry_at === '') return false;
  const retryAt = Date.parse(row.next_retry_at);
  return Number.isFinite(retryAt) && retryAt > now;
}

/**
 * 빈 결과·오류 행은 next_retry_at 이 지나야 엣지를 다시 부른다.
 * 그 시각 전에는 videos 가 [] 여도 빈 상태로 둔다.
 * last_updated 가 30일 초과면 메타데이터 만료로 재조회하나, next_retry_at 이 미래면 백오프 우선(0 YouTube 호출).
 * @param {{ videos?: unknown, next_retry_at?: string | null, last_updated?: string | null } | null | undefined} row
 * @param {number} [now]
 */
export function stripYoutubeDisplayMetadata(videos) {
  if (!Array.isArray(videos)) return [];
  return videos.map((entry) => {
    if (!entry || typeof entry !== 'object') return entry;
    const { title, channelTitle, publishedAt, ...rest } = entry;
    return rest;
  });
}

/**
 * Blocklist + optional place-anchor relevance on full video rows (Edge or cache).
 * @param {unknown[]} videos
 * @param {{
 *   query?: string,
 *   name?: string,
 *   name_en?: string,
 *   slug?: string,
 *   searchKeys?: string[],
 *   skipPlaceRelevance?: boolean,
 * }} [relevance]
 */
export function filterPlaceVideoList(videos, relevance = {}) {
  let list = filterBlockedPlaceVideos(Array.isArray(videos) ? videos : []);
  if (relevance.skipPlaceRelevance) return list;
  const query = String(relevance.query || '').trim();
  if (query) {
    const anchor = buildPlaceVideoRelevanceAnchor(query, {
      slug: relevance.slug,
      searchKeys: relevance.searchKeys,
      extraAliases: [relevance.name, relevance.name_en].filter(Boolean),
    });
    list = filterRelevantPlaceVideos(list, anchor);
  }
  return list;
}

/**
 * Serve cached row videos with >30d metadata stripped (ToS), ids + GATEO fields kept.
 * @param {{ videos?: unknown, last_updated?: string | null }} row
 * @param {{ query?: string, name?: string, name_en?: string }} [relevance]
 */
export function placeVideosForClient(row, relevance = {}) {
  const videos = Array.isArray(row?.videos) ? row.videos : [];
  let list = filterPlaceVideoList(videos, relevance);
  if (isMetadataExpired(row?.last_updated)) {
    list = stripYoutubeDisplayMetadata(list);
  }
  return list;
}

export function shouldRefreshPlaceVideoCache(row, now = Date.now()) {
  if (!row || !Array.isArray(row.videos)) return true;
  if (isMetadataExpired(row.last_updated, now) && isRetryBlockingRefetch(row, now)) {
    return false;
  }
  if (isMetadataExpired(row.last_updated, now)) return true;
  if (row.next_retry_at == null || row.next_retry_at === '') return false;
  const retryAt = Date.parse(row.next_retry_at);
  if (!Number.isFinite(retryAt)) return false;
  return retryAt <= now;
}
