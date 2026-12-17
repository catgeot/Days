import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import AppOutlineBackButton from '../../../shared/navigation/AppOutlineBackButton.jsx';
import { LOGBOOK_EDITORIAL_TRAVELOGUE_BACK_SOLID } from '../logbookArticleClearance.js';

const TOP_SCROLL_Y = 80;
const HISTORY_SCROLL_GUARD_MS = 120;

const BTN_CLASS =
  'flex items-center justify-center min-w-11 min-h-11 w-11 h-11 rounded-full border-2 backdrop-blur-[2px] shadow-sm transition-colors touch-manipulation';

const BTN_DEFAULT =
  'border-gray-600/55 bg-white/15 text-gray-800 hover:bg-white/35 hover:border-gray-700/70';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduced;
}

function useIsMdUp() {
  const [isMdUp, setIsMdUp] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsMdUp(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return isMdUp;
}

/**
 * Editorial /blog/e/* below md: hide fixed back on downward scroll; on upward scroll show full-width bar + back.
 */
export default function EditorialTraveloguePublicBack({ onClick, ariaLabel, title }) {
  const isMdUp = useIsMdUp();
  const reducedMotion = usePrefersReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState('top');
  const lastY = useRef(0);
  const focusHold = useRef(false);
  const ignoreScrollUntil = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isMdUp) return undefined;

    const syncModeForY = (y) => {
      setMode(y < TOP_SCROLL_Y ? 'top' : 'bar');
    };

    const applyScroll = (y, delta) => {
      if (focusHold.current) return;
      if (performance.now() < ignoreScrollUntil.current) return;
      if (y < TOP_SCROLL_Y) {
        setMode('top');
        return;
      }
      if (delta > 0) {
        setMode('hidden');
      } else if (delta < 0) {
        setMode('bar');
      } else {
        setMode('bar');
      }
    };

    lastY.current = window.scrollY;
    applyScroll(lastY.current, 0);

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY.current;
      lastY.current = y;
      applyScroll(y, delta);
    };

    const onHistory = () => {
      ignoreScrollUntil.current = performance.now() + HISTORY_SCROLL_GUARD_MS;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        lastY.current = y;
        syncModeForY(y);
      });
    };

    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('popstate', onHistory);
    window.addEventListener('pageshow', onHistory);
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('popstate', onHistory);
      window.removeEventListener('pageshow', onHistory);
    };
  }, [isMdUp]);

  if (isMdUp) {
    return (
      <AppOutlineBackButton
        onClick={onClick}
        ariaLabel={ariaLabel}
        title={title}
        logbookDetailBack
      />
    );
  }

  if (!mounted || typeof document === 'undefined') return null;

  const motionClass = reducedMotion ? '' : 'transition-[transform,opacity] duration-200 ease-out';
  const hidden = mode === 'hidden';
  const shellClass = [
    'fixed inset-x-0 top-0 z-[60]',
    motionClass,
    hidden ? 'opacity-0 pointer-events-none -translate-y-full' : 'opacity-100 pointer-events-none translate-y-0',
  ].join(' ');

  const revealFromFocus = () => {
    focusHold.current = true;
    setMode(window.scrollY < TOP_SCROLL_Y ? 'top' : 'bar');
  };

  const releaseFocus = () => {
    focusHold.current = false;
  };

  const backButton = (toneClass, extraClass = '') => (
    <button
      type="button"
      onClick={onClick}
      onFocus={revealFromFocus}
      onBlur={releaseFocus}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      data-logbook-detail-back=""
      className={`${BTN_CLASS} ${toneClass} pointer-events-auto ${extraClass}`.trim()}
    >
      <ArrowLeft size={22} strokeWidth={2.5} aria-hidden="true" />
    </button>
  );

  const chrome =
    mode === 'bar' ? (
      <div className={shellClass} data-editorial-travelogue-back-shell="">
        <div
          data-editorial-travelogue-back-bar=""
          className="pointer-events-auto bg-white border-b border-stone-200 shadow-[0_1px_0_rgba(28,25,23,0.08)] pt-[max(0.5rem,env(safe-area-inset-top,0px))] pb-2 px-5 flex justify-end pr-[max(1.25rem,env(safe-area-inset-right,0px))]"
        >
          {backButton(LOGBOOK_EDITORIAL_TRAVELOGUE_BACK_SOLID)}
        </div>
      </div>
    ) : (
      <div className={shellClass} data-editorial-travelogue-back-shell="">
        <div className="pointer-events-none flex justify-end pr-[max(1.25rem,env(safe-area-inset-right,0px))] pt-[max(1.25rem,env(safe-area-inset-top,0px))]">
          {backButton(BTN_DEFAULT)}
        </div>
      </div>
    );

  return createPortal(chrome, document.body);
}