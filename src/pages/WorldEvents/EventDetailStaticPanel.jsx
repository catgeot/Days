import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, MapPin, Sparkles } from 'lucide-react';
import { getMrtAccommodationSearchUrl } from '../../utils/affiliate';
import {
  formatWorldEventDateRange,
  getWorldEventBookingHints,
  getWorldEventDetailOverview,
  getWorldEventHighlights,
  getWorldEventPlaceMeta,
  getWorldEventRecurrenceNote,
  getWorldEventStayAreas,
  getWorldEventTitle,
} from '../../utils/worldEvents';
import {
  getHighlightContextLinks,
  getResolvedHighlightContextLink,
  getWorldEventGlossaryTerms,
  hasWorldEventD5bBodyUx,
} from '../../utils/worldEventGlossary';
import EventRichText from './EventRichText';
import { resolveWorldEventDetailSections } from '../../utils/worldEventDetailCopy';
import EventStayAreaDoHere from './EventStayAreaDoHere';
import { getWorldEventHubBadgeKind } from '../../shared/worldEventTimeline.js';
import { shouldShowWorldEventNextSeasonTbd } from '../../shared/worldEventEndedUx.js';
import WorldEventEndedBadge from './WorldEventEndedBadge.jsx';

/**
 * @param {{
 *   event: import('../../utils/worldEvents').WorldEvent,
 *   locale: string,
 *   checkIn?: string,
 *   checkOut?: string,
 *   location?: Record<string, unknown>,
 *   onGlossaryTermClick?: (termId: string) => void,
 *   hideHeaderSummary?: boolean,
 *   hideStayAreas?: boolean,
 *   hideStayAreaListingInHints?: boolean,
 * }} props
 */
