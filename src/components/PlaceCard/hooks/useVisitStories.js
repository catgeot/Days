import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../shared/api/supabase';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { selectVisitStories } from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import { publicLogbookDetailPath } from '../../../utils/logbookEditorial';
import { isGateoPlaceReviewCardsEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  placeReviewVisitStoryDisplayTitle,
  placeReviewVisibleInVisitStories,
} from '../../../utils/placeReviewEditorial.js';
import { useRelatedBlogs } from './useRelatedBlogs';
import {
  readPlaceReviewCountHintCache,
  writePlaceReviewCountHintCache,
} from './placeReviewCountHintCache.js';

export function reviewPlaceSlug(location) {
  const idStr = location?.id != null ? String(location.id) : '';
  if (idStr.startsWith('search-') || idStr.startsWith('loc-')) return idStr;
  return location?.slug || idStr || '';
}

export function isVisitStoriesFetchEnabled(location) {
  return Boolean(reviewPlaceSlug(location));
}

export function visitStoryPlaceNames(location, card) {
  return [
    location?.name,
    location?.name_en,
    location?.name_ko,
    location?.slug,
    card?.name,
    card?.nameEn,
    ...(card?.aliases || []),
  ];
}

export function useVisitStories(location) {
  const card = resolveVerifiedFacts(location);
  const slug = reviewPlaceSlug(location);
  const enabled = isVisitStoriesFetchEnabled(location);
  const placeName = enabled ? (location?.name || location?.name_en || '') : '';
  const { blogs, isLoading: blogsLoading } = useRelatedBlogs(placeName);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(() => enabled);
  const [reviewsCountHint, setReviewsCountHint] = useState(() => (
    enabled ? readPlaceReviewCountHintCache(slug) : null
  ));
  const [reviewsRefreshToken, setReviewsRefreshToken] = useState(0);

  useEffect(() => {
    const onRefresh = () => setReviewsRefreshToken((value) => value + 1);
    window.addEventListener('place-visit-stories-refresh', onRefresh);
    return () => window.removeEventListener('place-visit-stories-refresh', onRefresh);
  }, []);

  useEffect(() => {
    if (!enabled || !slug) {
      setReviews([]);
      setReviewsCountHint(null);
      setReviewsLoading(false);
      return undefined;
    }
    let cancelled = false;
    setReviewsCountHint(readPlaceReviewCountHintCache(slug));

    const reviewSelect = isGateoPlaceReviewCardsEnabled()
      ? supabase
        .from('place_reviews')
        .select('id, content, content_blocks, persona_label, is_public, is_editorial, created_at, images, user:profiles(display_name)')
      : supabase
        .from('place_reviews')
        .select('id, content, content_blocks, persona_label, is_public, is_editorial, created_at');

    async function loadReviews() {
      try {
        const probe = await supabase
          .from('place_reviews')
          .select('id')
          .eq('place_slug', slug)
          .eq('is_public', true)
          .limit(1);
        if (cancelled) return;
        if (!probe.error) {
          const nextHint = Array.isArray(probe.data) ? probe.data.length : 0;
          setReviewsCountHint(nextHint);
          writePlaceReviewCountHintCache(slug, nextHint);
        }
        if (cancelled) return;
        setReviewsLoading(true);
        const { data, error } = await reviewSelect
          .eq('place_slug', slug)
          .eq('is_public', true)
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
        if (cancelled) return;
        if (error) {
          if (import.meta.env.DEV) {
            console.warn(
              '[useVisitStories] place_reviews fetch failed',
              error.code || error.message || 'unknown',
            );
          }
          setReviews([]);
        } else {
          setReviews((data || []).filter(placeReviewVisibleInVisitStories));
        }
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    }

    void loadReviews();
    return () => {
      cancelled = true;
    };
  }, [enabled, slug, reviewsRefreshToken]);

  const stories = useMemo(() => {
    if (!slug) return [];
    const names = visitStoryPlaceNames(location, card);
    const entries = [
      ...(blogs || []).filter((blog) => !blog.is_editorial).map((blog) => ({
        id: blog.id,
        kind: 'logbook',
        title: blog.title,
        editorial: blog.is_editorial,
        date: blog.date || blog.created_at,
        href: publicLogbookDetailPath(blog),
      })),
      ...reviews.map((review) => ({
        id: review.id,
        kind: 'review',
        title: placeReviewVisitStoryDisplayTitle(review),
        editorial: review.is_editorial,
        date: review.created_at,
        source: review,
      })),
    ];
    return selectVisitStories(entries, names);
  }, [slug, enabled, blogs, reviews, location, card]);

  return {
    stories,
    isLoading: enabled && (blogsLoading || reviewsLoading),
    reviewsLoading: enabled && reviewsLoading,
    reviewCount: reviews.length,
    reviewsCountHint,
  };
}