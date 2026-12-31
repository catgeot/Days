import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles,
  MapPin,
  Loader2,
  Compass,
  Star,
  ChevronDown,
  ChevronUp,
  Globe2,
  MessageCircle,
  Lightbulb,
  CalendarDays,
  EyeOff,
  X,
  Trash2,
  SlidersHorizontal,
  Waves,
  Mountain,
  Building2,
  Landmark,
  Moon,
} from 'lucide-react';
import { supabase } from '../../../shared/api/supabase';
import { subscribeAuthUser } from '../../../shared/Auth/sessionUser.js';
import { useCurationAI } from '../hooks/useLogbookAI';
import { useTravelData } from '../../Home/hooks/useTravelData';
import { getPlaceUrlParam } from '../../Home/lib/formatUrlName';
import {
  hydrateLocationFromCuration,
  hasValidCurationCoords,
  queueCurationHomeOpen,
  buildCurationHomeNavigateState,
} from '../../Home/lib/curationPlaceBridge';
import {
  armCurationHandoffDebugSession,
  logCurationHandoff,
} from '../../../shared/cloudPreview/curationHandoffDebug';
import { cachePlaceLocation } from '../../Home/lib/placeLocationCache';
import {
  curationEntryToPanelData,
  CURATION_TASTE_TAG_OPTIONS,
  CURATION_TASTE_DETAIL_GROUPS,
  readCurationTasteSurvey,
  writeCurationTasteSurvey,
} from '../lib/curationHistory';
import { formatCurationTasteGroupTitle, formatCurationTasteLabel } from '../../../i18n/logbookUi';

const linkBtnClass =
  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

const TASTE_CARD_TONE = {
  sea: 'bg-blue-50 text-blue-600',
  nature: 'bg-emerald-50 text-emerald-600',
  city: 'bg-sky-50 text-sky-700',
  culture: 'bg-amber-50 text-amber-700',
  adventure: 'bg-indigo-50 text-indigo-600',
  quiet: 'bg-violet-50 text-violet-600',
};

const TASTE_CARD_ICON = {
  sea: Waves,
  nature: Mountain,
  city: Building2,
  culture: Landmark,
  adventure: Compass,
  quiet: Moon,
};

const MY_RECOMMENDATIONS_PREVIEW_MAX = 3;
const TASTE_SURVEY_SCROLL_FADE_MIN_REMAINING_PX = 48;

function resetLogbookMainScrollTop() {
  const el = document.querySelector('[data-logbook-main-scroll]');
  if (el instanceof HTMLElement) el.scrollTop = 0;
}

function curationPrimaryLocation(item, locale) {
  const isEn = String(locale || '').toLowerCase().startsWith('en');
  const ko = String(item?.location || '').trim();
  const en = String(item?.locationEn || '').trim();
  if (isEn) return en || ko;
  return ko || en;
}

function curationSecondaryLocation(item, locale) {
  const isEn = String(locale || '').toLowerCase().startsWith('en');
  const ko = String(item?.location || '').trim();
  const en = String(item?.locationEn || '').trim();
  if (isEn) return ko && en && ko !== en ? ko : '';
  return en && en !== ko ? en : '';
}

function CurationLoadingSkeleton({ loadingText }) {
  const { t } = useTranslation();
  return (
    <div
      className="bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 shadow-sm flex flex-col md:flex-row min-h-[280px] md:min-h-[340px] relative overflow-hidden"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="w-full md:w-5/12 h-44 md:min-h-[340px] animate-pulse bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100" />
      <div className="w-full md:w-7/12 py-4 pr-4 pl-6 md:py-5 md:pr-5 md:pl-8 flex flex-col gap-3">
        <div className="h-3 w-24 animate-pulse rounded bg-gray-200" />
        <div className="h-6 w-3/4 animate-pulse rounded bg-gray-200" />
        <div className="h-3 w-full animate-pulse rounded bg-gray-100" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-gray-100" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
        <p className="mt-auto pt-4 text-xs text-gray-500 font-light">{loadingText}</p>
        <p className="text-[11px] text-gray-400">{t('logbook.curationHub.loadingSub')}</p>
      </div>
    </div>
  );
}

