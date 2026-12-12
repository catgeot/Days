import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../../shared/api/supabase';
import { i18n } from '../../../i18n/config';
import { normalizeAppLocale } from '../../../i18n/constants';
import {
  fetchToolkitRow,
  parseEssentialGuide,
  toolkitUpdateMatchesLocation,
} from '../../../utils/toolkitPlaceIdResolve.js';
import { getPlaceStableKey, mergeCanonicalTravelSpot } from '../../../utils/travelSpotResolve.js';
import { resolvePlannerGuideForDisplay } from '../tabs/planner/plannerGuideDisplay.js';

const guideCache = new Map();

function cacheKeyFor(placeKey, locale) {
  return `${placeKey}:${locale}`;
}

function rowCheckedAt(row) {
  return String(row?.toolkit_updated_at || '').slice(0, 10);
}

/**
 * place_toolkit row for this place. `ready` + null guide means nothing is saved.
 */
export function usePlacePlannerGuide(location) {
  const locationRef = useRef(location);
  locationRef.current = location;
  const appLocale = normalizeAppLocale(i18n.language);
  const placeKey = String(
    getPlaceStableKey(
      location && typeof location === 'object' ? mergeCanonicalTravelSpot(location) : location,
    ) || '',
  ).trim().toLowerCase();
  const cacheKey = placeKey ? cacheKeyFor(placeKey, appLocale) : '';
  const [state, setState] = useState(() => {
    if (!cacheKey) return { status: 'ready', guide: null, checkedAt: '' };
    return guideCache.get(cacheKey) || { status: 'loading', guide: null, checkedAt: '' };
  });

  useEffect(() => {
    if (!cacheKey) {
      setState({ status: 'ready', guide: null, checkedAt: '' });
      return undefined;
    }
    const cached = guideCache.get(cacheKey);
    if (cached) setState(cached);
    else setState({ status: 'loading', guide: null, checkedAt: '' });

    let cancelled = false;
    (async () => {
      try {
        const loc = locationRef.current;
        const row = await fetchToolkitRow(supabase, loc, appLocale);
        const guide = resolvePlannerGuideForDisplay(row, loc, appLocale);
        const next = { status: 'ready', guide: guide || null, checkedAt: rowCheckedAt(row) };
        guideCache.set(cacheKey, next);
        if (!cancelled) setState(next);
      } catch (err) {
        console.warn('[usePlacePlannerGuide] fetch failed', placeKey, err);
        const next = { status: 'ready', guide: null, checkedAt: '' };
        guideCache.set(cacheKey, next);
        if (!cancelled) setState(next);
      }
    })();

    const onUpdated = (event) => {
      const loc = locationRef.current;
      if (!toolkitUpdateMatchesLocation(event.detail?.placeId, loc)) return;
      const guide = parseEssentialGuide(event.detail?.essentialGuide);
      const next = {
        status: 'ready',
        guide: guide || null,
        checkedAt: new Date().toISOString().slice(0, 10),
      };
      guideCache.set(cacheKey, next);
      setState(next);
    };
    window.addEventListener('toolkit-updated', onUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener('toolkit-updated', onUpdated);
    };
  }, [cacheKey, appLocale, placeKey]);

  return state;
}
