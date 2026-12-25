import React, { useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPlaceUrlParam } from '../../lib/formatUrlName';
import useClickWithDragPrevention from '../../../../hooks/useClickWithDragPrevention';
import { getLocalizedPlaceName } from '../../../../components/PlaceCard/common/locationDisplay';
import {
  resolveExploreMonthlyPickHeroObjectPosition,
  resolveExploreMonthlyPickPhotoCredit,
} from '../../data/exploreMonthlyPickHeroUrls.js';
import { monthlyPickDisplayName, resolveMonthlyPickSummary } from '../../lib/exploreMonthlyPicks.js';
import { monthlyPickCountryLabel } from '../../lib/monthlyPickTerritoryAffiliation.js';
import { markHomeMonthlyPlaceNavigation } from '../../lib/homeSummaryRestore.js';
import { buildPlacePathWithAppLocale } from '../../lib/placeCardHref.js';
import ExploreMonthlyPickMedia from './ExploreMonthlyPickMedia';
import MonthlyPhotoFrame from '../MonthlyPhotoFrame';

const ExploreMonthlyPickItem = ({
  spot,
  entry,
  imageUrl,
  onSelect,
  onImageError,
  variant = 'tile',
  pickIndex = 0,
  desktop = false,
  className = '',
  monthPickKey = '',
}) => {
  const { t, i18n } = useTranslation();
  const slug = String(spot?.slug || entry?.slug || '').toLowerCase();
  const uiLang = String(i18n.language || '')
    .toLowerCase()
    .startsWith('en')
    ? 'en'
    : 'ko';
  const displayName =
    monthlyPickDisplayName(spot, slug, i18n.language) || String(spot?.name || '').trim();
  const photoAlt = t('home.explore.monthlyPickPhotoAlt', {
    name: getLocalizedPlaceName(spot, uiLang) || displayName,
  });
  const countryLabel = monthlyPickCountryLabel(spot, slug, i18n.language);
  const isEnUi = String(i18n.language || '')
    .toLowerCase()
    .startsWith('en');
  const summary = resolveMonthlyPickSummary(entry, i18n.language);
  const credit = resolveExploreMonthlyPickPhotoCredit(slug, monthPickKey);
  const creditTitle = isEnUi ? credit?.en : credit?.ko;

  const selectSpot = useCallback(
    (picked) => {
      const normalizedMonth = String(monthPickKey || '').trim();
      if (normalizedMonth) markHomeMonthlyPlaceNavigation(normalizedMonth);
      onSelect(picked);
    },
    [monthPickKey, onSelect],
  );
  const gestureMovedRef = useRef(false);
  const gestureStartRef = useRef(null);
  const { handleStart, handleMove, handleEnd, handleCancel } = useClickWithDragPrevention(
    selectSpot,
    {
      threshold: 10,
      timeThreshold: Number.POSITIVE_INFINITY,
      minTime: 0,
      releaseAnywhere: true,
    },
  );
  const placeHref = slug
    ? buildPlacePathWithAppLocale(
        `/place/${getPlaceUrlParam(spot) || slug}`,
        i18n.language,
        monthPickKey ? { monthly: String(monthPickKey).trim() } : {},
      )
    : '';

  const objectPosition = resolveExploreMonthlyPickHeroObjectPosition(slug, monthPickKey);

  const isHero = !desktop && variant === 'hero';
  const isWide = variant === 'wide';
  const isTall = desktop && variant === 'tall';
  const isMid = desktop && variant === 'mid';
  const isTile = !isHero && !isWide && !isTall && !isMid;

  const titleClass = desktop
    ? 'text-base font-bold leading-snug sm:text-lg'
    : isHero
      ? 'text-lg font-bold leading-tight sm:text-xl'
      : isWide
        ? 'text-base font-bold leading-snug sm:text-lg'
        : 'text-sm font-bold leading-snug sm:text-base';

  const reasonClass = desktop
    ? 'mt-1 text-xs leading-snug text-gray-200 sm:text-[13px]'
    : isHero
      ? 'mt-1 text-xs leading-relaxed text-gray-200 sm:text-sm'
      : isWide
        ? 'mt-1 text-xs leading-relaxed text-gray-200 sm:text-[13px]'
        : 'mt-1 text-[11px] leading-snug text-gray-200 sm:text-xs';

  const clampClass = desktop ? 'line-clamp-2' : '';

  const textPanelClass = desktop
    ? isWide
      ? 'px-3 py-2.5 sm:px-3.5 sm:py-3'
      : 'px-2.5 py-2 sm:px-3 sm:py-2.5'
    : isHero
      ? 'px-3.5 py-3 sm:px-4 sm:py-3.5'
      : isWide
        ? 'px-3 py-2.5 sm:px-3.5 sm:py-3'
        : 'px-2.5 py-2 sm:px-3 sm:py-2.5';

  const articleRowClass = '';

  if (!imageUrl) return null;

  return (
    <div
      className={`flex min-w-0 flex-col ${className}`}
      data-testid={`explore-v2-monthly-item-${slug}`}
      data-pick-index={pickIndex}
      data-variant={variant}
      data-desktop={desktop ? 'true' : undefined}
    >
      <Link
        to={placeHref}
        data-testid={`explore-v2-monthly-card-${slug}`}
        onPointerDown={(e) => {
          gestureMovedRef.current = false;
          gestureStartRef.current = { x: e.clientX, y: e.clientY };
          handleStart(e);
        }}
        onPointerMove={(e) => {
          const start = gestureStartRef.current;
          if (
            start &&
            Number.isFinite(e.clientX) &&
            Number.isFinite(e.clientY) &&
            Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10
          ) {
            gestureMovedRef.current = true;
          }
          handleMove(e);
        }}
        onPointerUp={(e) => handleEnd(e, spot)}
        onPointerCancel={handleCancel}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1) return;
          e.preventDefault();
          if (gestureMovedRef.current) return;
          selectSpot(spot);
        }}
        className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-black/40 text-left no-underline transition hover:border-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/80 ${articleRowClass}`}
      >
        <MonthlyPhotoFrame
          data-testid={`explore-v2-monthly-photo-${slug}`}
          className="bg-black/30"
        >
          <ExploreMonthlyPickMedia
            imageUrl={imageUrl}
            alt={photoAlt}
            title={creditTitle || undefined}
            objectPosition={objectPosition}
            onError={() => onImageError?.(slug)}
            className="transition-transform duration-700 ease-out group-hover:scale-105"
          />
          {entry.estimate ? (
            <span
              data-testid="explore-v2-monthly-estimate"
              className="absolute right-2.5 top-2.5 z-10 shrink-0 rounded-md border border-amber-500/40 bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100 backdrop-blur-[2px]"
            >
              추정
            </span>
          ) : null}
        </MonthlyPhotoFrame>
        <div
          data-testid="explore-v2-monthly-text-panel"
          className={`flex min-w-0 shrink-0 flex-col border-t border-white/[0.08] bg-black/75 ${textPanelClass}`}
        >
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <h3 className={`break-keep text-white ${titleClass} ${clampClass}`}>{displayName}</h3>
            {countryLabel ? (
              <span
                className={`font-medium text-gray-300 ${
                  isTile && !desktop ? 'text-[10px] sm:text-[11px]' : 'text-xs'
                } ${clampClass}`}
              >
                {countryLabel}
              </span>
            ) : null}
          </div>
          {summary ? (
            <p
              data-testid="explore-v2-monthly-summary"
              className={`break-keep ${reasonClass} ${clampClass}`}
            >
              {summary}
            </p>
          ) : null}
        </div>
      </Link>
    </div>
  );
};

export default ExploreMonthlyPickItem;
