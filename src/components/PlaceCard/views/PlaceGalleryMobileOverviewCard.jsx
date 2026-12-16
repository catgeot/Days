import React from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import PlaceOverviewProse from '../common/PlaceOverviewProse';
import PlaceMonthlyReasonBox from '../common/PlaceMonthlyReasonBox';
import {
  hasGalleryOverviewBody,
  resolveGalleryOverviewLocaleNotices,
} from '../common/galleryOverviewLocaleNotices.js';
import PlaceGalleryLocaleNoticeChips from './PlaceGalleryLocaleNoticeChips';
import { placeGalleryMobileToolbarInsetClass } from '../common/placeGalleryRowChrome.js';

function PlaceGalleryOverviewHydrationSkeleton() {
  return (
    <div
      data-testid="place-gallery-overview-skeleton"
      data-place-gallery-overview-skeleton=""
      aria-busy="true"
      aria-label="개요 불러오는 중"
      className="space-y-3.5 py-1 min-h-[8.75rem]"
    >
      {[100, 96, 88, 92, 74, 58].map((widthPct, index) => (
        <div
          key={`sk-${widthPct}-${index}`}
          className="h-4 rounded-md bg-white/10 animate-pulse"
          style={{ width: `${widthPct}%` }}
        />
      ))}
    </div>
  );
}

/**
 * Gallery scroll overview (@media below lg). Desktop uses GalleryInfoOverviewScrollContent.
 */
export default function PlaceGalleryMobileOverviewCard({
  location,
  locale,
  overviewQuery,
  curationOverview,
  fixedOverview,
  showDescriptionInKoreanLabel = false,
  overviewHydrationPending = false,
}) {
  const { t } = useTranslation();
  const notices = resolveGalleryOverviewLocaleNotices({
    locale,
    location,
    showDescriptionInKoreanLabel,
    curationOverview,
    fixedOverview,
  });
  const hasOverviewBody = hasGalleryOverviewBody({
    overviewQuery,
    curationOverview,
    fixedOverview,
  });
  const noticeOnly = notices.showAnyLocaleNotice && !hasOverviewBody;
  const toolbarInsetClass = placeGalleryMobileToolbarInsetClass();
  const toolbarInset = Boolean(toolbarInsetClass);
  return (
    <div
      data-overview-toolbar-inset={toolbarInset ? '1' : '0'}
      className={`rounded-2xl border border-white/10 bg-black/35 backdrop-blur-md shadow-inner space-y-3.5 ${
        noticeOnly ? 'px-4 py-3' : 'px-4 py-4'
      } ${overviewHydrationPending && !fixedOverview ? 'min-h-[11.5rem]' : ''} ${toolbarInsetClass}`}
      data-place-gallery-overview-pending={overviewHydrationPending && !fixedOverview ? '1' : '0'}
    >
      <PlaceMonthlyReasonBox location={location} />
      <PlaceGalleryLocaleNoticeChips
        showDescriptionInKoreanLabel={notices.showDescriptionInKoreanLabel}
        showKoreanGuideNotice={notices.showKoreanGuideNotice}
      />
      {(overviewQuery || curationOverview) && (
        <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-3">
          {overviewQuery && (
            <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-violet-200/95 tracking-wide">
              <Sparkles size={12} className="shrink-0 text-violet-300" aria-hidden />
              <span className="min-w-0 line-clamp-2 break-keep">
                {t('place.overview.fromQuery', { query: overviewQuery })}
              </span>
            </p>
          )}
          {curationOverview && <PlaceOverviewProse text={curationOverview} variant="curation" />}
        </div>
      )}
      {(overviewHydrationPending && !fixedOverview) || fixedOverview ? (
        <div className="min-h-[11.5rem]" data-place-gallery-overview-body-slot="">
          {overviewHydrationPending && !fixedOverview ? (
            <PlaceGalleryOverviewHydrationSkeleton />
          ) : null}
          {fixedOverview ? (
            <PlaceOverviewProse text={fixedOverview} variant="mobile" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}