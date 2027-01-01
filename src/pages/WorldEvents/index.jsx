import React, { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  Home,
  MapPin,
} from 'lucide-react';
import SEO from '../../components/SEO';
import { useLocale } from '../../i18n/LocaleProvider';
import { getWorldEventHubBadgeKind } from '../../shared/worldEventTimeline.js';
import { shouldShowWorldEventNextSeasonTbd } from '../../shared/worldEventEndedUx.js';
import WorldEventEndedBadge from './WorldEventEndedBadge.jsx';
import { tripWindowPresetsFromEvent } from '../../utils/worldEventTripPresets';
import { fetchWorldEventListPhotos } from '../../utils/fetchWorldEventListPhotos';
import {
  isUnsplashListPhoto,
  pickWorldEventStaticListPhoto,
  readWorldEventListPhotoCache,
  removeWorldEventListPhotoCacheEntry,
} from '../../utils/worldEventListPhoto';
import {
  formatWorldEventDateRange,
  getWorldEventPlaceMeta,
  getWorldEventRecurrenceNote,
  getWorldEventTitle,
  getWorldEventsForHubRegion,
} from '../../utils/worldEvents';
import { WORLD_EVENT_HUB_REGIONS } from './worldEventHubRegions';
import HorizontalDragScrollRow from '../../components/common/HorizontalDragScrollRow.jsx';
import WorldEventScrollTopButton, {
  scrollWorldEventMainToTop,
  useWorldEventScrollTop,
} from './WorldEventScrollTopButton';
import {
  GATEO_SITEMAP_ANCHOR,
  normalizeGateoSitemapHash,
} from '../Home/lib/homeSitemapMenuArrivals.js';
import { scheduleGateoSitemapArrival } from '../../shared/navigation/gateoSitemapMenuScroll.js';
import GateoOffHomeSitemapMenu from '../../shared/navigation/GateoOffHomeSitemapMenu.jsx';
import FestivalHubSwitch from '../../shared/navigation/FestivalHubSwitch.jsx';

function chipClass(active) {
  return `shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
    active
      ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
      : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50'
  }`;
}

/**
 * @param {{
 *   event: import('../../utils/worldEvents').WorldEvent,
 *   locale: string,
 *   t: import('i18next').TFunction,
 *   photo?: { url?: string, photographer?: string } | null,
 *   onPhotoError?: (eventId: string) => void,
 * }} props
 */
