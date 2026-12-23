import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import mooniChar from '../../assets/MOONI_transparent.webp';
import MooniBoundChatHost from '../Home/components/MooniBoundChatHost';
import FestivalMooniInlineButton from './FestivalMooniInlineButton.jsx';
import { buildFestivalMooniBoundSpot, patchFestivalBoundSpot } from './lib/festivalMooniBoundSpot.js';
import { shouldShowFestivalMooniFab } from './lib/festivalMooniFabVisibility.js';

/**
 * @param {{
 *   item: Record<string, unknown>,
 *   intro?: Record<string, unknown> | null,
 *   location?: Record<string, unknown> | null,
 *   homepage?: string,
 *   summaryFields?: { dateText?: string, timeText?: string, fee?: { text?: string } },
 *   overview?: string,
 *   program?: string,
 *   nearbyPlaces?: string[],
 *   nearbyRestaurants?: string[],
 *   stayAreas?: Array<string | { name?: string }>,
 *   info?: Array<{ infoname?: string, infotext?: string }>,
 *   transportFacts?: Record<string, unknown> | null,
 *   detailPending?: boolean,
 *   raised?: boolean,
 *   inlineAnchorExpected?: boolean,
 *   onOpenChange?: (open: boolean) => void,
 *   onOpenTrack?: (placement: 'festival_detail_inline' | 'festival_detail_fab') => void,
 * }} props
 */
export function useFestivalMooniEntry({
  item,
  intro,
  location,
  homepage,
  summaryFields,
  overview,
  program,
  nearbyPlaces,
  nearbyRestaurants,
  nearbyParking,
  stayAreas,
  info,
  transportFacts = null,
  detailPending = false,
  raised = false,
  inlineAnchorExpected,
  onOpenChange,
  onOpenTrack,
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [boundSpot, setBoundSpot] = useState(null);
  const [restoreScrollTop, setRestoreScrollTop] = useState(null);
  const [restoreChatId, setRestoreChatId] = useState(null);
  const [inlineMounted, setInlineMounted] = useState(false);
  const [inlineVisible, setInlineVisible] = useState(true);
  const intersectionObserverRef = useRef(null);

  const title = String(item?.title || '').trim();
  const enabled = Boolean(title || location?.name);
  const expectInlineAnchor = inlineAnchorExpected ?? enabled;

  const inlineObserveRef = useCallback((node) => {
    if (intersectionObserverRef.current) {
      intersectionObserverRef.current.disconnect();
      intersectionObserverRef.current = null;
    }

    setInlineMounted(Boolean(node));

    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const ratio = entry.intersectionRatio ?? 0;
        setInlineVisible(entry.isIntersecting && ratio >= 0.35);
      },
      { root: null, threshold: [0, 0.15, 0.35, 0.5, 0.75, 1], rootMargin: '0px 0px -56px 0px' },
    );
    observer.observe(node);
    intersectionObserverRef.current = observer;
  }, []);

  const openMooni = useCallback(
    (placement) => {
      return (e) => {
        e?.stopPropagation?.();
        const spot = buildFestivalMooniBoundSpot({
          item,
          intro,
          location,
          homepage,
          summaryFields,
          overview,
          program,
          nearbyPlaces,
          nearbyRestaurants,
          nearbyParking,
          stayAreas,
          info,
          transport: transportFacts,
          detailPending,
        });
        if (!spot) return;
        onOpenTrack?.(placement);
        setBoundSpot(spot);
        setOpen(true);
        onOpenChange?.(true);
      };
    },
    [item, intro, location, homepage, summaryFields, overview, program, nearbyPlaces, nearbyRestaurants, nearbyParking, stayAreas, info, transportFacts, detailPending, onOpenChange, onOpenTrack],
  );

  useEffect(() => {
    if (!open) return;
    const next = buildFestivalMooniBoundSpot({
      item,
      intro,
      location,
      homepage,
      summaryFields,
      overview,
      program,
      nearbyPlaces,
      nearbyRestaurants,
      nearbyParking,
      stayAreas,
      info,
      transport: transportFacts,
      detailPending,
    });
    if (!next) return;
    setBoundSpot((prev) => patchFestivalBoundSpot(prev, next));
  }, [open, item, intro, location, homepage, summaryFields, overview, program, nearbyPlaces, nearbyRestaurants, nearbyParking, stayAreas, info, transportFacts, detailPending]);

  const closeMooni = useCallback(() => {
    setOpen(false);
    setBoundSpot(null);
    setRestoreScrollTop(null);
    setRestoreChatId(null);
    onOpenChange?.(false);
  }, [onOpenChange]);

  const restoreMooniFromDetail = useCallback(
    (bundle) => {
      const spot = bundle?.mooniPlaceContext;
      if (!spot?.name) return;
      setBoundSpot(spot);
      setRestoreScrollTop(bundle.scrollTop ?? 0);
      setRestoreChatId(bundle.activeChatId ?? 'draft');
      setOpen(true);
      onOpenChange?.(true);
    },
    [onOpenChange],
  );

  const showFab = shouldShowFestivalMooniFab({
    enabled,
    inlineAnchorExpected: expectInlineAnchor,
    inlineMounted,
    inlineVisible,
  });

  const inlineButton = enabled ? (
    <FestivalMooniInlineButton
      inlineRef={inlineObserveRef}
      onClick={openMooni('festival_detail_inline')}
    />
  ) : null;

  const fabNode = showFab ? (
    <button
      type="button"
      onClick={openMooni('festival_detail_fab')}
      className={`pointer-events-auto z-[55] flex items-center justify-center border border-cyan-200 bg-gradient-to-br from-sky-200 via-cyan-200 to-teal-300 shadow-[0_8px_24px_rgba(34,211,238,0.35)] ring-2 ring-white/80 transition-[transform,opacity] duration-300 hover:scale-105 active:scale-95 fixed right-3 h-14 w-14 rounded-full md:bottom-6 md:right-6 md:h-12 md:w-auto md:gap-2 md:rounded-xl md:px-4 md:from-teal-600 md:via-teal-600 md:to-teal-600 md:text-white md:ring-0 md:border-teal-700 ${
        raised
          ? 'bottom-[max(7.35rem,calc(env(safe-area-inset-bottom)+6.6rem))] md:bottom-24'
          : 'bottom-[max(3.6rem,calc(env(safe-area-inset-bottom)+2.85rem))] md:bottom-6'
      }`}
      aria-label={t('korea.festival.detail.askMooniFab')}
      title={t('korea.festival.detail.askMooniFab')}
    >
      <img
        src={mooniChar}
        alt=""
        className="h-10 w-10 object-contain md:h-7 md:w-7"
        draggable={false}
      />
      <span className="hidden md:inline text-sm font-bold">
        {t('korea.festival.detail.askMooniFab')}
      </span>
    </button>
  ) : null;

  const chatNode = (
    <MooniBoundChatHost
      isOpen={open}
      boundSpot={boundSpot}
      onClose={closeMooni}
      restoreScrollTop={restoreScrollTop}
      onScrollRestoreConsumed={() => setRestoreScrollTop(null)}
      restoreChatId={restoreChatId}
      onRestoreFromDetail={restoreMooniFromDetail}
    />
  );

  return {
    inlineButton,
    fabNode,
    chatNode,
    enabled,
    openInline: openMooni('festival_detail_inline'),
  };
}

/** @deprecated use useFestivalMooniEntry — kept for smoke import stability */
export default function FestivalMooniFab(props) {
  const { fabNode, chatNode } = useFestivalMooniEntry(props);
  return (
    <>
      {fabNode}
      {chatNode}
    </>
  );
}
