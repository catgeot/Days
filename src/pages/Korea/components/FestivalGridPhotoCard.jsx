import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eye, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../../i18n/LocaleProvider';
import { koreanApiTextProps } from '../../../i18n/koreanApiText.js';
import { formatFestivalDetailDateRange } from '../festivalDateFilter.js';
import {
  festivalItemThumbCandidateUrls,
  festivalThumbCandidatesPreferLarger,
} from '../festivalListThumb.js';
import { FestivalListThumbFallback } from '../festivalListThumbBox.jsx';
import { FestivalPhotoFrame } from '../festivalPhotoFrame.js';
import { formatFestivalDistKm } from '../lib/formatFestivalDistKm.js';
import { festivalListDisplayTitleLines } from '../festivalDisplayTitle.js';
import { festivalGridPlaceLabel } from '../festivalGridPlaceLabel.js';
import { hasFestivalThumbnail } from '../socialPromoFestivalsLogic.js';
import {
  festivalHubPhotoLayout,
  FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS,
} from '../festivalHubGridLayout.js';

/**
 * @param {{
 *   item: Record<string, unknown>,
 *   active?: boolean,
 *   onSelect: (item: Record<string, unknown>) => void,
 *   favorited?: boolean,
 *   viewed?: boolean,
 *   onToggleFavorite?: (item: Record<string, unknown>) => void,
 *   distanceKm?: number,
 *   areaCode?: string,
 *   cityName?: string,
 *   priorityThumb?: boolean,
 *   showFullMeta?: boolean,
 * }} props
 */
