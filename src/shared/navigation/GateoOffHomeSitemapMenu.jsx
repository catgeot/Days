import React, { useCallback, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isGateoSitemapMenuEnabled } from '../gateoFeatureFlags.js';
import { trackEvent } from '../analytics/trackEvent.js';
import { useGateoSitemapMenuExpandAriaLabel } from './gateoSitemapMenuExpandAriaLabel.js';
import { useMooniChatChromeOpen } from './useMooniChatChromeOpen.js';

let layerModulePromise;

function loadSitemapMenuLayer() {
  if (!layerModulePromise) {
    layerModulePromise = import('./GateoOffHomeSitemapMenuLayer.jsx');
  }
  return layerModulePromise;
}

const VARIANT_CLASS = {
  light:
    'border-stone-200 bg-white text-stone-800 hover:border-amber-400/70 hover:bg-amber-50/80',
  dark: 'border-white/25 bg-black/45 text-white hover:border-amber-400/60 hover:bg-[#161616]/90',
};

export default function GateoOffHomeSitemapMenu({ variant = 'light', className = '' }) {
  const { t } = useTranslation();
  const enabled = isGateoSitemapMenuEnabled();
  const ariaLabel = useGateoSitemapMenuExpandAriaLabel();
  const mooniOpen = useMooniChatChromeOpen();
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [Layer, setLayer] = useState(null);

  const openMenu = useCallback(async () => {
    const mod = await loadSitemapMenuLayer();
    setLayer(() => mod.default);
    setOpen(true);
    trackEvent('sitemap_menu_open', { surface: 'off_home', logged_in: null });
  }, []);

  if (!enabled || mooniOpen) return null;

  const variantClass = VARIANT_CLASS[variant] || VARIANT_CLASS.light;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid="gateo-sitemap-menu-trigger"
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border touch-manipulation transition-colors active:scale-[0.98] ${variantClass} ${className}`}
        aria-label={ariaLabel}
        title={t('home.quickLinks.expandMenu')}
        onClick={() => void openMenu()}
      >
        <Menu size={16} className="shrink-0" aria-hidden="true" />
      </button>
      {open && Layer ? (
        <Layer open={open} onClose={() => setOpen(false)} anchorRef={triggerRef} />
      ) : null}
    </>
  );
}