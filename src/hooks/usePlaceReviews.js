import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '../shared/api/supabase';
import { incrementPlaceReviewViewOnce } from '../shared/placeReviewViewIncrement.js';
import { computePlaceReviewStats } from '../utils/placeReviewStats';
import { gateCanonicalPlaceWriteKeyWithAlias } from '../shared/place/placeWriteGateLookup.js';
import { fillMissingReviewAuthors } from '../pages/DailyReport/utils/reportAuthor.js';

function mapReviewRows(data, user) {
  return (data || []).map((review) => ({
    ...review,
    likes_count: review.likes ? review.likes.length : 0,
    is_liked: user ? review.likes?.some((like) => like.user_id === user.id) : false,
  }));
}

const PLACE_REVIEW_SELECT = `
          *,
          user:profiles!user_id(
            id,
            display_name,
            avatar_url
          ),
          likes:place_review_likes(user_id)
        `;

function placeReviewReadKeys(placeSlug, placeSlugReadKeys) {
  return [...new Set(
    [placeSlug, ...(placeSlugReadKeys || [])]
      .map((value) => String(value ?? '').trim())
      .filter(Boolean),
  )];
}

function mergeReviewRows(primary, extra) {
  const seen = new Set();
  const out = [];
  for (const row of [...(primary || []), ...(extra || [])]) {
    const id = row?.id;
    if (id != null) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(row);
  }
  out.sort((a, b) => {
    const byCreated = String(b?.created_at || '').localeCompare(String(a?.created_at || ''));
    if (byCreated) return byCreated;
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });
  return out;
}

function fetchPlaceReviewRows(slugs) {
  const query = supabase
    .from('place_reviews')
    .select(PLACE_REVIEW_SELECT);
  const filtered = slugs.length === 1
    ? query.eq('place_slug', slugs[0])
    : query.in('place_slug', slugs);
  return filtered
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });
}

