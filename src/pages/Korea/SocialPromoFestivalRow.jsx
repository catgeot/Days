import React from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import { localizedSocialPromoRegionPlaceLabel } from '../../i18n/koreaRegionLabels.js';
import { festivalListDisplayTitleLines } from './festivalDisplayTitle.js';
import { formatFestivalDetailDateRange } from './festivalDateFilter.js';
import { FESTIVAL_HUB_GRID_CLASS } from './festivalHubGridLayout.js';
import FestivalGridPhotoCard from './components/FestivalGridPhotoCard.jsx';

export function SocialPromoNearLine({ card, onSelect }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const item = card?.item;
  if (!item?.contentId) return null;
  const title = String(item.title || '').trim();
  const range = formatFestivalDetailDateRange(
    item.eventStartDate,
    item.eventEndDate,
    undefined,
    locale,
  );
  const city = localizedSocialPromoRegionPlaceLabel(locale, item);
  return (
    <button
      type="button"
      data-social-promo-near-line=""
      data-festival-id={String(item.contentId)}
      onClick={() => onSelect?.(item)}
      className="mb-2 flex h-9 w-full min-w-0 items-center gap-1 rounded-xl border border-dashed border-amber-400 bg-amber-50/70 px-2.5 text-left text-[12px] leading-none text-stone-800"
    >
      <span className="min-w-0 flex-1 truncate">
        <span className="font-bold text-amber-950">{t('korea.festival.socialPromoNearLead')}</span>
        <span className="text-stone-400"> · </span>
        <span className="font-bold text-amber-950">{title}</span>
        {range ? <span className="text-stone-700">{` ${range}`}</span> : null}
        {city ? <span className="text-stone-600">{` (${city})`}</span> : null}
      </span>
      <span className="shrink-0 text-stone-400" aria-hidden="true">›</span>
    </button>
  );
}

export default function SocialPromoFestivalRow({
  cards,
  loading = false,
  onSelect,
  onDismiss,
}) {
  const { t } = useTranslation();
  if (!cards?.length) return null;

  const scrollable = cards.length > 2;
  const listClass = scrollable
    ? 'flex w-full gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
    : FESTIVAL_HUB_GRID_CLASS;

  return (
    <section
      className="relative mb-3 w-full max-w-full rounded-xl border border-amber-200/70 bg-gradient-to-br from-amber-50/50 to-white px-2 pb-2 pt-1.5"
      data-social-promo-festival-row=""
      data-social-promo-loading={loading ? 'true' : 'false'}
      aria-label={t('korea.festival.socialPromoTitle')}
      aria-busy={loading || undefined}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-[12px] font-bold tracking-wide text-amber-950 break-keep">
          {t('korea.festival.socialPromoTitle')}
        </h3>
        {onDismiss ? (
          <button
            type="button"
            data-social-promo-dismiss=""
            className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-600 transition-colors hover:bg-amber-100/80 hover:text-stone-900"
            aria-label={t('korea.festival.socialPromoClose')}
            onClick={onDismiss}
          >
            <X size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className={listClass} data-social-promo-scroll="">
        {cards.map(({ item, entry }, slotIndex) =>
          loading || !item ? (
            <SocialPromoCardSkeleton
              key={String(entry?.contentId || `slot-${slotIndex}`)}
              scrollable={scrollable}
            />
          ) : (
            <SocialPromoCard
              key={String(item.contentId)}
              item={item}
              slotIndex={slotIndex}
              scrollable={scrollable}
              onSelect={onSelect}
            />
          ),
        )}
      </div>
    </section>
  );
}

function SocialPromoCardSkeleton({ scrollable }) {
  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-stone-200 bg-white ${
        scrollable ? 'w-[calc((100%-0.375rem)/2)] shrink-0' : ''
      }`}
      data-social-promo-card-skeleton=""
      aria-hidden="true"
    >
      <div className="aspect-[4/5] w-full animate-pulse bg-stone-200" />
      <div className="space-y-1.5 px-2 pb-2 pt-1.5">
        <div className="h-3.5 w-full animate-pulse rounded bg-stone-200" />
        <div className="h-2.5 w-20 animate-pulse rounded bg-amber-100" />
      </div>
    </div>
  );
}

function SocialPromoCard({ item, onSelect, slotIndex, scrollable }) {
  return (
    <div
      data-social-promo-card=""
      data-festival-id={String(item?.contentId || '')}
      className={`min-w-0 ${scrollable ? 'w-[calc((100%-0.375rem)/2)] shrink-0' : ''}`}
    >
      <FestivalGridPhotoCard
        item={item}
        onSelect={onSelect}
        priorityThumb
        inColumn
        slotIndex={slotIndex}
        areaCode="all"
        cityName="all"
      />
    </div>
  );
}