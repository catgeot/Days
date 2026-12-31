import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createOverlayHistorySession } from '../../../shared/overlayHistory.js';
import { consumeHomeSitemapMenuRouteNavigationSkip } from './homeSitemapMenuRouteNavigation.js';

export const HOME_SITEMAP_MENU_HISTORY_KEY = 'gateoHomeSitemapMenu';

export function useHomeSitemapMenuHistory(open, onCloseFromPop) {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}${location.hash}`;
  const routeRef = useRef(routeKey);
  const onCloseRef = useRef(onCloseFromPop);
  const skipOverlayHistoryBackRef = useRef(false);
  onCloseRef.current = onCloseFromPop;

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    skipOverlayHistoryBackRef.current = false;
    const session = createOverlayHistorySession(window, {
      historyKey: HOME_SITEMAP_MENU_HISTORY_KEY,
      enabled: true,
      onCloseFromPop: () => onCloseRef.current?.(),
      shouldSkipHistoryBack: () =>
        skipOverlayHistoryBackRef.current || consumeHomeSitemapMenuRouteNavigationSkip(),
    });
    session.open();
    return () => session.dispose();
  }, [open]);

  useEffect(() => {
    if (!open) {
      routeRef.current = routeKey;
      skipOverlayHistoryBackRef.current = false;
      return undefined;
    }
    if (routeRef.current === routeKey) return undefined;
    routeRef.current = routeKey;
    skipOverlayHistoryBackRef.current = true;
    onCloseRef.current?.();
    return undefined;
  }, [open, routeKey]);
}