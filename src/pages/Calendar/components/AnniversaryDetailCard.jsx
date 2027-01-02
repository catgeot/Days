import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import {
  anniversaryDisplayTitle,
  anniversaryLocationLine,
  anniversaryPlaceLinkLabel,
} from '../lib/historyAnniversaries.js';
import { captureCalendarHubScroll } from '../lib/calendarHubReturn.js';
import { setPlaceReturnTo } from '../../Home/lib/placeReturnTo.js';
import { rememberLogbookDetailReturn } from '../../../shared/navigation/logbookDetailBack.js';

/**
 * @param {{
 *   item: import('../lib/historyAnniversaries.js').HistoryAnniversary | null,
 *   locale: string,
 *   labels: {
 *     historical: string,
 *     meaning: string,
 *     korea: string,
 *     blog: string,
 *     close: string,
 *     detailsKoreanOnly: string,
 *     viewInKorean: string,
 *   },
 *   blogSlug?: string | null,
 *   calendarReturnTo?: string | null,
 *   onClose: () => void,
 *   defaultExpandHistorical?: boolean,
 * }} props
 */
export default function AnniversaryDetailCard({
  item,
  locale,
  labels,
  blogSlug,
  calendarReturnTo = null,
  onClose,
  defaultExpandHistorical = false,
}) {
  const [searchParams] = useSearchParams();
  const [open, setOpen] = useState({
    historical: defaultExpandHistorical,
    meaning: false,
    korea: false,
  });

  if (!item) return null;

  const koreanViewHref = (() => {
    const next = new URLSearchParams(searchParams);
    next.delete('lang');
    const qs = next.toString();
    return qs ? `/calendar?${qs}` : '/calendar';
  })();

  const title = anniversaryDisplayTitle(item, locale);
  const location = anniversaryLocationLine(item, locale);
  const placeHref = `/place/${encodeURIComponent(item.placeSlug)}`;
  const dateLabel =
    locale === 'en'
      ? new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })
      : item.date.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1년 $2월 $3일');

  const sections =
    locale === 'en'
      ? item.summaryEn
        ? [
            {
              id: 'historical',
              title: labels.historical,
              body: item.summaryEn,
              testId: 'anniversary-section-historical',
            },
          ]
        : []
      : [
          {
            id: 'historical',
            title: labels.historical,
            body: item.historicalBackground,
            testId: 'anniversary-section-historical',
          },
          {
            id: 'meaning',
            title: labels.meaning,
            body: item.todaysMeaning,
            testId: 'anniversary-section-meaning',
          },
          ...(item.koreaReflection
            ? [
                {
                  id: 'korea',
                  title: labels.korea,
                  body: item.koreaReflection,
                  testId: 'anniversary-section-korea',
                },
              ]
            : []),
        ];

  return (
    <section
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
      data-testid="anniversary-detail-card"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-stone-500">{dateLabel}</p>
          <h2 className="mt-0.5 text-base font-extrabold text-stone-900">{title}</h2>
          {location ? <p className="mt-1 text-sm text-stone-600">{location}</p> : null}
          <Link
            to={placeHref}
            state={calendarReturnTo ? { returnTo: calendarReturnTo } : undefined}
            className="mt-2 inline-flex min-h-[44px] items-center text-sm font-bold text-amber-800 underline-offset-2 hover:underline"
            data-testid="anniversary-place-link"
            onClick={() => {
              if (!calendarReturnTo) return;
              captureCalendarHubScroll();
              setPlaceReturnTo(calendarReturnTo);
            }}
          >
            {anniversaryPlaceLinkLabel(item, locale)}
          </Link>
          {item.note ? (
            <p className="mt-2 text-xs leading-relaxed text-stone-500">{item.note}</p>
          ) : null}
        </div>
        <button
          type="button"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-stone-200 text-stone-600 hover:bg-stone-50"
          onClick={onClose}
          aria-label={labels.close}
        >
          <X size={18} aria-hidden />
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {locale === 'en' && !item.summaryEn ? (
          <p
            className="text-sm leading-relaxed text-stone-700"
            data-testid="anniversary-en-korean-only-notice"
          >
            {labels.detailsKoreanOnly}{' '}
            <Link
              to={koreanViewHref}
              className="font-bold text-amber-800 underline-offset-2 hover:underline"
              data-testid="anniversary-view-korean-link"
            >
              {labels.viewInKorean}
            </Link>
          </p>
        ) : null}
        {sections.map((section) => {
          const expanded = open[section.id];
          return (
            <div key={section.id} className="border-t border-stone-100 pt-2">
              <button
                type="button"
                className="flex min-h-[44px] w-full touch-manipulation items-center justify-between gap-2 text-left text-sm font-bold text-stone-800"
                aria-expanded={expanded}
                data-testid={section.testId}
                onClick={() =>
                  setOpen((prev) => ({ ...prev, [section.id]: !prev[section.id] }))
                }
              >
                {section.title}
                <span className="text-stone-400">{expanded ? '−' : '+'}</span>
              </button>
              {expanded ? (
                <p
                  className="pb-2 text-sm leading-relaxed text-stone-700 whitespace-pre-wrap"
                  data-testid={`${section.testId}-body`}
                >
                  {section.body}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {blogSlug ? (
        <Link
          to={`/blog/e/${encodeURIComponent(blogSlug)}`}
          className="mt-3 inline-flex min-h-[44px] items-center rounded-full border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 hover:bg-amber-100"
          data-testid="anniversary-blog-link"
          onClick={() => {
            if (!calendarReturnTo) return;
            captureCalendarHubScroll();
            rememberLogbookDetailReturn(`/blog/e/${encodeURIComponent(blogSlug)}`);
          }}
        >
          {labels.blog}
        </Link>
      ) : null}
    </section>
  );
}