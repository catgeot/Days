import { useEffect, useMemo, useState } from 'react';
import { isPlaceTravelogueCardEnabled } from '../../../utils/placeEditorialTravelogueFlag';
import {
  assemblePlaceEditorialTravelogues,
  editorialQueryPlaceSlug,
  placeNameCandidates,
  placeSlugFromLocation,
  selectPlaceEditorialTravelogueCards,
} from '../../../utils/placeEditorialTravelogue';
import {
  fetchEditorialTraveloguesByLocationName,
  fetchEditorialTraveloguesByPlaceSlug,
} from './relatedBlogsQuery';
import { useVisitStoriesConsumer } from './VisitStoriesContext.jsx';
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

export function travelogueCountHintFromRows(rows, stories) {
  const cards = selectPlaceEditorialTravelogueCards(rows, stories);
  if (cards.length >= 1) return 1;
  return 0;
}

export function usePlaceEditorialTravelogues(location) {
  if (!isPlaceTravelogueCardEnabled()) return DISABLED_PLACE_TRAVELOGUES;
  return usePlaceEditorialTraveloguesEnabled(location);
}

function usePlaceEditorialTraveloguesEnabled(location) {
  const placeSlug = placeSlugFromLocation(location);
  const editorialSlug = editorialQueryPlaceSlug(location);
  const locationName = placeRelatedQueryName(location);
  const placeNames = useMemo(() => placeNameCandidates(location), [
    location?.name,
    location?.name_ko,
    location?.name_en,
  ]);
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [travelogueCountHint, setTravelogueCountHint] = useState(() => (
    placeSlug ? readPlaceTravelogueCountHintCache(placeSlug) : null
  ));
  const { stories } = useVisitStoriesConsumer();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setTravelogueCountHint(readPlaceTravelogueCountHintCache(placeSlug));

    const load = async () => {
      try {
        if (!editorialSlug && !locationName) {
          if (!cancelled) {
            setRows([]);
            setTravelogueCountHint(0);
          }
          return;
        }
        const [slugRows, locationRows] = await Promise.all([
          fetchEditorialTraveloguesByPlaceSlug(editorialSlug),
          locationName
            ? fetchEditorialTraveloguesByLocationName(locationName)
            : Promise.resolve([]),
        ]);
        if (cancelled) return;
        const matched = assemblePlaceEditorialTravelogues({
          slugRows,
          locationRows,
          placeSlug: editorialSlug,
          names: placeNames,
        });
        setRows(matched);
        const nextHint = travelogueCountHintFromRows(matched, []);
        setTravelogueCountHint(nextHint);
        if (placeSlug) writePlaceTravelogueCountHintCache(placeSlug, nextHint);
      } catch (error) {
        console.error('[place-travelogue] fetch failed', error);
        if (!cancelled) {
          setRows([]);
          setTravelogueCountHint(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [editorialSlug, locationName, placeNames, placeSlug]);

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