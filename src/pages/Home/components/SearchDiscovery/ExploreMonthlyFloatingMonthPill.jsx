import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  exploreMonthlyPickerOptionLabel,
  exploreMonthlyPickerPillLabel,
} from '../../lib/exploreMonthlyPicks';
import {
  isExploreMonthlySectionInView,
  resolveExploreMonthlyScrollRoot,
} from '../../lib/exploreMonthlySectionInView';
import {
  measureExploreMonthlyPillExploreAnchor,
  measureExploreMonthlyPillMobileAnchor,
} from '../../lib/exploreMonthlyPillMobileLayout';

const ExploreMonthlyFloatingMonthPill = ({
  sectionRef,
  options,
  selectedMonthKey,
  onSelectMonth,
  language = 'ko',
  anchorMode = 'explore',
}) => {
  const listboxId = useId();
  const pillRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [sectionVisible, setSectionVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [anchor, setAnchor] = useState(null);

  const selectedOption =
    options.find((o) => o.monthKey === selectedMonthKey) || options[0];
  const pillText = selectedOption
    ? exploreMonthlyPickerPillLabel(selectedOption, language)
    : '';

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const sectionEl = sectionRef?.current;
    if (!sectionEl || options.length < 2) {
      setSectionVisible(false);
      return undefined;
    }
    const root = resolveExploreMonthlyScrollRoot(sectionEl);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setSectionVisible(isExploreMonthlySectionInView(entry));
      },
      {
        root,
        rootMargin: '0px',
        threshold: [0, 0.01, 0.1, 0.25],
      },
    );
    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, [sectionRef, options.length]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const measure =
      anchorMode === 'home'
        ? () => measureExploreMonthlyPillMobileAnchor(window)
        : () => measureExploreMonthlyPillExploreAnchor(window);
    const sync = () => setAnchor(measure());
    sync();
    const observeEl =
      anchorMode === 'home'
        ? document.querySelector('.mooni-fab')
        : document.querySelector('[data-testid="explore-scroll-to-top"]');
    const ro =
      observeEl && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    if (observeEl && ro) ro.observe(observeEl);
    const scrollRoot =
      anchorMode === 'explore' ? document.querySelector('.modal-scroll-area') : null;
    scrollRoot?.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    return () => {
      ro?.disconnect();
      scrollRoot?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
    };
  }, [sectionVisible, anchorMode]);

  const closeMenu = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
        pillRef.current?.focus();
      }
    };
    const onPointer = (e) => {
      const target = e.target;
      if (pillRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer, true);
    };
  }, [open, closeMenu]);

  useEffect(() => {
    if (!sectionVisible) setOpen(false);
  }, [sectionVisible]);

  const handleSelect = useCallback(
    (monthKey) => {
      onSelectMonth(monthKey);
      closeMenu();
      pillRef.current?.focus();
    },
    [onSelectMonth, closeMenu],
  );

  if (options.length < 2 || !pillText) return null;

  const showPill = sectionVisible;
  const fadeClass = reducedMotion
    ? showPill
      ? 'opacity-100'
      : 'opacity-0 pointer-events-none'
    : showPill
      ? 'opacity-100 translate-y-0'
      : 'opacity-0 translate-y-2 pointer-events-none';

  const isEn = String(language || '').toLowerCase().startsWith('en');
  const chooseLabel = isEn ? 'Choose month' : '달 선택';

  const fallbackHostStyle =
    anchorMode === 'home'
      ? {
          bottom: 'max(6.25rem, calc(3.75rem + env(safe-area-inset-bottom, 0px)))',
          right: 16,
        }
      : { bottom: 24, right: 24 };

  const hostStyle =
    anchor != null ? { bottom: anchor.bottom, right: anchor.right } : fallbackHostStyle;

  return (
    <div
      data-testid="explore-v2-monthly-picker-pill-host"
      className={`pointer-events-none fixed z-[52] left-auto flex justify-end ${fadeClass} ${reducedMotion ? '' : 'transition-all duration-300 ease-out'}`}
      style={hostStyle}
      aria-hidden={!showPill}
    >
      <div className="pointer-events-auto relative">
        <button
          ref={pillRef}
          type="button"
          data-testid="explore-v2-monthly-picker-pill"
          className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/20 bg-[#261d16]/72 px-4 py-2 text-sm font-semibold text-white shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label={chooseLabel}
          onClick={() => setOpen((v) => !v)}
        >
          <span data-testid="explore-v2-monthly-picker-pill-label">{pillText}</span>
          <span aria-hidden className="text-white/70">
            ▾
          </span>
        </button>
        {open ? (
          <ul
            id={listboxId}
            ref={menuRef}
            data-testid="explore-v2-monthly-picker-pill-menu"
            role="listbox"
            aria-label={chooseLabel}
            className="absolute bottom-full right-0 mb-2 min-w-[11rem] max-h-52 overflow-y-auto rounded-2xl border border-white/15 bg-[#261d16]/95 py-1 shadow-[0_16px_44px_rgba(0,0,0,0.55)] backdrop-blur-xl"
          >
            {options.map((option) => {
              const selected = option.monthKey === selectedMonthKey;
              const label =
                typeof option.label === 'string' && option.label
                  ? option.label
                  : exploreMonthlyPickerOptionLabel(option, language);
              return (
                <li
                  key={option.monthKey}
                  role="option"
                  aria-selected={selected}
                  data-testid={`explore-v2-monthly-picker-pill-option-${option.monthKey}`}
                >
                  <button
                    type="button"
                    className={`flex min-h-11 w-full items-center px-4 text-left text-sm ${
                      selected ? 'font-bold text-white' : 'text-white/85 hover:bg-white/[0.06]'
                    }`}
                    onClick={() => handleSelect(option.monthKey)}
                  >
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
};

export default ExploreMonthlyFloatingMonthPill;