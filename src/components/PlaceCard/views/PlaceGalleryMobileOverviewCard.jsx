import React from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import PlaceOverviewProse from '../common/PlaceOverviewProse';
import PlaceGalleryOverviewSkeleton from '../common/PlaceGalleryOverviewSkeleton.jsx';
import {
  domesticPendingSkeletonMinPx,
  guessOverviewContentWidth,
} from '../common/overviewSkeletonReserve.js';
import PlaceMonthlyReasonBox from '../common/PlaceMonthlyReasonBox';
import {
  hasGalleryOverviewBody,
  resolveGalleryOverviewLocaleNotices,
} from '../common/galleryOverviewLocaleNotices.js';
import PlaceGalleryLocaleNoticeChips from './PlaceGalleryLocaleNoticeChips';
import { placeGalleryMobileToolbarInsetClass } from '../common/placeGalleryRowChrome.js';
import PlaceOverviewMenuSlot from '../common/PlaceOverviewMenuSlot.jsx';
import { isGateoFloatingToolbarEnabled } from '../../../shared/gateoFeatureFlags.js';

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
  overviewReserveText = '',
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
  const menuSlotOn = isGateoFloatingToolbarEnabled();
  const showingPending = overviewHydrationPending && !fixedOverview;
  const measuring = showingPending && Boolean(String(overviewReserveText || '').trim());
  const pendingMinPx = showingPending
    ? domesticPendingSkeletonMinPx(
      location,
      guessOverviewContentWidth(typeof window !== 'undefined' ? window.innerWidth : 390),
    )
    : 0;

  return (
    <div
      data-place-overview-prose-block=""
      data-overview-toolbar-inset={menuSlotOn ? '1' : '0'}
      className={`rounded-2xl border border-white/10 bg-black/35 backdrop-blur-md shadow-inner ${
        noticeOnly ? 'px-4 py-3' : 'px-4 py-4'
      } ${toolbarInsetClass}`}
      data-place-gallery-overview-pending={overviewHydrationPending && !fixedOverview ? '1' : '0'}
    >
      <div className="flex items-start gap-3">
        <div className={`min-w-0 flex-1 ${noticeOnly ? 'space-y-3' : 'space-y-3.5'}`}>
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
          {showingPending || fixedOverview ? (
            <div
              data-place-gallery-overview-body-slot=""
              data-overview-measuring={measuring ? '1' : '0'}
              className={measuring ? 'relative' : undefined}
            >
              {measuring ? (
                <>
                  <div className="invisible" aria-hidden data-overview-measure="">
                    <PlaceOverviewProse text={overviewReserveText} variant="mobile" />
                  </div>
                  <div className="absolute inset-0 overflow-hidden">
                    <PlaceGalleryOverviewSkeleton />
                  </div>
                </>
              ) : showingPending ? (
                <PlaceGalleryOverviewSkeleton minPx={pendingMinPx} />
              ) : null}
              {fixedOverview ? (
                <PlaceOverviewProse text={fixedOverview} variant="mobile" />
              ) : null}
            </div>
          ) : null}
        </div>
        {menuSlotOn ? <PlaceOverviewMenuSlot /> : null}
      </div>
    </div>
  );
}