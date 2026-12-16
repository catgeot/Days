import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { hasGalleryOverviewBody } from '../common/galleryOverviewLocaleNotices.js';
import {
  resolveGalleryOverviewFixed,
  shouldFetchGalleryOverviewHydration,
  splitPlaceOverview,
} from '../common/placeOverviewText.js';
import { isGateoPlaceGalleryOverviewFallbackEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  hydratePlaceGalleryOverview,
  onPlaceChatIntroSaved,
} from '../../../pages/Home/lib/hydratePlaceGalleryOverview.js';
import { overviewTextIsKoreanOnly } from '../../../pages/Home/lib/placeSeoText.js';

function locationOverviewKey(location) {
  if (!location) return '';
  return [
    location.id,
    location.slug,
    location.name,
    location.desc,
    location.placeChatIntroApplied,
    location.curationSummary,
  ]
    .map((v) => String(v ?? ''))
    .join('|');
}

/**
 * splitPlaceOverview + 읽기 전용 hydrate (Tour · place_chat_intro 캐시).
 */
export function usePlaceGalleryOverviewHydration(location, locale) {
  const flagOn = isGateoPlaceGalleryOverviewFallbackEnabled();
  const base = useMemo(() => splitPlaceOverview(location, locale), [location, locale]);
  const locKey = locationOverviewKey(location);
  const [hydratedFixed, setHydratedFixed] = useState('');
  const [reserveText, setReserveText] = useState('');
  const [introSavedTick, setIntroSavedTick] = useState(0);
  const [hydrationPending, setHydrationPending] = useState(false);

  const willHydrate = flagOn
    && location
    && shouldFetchGalleryOverviewHydration({
      locale,
      baseFixed: base.fixed,
      curation: base.curation,
      location,
      flagOn,
    });

  const baseHasBody = hasGalleryOverviewBody({
    curationOverview: base.curation,
    fixedOverview: base.fixed,
    overviewQuery: base.originalQuery,
  });

  useLayoutEffect(() => {
    setHydratedFixed('');
    setReserveText('');
    setHydrationPending(willHydrate && !baseHasBody);
  }, [locKey, locale, willHydrate, baseHasBody]);

  useEffect(() => {
    if (!flagOn || !location) return undefined;
    return onPlaceChatIntroSaved((savedLoc) => {
      const left = [
        String(location?.slug || '').trim().toLowerCase(),
        String(location?.name || '').trim(),
        String(location?.id || '').trim(),
      ].join('|');
      const right = [
        String(savedLoc?.slug || '').trim().toLowerCase(),
        String(savedLoc?.name || '').trim(),
        String(savedLoc?.id || '').trim(),
      ].join('|');
      if (left === right) setIntroSavedTick((n) => n + 1);
    });
  }, [flagOn, location]);

  useEffect(() => {
    if (!willHydrate) {
      setHydrationPending(false);
      return undefined;
    }

    let cancelled = false;
    if (!baseHasBody) setHydrationPending(true);
    hydratePlaceGalleryOverview(location, { lng: locale })
      .then((summary) => {
        if (cancelled) return;
        if (summary) {
          setReserveText(summary);
          return;
        }
        setReserveText('');
        setHydrationPending(false);
      })
      .catch(() => {
        if (!cancelled) setHydrationPending(false);
      });

    return () => {
      cancelled = true;
    };
  }, [willHydrate, baseHasBody, location, locale, base.fixed, base.curation, introSavedTick, locKey]);

  useEffect(() => {
    if (!reserveText) return undefined;
    let raf = 0;
    raf = requestAnimationFrame(() => {
      setHydratedFixed(reserveText);
      setReserveText('');
      setHydrationPending(false);
    });
    return () => cancelAnimationFrame(raf);
  }, [reserveText]);

  const fixed = resolveGalleryOverviewFixed({
    baseFixed: base.fixed,
    hydratedFixed,
    locale,
    flagOn,
  });

  const hasBody = hasGalleryOverviewBody({
    curationOverview: base.curation,
    fixedOverview: fixed,
    overviewQuery: base.originalQuery,
  });

  const overviewHydrationPending = hydrationPending && !hasBody;

  return useMemo(
    () => ({
      curation: base.curation,
      fixed,
      originalQuery: base.originalQuery,
      showDescriptionInKoreanLabel:
        flagOn && locale === 'en' && overviewTextIsKoreanOnly(fixed),
      overviewHydrationPending,
      overviewReserveText: reserveText,
    }),
    [base.curation, base.originalQuery, fixed, flagOn, locale, overviewHydrationPending, reserveText],
  );
}