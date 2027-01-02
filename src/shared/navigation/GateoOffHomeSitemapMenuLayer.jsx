import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../api/supabase.js';
import { subscribeAuthUser } from '../Auth/sessionUser.js';
import HomeSitemapQuickLinks from '../../pages/Home/components/HomeSitemapQuickLinks.jsx';
import { useHomeSitemapMenuHistory } from '../../pages/Home/hooks/useHomeSitemapMenuHistory.js';
import {
  stashSitemapMenuLogoFocus,
  stashSitemapMenuMooniOpen,
} from '../../pages/Home/lib/homeSitemapMenuAuthHandoff.js';

export default function GateoOffHomeSitemapMenuLayer({ open, onClose, anchorRef, placeQuickActions = null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const menuWrapRef = useRef(null);
  const [user, setUser] = React.useState(null);
  const restoreTriggerFocusRef = useRef(false);

  useEffect(() => subscribeAuthUser(setUser), []);

  useHomeSitemapMenuHistory(open, onClose);

  const focusTriggerIfPending = useCallback(() => {
    if (!restoreTriggerFocusRef.current) return;
    const el = anchorRef?.current;
    if (el instanceof HTMLElement) {
      el.focus({ preventScroll: true });
      if (document.activeElement === el) restoreTriggerFocusRef.current = false;
    }
  }, [anchorRef]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocPointerDown = (event) => {
      if (!(event.target instanceof Node)) return;
      if (event.target.closest('[data-testid="home-sitemap-menu"]')) return;
      if (anchorRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('pointerdown', onDocPointerDown, true);
    return () => document.removeEventListener('pointerdown', onDocPointerDown, true);
  }, [open, onClose, anchorRef]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      restoreTriggerFocusRef.current = true;
      flushSync(() => onClose());
      focusTriggerIfPending();
      if (restoreTriggerFocusRef.current) {
        requestAnimationFrame(() => focusTriggerIfPending());
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose, focusTriggerIfPending]);

  const onOpenMooniChat = useCallback(() => {
    onClose();
    stashSitemapMenuMooniOpen();
    navigate('/');
  }, [navigate, onClose]);

  const onOpenLogoPanel = useCallback(
    (focus) => {
      onClose();
      if (focus) stashSitemapMenuLogoFocus(focus);
      navigate('/');
    },
    [navigate, onClose],
  );

  const onLogout = useCallback(() => {
    if (window.confirm(t('logbook.common.logoutConfirm'))) {
      void supabase.auth.signOut();
    }
  }, [t]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuWrapRef}
      className="pointer-events-none fixed inset-0 z-[8500]"
      aria-hidden={false}
    >
      <div
        className="pointer-events-auto fixed left-[max(0.75rem,env(safe-area-inset-left,0px))] top-[max(0.75rem,env(safe-area-inset-top,0px))] z-[1]"
        data-testid="gateo-off-home-sitemap-menu-anchor"
      >
        <HomeSitemapQuickLinks
          user={user}
          onCollapse={onClose}
          onOpenMooniChat={onOpenMooniChat}
          onOpenLogoPanel={onOpenLogoPanel}
          onLogout={onLogout}
          placeQuickActions={placeQuickActions}
        />
      </div>
    </div>,
    document.body,
  );
}