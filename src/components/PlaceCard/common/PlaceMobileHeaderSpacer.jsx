import React, { useLayoutEffect, useRef } from 'react';
import { mobilePlaceHeaderSpacerClass } from './mobilePlaceHeaderInset.js';
import { measurePlaceStickyHeaderBottom, PLACE_STICKY_GAP_PX } from './placeStickyHeader.js';

function visibleEl(selector) {
  const nodes = [...document.querySelectorAll(selector)];
  return nodes.find((el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 8 && rect.height > 8 && style.display !== 'none' && style.visibility !== 'hidden';
  }) || null;
}

function tabsAreVisible() {
  return Boolean(visibleEl('[data-place-header-secondary-tabs]'));
}

/**
 * Mobile gallery spacer. With the fixed tab row, height is the measured
 * header bottom plus the overview gap. Without that row, the CSS inset stays.
 */
export default function PlaceMobileHeaderSpacer() {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const apply = () => {
      if (!el.isConnected) return;
      const desktop = window.matchMedia('(min-width: 1024px)').matches;
      if (desktop || !tabsAreVisible()) {
        el.style.height = '';
        return;
      }
      const scroller = el.parentElement?.querySelector('[data-place-gallery-scroll]');
      if ((scroller?.scrollTop ?? 0) > 24) return;
      const headerBottom = measurePlaceStickyHeaderBottom();
      const card = visibleEl('[data-place-overview-prose-block]');
      if (headerBottom <= 0 || !card) return;
      const delta = card.getBoundingClientRect().top - (headerBottom + PLACE_STICKY_GAP_PX);
      if (Math.abs(delta) <= 1) return;
      const current = el.getBoundingClientRect().height;
      const next = Math.max(0, Math.round(current - delta));
      if (Math.abs(next - current) <= 1) return;
      el.style.height = `${next}px`;
    };

    apply();
    const header = document.querySelector('[data-place-sticky-header]');
    const tabs = visibleEl('[data-place-header-secondary-tabs]');
    const scroller = el.parentElement?.querySelector('[data-place-gallery-scroll]');
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    if (ro && header) ro.observe(header);
    if (ro && tabs) ro.observe(tabs);
    if (ro && scroller) ro.observe(scroller);
    window.addEventListener('resize', apply);
    const settled = window.setTimeout(apply, 520);
    const fonts = document.fonts?.ready?.then(apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', apply);
      window.clearTimeout(settled);
      fonts?.then?.(() => {});
    };
  }, []);

  return (
    <div
      ref={ref}
      className={mobilePlaceHeaderSpacerClass}
      data-place-header-spacer=""
      aria-hidden="true"
    />
  );
}
