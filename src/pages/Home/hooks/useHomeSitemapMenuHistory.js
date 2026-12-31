import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createOverlayHistorySession } from '../../../shared/overlayHistory.js';

export const HOME_SITEMAP_MENU_HISTORY_KEY = 'gateoHomeSitemapMenu';

export function useHomeSitemapMenuHistory(open, onCloseFromPop) {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}${location.hash}`;
  const routeRef = useRef(routeKey);
  const onCloseRef = useRef(onCloseFromPop);
  onCloseRef.current = onCloseFromPop;

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const session = createOverlayHistorySession(window, {
      historyKey: HOME_SITEMAP_MENU_HISTORY_KEY,
      enabled: true,
      onCloseFromPop: () => onCloseRef.current?.(),
    });
    session.open();
    return () => session.dispose();
  }, [open]);

  useEffect(() => {
    if (!open) {
      routeRef.current = routeKey;
      return undefined;
    }
    if (routeRef.current === routeKey) return undefined;
    routeRef.current = routeKey;
    onCloseRef.current?.();
    return undefined;
  }, [open, routeKey]);
}