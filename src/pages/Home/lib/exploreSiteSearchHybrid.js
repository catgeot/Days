import { isGateoSiteSearchEnabled } from '../../../shared/gateoFeatureFlags.js';
import { buildHybridSearchSuggestions, buildLocalSearchSuggestions } from './searchSuggestions.js';
import { settleWithin } from './searchSettle.js';
import { isKoreaGetbolCollectiveSearchQuery } from './exploreKoreaGetbolCollectiveSearch.js';
import {
  appendExploreFestivalBelowPlaceBlock,
  buildExploreFestivalSuggestionsFromPool,
  mergeExploreFestivalIntoHybridSuggestions,
} from './exploreFestivalSearchSuggestions.js';
import {
  appendExploreReviewBelowPlaceBlock,
  buildExploreReviewSuggestionsFromPool,
  mergeExploreReviewIntoHybridSuggestions,
} from './exploreReviewSearchSuggestions.js';

/** Room for hub rows + festivals + reviews without truncating tail assets. */
export const EXPLORE_SITE_SEARCH_HYBRID_MAX_ITEMS = 48;

/** 지도·Tour 보강이 멈추면 로컬 후보로 넘긴 뒤, 이미 있는 축제·리뷰는 붙인다. */
export const EXPLORE_ENTER_HYBRID_DEADLINE_MS = 7000;

/**
 * Final hybrid list for /explore site search (festivals + editorial reviews merged like autocomplete late paint).
 * @param {string} query
 * @param {{ locale?: string, hybridOpts?: object, maxItems?: number }} [opts]
 */
export async function buildExploreSiteSearchHybridSuggestions(query, opts = {}) {
  const locale = opts.locale || 'ko';
  const maxItems = opts.maxItems ?? EXPLORE_SITE_SEARCH_HYBRID_MAX_ITEMS;
  if (isKoreaGetbolCollectiveSearchQuery(query)) {
    return buildLocalSearchSuggestions(query).slice(0, maxItems);
  }
  const hybridPromise = buildHybridSearchSuggestions(query, opts.hybridOpts);
  const localFallback = () => buildLocalSearchSuggestions(query);
  let items;
  if (opts.deadlineMs === 0) {
    items = await hybridPromise;
  } else {
    const deadline = Number.isFinite(Number(opts.deadlineMs))
      ? Number(opts.deadlineMs)
      : EXPLORE_ENTER_HYBRID_DEADLINE_MS;
    items = await settleWithin(hybridPromise, deadline, localFallback);
  }
  if (!isGateoSiteSearchEnabled()) return items;

  if (Array.isArray(opts.festPool)) {
    const fest = buildExploreFestivalSuggestionsFromPool(opts.festPool, query, {
      locale,
      now: opts.now,
    });
    items = appendExploreFestivalBelowPlaceBlock(fest, items, { maxItems, query });
  } else {
    items = await mergeExploreFestivalIntoHybridSuggestions(query, items, {
      locale,
      maxItems,
    });
  }

  if (Array.isArray(opts.reviewPool)) {
    const reviews = buildExploreReviewSuggestionsFromPool(opts.reviewPool, query, {
      locale,
      maxItems,
    });
    items = appendExploreReviewBelowPlaceBlock(reviews, items, { maxItems });
  } else {
    items = await mergeExploreReviewIntoHybridSuggestions(query, items, {
      locale,
      maxItems,
    });
  }
  return items;
}
