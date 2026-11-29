import React, { useMemo, useRef, useCallback, useId, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, MapPin } from 'lucide-react';
import { getClusterForSlug, getRelatedTravelSpots } from '../../utils/travelSpotClusters.js';
import { getPlaceStableKey } from '../../utils/travelSpotResolve.js';
import { plannerCaption, plannerMicroLabel } from './tabs/planner/readableText';

const DRAG_CLICK_THRESHOLD_PX = 5;
const MOBILE_COLLAPSE_MQ = '(max-width: 767px)';

function useMobileCollapseViewport() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_COLLAPSE_MQ).matches,
  );

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_COLLAPSE_MQ);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return isMobile;
}

function formatRelatedCityNames(related, isEn) {
  const labels = related
    .map((spot) => {
      const en = String(spot.name_en || '').trim();
      const ko = String(spot.name || '').trim();
      return isEn && en ? en : ko;
    })
    .filter(Boolean);
  if (!labels.length) return '';
  if (isEn) {
    if (labels.length === 1) return labels[0];
    if (labels.length === 2) return `${labels[0]} & ${labels[1]}`;
    return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
  }
  return labels.join('·');
}

/**
 * 같은 권역·다른 관문 여행지 교차 링크 (PlannerTab 배너 아래)
 */
export default function RelatedTravelSpots({ location, className = '' }) {
  const { t, i18n } = useTranslation();
  const panelId = useId();
  const currentSlug = getPlaceStableKey(location);
  const related = useMemo(() => getRelatedTravelSpots(currentSlug), [currentSlug]);
  const cluster = useMemo(() => getClusterForSlug(currentSlug), [currentSlug]);
  const isMobile = useMobileCollapseViewport();
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const scrollRef = useRef(null);
  const dragRef = useRef({ active: false, moved: false, startX: 0, scrollLeft: 0 });

  useEffect(() => {
    setMobileExpanded(false);
  }, [currentSlug]);

  const handleMouseDown = useCallback((event) => {
    if (event.button !== 0 || !scrollRef.current) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: event.pageX,
      scrollLeft: scrollRef.current.scrollLeft,
    };
    scrollRef.current.style.cursor = 'grabbing';
    scrollRef.current.style.userSelect = 'none';
  }, []);

  const handleMouseMove = useCallback((event) => {
    if (!dragRef.current.active || !scrollRef.current) return;
    event.preventDefault();
    const delta = event.pageX - dragRef.current.startX;
    if (Math.abs(delta) > DRAG_CLICK_THRESHOLD_PX) {
      dragRef.current.moved = true;
    }
    scrollRef.current.scrollLeft = dragRef.current.scrollLeft - delta;
  }, []);

  const endDrag = useCallback(() => {
    if (!scrollRef.current) return;
    dragRef.current.active = false;
    scrollRef.current.style.cursor = 'grab';
    scrollRef.current.style.removeProperty('user-select');
  }, []);

  const handleLinkClick = useCallback((event) => {
    if (dragRef.current.moved) {
      event.preventDefault();
      dragRef.current.moved = false;
    }
  }, []);

  const isEn = String(i18n.language || '').toLowerCase().startsWith('en');
  const clusterLabel =
    cluster && (isEn && cluster.labelEn ? cluster.labelEn : cluster.labelKo);
  const clusterNotes = cluster && (isEn && cluster.notesEn ? cluster.notesEn : cluster.notes);

  const relatedCitySummary = useMemo(
    () => formatRelatedCityNames(related, isEn),
    [related, isEn],
  );

  if (!related.length || !cluster) return null;

  const showCollapsedMobile = isMobile && !mobileExpanded;
  const toggleExpanded = () => setMobileExpanded((value) => !value);

  const relatedSpotList = (
    <div
      ref={scrollRef}
      role="list"
      aria-label={t('place.common.relatedList')}
      className="related-spots-scroll -mx-1 flex gap-2 overflow-x-auto overscroll-x-contain pb-2 pt-0.5 px-1 cursor-grab active:cursor-grabbing"
      onMouseDown={handleMouseDown}
      onMouseLeave={endDrag}
      onMouseUp={endDrag}
      onMouseMove={handleMouseMove}
    >
      {related.map((spot) => (
        <Link
          key={spot.slug}
          role="listitem"
          to={`/place/${spot.slug}/planner`}
          draggable={false}
          onClick={handleLinkClick}
          className="flex min-w-[9.5rem] shrink-0 flex-col gap-1 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60"
        >
          <span className="text-sm font-bold text-gray-900 break-keep">{spot.name}</span>
          {spot.name_en ? (
            <span className={`${plannerCaption} font-medium`}>{spot.name_en}</span>
          ) : null}
          {spot.gatewayIata ? (
            <span className={`mt-0.5 inline-flex items-center gap-1 ${plannerCaption} font-bold text-blue-700`}>
              <MapPin size={12} className="shrink-0" aria-hidden />
              {spot.gatewayIata}
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );

  return (
    <section
      data-testid="related-spots-region"
      className={`rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm ring-1 ring-slate-900/[0.04] ${className}`}
      aria-label={t('place.common.relatedSpots')}
    >
      <style>{`
        .related-spots-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgb(148 163 184) rgb(226 232 240);
        }
        .related-spots-scroll::-webkit-scrollbar {
          height: 8px;
        }
        .related-spots-scroll::-webkit-scrollbar-track {
          margin: 0 4px;
          background: rgb(226 232 240);
          border-radius: 9999px;
        }
        .related-spots-scroll::-webkit-scrollbar-thumb {
          background: rgb(100 116 139);
          border-radius: 9999px;
          border: 2px solid rgb(226 232 240);
        }
        .related-spots-scroll::-webkit-scrollbar-thumb:hover {
          background: rgb(71 85 105);
        }
      `}</style>

      {showCollapsedMobile ? (
        <button
          type="button"
          data-testid="related-spots-mobile-toggle"
          className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-1 py-2 text-left"
          aria-expanded={false}
          aria-controls={panelId}
          onClick={toggleExpanded}
        >
          <span className="min-w-0 flex-1 text-sm font-bold text-gray-800 break-keep">
            {t('place.common.relatedSpotsMobileSummary', {
              region: clusterLabel,
              cities: relatedCitySummary,
            })}
          </span>
          <ChevronDown size={18} className="shrink-0 text-slate-500" aria-hidden />
          <span className="sr-only">{t('place.common.relatedSpotsExpandAria')}</span>
        </button>
      ) : null}

      {!showCollapsedMobile ? (
        <>
          <div className="mb-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className={`${plannerMicroLabel} text-slate-500`}>{clusterLabel}</p>
                <p className="mt-1 text-sm font-bold text-gray-800 break-keep">
                  {t('place.common.relatedSpotsSubtitle')}
                </p>
                {clusterNotes ? <p className={`mt-1 ${plannerCaption}`}>{clusterNotes}</p> : null}
              </div>
              {isMobile ? (
                <button
                  type="button"
                  data-testid="related-spots-mobile-toggle"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600"
                  aria-expanded
                  aria-controls={panelId}
                  aria-label={t('place.common.relatedSpotsCollapseAria')}
                  onClick={toggleExpanded}
                >
                  <ChevronDown size={18} className="rotate-180" aria-hidden />
                </button>
              ) : null}
            </div>
          </div>
        </>
      ) : null}

      <div
        id={panelId}
        className={showCollapsedMobile ? 'hidden' : undefined}
        aria-hidden={showCollapsedMobile ? true : undefined}
      >
        {relatedSpotList}
      </div>
    </section>
  );
}