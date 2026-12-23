import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatFestivalDistKm } from '../lib/formatFestivalDistKm.js';
import { scrollFestivalNearbyBandIntoView } from '../lib/festivalNearbyBandScroll.js';
import {
  flattenNearbyDisplayGroups,
  groupFestivalNearbyBlocks,
  groupFestivalNearbyItems,
  nearbyBandCountsTotal,
  nearbyMasonryColumnCountForWidth,
  partitionNearbyPhotoMasonrySegments,
  summarizeNearbyListItems,
} from '../lib/festivalNearbyDistanceGroups.js';
import FestivalNearbyPhotoCard, { nearbyCardThumbUrls } from './FestivalNearbyPhotoCard.jsx';
import { nearbySightStableKey } from '../lib/festivalNearbySights.js';

const BAND_KEYS = ['walk', 'drive', 'far'];

function nearbyMasonryColumnsClass(columnCount) {
  if (columnCount >= 4) return 'grid w-full grid-cols-4 items-start gap-2';
  if (columnCount === 3) return 'grid w-full grid-cols-3 items-start gap-2';
  return 'grid w-full grid-cols-2 items-start gap-2';
}

function useNearbyMasonryColumnCount() {
  const read = () =>
    nearbyMasonryColumnCountForWidth(
      typeof window === 'undefined' ? 0 : window.innerWidth,
    );
  const [columnCount, setColumnCount] = useState(read);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const wide = window.matchMedia('(min-width: 1536px)');
    const desktop = window.matchMedia('(min-width: 1280px)');
    const sync = () => setColumnCount(nearbyMasonryColumnCountForWidth(window.innerWidth));
    sync();
    wide.addEventListener?.('change', sync);
    desktop.addEventListener?.('change', sync);
    return () => {
      wide.removeEventListener?.('change', sync);
      desktop.removeEventListener?.('change', sync);
    };
  }, []);
  return columnCount;
}

function nearbyGroupHasVisibleSpot(group, hiddenSpotKeys) {
  if (group.kind === 'heading') return true;
  return (group.items || []).some(
    (spot) => !hiddenSpotKeys?.has(nearbySightStableKey(spot)),
  );
}

/**
 * @param {{
 *   sectionId: string,
 *   title: string,
 *   ariaLabel: string,
 *   variant: 'sights' | 'food',
 *   blocks?: Array<{ kind: string, spot?: object, title?: string, listId?: string, venueNote?: string }>,
 *   items?: object[],
 *   renderSpotMeta?: (spot: object) => { title: string, subtitleLines: string[], thumbUrls: string[], imagePending?: boolean, clickable?: boolean },
 *   onSpotActivate?: (spot: object) => void,
 *   headingAttr?: boolean,
 *   spotHasPhoto?: (spot: object) => boolean,
 *   hiddenSpotKeys?: Set<string>,
 *   expandedBundleIds?: Set<string>,
 *   onToggleBundle?: (listId: string) => void,
 *   afterGeneralSlot?: React.ReactNode,
 * }} props
 */
