import { useEffect, useMemo, useState } from 'react';
import { isPlaceTravelogueCardEnabled } from '../../../utils/placeEditorialTravelogueFlag';
import {
  placeSlugFromLocation,
  selectPlaceEditorialTravelogueCards,
} from '../../../utils/placeEditorialTravelogue';
import { isEditorialLogbookPublished } from '../../../utils/logbookEditorial';
import { filterPlaceRelatedLogbookRows } from '../../../utils/placeRelatedLogbooks.js';
import { supabase } from '../../../shared/api/supabase';
import { fetchRelatedBlogRows } from './relatedBlogsQuery';
import { useVisitStories } from './useVisitStories';
import {
  readPlaceTravelogueCountHintCache,
  writePlaceTravelogueCountHintCache,
} from './placeTravelogueCountHintCache.js';

const DISABLED_PLACE_TRAVELOGUES = Object.freeze({
  enabled: false,
  items: [],
  isLoading: false,
});

function placeRelatedQueryName(location) {
  return String(location?.name || location?.name_ko || location?.name_en || '').trim();
}

export function usePlaceEditorialTravelogues(location) {
  if (!isPlaceTravelogueCardEnabled()) return DISABLED_PLACE_TRAVELOGUES;
  return usePlaceEditorialTraveloguesEnabled(location);
}

function usePlaceEditorialTraveloguesEnabled(location) {
  const placeSlug = placeSlugFromLocation(location);
  const locationName = placeRelatedQueryName(location);
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [travelogueCountHint, setTravelogueCountHint] = useState(() => (
    placeSlug ? readPlaceTravelogueCountHintCache(placeSlug) : null
  ));
  const { stories } = useVisitStories(location);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setTravelogueCountHint(readPlaceTravelogueCountHintCache(placeSlug));

    const load = async () => {
      try {
        if (!locationName) {
          if (!cancelled) setRows([]);
          return;
        }
        if (placeSlug) {
          const probe = await supabase
            .from('reports')
            .select('id')
            .eq('is_public', true)
            .eq('is_deleted', false)
            .eq('is_editorial', true)
            .eq('status', 'published')
            .eq('place_slug', placeSlug)
            .limit(1);
          if (!cancelled && !probe.error) {
            const nextHint = Array.isArray(probe.data) ? probe.data.length : 0;
            setTravelogueCountHint(nextHint);
            writePlaceTravelogueCountHintCache(placeSlug, nextHint);
          }
        } else if (!cancelled) {
          setTravelogueCountHint(0);
          writePlaceTravelogueCountHintCache(placeSlug, 0);
        }
        const related = await fetchRelatedBlogRows(locationName);
        if (cancelled) return;
        const matched = filterPlaceRelatedLogbookRows(related, locationName, placeSlug);
        setRows(matched.filter(isEditorialLogbookPublished));
      } catch (error) {
        console.error('[place-travelogue] fetch failed', error);
        if (!cancelled) setRows([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [placeSlug, locationName]);

  const items = useMemo(
    () => selectPlaceEditorialTravelogueCards(rows, stories),
    [rows, stories],
  );

  return {
    enabled: true,
    items,
    isLoading,
    travelogueCountHint,
  };
}