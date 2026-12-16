import React from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import GalleryAttributionLink from '../common/GalleryAttributionLink';
import PlaceOverviewProse from '../common/PlaceOverviewProse';
import PlaceScenicGateway from '../common/PlaceScenicGateway';
import PlaceRestaurantMapOutbound from '../common/PlaceRestaurantMapOutbound';
import PlaceDirectionsLink from '../common/PlaceDirectionsLink.jsx';
import { directionsInputFromLocation } from '../../../utils/placeDirectionsUrl.js';
import { isExploreRestaurantItem } from '../../../shared/search/tourRestaurantDetect.js';
import PlaceCrossLinksSection from '../common/PlaceCrossLinksSection';
import PlaceGalleryFactsAndStories from '../common/PlaceGalleryFactsAndStories';
import { VisitStoriesProvider } from '../hooks/VisitStoriesContext.jsx';
import PlaceGalleryLocaleNoticeChips from './PlaceGalleryLocaleNoticeChips';
import PlaceMonthlyReasonBox from '../common/PlaceMonthlyReasonBox';
import PlaceOverviewMenuSlot from '../common/PlaceOverviewMenuSlot.jsx';
import PlaceGalleryOverviewSkeleton from '../common/PlaceGalleryOverviewSkeleton.jsx';
import {
  domesticPendingSkeletonMinPx,
  guessOverviewContentWidth,
} from '../common/overviewSkeletonReserve.js';
import { isGateoFloatingToolbarEnabled } from '../../../shared/gateoFeatureFlags.js';
import { usePlaceDesktopLeftInfoLayout } from '../common/usePlaceDesktopLeftInfoLayout';

