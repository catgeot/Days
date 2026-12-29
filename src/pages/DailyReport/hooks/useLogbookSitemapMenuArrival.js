import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  GATEO_SITEMAP_ANCHOR,
  normalizeGateoSitemapHash,
} from '../../Home/lib/homeSitemapMenuArrivals.js';
import { REVIEW_HUB_HASH } from '../../../logbookOfficialReviews/logbookReviewHubArrival.js';
import {
  measureGateoSitemapHeaderOffset,
  scheduleGateoSitemapArrival,
} from '../../../shared/navigation/gateoSitemapMenuScroll.js';

/**
 * @param {{
 *   isPublicMode: boolean,
 *   showMineCalendar: boolean,
 *   setShowCuration: (fn: (prev: boolean) => boolean) => void,
 *   setShowCalendar: (fn: (prev: boolean) => boolean) => void,
 *   isMobileViewport?: () => boolean,
 * }} options
 */
export function useLogbookSitemapMenuArrival({
  isPublicMode,
  showMineCalendar,
  setShowCuration,
  setShowCalendar,
  isMobileViewport = () => window.matchMedia('(max-width: 1023px)').matches,
}) {
  const location = useLocation();

  useLayoutEffect(() => {
    if (!location.pathname.startsWith('/blog') || location.pathname !== '/blog') {
      return undefined;
    }
    const hash = normalizeGateoSitemapHash(location.hash);
    if (!hash || hash === normalizeGateoSitemapHash(REVIEW_HUB_HASH)) {
      return undefined;
    }

    const mobile = isMobileViewport();
    if (hash === GATEO_SITEMAP_ANCHOR.LOGBOOK_CURATION) {
      setShowCuration(() => true);
      if (mobile) setShowCalendar(() => false);
    } else if (hash === GATEO_SITEMAP_ANCHOR.LOGBOOK_CALENDAR && showMineCalendar) {
      setShowCalendar(() => true);
      if (mobile) setShowCuration(() => false);
    }

    const targetId = hash;
    const cleanup = scheduleGateoSitemapArrival({
      resolveScrollRoot: () => {
        const el = document.querySelector('[data-logbook-main-scroll]');
        return el instanceof HTMLElement ? el : null;
      },
      resolveElement: () => {
        const el = document.getElementById(targetId);
        return el instanceof HTMLElement ? el : null;
      },
      headerOffset: (() => {
        const root = document.querySelector('[data-logbook-main-scroll]');
        return measureGateoSitemapHeaderOffset(root instanceof HTMLElement ? root : null);
      })(),
    });

    return cleanup;
  }, [
    location.pathname,
    location.hash,
    location.search,
    isPublicMode,
    showMineCalendar,
    setShowCuration,
    setShowCalendar,
    isMobileViewport,
  ]);
}