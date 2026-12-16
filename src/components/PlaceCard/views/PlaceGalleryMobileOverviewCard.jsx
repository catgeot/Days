import React, { useLayoutEffect, useRef, useState } from 'react';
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
import PlaceOverviewMenuSlot from '../common/PlaceOverviewMenuSlot.jsx';
import { isGateoFloatingToolbarEnabled } from '../../../shared/gateoFeatureFlags.js';

function PlaceGalleryOverviewHydrationSkeleton() {
  return (
    <div
      data-testid="place-gallery-overview-skeleton"
      data-place-gallery-overview-skeleton=""
      aria-busy="true"
      aria-label="개요 불러오는 중"
      className="space-y-3 py-0.5"
    >
      {[100, 92, 84, 68].map((widthPct, index) => (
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
  const menuSlotOn = isGateoFloatingToolbarEnabled();
  const bodySlotRef = useRef(null);
  const pendingBodyHeightRef = useRef(0);
  const [bodySlotHoldPx, setBodySlotHoldPx] = useState(0);

  useLayoutEffect(() => {
    const el = bodySlotRef.current;
    if (!el) return undefined;
    const showingPending = overviewHydrationPending && !fixedOverview;
    if (showingPending) {
      const height = Math.ceil(el.getBoundingClientRect().height);
      if (height > 0) pendingBodyHeightRef.current = Math.max(pendingBodyHeightRef.current, height);
      return undefined;
    }
    if (fixedOverview && pendingBodyHeightRef.current > 0) {
      const natural = Math.ceil(el.getBoundingClientRect().height);
      const hold = Math.max(pendingBodyHeightRef.current, natural);
      pendingBodyHeightRef.current = 0;
      setBodySlotHoldPx(hold);
      return undefined;
    }
    if (!overviewHydrationPending && !fixedOverview) {
      pendingBodyHeightRef.current = 0;
      setBodySlotHoldPx(0);
    }
    return undefined;
  }, [overviewHydrationPending, fixedOverview]);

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
          {(overviewHydrationPending && !fixedOverview) || fixedOverview ? (
            <div
              ref={bodySlotRef}
              style={bodySlotHoldPx > 0 ? { minHeight: `${bodySlotHoldPx}px` } : undefined}
              data-place-gallery-overview-body-slot=""
            >
              {overviewHydrationPending && !fixedOverview ? (
                <PlaceGalleryOverviewHydrationSkeleton />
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