export const usePlaceReviews = (placeSlug, user, placeSlugReadKeys = []) => {
  const [allReviews, setAllReviews] = useState([]);
  const [loadedSlug, setLoadedSlug] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'mine'
  const lastStatsRef = useRef(null);
  const readKeysKey = placeReviewReadKeys(placeSlug, placeSlugReadKeys).join('\u0001');

  const fetchReviews = useCallback(async () => {
    if (!placeSlug) {
      setAllReviews([]);
      setLoadedSlug(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const readKeys = readKeysKey ? readKeysKey.split('\u0001') : [placeSlug];
      const { data, error: fetchError } = await fetchPlaceReviewRows([placeSlug]);
      if (fetchError) throw fetchError;

      const extraKeys = readKeys.filter((key) => key !== placeSlug);
      let extraRows = [];
      if (extraKeys.length) {
        const extra = await fetchPlaceReviewRows(extraKeys);
        if (!extra.error) extraRows = extra.data || [];
      }

      const merged = await fillMissingReviewAuthors(mergeReviewRows(data, extraRows));
      setAllReviews(mapReviewRows(merged, user));
      setLoadedSlug(placeSlug);
    } catch (err) {
      console.error('Error fetching place reviews:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [placeSlug, user, readKeysKey]);

  useEffect(() => {
    setAllReviews([]);
    fetchReviews();
  }, [fetchReviews]);

  const reviews = useMemo(() => {
    if (filter === 'mine') {
      if (!user) return [];
      return allReviews.filter((review) => review.user_id === user.id);
    }
    return allReviews;
  }, [allReviews, filter, user]);

  const stats = useMemo(() => {
    if (isLoading && loadedSlug !== placeSlug && lastStatsRef.current) {
      return lastStatsRef.current;
    }
    const next = computePlaceReviewStats(allReviews);
    if (loadedSlug === placeSlug) {
      lastStatsRef.current = next;
    }
    return next;
  }, [allReviews, loadedSlug, placeSlug, isLoading]);

  const addReview = async (reviewData) => {
    if (!user) return { error: '로그인이 필요합니다.' };

    setIsLoading(true);
    try {
      const slugGate = await gateCanonicalPlaceWriteKeyWithAlias(supabase, placeSlug);
      if (!slugGate.ok) {
        setIsLoading(false);
        return { error: '장소 키를 저장할 수 없습니다.' };
      }

      const { data, error: insertError } = await supabase
        .from('place_reviews')
        .insert([{
          ...reviewData,
          place_slug: slugGate.slug,
          user_id: user.id
        }])
        .select(`
          *,
          user:profiles!user_id(
            id,
            display_name,
            avatar_url
          )
        `)
        .single();

      if (insertError) throw insertError;

      const [filled] = await fillMissingReviewAuthors([data]);
      const newReview = {
        ...filled,
        likes_count: 0,
        is_liked: false
      };

      setAllReviews((prev) => [newReview, ...prev]);
      return { data: newReview, error: null };
    } catch (err) {
      console.error('Error adding review:', err);
      return { data: null, error: err.message };
    } finally {
      setIsLoading(false);
    }
  };

  const updateReview = async (reviewId, updates) => {
    if (!user) return { error: '로그인이 필요합니다.' };

    setIsLoading(true);
    try {
      const { data, error: updateError } = await supabase
        .from('place_reviews')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', reviewId)
        .eq('user_id', user.id)
        .select(`
          *,
          user:profiles!user_id(
            id,
            display_name,
            avatar_url
          )
        `)
        .single();

      if (updateError) throw updateError;

      const [filled] = await fillMissingReviewAuthors([data]);
      setAllReviews((prev) =>
        prev.map((r) => {
          if (r.id === reviewId) {
            return {
              ...filled,
              likes_count: r.likes_count,
              is_liked: r.is_liked
            };
          }
          return r;
        }),
      );
      return { data: filled, error: null };
    } catch (err) {
      console.error('Error updating review:', err);
      return { data: null, error: err.message };
    } finally {
      setIsLoading(false);
    }
  };

  const deleteReview = async (reviewId) => {
    if (!user) return { error: '로그인이 필요합니다.' };

    setIsLoading(true);
    try {
      const { error: deleteError } = await supabase
        .from('place_reviews')
        .delete()
        .eq('id', reviewId)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      setAllReviews((prev) => prev.filter((r) => r.id !== reviewId));
      return { error: null };
    } catch (err) {
      console.error('Error deleting review:', err);
      return { error: err.message };
    } finally {
      setIsLoading(false);
    }
  };

  const toggleLike = async (reviewId, isCurrentlyLiked) => {
    if (!user) return { error: '로그인이 필요합니다.' };

    setAllReviews((prev) =>
      prev.map((r) => {
        if (r.id === reviewId) {
          return {
            ...r,
            is_liked: !isCurrentlyLiked,
            likes_count: isCurrentlyLiked ? Math.max(0, r.likes_count - 1) : r.likes_count + 1
          };
        }
        return r;
      }),
    );

    try {
      if (isCurrentlyLiked) {
        const { error } = await supabase
          .from('place_review_likes')
          .delete()
          .eq('review_id', reviewId)
          .eq('user_id', user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('place_review_likes')
          .insert([{ review_id: reviewId, user_id: user.id }]);

        if (error) throw error;
      }
      return { error: null };
    } catch (err) {
      console.error('Error toggling like:', err);
      setAllReviews((prev) =>
        prev.map((r) => {
          if (r.id === reviewId) {
            return {
              ...r,
              is_liked: isCurrentlyLiked,
              likes_count: isCurrentlyLiked ? r.likes_count + 1 : Math.max(0, r.likes_count - 1)
            };
          }
          return r;
        }),
      );
      return { error: err.message };
    }
  };

  const incrementView = useCallback(async (reviewId) => {
    const result = await incrementPlaceReviewViewOnce({
      reviewId,
      rpc: (fn, args) => supabase.rpc(fn, args),
      sessionStorage,
    });
    if (result.rpcCalls !== 1) {
      if (result.error) console.error('Error incrementing view count:', result.error);
      return;
    }

    setAllReviews((prev) =>
      prev.map((r) => {
        if (r.id === reviewId) {
          return { ...r, views_count: (r.views_count || 0) + 1 };
        }
        return r;
      }),
    );
  }, []);

  return {
    reviews,
    isLoading,
    error,
    filter,
    setFilter,
    stats,
    addReview,
    updateReview,
    deleteReview,
    toggleLike,
    incrementView,
    refetch: fetchReviews
  };
};