export default function GalleryInfoOverviewScrollContent({
  selectedPlace,
  isPhotoMode,
  description,
  photoAttribution,
  selectedImg,
  showKoreanGuideNotice,
  showDescriptionInKoreanLabel = false,
  overviewQuery,
  curationOverview,
  fixedOverview,
  overviewKeywords,
  includeLeftLocalInfo,
  hideOverviewRails = false,
  onOpenPlanner,
  overviewHydrationPending = false,
  overviewReserveText = '',
}) {
  const { t } = useTranslation();
  const { isLg } = usePlaceDesktopLeftInfoLayout();

  if (isPhotoMode) {
    return (
      <div className="animate-fade-in space-y-4">
        <p className="text-[16px] text-gray-200 leading-relaxed font-normal opacity-90 tracking-tight">
          {description}
        </p>
        {photoAttribution && (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-[13px] leading-relaxed text-gray-300" data-gallery-wikimedia-credit={photoAttribution.licenseHref ? '' : undefined}>
              {photoAttribution.licenseHref ? (
                <>
                  {t('place.gallery.photoCreditBy')}{' '}
                  <span className="font-semibold text-gray-100">{photoAttribution.authorName}</span>
                  {' · '}
                  <GalleryAttributionLink
                    href={photoAttribution.licenseHref}
                    location={selectedPlace}
                    image={selectedImg}
                    context="gallery"
                    className="font-semibold text-blue-200/95 underline decoration-blue-300/40 underline-offset-2 transition-colors hover:text-blue-100 hover:decoration-blue-200/70"
                  >
                    {photoAttribution.licenseName}
                  </GalleryAttributionLink>
                  {' · '}
                  <GalleryAttributionLink
                    href={photoAttribution.filePageHref || photoAttribution.href}
                    location={selectedPlace}
                    image={selectedImg}
                    context="gallery"
                    title={t('place.gallery.photoCreditFilePageTitle')}
                    className="font-semibold text-blue-200/95 underline decoration-blue-300/40 underline-offset-2 transition-colors hover:text-blue-100 hover:decoration-blue-200/70"
                  >
                    {t('place.gallery.photoCreditFilePage')}
                  </GalleryAttributionLink>
                </>
              ) : (
                <>
                  Photo by{' '}
                  <GalleryAttributionLink
                    href={photoAttribution.photographerHref || photoAttribution.href}
                    location={selectedPlace}
                    image={selectedImg}
                    context="gallery"
                    className="font-semibold text-blue-200/95 underline decoration-blue-300/40 underline-offset-2 transition-colors hover:text-blue-100 hover:decoration-blue-200/70"
                    title={photoAttribution.title}
                  >
                    {photoAttribution.authorName}
                  </GalleryAttributionLink>
                  {' on '}
                  <GalleryAttributionLink
                    href={photoAttribution.providerHref}
                    location={selectedPlace}
                    image={selectedImg}
                    context="gallery"
                    className="font-semibold text-blue-200/95 underline decoration-blue-300/40 underline-offset-2 transition-colors hover:text-blue-100 hover:decoration-blue-200/70"
                  >
                    {photoAttribution.providerName}
                  </GalleryAttributionLink>
                </>
              )}
            </p>
          </div>
        )}
      </div>
    );
  }

  const restaurantPin = isExploreRestaurantItem(selectedPlace);

  const menuSlotOn = isGateoFloatingToolbarEnabled();
  const showingPending = overviewHydrationPending && !fixedOverview;
  const measuring = showingPending && Boolean(String(overviewReserveText || '').trim());
  const pendingMinPx = showingPending
    ? domesticPendingSkeletonMinPx(
      selectedPlace,
      guessOverviewContentWidth(typeof window !== 'undefined' ? window.innerWidth : 1280),
    )
    : 0;

  return (
    <div className="animate-fade-in space-y-5">
      {restaurantPin ? <PlaceRestaurantMapOutbound location={selectedPlace} /> : null}
      <div
        data-place-overview-prose-block=""
        className="rounded-2xl border border-white/10 bg-black/35 px-4 py-4 shadow-inner"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-4">
            <PlaceMonthlyReasonBox location={selectedPlace} />
            <PlaceGalleryLocaleNoticeChips
              showDescriptionInKoreanLabel={showDescriptionInKoreanLabel}
              showKoreanGuideNotice={showKoreanGuideNotice}
            />
            {(overviewQuery || curationOverview) && (
              <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3.5 py-3.5">
                {overviewQuery && (
                  <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-violet-200/90 tracking-wide">
                    <Sparkles size={12} className="shrink-0 text-violet-300" aria-hidden />
                    <span className="min-w-0 line-clamp-2 break-keep">
                      {t('place.overview.fromQuery', { query: overviewQuery })}
                    </span>
                  </p>
                )}
                {curationOverview && (
                  <PlaceOverviewProse text={curationOverview} variant="curation" />
                )}
              </div>
            )}
            {measuring ? (
              <div className="relative" data-overview-measuring="1">
                <div className="invisible" aria-hidden data-overview-measure="">
                  <PlaceOverviewProse text={overviewReserveText} variant="body" />
                </div>
                <div className="absolute inset-0 overflow-hidden">
                  <PlaceGalleryOverviewSkeleton />
                </div>
              </div>
            ) : showingPending ? (
              <PlaceGalleryOverviewSkeleton minPx={pendingMinPx} />
            ) : (fixedOverview || !curationOverview) ? (
              <PlaceOverviewProse
                text={fixedOverview}
                variant="body"
                fallback={t('place.fallback.infoUpdating')}
              />
            ) : null}
            {isLg ? (
              <div className="pb-0.5" data-place-gallery-desktop-directions="">
                <PlaceDirectionsLink target={directionsInputFromLocation(selectedPlace)} />
              </div>
            ) : null}
          </div>
          {menuSlotOn ? <PlaceOverviewMenuSlot /> : null}
        </div>
      </div>

      {hideOverviewRails || restaurantPin ? null : <PlaceScenicGateway location={selectedPlace} variant="dark" />}

      {hideOverviewRails ? null : (
      <PlaceCrossLinksSection
        location={selectedPlace}
        variant="dark"
        bucketFilter="festivalsCollections"
      />
      )}

      {overviewKeywords.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-white/5 pt-4">
          {overviewKeywords.map((tag, idx) => (
            <span
              key={`tag-${idx}`}
              className="px-2 py-0.5 rounded border transition-all duration-300 cursor-default font-medium text-[11px] bg-white/5 border-white/10 text-gray-400 hover:text-blue-400 hover:border-blue-400/30 hover:bg-blue-400/5"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {includeLeftLocalInfo ? (
        <VisitStoriesProvider location={selectedPlace}>
          <PlaceGalleryFactsAndStories
            location={selectedPlace}
            wrapperClassName="border-t border-white/5 pt-2 mt-2 space-y-2"
            sectionClassName="!mb-0 scroll-mt-2"
            onOpenPlanner={onOpenPlanner}
          />
        </VisitStoriesProvider>
      ) : null}
    </div>
  );
}