export default function FestivalGridPhotoCard({
  item,
  active = false,
  onSelect,
  favorited = false,
  viewed = false,
  onToggleFavorite,
  onPhotoSize,
  initialPhotoSize = null,
  inColumn = false,
  slotIndex = 0,
  distanceKm,
  areaCode = 'all',
  cityName = 'all',
  priorityThumb = false,
  soonStartsInDays = null,
  showFullMeta = false,
  preferLargeThumb = false,
  compactSplit = false,
}) {
  const { t } = useTranslation();
  const { isEnglish, locale } = useLocale();
  const koText = koreanApiTextProps(isEnglish);
  const [urlIndex, setUrlIndex] = useState(0);
  useEffect(() => {
    setUrlIndex(0);
  }, [preferLargeThumb, item?.contentId]);
  const [loadedPhoto, setLoadedPhoto] = useState(null);
  const [scrollportEager, setScrollportEager] = useState(() => priorityThumb);
  const cardRef = useRef(null);

  const syncScrollportEager = React.useCallback(() => {
    if (priorityThumb) {
      setScrollportEager(true);
      return;
    }
    const node = cardRef.current;
    const root = node?.closest('[data-festival-list-scroll]');
    if (!node || !root) return;
    const nodeRect = node.getBoundingClientRect();
    if (!nodeRect.width) return;
    const rootRect = root.getBoundingClientRect();
    const margin = 200;
    const intersects =
      nodeRect.bottom > rootRect.top - margin && nodeRect.top < rootRect.bottom + margin;
    if (intersects) setScrollportEager(true);
  }, [priorityThumb]);

  useEffect(() => {
    setScrollportEager(priorityThumb);
  }, [priorityThumb]);

  const thumbCandidates = React.useMemo(() => {
    const urls = festivalItemThumbCandidateUrls(item);
    return preferLargeThumb ? festivalThumbCandidatesPreferLarger(urls) : urls;
  }, [item, preferLargeThumb]);
  const canTryImage =
    hasFestivalThumbnail(item) && thumbCandidates.length > 0;
  const activeUrl =
    canTryImage && urlIndex < thumbCandidates.length
      ? thumbCandidates[urlIndex]
      : '';
  const showStaticFallback = !canTryImage || !activeUrl;

  useLayoutEffect(() => {
    syncScrollportEager();
  }, [syncScrollportEager, activeUrl]);

  useEffect(() => {
    if (priorityThumb || scrollportEager) return undefined;
    const node = cardRef.current;
    const root = node?.closest('[data-festival-list-scroll]');
    if (!node || !root || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setScrollportEager(true);
        }
      },
      { root, rootMargin: '200px 0px', threshold: 0.01 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [priorityThumb, scrollportEager, activeUrl]);

  useEffect(() => {
    const node = cardRef.current;
    const root = node?.closest('[data-festival-list-scroll]');
    if (!node || !root || priorityThumb || scrollportEager) return undefined;
    const onScroll = () => syncScrollportEager();
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => root.removeEventListener('scroll', onScroll);
  }, [priorityThumb, scrollportEager, syncScrollportEager, activeUrl]);

  const currentLoaded =
    loadedPhoto && loadedPhoto.url === activeUrl ? loadedPhoto : null;
  const thumbDecoded = Boolean(currentLoaded?.decoded);
  const photoSize = currentLoaded?.size ?? initialPhotoSize;

  const photoLayout = festivalHubPhotoLayout(photoSize?.width, photoSize?.height, {
    inColumn,
    slotIndex,
  });
  const isWideCard = photoLayout.wide && !inColumn;
  const photoFitClass = photoLayout.enlargedLandscape
    ? 'object-cover'
    : 'object-contain';

  const range = formatFestivalDetailDateRange(
    item.eventStartDate,
    item.eventEndDate,
    undefined,
    isEnglish ? 'en' : 'ko',
  );
  const place = festivalGridPlaceLabel(item, { areaCode, cityName, locale });
  const titleLines = festivalListDisplayTitleLines(item, locale);
  const distanceLabel = formatFestivalDistKm(distanceKm);
  const metaLine = [range, place].filter(Boolean).join(' · ');

  if (!titleLines?.primary) return null;

  if (compactSplit) {
    return (
      <article
        ref={cardRef}
        className={`relative mb-2 flex w-full min-w-0 overflow-hidden rounded-xl border bg-white text-left shadow-sm ${
          active
            ? 'border-amber-400 ring-1 ring-amber-200'
            : 'border-stone-200 [@media(hover:hover)]:hover:border-amber-300'
        }`}
        data-festival-grid-card=""
        data-festival-map-split-card=""
        data-festival-grid-card-viewed={viewed ? 'true' : undefined}
      >
        <button
          type="button"
          data-festival-id={String(item?.contentId || '')}
          onClick={() => onSelect(item)}
          className="flex min-w-0 flex-1 items-stretch gap-2.5 p-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/90"
        >
          <div
            className="relative h-[4.75rem] w-[4.75rem] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-amber-100 to-stone-200"
            data-festival-grid-thumb-frame=""
          >
            {showStaticFallback ? (
              <span className="absolute inset-0" data-festival-grid-thumb-fallback="">
                <FestivalListThumbFallback size="lg" />
              </span>
            ) : (
              <FestivalPhotoFrame
                src={activeUrl}
                alt=""
                loading={priorityThumb || scrollportEager ? 'eager' : 'lazy'}
                fetchPriority={priorityThumb || scrollportEager ? 'high' : 'low'}
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 z-[1] h-full w-full object-contain"
                pendingShimmer={false}
                fallback={
                  <span className="absolute inset-0" data-festival-grid-thumb-fallback="">
                    <FestivalListThumbFallback size="lg" />
                  </span>
                }
                onLoaded={(img) => {
                  const nextSize =
                    img?.naturalWidth > 0 && img?.naturalHeight > 0
                      ? { width: img.naturalWidth, height: img.naturalHeight }
                      : null;
                  setLoadedPhoto({
                    url: activeUrl,
                    decoded: true,
                    size: nextSize,
                  });
                  if (nextSize) onPhotoSize?.(item, nextSize);
                }}
                onFailed={() => {
                  if (urlIndex + 1 < thumbCandidates.length) {
                    setUrlIndex((i) => i + 1);
                  }
                }}
              />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 pr-7">
            <p
              className="text-[13px] font-bold leading-[1.32] line-clamp-2 break-keep text-stone-900"
              {...koText}
            >
              {titleLines.primary}
            </p>
            {metaLine ? (
              <p className="text-[11px] leading-snug text-stone-600 break-keep tabular-nums line-clamp-2">
                {metaLine}
              </p>
            ) : null}
          </div>
        </button>
        {onToggleFavorite ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item);
            }}
            aria-label={
              favorited
                ? t('korea.common.favoriteRemove')
                : t('korea.common.favoriteAdd')
            }
            aria-pressed={favorited}
            className="absolute right-1.5 top-1.5 z-[2] flex h-7 w-7 items-center justify-center rounded-full border border-stone-200/90 bg-white/95 text-stone-500 shadow-sm hover:border-amber-300 hover:bg-amber-50"
          >
            <Star
              size={14}
              className={
                favorited ? 'fill-amber-400 text-amber-500' : 'text-stone-400'
              }
              aria-hidden="true"
            />
          </button>
        ) : null}
      </article>
    );
  }

  return (
    <article
      ref={cardRef}
      className={`relative mb-1.5 flex w-full min-w-0 break-inside-avoid flex-col overflow-hidden rounded-xl border bg-white text-left shadow-sm transition-colors md:mb-2 lg:mb-2.5 ${
        active
          ? 'border-amber-400 ring-1 ring-amber-200'
          : 'border-stone-200 [@media(hover:hover)]:hover:border-amber-300'
      }`}
      data-festival-grid-card=""
      data-festival-grid-card-wide={isWideCard ? 'true' : undefined}
      data-festival-grid-card-landscape-enlarged={
        photoLayout.enlargedLandscape ? 'true' : undefined
      }
      data-festival-grid-card-viewed={viewed ? 'true' : undefined}
    >
      <button
        type="button"
        data-festival-id={String(item?.contentId || '')}
        onClick={() => onSelect(item)}
        className="flex min-w-0 flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/90 focus-visible:ring-offset-1"
      >
        <div
          className={`relative aspect-[4/5] w-full overflow-hidden bg-gradient-to-br from-amber-100 to-stone-200 ${FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS}`}
          style={photoLayout.aspectRatio ? { aspectRatio: photoLayout.aspectRatio } : undefined}
          data-festival-grid-thumb-frame=""
        >
          {showStaticFallback ? (
            <span className="absolute inset-0" data-festival-grid-thumb-fallback="">
              <FestivalListThumbFallback size="lg" />
            </span>
          ) : (
            <>
              {!thumbDecoded ? (
                <span className="absolute inset-0 z-0" data-festival-grid-thumb-fallback="">
                  <FestivalListThumbFallback size="lg" />
                </span>
              ) : null}
              <FestivalPhotoFrame
                src={activeUrl}
                alt=""
                loading={priorityThumb || scrollportEager ? 'eager' : 'lazy'}
                fetchPriority={priorityThumb || scrollportEager ? 'high' : 'low'}
                decoding={priorityThumb || scrollportEager ? 'sync' : 'async'}
                referrerPolicy="no-referrer"
                className={`absolute inset-0 z-[1] h-full w-full ${photoFitClass}`}
                pendingShimmer={false}
                fallback={
                  <span className="absolute inset-0" data-festival-grid-thumb-fallback="">
                    <FestivalListThumbFallback size="lg" />
                  </span>
                }
                onLoaded={(img) => {
                  const nextSize =
                    img?.naturalWidth > 0 && img?.naturalHeight > 0
                      ? { width: img.naturalWidth, height: img.naturalHeight }
                      : null;
                  setLoadedPhoto({
                    url: activeUrl,
                    decoded: true,
                    size: nextSize,
                  });
                  if (nextSize) {
                    onPhotoSize?.(item, nextSize);
                  }
                }}
                onFailed={() => {
                  if (urlIndex + 1 < thumbCandidates.length) {
                    setUrlIndex((i) => i + 1);
                    return;
                  }
                  if (typeof console !== 'undefined' && console.warn) {
                    console.warn('⚠️ festival grid thumb exhausted candidates', {
                      contentId: item?.contentId,
                      title: item?.title,
                      urls: thumbCandidates,
                    });
                  }
                }}
              />
            </>
          )}
          {distanceLabel ? (
            <span
              className="absolute left-2 top-2 z-[1] rounded-full bg-stone-900/75 px-2 py-0.5 text-[10px] font-bold tabular-nums text-white"
            >
              {distanceLabel}
            </span>
          ) : null}
          {viewed ? (
            <span
              data-festival-card-viewed-badge=""
              className="absolute bottom-2 left-2 z-[1] inline-flex items-center gap-1 rounded-full bg-stone-900/75 px-2 py-0.5 text-[10px] font-bold text-white"
            >
              <Eye size={11} aria-hidden="true" />
              {t('korea.festival.viewedBadge')}
            </span>
          ) : null}
        </div>
        <div
          className={`flex min-w-0 flex-col gap-0.5 ${
            isWideCard ? 'px-3 pb-2.5 pt-2' : 'px-2 pb-2 pt-1.5'
          }`}
        >
          {titleLines?.secondary ? (
            <>
              <p
                className={`${
                  isWideCard ? 'text-[14px]' : 'text-[13px]'
                } font-bold leading-[1.32] line-clamp-2 break-keep text-stone-900`}
              >
                {titleLines.primary}
              </p>
              <p
                className={`${
                  isWideCard ? 'text-[11.5px]' : 'text-[11px]'
                } font-semibold leading-snug text-stone-600 line-clamp-1 break-keep`}
                {...koText}
              >
                {titleLines.secondary}
              </p>
            </>
          ) : (
            <p
              className={`${
                isWideCard ? 'text-[14px]' : 'text-[13px]'
              } font-bold leading-[1.32] line-clamp-2 break-keep text-stone-900`}
              {...koText}
            >
              {titleLines?.primary}
            </p>
          )}
          {metaLine ? (
            <p
              className={`${
                isWideCard ? 'text-[11.5px]' : 'text-[11px]'
              } leading-snug text-stone-600 break-keep tabular-nums ${
                showFullMeta ? 'whitespace-normal' : 'line-clamp-1'
              }`}
            >
              {metaLine}
            </p>
          ) : null}
          {soonStartsInDays != null && soonStartsInDays > 0 ? (
            <span className="mt-1 inline-flex w-fit rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
              {t('korea.festival.soonStartsInDays', { days: soonStartsInDays })}
            </span>
          ) : null}
        </div>
      </button>
      {onToggleFavorite ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={
            favorited
              ? t('korea.common.favoriteRemove')
              : t('korea.common.favoriteAdd')
          }
          aria-pressed={favorited}
          className="absolute right-1.5 top-1.5 z-[2] flex h-7 w-7 items-center justify-center rounded-full border border-stone-200/90 bg-white/95 text-stone-500 shadow-sm hover:border-amber-300 hover:bg-amber-50"
        >
          <Star
            size={14}
            className={
              favorited ? 'fill-amber-400 text-amber-500' : 'text-stone-400'
            }
            aria-hidden="true"
          />
        </button>
      ) : null}
    </article>
  );
}

export function FestivalGridSkeleton() {
  return (
    <div
      className="mb-1.5 break-inside-avoid overflow-hidden rounded-xl border border-stone-200 bg-white md:mb-2 lg:mb-2.5"
      aria-hidden="true"
    >
      <div className="aspect-[4/5] animate-pulse bg-stone-200" />
      <div className="space-y-1 px-1.5 py-1.5">
        <div className="h-3 animate-pulse rounded bg-stone-200" />
        <div className="h-2.5 w-4/5 animate-pulse rounded bg-stone-100" />
      </div>
    </div>
  );
}