export default function FestivalNearbyCardsSection({
  sectionId,
  title,
  ariaLabel,
  variant,
  blocks,
  items,
  renderSpotMeta,
  onSpotActivate,
  headingAttr = false,
  spotHasPhoto,
  hiddenSpotKeys,
  expandedBundleIds,
  onToggleBundle,
  afterGeneralSlot = null,
}) {
  const { t } = useTranslation();
  const viewportColumns = useNearbyMasonryColumnCount();
  const masonryColumns = viewportColumns;
  const [highlightBand, setHighlightBand] = useState(null);
  const [exhaustedPhotoKeys, setExhaustedPhotoKeys] = useState(() => new Set());
  const sectionRootRef = useRef(null);

  const markPhotoExhausted = useCallback((key) => {
    if (!key) return;
    setExhaustedPhotoKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const scrollToBand = useCallback((band) => {
    scrollFestivalNearbyBandIntoView(sectionRootRef.current, band);
  }, []);

  const bandSummaryLabels = useMemo(
    () => ({
      walk: t('korea.festival.detail.nearbyCardsBandWalk'),
      drive: t('korea.festival.detail.nearbyCardsBandDrive'),
      far: t('korea.festival.detail.nearbyCardsBandFar'),
      unknown: t('korea.festival.detail.nearbyCardsBandUnknown'),
    }),
    [t],
  );

  const bandGroupTitles = useMemo(
    () => ({
      walk: t('korea.festival.detail.nearbyCardsGroupWalk'),
      drive: t('korea.festival.detail.nearbyCardsGroupDrive'),
      far: t('korea.festival.detail.nearbyCardsGroupFar'),
      unknown: t('korea.festival.detail.nearbyCardsBandUnknown'),
    }),
    [t],
  );

  const displayGroups = useMemo(() => {
    if (blocks?.length) {
      return groupFestivalNearbyBlocks(blocks, bandGroupTitles, spotHasPhoto);
    }
    return groupFestivalNearbyItems(items || [], bandGroupTitles, spotHasPhoto);
  }, [blocks, items, bandGroupTitles, spotHasPhoto]);

  const flatItems = useMemo(() => flattenNearbyDisplayGroups(displayGroups), [displayGroups]);
  const summary = useMemo(() => summarizeNearbyListItems(flatItems), [flatItems]);
  const headingGroupIndex = useMemo(
    () => displayGroups.findIndex((group) => group.kind === 'heading'),
    [displayGroups],
  );
  const generalDisplayGroups = useMemo(
    () =>
      headingGroupIndex < 0
        ? displayGroups
        : displayGroups.slice(0, headingGroupIndex),
    [displayGroups, headingGroupIndex],
  );
  const bundleDisplayGroups = useMemo(
    () => (headingGroupIndex < 0 ? [] : displayGroups.slice(headingGroupIndex)),
    [displayGroups, headingGroupIndex],
  );

  if (!flatItems.length) return null;

  let photoCardIndex = 0;

  const closestLabel = formatFestivalDistKm(summary.closestDistKm);
  const bannerSubline =
    variant === 'food' && summary.closestName
      ? t('korea.festival.detail.nearbyCardsBannerFood', {
          count: summary.total,
          distance: closestLabel,
          name: summary.closestName,
        })
      : t('korea.festival.detail.nearbyCardsBanner', {
          count: summary.total,
          distance: closestLabel,
        });

  const bandActive = (band) => highlightBand === band;

  return (
    <div
      ref={sectionRootRef}
      className="w-full min-w-0 space-y-3 md:pr-14 lg:pr-16 md:pb-[5.75rem]"
      data-nearby-cards-section=""
    >
      <div
        className="rounded-2xl bg-gradient-to-br from-amber-600 to-orange-500 px-4 py-3 text-white shadow-sm"
        data-nearby-banner=""
      >
        <p
          className="text-lg font-bold leading-snug break-keep"
          {...(headingAttr ? { 'data-nearby-heading': '' } : {})}
        >
          {title}
        </p>
        <p className="mt-1 text-sm font-medium text-white/95 tabular-nums break-keep">
          {bannerSubline}
        </p>
      </div>

      <div
        className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1"
        role="group"
        aria-label={t('korea.festival.detail.nearbyCardsSummaryAria')}
        data-nearby-summary=""
      >
        {BAND_KEYS.map((band) => {
          const count = summary.counts[band] || 0;
          const active = bandActive(band);
          return (
            <button
              key={band}
              type="button"
              data-nearby-summary-cell=""
              data-band={band}
              aria-pressed={active}
              disabled={count === 0}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (count === 0) return;
                const willSelect = highlightBand !== band;
                setHighlightBand((prev) => (prev === band ? null : band));
                if (willSelect) {
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => scrollToBand(band));
                  });
                }
              }}
              className={`min-w-0 rounded-lg px-1 py-2 text-center transition-colors disabled:opacity-40 ${
                active
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-white text-stone-800 [@media(hover:hover)]:hover:bg-amber-50'
              }`}
            >
              <span className="block text-[10px] font-semibold leading-tight break-keep">
                {bandSummaryLabels[band]}
              </span>
              <span className="mt-0.5 block text-sm font-bold tabular-nums">
                {t('korea.festival.detail.nearbyCardsBandCount', { count })}
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-4" aria-label={ariaLabel}>
        {[...generalDisplayGroups, '__slot__', ...bundleDisplayGroups].map((group) => {
          if (group === '__slot__') {
            return afterGeneralSlot ? (
              <div key="nearby-after-general-slot" className="[overflow-anchor:none]">
                {afterGeneralSlot}
              </div>
            ) : null;
          }
          if (
            group.kind === 'distance' &&
            !nearbyGroupHasVisibleSpot(group, hiddenSpotKeys)
          ) {
            return null;
          }
          const groupBand = group.kind === 'distance' ? group.band : null;
          const highlighted =
            highlightBand &&
            groupBand === highlightBand &&
            group.kind === 'distance';
          const bundleListId =
            group.kind === 'heading'
              ? String(group.id || '').replace(/^heading-/, '')
              : '';
          const bundleOpen =
            group.kind !== 'heading' || expandedBundleIds?.has(bundleListId);
          const bundleCount = group.items?.length ?? 0;
          if (group.kind === 'heading' && bundleCount > 0 && !bundleOpen) {
            return (
              <div
                key={group.id}
                className="space-y-2"
                data-nearby-group=""
                data-heading="true"
                data-bundle-list-id={bundleListId}
              >
                <button
                  type="button"
                  data-nearby-bundle-collapsed=""
                  aria-expanded="false"
                  aria-controls={`nearby-bundle-panel-${bundleListId}`}
                  onClick={() => onToggleBundle?.(bundleListId)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onToggleBundle?.(bundleListId);
                    }
                  }}
                  className="inline-flex w-full items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-left hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                >
                  <span className="min-w-0 flex-1 text-base font-bold text-stone-800 break-keep">
                    {t('korea.festival.detail.nearbyBundleCollapsed', {
                      title: group.title,
                      count: bundleCount,
                    })}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-stone-500" aria-hidden="true" />
                </button>
                <section
                  id={`nearby-bundle-panel-${bundleListId}`}
                  hidden
                  className="sr-only"
                  aria-hidden="true"
                  data-nearby-bundle-panel=""
                />
              </div>
            );
          }
          return (
            <section
              key={group.id}
              id={bundleListId ? `nearby-bundle-panel-${bundleListId}` : undefined}
              className={`space-y-2 ${highlighted ? 'rounded-xl ring-2 ring-amber-400/70 ring-offset-2' : ''}`}
              data-nearby-group-highlighted={highlighted ? 'true' : undefined}
              data-nearby-group=""
              data-band={groupBand || undefined}
              data-heading={group.kind === 'heading' ? 'true' : undefined}
              {...(bundleListId ? { 'data-bundle-list-id': bundleListId } : {})}
            >
              {group.kind === 'heading' ? (
                <button
                  type="button"
                  data-nearby-bundle-collapsed=""
                  aria-expanded="true"
                  aria-controls={`nearby-bundle-panel-${bundleListId}`}
                  onClick={() => onToggleBundle?.(bundleListId)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onToggleBundle?.(bundleListId);
                    }
                  }}
                  className="inline-flex w-full items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-left hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                >
                  <span
                    className="min-w-0 flex-1 text-base font-bold text-stone-800 break-keep"
                    data-nearby-group-title=""
                  >
                    {t('korea.festival.detail.nearbyBundleCollapsed', {
                      title: group.title,
                      count: bundleCount,
                    })}
                  </span>
                  <ChevronDown size={18} className="shrink-0 text-stone-500" aria-hidden="true" />
                </button>
              ) : (
                <p
                  className="inline-flex max-w-full scroll-mt-[max(4.5rem,calc(env(safe-area-inset-top)+3.5rem))] rounded-full bg-stone-800 px-3 py-1 text-[11px] font-bold text-white break-keep"
                  data-nearby-group-title=""
                >
                  {group.title}
                </p>
              )}
              {group.kind === 'heading' && group.venueNote ? (
                <p
                  data-scenic-venue-note=""
                  className="text-[11px] leading-snug text-stone-500 break-keep whitespace-pre-line"
                >
                  {group.venueNote}
                </p>
              ) : null}
              {(() => {
                const entries = group.items.map((spot) => {
                  const meta = renderSpotMeta?.(spot) || {
                    title: String(spot?.name || ''),
                    subtitleLines: [],
                    thumbUrls: nearbyCardThumbUrls(spot),
                    imagePending: false,
                    clickable: false,
                  };
                  const key = String(spot.contentId || spot.id || meta.title || '');
                  const hasPhoto =
                    !exhaustedPhotoKeys.has(key) &&
                    Array.isArray(meta.thumbUrls) &&
                    meta.thumbUrls.length > 0;
                  const eagerImage = hasPhoto && photoCardIndex < 4;
                  if (hasPhoto) photoCardIndex += 1;
                  return { spot, meta, key, hasPhoto, eagerImage };
                });
                const photoEntries = entries.filter((entry) => entry.hasPhoto);
                const compactEntries = entries.filter((entry) => !entry.hasPhoto);
                const photoSegments = partitionNearbyPhotoMasonrySegments(
                  photoEntries,
                  masonryColumns,
                );

                const renderEntryCard = (entry, { thumbAspectClass = 'aspect-[4/3]', wide = false } = {}) => {
                  const compactPcNearbyCard =
                    masonryColumns >= 3 &&
                    (variant === 'food' ||
                      sectionId === 'nearLeports' ||
                      sectionId === 'nearCulture');
                  const aspectClass = compactPcNearbyCard
                    ? 'aspect-[4/3] min-[1280px]:max-h-[10.5rem]'
                    : thumbAspectClass;
                  const spotHidden =
                    group.kind === 'distance' &&
                    hiddenSpotKeys?.has(nearbySightStableKey(entry.spot));
                  return (
                  <div
                    key={entry.key}
                    className={`min-w-0${spotHidden ? ' hidden' : ''}`}
                    aria-hidden={spotHidden || undefined}
                  >
                    <FestivalNearbyPhotoCard
                      title={entry.meta.title}
                      distKm={entry.spot.distKm}
                      subtitleLines={entry.meta.subtitleLines}
                      thumbUrls={entry.meta.thumbUrls}
                      imagePending={entry.meta.imagePending}
                      clickable={entry.meta.clickable}
                      variant={variant}
                      eagerImage={entry.eagerImage}
                      thumbAspectClass={aspectClass}
                      wide={wide}
                      onPhotoExhausted={() => markPhotoExhausted(entry.key)}
                      onActivate={() => onSpotActivate?.(entry.spot)}
                    />
                  </div>
                  );
                };

                return (
                  <div className="space-y-2" data-nearby-cards-grid="">
                    {photoSegments.map((seg, segIdx) => {
                      if (seg.type === 'wide') {
                        return (
                          <div key={`wide-${seg.entry.item.key}`} className="w-full">
                            {renderEntryCard(seg.entry.item, {
                              thumbAspectClass: seg.entry.thumbAspectClass,
                              wide: true,
                            })}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={`cols-${segIdx}-${seg.entries[0]?.item.key ?? 0}`}
                          className={nearbyMasonryColumnsClass(masonryColumns)}
                          data-nearby-masonry-columns=""
                          data-nearby-masonry-column-count={String(masonryColumns)}
                        >
                          {seg.columns.map((colEntries, colIdx) => (
                            <div key={`col-${colIdx}`} className="flex min-w-0 flex-col gap-2">
                              {colEntries.map((cell) =>
                                renderEntryCard(cell.item, {
                                  thumbAspectClass: cell.thumbAspectClass,
                                  wide: false,
                                }),
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                    {compactEntries.length > 0 ? (
                      <div
                        className="grid w-full grid-cols-2 items-start gap-2"
                        data-nearby-compact-grid=""
                      >
                        {compactEntries.map((entry) => renderEntryCard(entry))}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </section>
          );
        })}
      </div>
      <span className="sr-only" data-nearby-band-total-check="">
        {nearbyBandCountsTotal(summary.counts)}
      </span>
    </div>
  );
}
