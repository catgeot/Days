import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createOverlayHistorySession } from '../../../shared/overlayHistory.js';
import { consumeLogoPanelRouteNavigationSkip } from './logoPanelRouteNavigation.js';

export const HOME_LOGO_PANEL_HISTORY_KEY = 'gateoHomeLogoPanel';

export function useHomeLogoPanelHistory(open, onCloseFromPop) {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}${location.hash}`;
  const routeRef = useRef(routeKey);
  const onCloseRef = useRef(onCloseFromPop);
  onCloseRef.current = onCloseFromPop;

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const session = createOverlayHistorySession(window, {
      historyKey: HOME_LOGO_PANEL_HISTORY_KEY,
      enabled: true,
      onCloseFromPop: () => onCloseRef.current?.(),
      shouldSkipHistoryBack: () => consumeLogoPanelRouteNavigationSkip(),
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