export default function EventDetailStaticPanel({
  event,
  locale,
  checkIn,
  checkOut,
  location = {},
  onGlossaryTermClick,
  hideHeaderSummary = false,
  hideStayAreas = false,
  hideStayAreaListingInHints = false,
}) {
  const { t } = useTranslation();
  const title = getWorldEventTitle(event, locale);
  const dateLabel = formatWorldEventDateRange(event, locale);
  const placeMeta = getWorldEventPlaceMeta(event.slug, locale);
  const highlights = getWorldEventHighlights(event, locale);
  const recurrenceNote = getWorldEventRecurrenceNote(event, locale);
  const copy = resolveWorldEventDetailSections(event, locale, {
    showRecommendedNights: true,
    showTypeIntro: true,
    showBookingHints: true,
    hideStayAreaListing: hideStayAreaListingInHints,
  });
  const detailOverview = copy.detailOverview || getWorldEventDetailOverview(event, locale);
  const bookingHints = copy.bookingHints || getWorldEventBookingHints(event, locale);
  const stayAreas = getWorldEventStayAreas(event, locale);
  const typeKey = String(event.type || 'festival');
  const typeLabel = t(`worldEventDetail.type.${typeKey}`, { defaultValue: typeKey });
  const typeIntro = t(`worldEventDetail.typeIntro.${typeKey}`, { defaultValue: '' });
  const glossaryTerms = useMemo(
    () => getWorldEventGlossaryTerms(event, locale),
    [event, locale],
  );
  const useGlossary = hasWorldEventD5bBodyUx(event) && glossaryTerms.length > 0;
  const linkedTermIdsRef = useRef(new Set());
  useEffect(() => {
    linkedTermIdsRef.current = new Set();
  }, [event.id, locale]);
  const hasTier05 =
    Boolean(detailOverview) ||
    highlights.length > 0 ||
    stayAreas.length > 0 ||
    event.recommendedNights != null;
  const ended = getWorldEventHubBadgeKind(event) === 'ended';
  const showNextSeasonTbd = shouldShowWorldEventNextSeasonTbd(event);

  return (
    <div className="space-y-4">
      {!hideHeaderSummary ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {ended ? (
              <WorldEventEndedBadge
                label={t('worldEventDetail.endedBadge')}
                className="text-[11px]"
              />
            ) : null}
            <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              {typeLabel}
            </span>
            {recurrenceNote ? (
              <span className="text-[11px] font-semibold text-stone-500">{recurrenceNote}</span>
            ) : null}
          </div>

          <h1 className="mt-2 text-xl font-extrabold leading-snug text-stone-900 sm:text-2xl">
            {title}
          </h1>

          {dateLabel ? (
            <p
              className={`mt-1 text-sm font-semibold ${ended ? 'text-stone-600' : 'text-stone-700'}`}
            >
              {dateLabel}
            </p>
          ) : null}
          {showNextSeasonTbd ? (
            <p className="mt-1 text-xs font-semibold text-stone-500">
              {t('worldEventDetail.nextSeasonTbd')}
            </p>
          ) : null}

          {event.venue?.name ? (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-stone-600">
              <MapPin size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
              <span>{event.venue.name}</span>
            </p>
          ) : null}

          <p className="mt-2 flex items-center gap-1.5 text-sm text-stone-600">
            <MapPin size={14} className="shrink-0 text-stone-400" aria-hidden />
            <span>
              {placeMeta.label}
              {placeMeta.country ? (
                <span className="text-stone-500"> · {placeMeta.country}</span>
              ) : null}
            </span>
          </p>
        </section>
      ) : null}

      {detailOverview ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-extrabold text-stone-900">{t('worldEventDetail.overview')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            {useGlossary && onGlossaryTermClick ? (
              <EventRichText
                text={detailOverview}
                terms={glossaryTerms}
                onTermClick={onGlossaryTermClick}
                linkedTermIds={linkedTermIdsRef.current}
              />
            ) : (
              detailOverview
            )}
          </p>
        </section>
      ) : null}

      {highlights.length > 0 ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-stone-900">
            <Sparkles size={15} className="text-amber-700" aria-hidden />
            {t('worldEventDetail.highlights')}
          </h2>
          <ul className="mt-2 list-disc space-y-3 pl-5 text-sm text-stone-700">
            {highlights.map((item, index) => {
              const contextLinks = getHighlightContextLinks(event, index)
                .map((link) => getResolvedHighlightContextLink(link, location, locale))
                .filter(Boolean);

              return (
                <li key={`${item}-${index}`}>
                  <div>
                    {useGlossary && onGlossaryTermClick ? (
                      <EventRichText
                        text={item}
                        terms={glossaryTerms}
                        onTermClick={onGlossaryTermClick}
                        linkedTermIds={linkedTermIdsRef.current}
                      />
                    ) : (
                      item
                    )}
                  </div>
                  {contextLinks.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2 pl-0 not-prose">
                      {contextLinks.map((link) => (
                        <a
                          key={link.id}
                          href={link.href}
                          target="_blank"
                          rel={link.sponsored ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 shadow-sm hover:border-amber-400 hover:bg-amber-100"
                        >
                          {link.label}
                          <ExternalLink size={11} className="shrink-0 text-amber-700" aria-hidden />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {copy.showRecommendedNights ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-extrabold text-stone-900">
            {t('worldEventDetail.recommendedNightsTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            {t('worldEventDetail.recommendedNightsBody', { nights: event.recommendedNights })}
          </p>
        </section>
      ) : null}

      {copy.showTypeIntro && typeIntro ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-extrabold text-stone-900">{t('worldEventDetail.typeGuide')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{typeIntro}</p>
        </section>
      ) : null}

      {copy.showBookingHints ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-extrabold text-stone-900">{t('worldEventDetail.bookingHints')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            {useGlossary && onGlossaryTermClick ? (
              <EventRichText
                text={bookingHints}
                terms={glossaryTerms}
                onTermClick={onGlossaryTermClick}
                linkedTermIds={linkedTermIdsRef.current}
              />
            ) : (
              bookingHints
            )}
          </p>
        </section>
      ) : null}

      {!hideStayAreas && stayAreas.length > 0 ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-extrabold text-stone-900">{t('worldEventDetail.stayAreas')}</h2>
          <div className="mt-2 space-y-2">
            {stayAreas.map((area) => {
              const keyword = area.mrtKeyword || area.name;
              const stayHref =
                keyword && checkIn && checkOut
                  ? getMrtAccommodationSearchUrl(keyword, {
                      isDomestic: false,
                      checkIn,
                      checkOut,
                    })
                  : '';

              return (
                <article
                  key={`${area.name}-${area.mrtKeyword || ''}`}
                  className="rounded-xl border border-stone-100 bg-stone-50 px-3 py-2.5"
                >
                  <p className="text-sm font-bold text-stone-900">{area.name}</p>
                  {area.note ? (
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">{area.note}</p>
                  ) : null}
                  <EventStayAreaDoHere
                    title={t('worldEventDetail.stayStrip.doHereTitle')}
                    lines={area.doHere}
                  />
                  {stayHref ? (
                    <a
                      href={stayHref}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="mt-2 inline-flex text-xs font-bold text-amber-800 hover:text-amber-900"
                    >
                      {t('place.worldEvents.stayCta', { keyword: area.name })}
                    </a>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {!hasTier05 && !bookingHints && !typeIntro ? (
        <section className="rounded-2xl border border-dashed border-stone-200 bg-white/70 p-4 text-sm text-stone-500">
          {t('worldEventDetail.staticFallback')}
        </section>
      ) : null}
    </div>
  );
}