function WorldEventHubCard({ event, locale, t, photo = null, onPhotoError }) {
  const placeMeta = getWorldEventPlaceMeta(event.slug, locale);
  const title = getWorldEventTitle(event, locale);
  const dateLabel = formatWorldEventDateRange(event, locale);
  const recurrenceNote = getWorldEventRecurrenceNote(event, locale);
  const badgeKind = getWorldEventHubBadgeKind(event);
  const ended = badgeKind === 'ended';
  const showNextSeasonTbd = shouldShowWorldEventNextSeasonTbd(event);
  const { eventDetailHref } = tripWindowPresetsFromEvent(event);
  const photoUrl = String(photo?.url || '').trim();
  const photoTitle = photo?.photographer
    ? `Photo by ${photo.photographer} on Unsplash`
    : undefined;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition-colors ${
        ended
          ? 'opacity-75 saturate-[0.92] hover:border-stone-300 hover:bg-stone-50/80'
          : 'hover:border-amber-200 hover:bg-amber-50/30'
      }`}
    >
      <Link
        to={eventDetailHref}
        state={{ returnTo: '/world-events' }}
        className="block"
      >
        <div className="aspect-[16/10] overflow-hidden bg-amber-100 text-amber-800">
          {photoUrl ? (
            <img
              data-world-event-list-thumb=""
              src={photoUrl}
              alt={t('worldEventDetail.heroGallery.imageAlt', { title, index: 1 })}
              title={photoTitle}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
              onError={() => onPhotoError?.(event.id)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <CalendarDays size={28} aria-hidden />
            </div>
          )}
        </div>
        <div className="space-y-1 p-3.5">
          <div className="flex flex-wrap items-start gap-1.5">
            {badgeKind === 'ended' ? (
              <WorldEventEndedBadge label={t('worldEventsHub.badge.ended')} />
            ) : badgeKind ? (
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  badgeKind === 'upcoming'
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {t(`worldEventsHub.badge.${badgeKind}`)}
              </span>
            ) : null}
            <h2 className="min-w-0 flex-1 text-sm font-extrabold leading-snug text-stone-900 sm:text-[15px]">
              {title}
            </h2>
          </div>
          <p className="flex items-center gap-1 text-xs font-semibold text-stone-600">
            <MapPin size={12} className="shrink-0 text-amber-700" aria-hidden />
            <span className="truncate">
              {placeMeta.label}
              {placeMeta.country ? (
                <span className="font-normal text-stone-500"> · {placeMeta.country}</span>
              ) : null}
            </span>
          </p>
          {dateLabel ? (
            <p className="text-xs text-stone-500">{dateLabel}</p>
          ) : null}
          {recurrenceNote ? (
            <p className="text-[11px] text-stone-400">{recurrenceNote}</p>
          ) : null}
          {showNextSeasonTbd ? (
            <p className="text-[11px] font-semibold text-stone-500">
              {t('worldEventDetail.nextSeasonTbd')}
            </p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}

export default function WorldEventsHub() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const regionId = searchParams.get('region') || 'all';
  const validRegionIds = useMemo(
    () => new Set(['all', ...WORLD_EVENT_HUB_REGIONS.map((region) => region.id)]),
    [],
  );
  const activeRegion = validRegionIds.has(regionId) ? regionId : 'all';

  const events = useMemo(
    () => getWorldEventsForHubRegion(activeRegion),
    [activeRegion],
  );
  const allEvents = useMemo(() => getWorldEventsForHubRegion('all'), []);
  const [photoById, setPhotoById] = useState(() => {
    const photosById = { ...readWorldEventListPhotoCache() };
    for (const event of getWorldEventsForHubRegion('all')) {
      if (isUnsplashListPhoto(photosById[event.id])) continue;
      const ssot = pickWorldEventStaticListPhoto(event);
      if (ssot) photosById[event.id] = ssot;
    }
    return photosById;
  });

  useEffect(() => {
    let cancelled = false;
    fetchWorldEventListPhotos(allEvents, locale, {
      onPhotos: (next) => {
        if (!cancelled) setPhotoById(next);
      },
    }).then((next) => {
      if (!cancelled) setPhotoById(next);
    });
    return () => {
      cancelled = true;
    };
  }, [allEvents, locale]);

  const regionChips = useMemo(
    () => [
      { id: 'all', label: t('worldEventsHub.region.all') },
      ...WORLD_EVENT_HUB_REGIONS.map((region) => ({
        id: region.id,
        label: t(`worldEventsHub.region.${region.id}`),
      })),
    ],
    [t],
  );

  const headline =
    activeRegion === 'all'
      ? t('worldEventsHub.headlineAll', { count: events.length })
      : t('worldEventsHub.headlineRegion', {
          region: t(`worldEventsHub.region.${activeRegion}`),
          count: events.length,
        });
  const mainScrollRef = useRef(null);
  const showScrollTop = useWorldEventScrollTop(mainScrollRef);

  useLayoutEffect(() => {
    const hash = normalizeGateoSitemapHash(location.hash);
    if (hash !== GATEO_SITEMAP_ANCHOR.WORLD_EVENTS) return undefined;
    return scheduleGateoSitemapArrival({
      resolveScrollRoot: () => mainScrollRef.current,
      resolveElement: () => {
        const el = document.getElementById(GATEO_SITEMAP_ANCHOR.WORLD_EVENTS);
        return el instanceof HTMLElement ? el : null;
      },
    });
  }, [location.hash]);

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-stone-100 text-stone-900">
      <SEO
        title={t('worldEventsHub.seoTitle')}
        description={t('worldEventsHub.seoDescription')}
        url="/world-events"
      />

      <header className="relative z-30 shrink-0 border-b border-stone-200/80 bg-stone-100/95 pt-[max(0.5rem,env(safe-area-inset-top,0px))] backdrop-blur-md">
        <div className="mx-auto w-full max-w-3xl px-3 pb-2.5 md:px-5 lg:max-w-6xl lg:px-8">
          <div className="rounded-2xl border border-stone-200/90 bg-white px-3 py-2.5 shadow-sm md:px-4">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-amber-700">
                  World
                </p>
                <div className="flex min-w-0 items-center gap-1.5">
                  <h1 className="min-w-0 truncate text-base font-extrabold tracking-tight md:text-lg">
                    {t('worldEventsHub.title')}
                  </h1>
                  <GateoOffHomeSitemapMenu variant="light" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                >
                  <Home size={14} aria-hidden />
                  {t('korea.common.home')}
                </button>
              </div>
            </div>
            <FestivalHubSwitch current="worldEvents" />
          </div>
        </div>
      </header>

      <main ref={mainScrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-3 py-3 md:px-5 lg:max-w-6xl lg:px-8">
          <p className="px-1 text-sm text-stone-600">{t('worldEventsHub.intro')}</p>

          <div className="mt-3 space-y-2">
            <HorizontalDragScrollRow
              className="custom-scrollbar flex gap-2 overflow-x-auto pb-1"
              role="tablist"
              aria-label={t('worldEventsHub.regionChipsAria')}
            >
              {regionChips.map((chip) => {
                const active = chip.id === activeRegion;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={chipClass(active)}
                    onClick={() => {
                      if (chip.id === 'all') {
                        setSearchParams({});
                      } else {
                        setSearchParams({ region: chip.id });
                      }
                    }}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </HorizontalDragScrollRow>

            <p className="px-1 text-[11px] font-bold tracking-wide text-stone-500">
              {headline}
            </p>
          </div>

          <div
            id={GATEO_SITEMAP_ANCHOR.WORLD_EVENTS}
            className="page-scroll-end-pad mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {events.length === 0 ? (
              <p className="col-span-full px-1 py-6 text-sm text-stone-500">
                {t('worldEventsHub.empty')}
              </p>
            ) : (
              events.map((event, index) => {
                const badgeKind = getWorldEventHubBadgeKind(event);
                const prevBadgeKind =
                  index > 0 ? getWorldEventHubBadgeKind(events[index - 1]) : null;
                const showEndedSectionHeading =
                  badgeKind === 'ended' && prevBadgeKind !== 'ended';

                return (
                  <Fragment key={event.id}>
                    {showEndedSectionHeading ? (
                      <div
                        className="col-span-full mt-2 border-t border-stone-200/90 pt-3"
                        data-world-events-ended-section=""
                      >
                        <h2 className="px-1 text-sm font-extrabold tracking-tight text-stone-800">
                          {t('worldEventsHub.sectionEnded')}
                        </h2>
                      </div>
                    ) : null}
                    <WorldEventHubCard
                      event={event}
                      locale={locale}
                      t={t}
                      photo={photoById[event.id]}
                      onPhotoError={(eventId) => {
                        removeWorldEventListPhotoCacheEntry(eventId);
                        setPhotoById((current) => {
                          const failed = current[eventId];
                          const failedEvent = allEvents.find((item) => item.id === eventId);
                          if (!failed || !failedEvent) {
                            if (!current[eventId]) return current;
                            const next = { ...current };
                            delete next[eventId];
                            return next;
                          }
                          if (isUnsplashListPhoto(failed)) {
                            const ssot = pickWorldEventStaticListPhoto(failedEvent);
                            if (ssot?.url) {
                              return { ...current, [eventId]: ssot };
                            }
                          }
                          const next = { ...current };
                          delete next[eventId];
                          return next;
                        });
                      }}
                    />
                  </Fragment>
                );
              })
            )}
          </div>
        </div>
      </main>
      <WorldEventScrollTopButton
        visible={showScrollTop}
        onClick={() => scrollWorldEventMainToTop(mainScrollRef)}
      />
    </div>
  );
}