function CurationErrorCard({ message, onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 shadow-sm flex flex-col min-h-[280px] relative overflow-hidden">
      <div className="p-8 flex flex-col items-center justify-center w-full text-center">
        <div className="w-14 h-14 bg-blue-50/80 rounded-full flex items-center justify-center mb-5 border border-blue-100">
          <Compass size={24} className="text-blue-500" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">{t('logbook.curationHub.idleTitle')}</h3>
        <p className="text-sm text-gray-500 mb-6 max-w-sm font-light break-keep">
          {message || t('logbook.curationHub.fail')}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-full transition-all shadow-md hover:shadow-lg active:scale-95"
        >
          <Sparkles size={16} /> {t('logbook.curationHub.retry')}
        </button>
      </div>
    </div>
  );
}

function CurationRichBlocks({ data }) {
  const { t, i18n } = useTranslation();
  const tips = Array.isArray(data?.tips) ? data.tips.filter(Boolean) : [];
  const hasRich = Boolean(data?.whyHidden || data?.bestSeason || tips.length);
  if (!hasRich) return null;

  return (
    <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
      {data.whyHidden ? (
        <div className="rounded-2xl bg-blue-50/70 border border-blue-100 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 mb-1">
            <EyeOff size={12} /> {t('logbook.curationHub.whyHidden')}
          </p>
          <p className="text-sm text-gray-700 leading-relaxed break-keep font-light">{data.whyHidden}</p>
        </div>
      ) : null}
      {data.bestSeason ? (
        <div className="rounded-2xl bg-sky-50/70 border border-sky-100 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-sky-700 mb-1">
            <CalendarDays size={12} /> {t('logbook.curationHub.bestSeason')}
          </p>
          <p className="text-sm text-gray-700 leading-relaxed break-keep font-light">{data.bestSeason}</p>
        </div>
      ) : null}
      {tips.length > 0 ? (
        <div className="rounded-2xl bg-indigo-50/60 border border-indigo-100 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 mb-2">
            <Lightbulb size={12} /> {t('logbook.curationHub.tips')}
          </p>
          <ul className="space-y-1.5">
            {tips.map((tip, i) => (
              <li key={`${i}-${tip.slice(0, 12)}`} className="text-sm text-gray-700 leading-relaxed break-keep font-light flex gap-2">
                <span className="text-indigo-400 font-mono text-xs mt-0.5">{i + 1}.</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function CurationResultPanel({
  data,
  compact = false,
  onResetTaste,
  user,
  savedTrips,
  saveCurationData,
  onNeedLogin,
  onClose,
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isTextExpanded, setIsTextExpanded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const hydratedPlace = useMemo(
    () => (data ? hydrateLocationFromCuration(data) : null),
    [data],
  );
  const canOpenMap = Boolean(hydratedPlace && hasValidCurationCoords(hydratedPlace));
  const placeParam = hydratedPlace ? getPlaceUrlParam(hydratedPlace) : '';

  useEffect(() => {
    setImageFailed(false);
    setIsTextExpanded(false);
  }, [data?.imageUrl, data?.location]);

  useEffect(() => {
    if (!data?.location) {
      setIsSaved(false);
      return;
    }
    const isAlreadySaved = (savedTrips || []).some(
      (trip) => trip.destination === data.location && trip.is_bookmarked && !trip.is_hidden,
    );
    setIsSaved(isAlreadySaved);
  }, [data?.location, savedTrips]);

  if (!data) return null;

  const handleSaveCuration = async (e) => {
    e.stopPropagation();
    e.currentTarget.blur();
    if (isSaving || isSaved || !data) return;
    if (!user) {
      onNeedLogin?.();
      return;
    }
    if (!saveCurationData) return;

    setIsSaving(true);
    try {
      const payload = hydratedPlace
        ? {
            ...data,
            lat: hydratedPlace.lat,
            lng: hydratedPlace.lng,
            slug: hydratedPlace.slug || data.slug,
            country: hydratedPlace.country || data.country,
            country_en: hydratedPlace.country_en || data.country_en,
          }
        : data;

      const savedTrip = await saveCurationData(payload, user);
      if (savedTrip) setIsSaved(true);
    } catch (error) {
      console.error('저장 실패:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const openOnGlobe = ({ openMooni = false } = {}) => {
    if (!hydratedPlace || !canOpenMap) {
      alert(t('logbook.curationHub.coordsMissing'));
      return;
    }
    armCurationHandoffDebugSession();
    logCurationHandoff('cta.click', {
      openMooni,
      location: hydratedPlace.name,
      lat: hydratedPlace.lat,
      lng: hydratedPlace.lng,
    });
    try {
      cachePlaceLocation(hydratedPlace);
    } catch {
      /* ignore */
    }
    const queued = queueCurationHomeOpen(hydratedPlace, { openMooni });
    logCurationHandoff('cta.queue', { ok: queued, openMooni });
    if (!queued) {
      alert(t('logbook.curationHub.homeLinkFail'));
      return;
    }
    try {
      sessionStorage.setItem('gateo_reset_viewport', '1');
    } catch {
      /* private mode */
    }
    window.scrollTo(0, 0);
    const navState = buildCurationHomeNavigateState(hydratedPlace, { openMooni });
    logCurationHandoff('cta.navigate', { path: '/', hasHandoff: Boolean(navState.curationHandoff) });
    navigate('/', { state: navState });
  };

  const openPlaceCard = () => {
    if (!hydratedPlace || !placeParam) {
      alert(t('logbook.curationHub.placeCardInsufficient'));
      return;
    }
    try {
      cachePlaceLocation(hydratedPlace);
    } catch {
      /* ignore */
    }
    navigate(`/place/${placeParam}`, { state: { fromCuration: true } });
  };

  return (
    <div className="bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 shadow-sm flex flex-col md:flex-row min-h-[280px] md:min-h-[340px] relative overflow-hidden group animate-in fade-in zoom-in-95 duration-500">
      <div className="w-full md:w-5/12 h-44 md:min-h-[340px] relative overflow-hidden">
        {data.imageUrl && !imageFailed ? (
          <img
            src={data.imageUrl}
            alt={data.location}
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 flex flex-col items-center justify-center gap-2 text-blue-500/80">
            <Compass size={36} strokeWidth={1.5} />
            <span className="text-[11px] font-medium tracking-wide">{t('logbook.curationHub.imagePreparing')}</span>
          </div>
        )}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('logbook.curationHub.closeBody')}
            title={t('logbook.curationHub.closeBody')}
            className="absolute top-3 right-3 z-20 inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/55 hover:bg-black/70 text-white border border-white/40 shadow-md backdrop-blur-[2px] transition-colors"
          >
            <X size={18} strokeWidth={2.25} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="w-full md:w-7/12 py-4 pr-4 pl-6 md:py-5 md:pr-5 md:pl-8 flex flex-col relative z-10">
        <div className="flex items-start justify-between mb-3 gap-2">
          <div className="flex flex-col justify-center min-w-0 flex-1">
            <p className="flex items-center gap-1 text-gray-800 text-sm font-bold min-w-0">
              <MapPin size={12} className="flex-shrink-0 text-blue-500" />
              <span className="truncate">{curationPrimaryLocation(data, i18n.language)}</span>
            </p>
            {curationSecondaryLocation(data, i18n.language) ? (
              <p className="text-gray-500 text-[15px] ml-4 font-mono truncate mt-0.5 select-all">
                {curationSecondaryLocation(data, i18n.language)}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleSaveCuration}
            disabled={isSaving}
            aria-label={isSaved ? t('logbook.curationHub.favoriteSaved') : t('logbook.curationHub.favorite')}
            aria-pressed={isSaved}
            className={`p-2.5 rounded-full transition-all border shadow-sm disabled:opacity-60 flex-shrink-0 ${
              isSaved
                ? 'bg-amber-50 text-amber-500 border-amber-200 shadow-amber-500/10'
                : 'bg-gray-100 text-gray-400 hover:text-amber-500 hover:bg-amber-50 hover:border-amber-200 border-gray-200'
            }`}
            title={isSaved ? t('logbook.curationHub.favoriteSaved') : t('logbook.curationHub.favorite')}
          >
            {isSaving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Star
                size={16}
                className={isSaved ? 'fill-amber-400 text-amber-500' : ''}
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        <h2 className="text-lg md:text-xl font-bold text-gray-900 leading-tight mb-3 tracking-tight line-clamp-2 mt-1">
          {data.title}
        </h2>

        <div className="mb-2 flex-1">
          <p
            className={`text-sm text-gray-600 leading-relaxed font-light transition-all duration-300 break-keep ${
              isTextExpanded ? '' : 'line-clamp-3'
            }`}
          >
            {data.description}
          </p>
          {data.description?.length > 80 && (
            <button
              type="button"
              onClick={() => setIsTextExpanded(!isTextExpanded)}
              className="mt-2 flex items-center gap-1 text-xs text-blue-500 hover:text-blue-600 transition-colors z-20 relative"
            >
              {isTextExpanded ? (
                <>
                  <ChevronUp size={14} /> {t('logbook.curationHub.showLess')}
                </>
              ) : (
                <>
                  <ChevronDown size={14} /> {t('logbook.curationHub.showMore')}
                </>
              )}
            </button>
          )}

          {!compact ? <CurationRichBlocks data={data} /> : null}
        </div>

        <div className="mt-auto pt-3 border-t border-gray-200 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openOnGlobe()}
              disabled={!canOpenMap}
              className={`${linkBtnClass} bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100`}
            >
              <Globe2 size={13} /> {t('logbook.curationHub.viewOnGlobe')}
            </button>
            <button
              type="button"
              onClick={openPlaceCard}
              disabled={!placeParam}
              className={`${linkBtnClass} bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100`}
            >
              <MapPin size={13} /> {t('logbook.curationHub.placeCard')}
            </button>
            <button
              type="button"
              onClick={() => openOnGlobe({ openMooni: true })}
              disabled={!canOpenMap}
              className={`${linkBtnClass} bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100`}
            >
              <MessageCircle size={13} /> {t('logbook.curationHub.askMooni')}
            </button>
          </div>

          {onResetTaste ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-gray-400 font-mono tracking-wide uppercase">Gateo Intelligence v5.0</span>
              <button
                type="button"
                onClick={onResetTaste}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300 transition-colors z-20 relative shadow-sm"
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                {t('logbook.curationHub.resetTaste')}
              </button>
            </div>
          ) : (
            <div className="flex justify-between items-center gap-2">
              <span className="text-xs text-gray-400 font-mono tracking-wide uppercase">Gateo Intelligence v5.0</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function HistoryList({
  history,
  mainLocation,
  openStack,
  onToggle,
  onDismiss,
  onResetTaste,
  user,
  savedTrips,
  saveCurationData,
  onNeedLogin,
}) {
  const { t, i18n } = useTranslation();
  if (!history?.length) return null;

  return (
    <ul className="space-y-3">
      {history.map((item) => {
        const isMain = item.location === mainLocation;
        const isOpen = openStack.some((entry) => entry.location === item.location);
        const panelData = curationEntryToPanelData(item);

        return (
          <li key={`${item.location}-${item.savedAt || ''}`} className="space-y-2">
            <div
              className={`flex items-stretch gap-1.5 rounded-2xl border ${
                isOpen || isMain
                  ? 'bg-blue-50 border-blue-200 shadow-sm'
                  : 'bg-white/70 border-gray-200'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggle(item)}
                aria-expanded={isOpen}
                disabled={isMain}
                className={`flex-1 min-w-0 text-left px-3 py-2.5 transition-colors rounded-2xl ${
                  isMain ? 'cursor-default' : 'hover:bg-blue-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {curationPrimaryLocation(item, i18n.language)}
                    </p>
                    {item.title ? (
                      <p className="text-xs text-gray-500 truncate mt-0.5 font-light">{item.title}</p>
                    ) : curationSecondaryLocation(item, i18n.language) ? (
                      <p className="text-[11px] text-gray-400 truncate mt-0.5 font-mono">
                        {curationSecondaryLocation(item, i18n.language)}
                      </p>
                    ) : null}
                    {isMain ? (
                      <p className="text-[10px] text-blue-500 font-medium mt-1">{t('logbook.curationHub.viewingMain')}</p>
                    ) : null}
                  </div>
                  {!isMain ? (
                    <span className="flex-shrink-0 text-gray-400 mt-0.5" aria-hidden="true">
                      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </span>
                  ) : null}
                </div>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss?.(item);
                }}
                aria-label={t('logbook.curationHub.dismissAria', {
                  location: curationPrimaryLocation(item, i18n.language),
                })}
                title={t('logbook.curationHub.dismissTitle')}
                className="flex-shrink-0 self-center mr-2 p-2 rounded-full border border-gray-200/90 bg-white/80 text-gray-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>

            {isOpen && panelData ? (
              <CurationResultPanel
                data={panelData}
                onResetTaste={onResetTaste}
                user={user}
                savedTrips={savedTrips}
                saveCurationData={saveCurationData}
                onNeedLogin={onNeedLogin}
                onClose={() => onToggle(item)}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function TasteChip({ opt, on, onToggle }) {
  const { t, i18n } = useTranslation();
  return (
    <button
      type="button"
      data-testid={`curation-taste-survey-chip-${opt.id}`}
      onClick={() => onToggle(opt.id)}
      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
        on
          ? 'bg-blue-600 text-white border-blue-600'
          : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-blue-200'
      }`}
    >
      {formatCurationTasteLabel(t, opt)}
    </button>
  );
}

function TasteSurveyModal({ open, mode = 'first', selected, onToggleTag, onSkip, onConfirm }) {
  const { t } = useTranslation();
  const isReset = mode === 'reset';
  const surveyScrollRef = useRef(null);
  const [surveyScrollHintVisible, setSurveyScrollHintVisible] = useState(false);

  const updateSurveyScrollHint = useCallback(() => {
    const el = surveyScrollRef.current;
    if (!el) {
      setSurveyScrollHintVisible(false);
      return;
    }
    const hasOverflow = el.scrollHeight > el.clientHeight + 1;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    const remainingBelow = el.scrollHeight - el.scrollTop - el.clientHeight;
    const meaningfulScrollBelow =
      remainingBelow > TASTE_SURVEY_SCROLL_FADE_MIN_REMAINING_PX;
    setSurveyScrollHintVisible(hasOverflow && !atBottom && meaningfulScrollBelow);
  }, []);

  useLayoutEffect(() => {
    if (!open || !isReset) {
      setSurveyScrollHintVisible(false);
      return;
    }
    updateSurveyScrollHint();
    const el = surveyScrollRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => updateSurveyScrollHint());
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, isReset, selected, updateSurveyScrollHint]);

  if (!open) return null;

  const surveyBody = isReset ? (
    <div className="space-y-5 mb-6">
      {CURATION_TASTE_DETAIL_GROUPS.map((group) => (
        <div key={group.id}>
          <p className="text-[11px] font-bold text-gray-700 mb-2">{formatCurationTasteGroupTitle(t, group)}</p>
          <div className="flex flex-wrap gap-2">
            {group.options.map((opt) => (
              <TasteChip
                key={opt.id}
                opt={opt}
                on={selected.includes(opt.id)}
                onToggle={onToggleTag}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  ) : (
    <div className="flex flex-wrap gap-2 mb-6">
      {CURATION_TASTE_TAG_OPTIONS.map((opt) => (
        <TasteChip
          key={opt.id}
          opt={opt}
          on={selected.includes(opt.id)}
          onToggle={onToggleTag}
        />
      ))}
    </div>
  );

  const surveyActions = (
    <div className="flex flex-col sm:flex-row gap-2">
      <button
        type="button"
        data-testid="curation-taste-survey-confirm"
        onClick={onConfirm}
        disabled={!selected.length}
        className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-40"
      >
        {isReset ? t('logbook.curationHub.surveyConfirmReset') : t('logbook.curationHub.surveyConfirmFirst')}
      </button>
      <button
        type="button"
        data-testid="curation-taste-survey-dismiss"
        onClick={onSkip}
        className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
      >
        {isReset ? t('logbook.curationHub.surveySkipReset') : t('logbook.curationHub.surveySkipFirst')}
      </button>
    </div>
  );

  const dialogInner = (
    <>
      <h3 id="curation-taste-survey-title" className="text-base font-bold text-gray-900 mb-1">
        {isReset ? t('logbook.curationHub.surveyResetTitle') : t('logbook.curationHub.surveyFirstTitle')}
      </h3>
      <p className="text-sm text-gray-500 font-light break-keep mb-4">
        {isReset ? t('logbook.curationHub.surveyResetBody') : t('logbook.curationHub.surveyFirstBody')}
      </p>
      {surveyBody}
      {surveyActions}
    </>
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="presentation"
      onClick={onSkip}
    >
      {isReset ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="curation-taste-survey-title"
          data-testid="curation-taste-survey-modal"
          className="relative w-full max-w-lg max-h-[85vh] rounded-3xl border border-gray-200 bg-white shadow-xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            ref={surveyScrollRef}
            data-testid="curation-taste-survey-scroll"
            className="gateo-scrollbar--light max-h-[85vh] overflow-y-auto overscroll-contain p-6"
            onScroll={updateSurveyScrollHint}
          >
            {dialogInner}
          </div>
          <div
            data-testid="curation-taste-survey-scroll-fade"
            data-scroll-hint-visible={surveyScrollHintVisible ? 'true' : 'false'}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-3xl bg-gradient-to-t from-white via-white/85 to-transparent transition-opacity duration-200 ${
              surveyScrollHintVisible ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="curation-taste-survey-title"
          data-testid="curation-taste-survey-modal"
          className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {dialogInner}
        </div>
      )}
    </div>
  );
}

function TasteSelectionPanel({ loading, onPickTaste, onOpenDetailPicker, onSkip }) {
  const { t } = useTranslation();
  return (
    <section
      className="bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6"
      data-testid="curation-taste-panel"
      aria-labelledby="curation-taste-heading"
    >
      <h3 id="curation-taste-heading" className="text-lg font-bold text-gray-900">
        {t('logbook.curationHub.tastePickTitle')}
      </h3>
      <p className="text-sm text-gray-500 font-light break-keep mt-1.5 mb-4">
        {t('logbook.curationHub.tastePickBody')}
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3" data-testid="curation-taste-grid">
        {CURATION_TASTE_TAG_OPTIONS.map((opt) => {
          const Icon = TASTE_CARD_ICON[opt.id] || Compass;
          const tone = TASTE_CARD_TONE[opt.id] || 'bg-blue-50 text-blue-600';
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`curation-taste-card-${opt.id}`}
              disabled={loading}
              onClick={(e) => {
                e.currentTarget.blur();
                onPickTaste(opt.id);
              }}
              className="min-h-[4.5rem] sm:min-h-[5.5rem] flex items-center gap-3 rounded-2xl border border-gray-200 bg-white px-3 py-3 sm:px-3.5 text-left font-bold text-gray-900 text-sm sm:text-[15px] transition-colors hover:border-blue-200 hover:bg-blue-50/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span
                className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
                aria-hidden
              >
                <Icon size={22} strokeWidth={1.75} />
              </span>
              <span className="break-keep">{formatCurationTasteLabel(t, opt)}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="curation-taste-detail"
          disabled={loading}
          onClick={onOpenDetailPicker}
          className="inline-flex items-center justify-center rounded-full border border-gray-200 bg-gray-100 px-4 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
        >
          {t('logbook.curationHub.pickDetail')}
        </button>
        <button
          type="button"
          data-testid="curation-taste-skip"
          disabled={loading}
          onClick={onSkip}
          className="text-sm font-medium text-gray-600 underline underline-offset-2 hover:text-gray-800 disabled:opacity-50"
        >
          {t('logbook.curationHub.skipFind')}
        </button>
      </div>
    </section>
  );
}

const CurationHub = ({ compact = false } = {}) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { status, curationData, history, errorMessage, generateCuration, retryCuration, dismissFromHistory } = useCurationAI();

  const [user, setUser] = useState(null);
  useEffect(() => {
    return subscribeAuthUser(setUser);
  }, []);

  const { saveCurationData, savedTrips } = useTravelData(user);

  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [loadingText, setLoadingText] = useState(() => t('logbook.curationHub.loadingDefault'));
  const [openStack, setOpenStack] = useState([]);
  const [showTasteSurvey, setShowTasteSurvey] = useState(false);
  const [surveyTags, setSurveyTags] = useState(() => readCurationTasteSurvey()?.tags || []);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const generateInFlightRef = useRef(false);
  const pendingMainScrollPinRef = useRef(false);
  const prevCurationStatusRef = useRef(status);

  useLayoutEffect(() => {
    const prev = prevCurationStatusRef.current;
    prevCurationStatusRef.current = status;
    if (pendingMainScrollPinRef.current && prev === 'loading' && status === 'result') {
      resetLogbookMainScrollTop();
      pendingMainScrollPinRef.current = false;
    }
    if (status === 'error') {
      pendingMainScrollPinRef.current = false;
    }
  }, [status]);

  useEffect(() => {
    if (status !== 'loading') return;
    const texts = [
      t('logbook.curationHub.loadingScan'),
      t('logbook.curationHub.loadingTaste'),
      t('logbook.curationHub.loadingCoords'),
      t('logbook.curationHub.loadingRender'),
    ];
    let i = 0;
    const timer = setInterval(() => {
      setLoadingText(texts[i % texts.length]);
      i++;
    }, 2000);
    return () => clearInterval(timer);
  }, [status]);

  useEffect(() => {
    const main = curationData?.location;
    const locs = new Set((history || []).map((h) => h.location));
    setOpenStack((prev) =>
      prev.filter((entry) => locs.has(entry.location) && entry.location !== main),
    );
  }, [history, curationData?.location]);

  const fetchTasteSources = async () => {
    let reports = [];
    let saved = [];
    if (user?.id) {
      const [reportsRes, savedRes] = await Promise.all([
        supabase.from('reports').select('location').eq('user_id', user.id).eq('is_deleted', false).limit(10),
        supabase
          .from('saved_trips')
          .select('destination')
          .eq('user_id', user.id)
          .eq('is_bookmarked', true)
          .eq('is_hidden', false)
          .limit(10),
      ]);
      reports = reportsRes.data || [];
      saved = savedRes.data || [];
    }
    return { reports, saved };
  };

  const runCuration = async (tasteTags) => {
    if (status === 'loading' || generateInFlightRef.current) return;
    generateInFlightRef.current = true;
    pendingMainScrollPinRef.current = true;
    resetLogbookMainScrollTop();
    setOpenStack([]);
    setShowTasteSurvey(false);
    setHistoryExpanded(false);
    try {
      const { reports, saved } = await fetchTasteSources();
      await generateCuration(reports, saved, { tasteTags });
    } finally {
      generateInFlightRef.current = false;
    }
  };

  const handleRetryCuration = () => {
    pendingMainScrollPinRef.current = true;
    resetLogbookMainScrollTop();
    void retryCuration();
  };

  const openTasteSurveyWithTags = (tags) => {
    setSurveyTags(Array.isArray(tags) ? tags : []);
    setShowTasteSurvey(true);
  };

  const handlePickTaste = (tagId) => {
    openTasteSurveyWithTags([tagId]);
  };

  const openResetTasteSurvey = () => {
    const stored = readCurationTasteSurvey();
    openTasteSurveyWithTags(stored?.tags || []);
  };

  const closeTasteSurvey = () => {
    setShowTasteSurvey(false);
  };

  const handleTasteSurveySkip = () => {
    closeTasteSurvey();
  };

  const handleTasteSurveyConfirm = () => {
    writeCurationTasteSurvey({ tags: surveyTags, updatedAt: Date.now() });
    void runCuration(surveyTags);
  };

  const handleDismiss = (item) => {
    const location = item?.location;
    if (!location) return;
    const ok = window.confirm(t('logbook.curationHub.dismissConfirm', { location }));
    if (!ok) return;
    dismissFromHistory(item);
    setOpenStack((prev) => prev.filter((entry) => entry.location !== location));
  };

  const toggleStackItem = (item) => {
    const location = item?.location;
    if (!location) return;
    // 상단 메인과 동일 건은 목록에 본문을 중복으로 쌓지 않음
    if (location === curationData?.location) return;
    setOpenStack((prev) => {
      if (prev.some((entry) => entry.location === location)) {
        return prev.filter((entry) => entry.location !== location);
      }
      const panel = curationEntryToPanelData(item);
      if (!panel) return prev;
      return [...prev, panel];
    });
  };

  const loginPrompt = showLoginPrompt ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="presentation"
      onClick={() => setShowLoginPrompt(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="curation-login-prompt-title"
        className="w-full max-w-sm rounded-3xl border border-gray-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-100">
            <Star size={22} className="fill-amber-400 text-amber-500" aria-hidden="true" />
          </div>
        </div>
        <h3
          id="curation-login-prompt-title"
          className="text-center text-base font-bold text-gray-900 mb-2"
        >
          {t('logbook.curationHub.loginTitle')}
        </h3>
        <p className="text-center text-sm text-gray-500 font-light leading-relaxed break-keep mb-6">
          {t('logbook.curationHub.loginBody')}
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => {
              setShowLoginPrompt(false);
              navigate('/auth/login', { state: { from: '/blog/curation' } });
            }}
            className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
          >
            {t('logbook.curationHub.loginCta')}
          </button>
          <button
            type="button"
            onClick={() => setShowLoginPrompt(false)}
            className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
          >
            {t('logbook.common.confirm')}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const loadingStage =
    status === 'loading' ? <CurationLoadingSkeleton loadingText={loadingText} /> : null;

  if (compact) {
    return (
      <>
        <div className="h-full min-h-[340px]">
          {status === 'result' && curationData ? (
            <CurationResultPanel
              data={curationData}
              compact
              onResetTaste={openResetTasteSurvey}
              user={user}
              savedTrips={savedTrips}
              saveCurationData={saveCurationData}
              onNeedLogin={() => setShowLoginPrompt(true)}
            />
          ) : status === 'loading' ? (
            loadingStage
          ) : status === 'error' ? (
            <CurationErrorCard message={errorMessage} onRetry={handleRetryCuration} />
          ) : (
            <TasteSelectionPanel
              loading={false}
              onPickTaste={handlePickTaste}
              onOpenDetailPicker={openResetTasteSurvey}
              onSkip={() => void runCuration([])}
            />
          )}
        </div>
        {loginPrompt}
        <TasteSurveyModal
          open={showTasteSurvey}
          mode="reset"
          selected={surveyTags}
          onToggleTag={(id) =>
            setSurveyTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
          }
          onSkip={handleTasteSurveySkip}
          onConfirm={handleTasteSurveyConfirm}
        />
      </>
    );
  }

  const hasHistory = Boolean(history?.length);
  const showResultBody = status === 'result' && Boolean(curationData);
  const isLoading = status === 'loading';
  const mainLocation = curationData?.location;
  const listHistory = (history || []).filter((item) => item?.location && item.location !== mainLocation);
  const previewSlots = Math.max(0, MY_RECOMMENDATIONS_PREVIEW_MAX - (showResultBody ? 1 : 0));
  const visibleListHistory = historyExpanded ? listHistory : listHistory.slice(0, previewSlots);
  const hasMoreHistory = listHistory.length > visibleListHistory.length;
  const mineOrderClass = hasHistory ? 'order-1' : 'order-2 lg:order-2';
  const tasteOrderClass = hasHistory ? 'order-2' : 'order-1 lg:order-1';

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section
          className={`${mineOrderClass} bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6`}
          data-testid="curation-my-recommendations"
          aria-labelledby="curation-mine-heading"
        >
          <div className="flex flex-wrap items-baseline gap-2 mb-1">
            <h3 id="curation-mine-heading" className="text-lg font-bold text-gray-900">
              {t('logbook.curationHub.myRecommended')}
            </h3>
            <span className="text-xs font-medium text-gray-500" data-testid="curation-my-count">
              {history?.length || 0}
            </span>
          </div>
          {hasHistory ? (
            <p className="text-sm text-gray-500 font-light break-keep mb-4">
              {t('logbook.curationHub.myRecommendedBody')}
            </p>
          ) : null}

          {!hasHistory && !showResultBody && status !== 'loading' && status !== 'error' ? (
            <div className="min-h-[11rem] flex flex-col items-center justify-center text-center text-sm text-gray-500 gap-2 py-6">
              <Compass className="text-blue-300" size={30} aria-hidden />
              <p className="break-keep">{t('logbook.curationHub.myRecommendedEmpty')}</p>
            </div>
          ) : null}

          {isLoading ? <div className="mb-4">{loadingStage}</div> : null}

          {status === 'error' && !showResultBody ? (
            <div className="mb-4">
              <CurationErrorCard message={errorMessage} onRetry={handleRetryCuration} />
            </div>
          ) : null}

          {showResultBody ? (
            <div className="space-y-3 mb-4">
              <CurationResultPanel
                data={curationData}
                onResetTaste={openResetTasteSurvey}
                user={user}
                savedTrips={savedTrips}
                saveCurationData={saveCurationData}
                onNeedLogin={() => setShowLoginPrompt(true)}
              />
              <p className="text-[11px] text-gray-400 font-light break-keep px-1">
                {t('logbook.curationHub.hint')}
              </p>
            </div>
          ) : null}

          {visibleListHistory.length > 0 ? (
            <HistoryList
              history={visibleListHistory}
              mainLocation={mainLocation}
              openStack={openStack}
              onToggle={toggleStackItem}
              onDismiss={handleDismiss}
              onResetTaste={openResetTasteSurvey}
              user={user}
              savedTrips={savedTrips}
              saveCurationData={saveCurationData}
              onNeedLogin={() => setShowLoginPrompt(true)}
            />
          ) : null}

          {hasMoreHistory ? (
            <button
              type="button"
              data-testid="curation-history-more"
              className="mt-3 w-full text-sm font-bold text-blue-600 hover:text-blue-700 py-2"
              onClick={() => setHistoryExpanded(true)}
            >
              {t('logbook.curationHub.showMoreHistory')}
            </button>
          ) : null}
        </section>

        <div className={tasteOrderClass}>
          <TasteSelectionPanel
            loading={isLoading}
            onPickTaste={handlePickTaste}
            onOpenDetailPicker={openResetTasteSurvey}
            onSkip={() => void runCuration([])}
          />
        </div>
      </div>
      {loginPrompt}
      <TasteSurveyModal
        open={showTasteSurvey}
        mode="reset"
        selected={surveyTags}
        onToggleTag={(id) =>
          setSurveyTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
        }
        onSkip={handleTasteSurveySkip}
        onConfirm={handleTasteSurveyConfirm}
      />
    </>
  );
};

export default CurationHub;
