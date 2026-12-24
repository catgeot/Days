import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PenLine } from 'lucide-react';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { LogbookOfficialReviewHubCardMedia } from '../../../logbookOfficialReviews/LogbookOfficialReviewHubCardMedia.jsx';
import { pickEditorialReviewHubThumb } from '../../../logbookOfficialReviews/editorialReviewHubThumb.js';
import { visitStoryPlaceNames } from '../hooks/useVisitStories.js';
import {
  PLACE_VISIT_STORY_CARD_LINE_MAX,
  PLACE_VISIT_STORY_CARD_MAX,
  buildPlaceReviewKeyLines,
  formatGateoReviewerBadge,
  placeVisitStoriesShowViewAll,
} from '../../../utils/placeReviewEditorial.js';
import { EditorialReviewAiChip, EditorialReviewAiNotice } from './EditorialReviewAiNotice.jsx';
import { buildPlacePath } from '../../../utils/placePlannerPath';
import { buildPlaceReviewsHref } from '../../../utils/placeReviewFocus.js';
import { snapshotGalleryScrollForPlaceBack } from './placeScrollMemory.js';

function reviewSource(story) {
  return story?.source && typeof story.source === 'object' ? story.source : null;
}

function travelerName(source, fallback) {
  const fromJoin = source?.user?.display_name || source?.profiles?.display_name;
  const name = String(fromJoin || '').trim();
  return name || fallback;
}

export function PlaceVisitStoryCardHeader({
  title,
  countLabel,
  placePath,
  reviewCount,
  galleryKey,
}) {
  const { t } = useTranslation();
  const showViewAll = Boolean(placePath) && placeVisitStoriesShowViewAll(reviewCount);
  return (
    <div className="flex items-center gap-2 px-1 py-2" data-visit-stories-header="">
      <PenLine size={18} className="shrink-0 text-amber-200" aria-hidden />
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate text-base font-bold tracking-tight text-white">{title}</span>
        {countLabel ? (
          <span className="shrink-0 text-xs font-semibold text-white/45">{countLabel}</span>
        ) : null}
      </span>
      {showViewAll ? (
        <Link
          to={`${placePath}/reviews`}
          data-visit-stories-view-all=""
          className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold leading-none text-white"
          onClick={(event) => {
            event.stopPropagation();
            snapshotGalleryScrollForPlaceBack(galleryKey);
          }}
        >
          {t('place.facts.viewAllStories')}
        </Link>
      ) : null}
    </div>
  );
}

export function PlaceVisitStoryCardScroller({
  stories,
  location,
  placeKey,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const placePath = buildPlacePath(location?.slug || location?.id);
  const galleryKey = location?.slug || location?.id || location?.name || placeKey || '';
  const reviewStories = (stories || []).filter((story) => story.kind === 'review');
  const totalReviewCount = reviewStories.length;
  const cappedStories = reviewStories.slice(0, PLACE_VISIT_STORY_CARD_MAX);
  const showEndCard = totalReviewCount > PLACE_VISIT_STORY_CARD_MAX;
  const scrollable = cappedStories.length + (showEndCard ? 1 : 0) > 1;
  const placeNames = visitStoryPlaceNames(location, resolveVerifiedFacts(location));
  const keyLines = buildPlaceReviewKeyLines(
    cappedStories.map((story) => reviewSource(story) || { content: story.title }),
    placeNames,
    PLACE_VISIT_STORY_CARD_LINE_MAX,
  );
  const preparingOfficial = t('logbook.officialReviewHub.imagePreparing');
  const travelerBadge = t('place.facts.travelerReviewBadge');
  const officialBadge = t('place.facts.officialReviewerBadge');
  const cardWidthClass = scrollable ? 'w-[196px] lg:w-[220px]' : 'w-[min(100%,260px)]';

  if (!reviewStories.length) return null;

  return (
    <div className="relative">
      <div
        data-visit-story-scroller=""
        data-visit-story-scroll={scrollable ? 'on' : 'off'}
        className={scrollable
          ? 'flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-0.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          : 'flex px-0.5 pb-2'}
      >
        {cappedStories.map((story, index) => {
          const source = reviewSource(story);
          const editorial = Boolean(story.editorial || source?.is_editorial);
          const reviewer = editorial
            ? formatGateoReviewerBadge(source?.persona_label)
            : travelerName(source, t('place.reviews.anonymous'));
          const badge = editorial ? officialBadge : travelerBadge;
          const tone = editorial ? 'official' : 'traveler';
          const line = keyLines[index] || story.title;
          const thumb = pickEditorialReviewHubThumb(source || {});
          const photoAlt = t('logbook.officialReviewHub.photoAlt', {
            city: location?.name || '',
            reviewer,
          });
          return (
            <button
              key={`${story.kind}-${story.id}`}
              type="button"
              data-visit-story-kind="review"
              data-visit-story-id={story.id}
              className={`flex shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.045] text-left text-white ${cardWidthClass}`}
              onClick={(event) => {
                event.stopPropagation();
                navigatePlaceReviewCard(navigate, placePath, story.id, galleryKey);
              }}
            >
              <span className="relative block h-[110px] w-full overflow-hidden lg:h-[118px]">
                <LogbookOfficialReviewHubCardMedia
                  thumb={thumb}
                  alt={photoAlt}
                  personaLabel={editorial ? source?.persona_label : ''}
                  preparingLabel={editorial ? preparingOfficial : travelerBadge}
                  preferEager={index < 3}
                  tone={tone}
                  photoTestId="visit-story-card-photo"
                  fallbackTestId={editorial
                    ? 'visit-story-card-fallback-official'
                    : 'visit-story-card-fallback-traveler'}
                />
              </span>
              <span className="flex min-h-[86px] flex-col gap-1 px-2.5 py-2">
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span
                    data-visit-story-badge={tone}
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-tight ${
                      editorial
                        ? 'bg-[rgba(139,156,255,0.18)] text-[#c4cdff]'
                        : 'bg-[rgba(125,211,199,0.16)] text-[#b8efe7]'
                    }`}
                  >
                    {badge}
                  </span>
                  {editorial ? <EditorialReviewAiChip tone="dark" /> : null}
                  <span data-visit-story-reviewer="" className="min-w-0 truncate text-xs font-bold">
                    {reviewer}
                  </span>
                </span>
                {editorial ? <EditorialReviewAiNotice tone="dark" /> : null}
                <span
                  data-visit-story-line=""
                  className="line-clamp-2 min-h-[2.8em] text-[12.5px] font-medium leading-snug text-[#f2f2f6]"
                >
                  {line}
                </span>
                <span data-visit-story-cta="" className="mt-auto text-[11px] font-bold text-[#e8c36a]">
                  {t('place.facts.reviewCardCta')}
                </span>
              </span>
            </button>
          );
        })}
        {showEndCard && placePath ? (
          <Link
            to={`${placePath}/reviews`}
            data-visit-story-end-card=""
            className={`flex shrink-0 snap-start flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-amber-300/40 bg-amber-500/20 px-3 text-center text-amber-50 ${cardWidthClass} min-h-[196px] lg:min-h-[204px]`}
            onClick={(event) => {
              event.stopPropagation();
              snapshotGalleryScrollForPlaceBack(galleryKey);
            }}
          >
            <span className="text-[13px] font-bold leading-snug">
              {t('place.facts.viewAllReviewsInTab', { count: totalReviewCount })}
            </span>
          </Link>
        ) : null}
      </div>
      {scrollable ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-black/45 to-transparent"
          data-visit-story-fade=""
        />
      ) : null}
    </div>
  );
}

function navigatePlaceReviewCard(navigate, placePath, reviewId, galleryKey) {
  if (!placePath) return;
  snapshotGalleryScrollForPlaceBack(galleryKey);
  navigate(buildPlaceReviewsHref(placePath, reviewId));
}

export function PlaceVisitStoryCardsSkeleton({ variant = 'cards' } = {}) {
  if (variant === 'pending') {
    return (
      <div
        data-visit-story-skeleton="pending"
        className="flex gap-2.5 overflow-hidden px-0.5 pb-2"
        aria-hidden
      >
        <div className="flex w-[220px] shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
          <div className="h-[118px] animate-pulse bg-white/[0.08]" />
          <div className="flex min-h-[86px] flex-col gap-2 px-2.5 py-2">
            <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
            <div className="h-3 w-full animate-pulse rounded bg-white/[0.07]" />
          </div>
        </div>
      </div>
    );
  }
  if (variant === 'unknown') {
    return (
      <div
        data-visit-story-skeleton="unknown"
        className="flex gap-2.5 overflow-hidden px-0.5 pb-2"
        aria-hidden
      >
        <div className="flex w-[220px] shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
          <div className="h-[118px] animate-pulse bg-white/[0.08]" />
          <div className="flex min-h-[86px] flex-col gap-2 px-2.5 py-2">
            <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
            <div className="h-3 w-full animate-pulse rounded bg-white/[0.07]" />
          </div>
        </div>
      </div>
    );
  }
  if (variant === 'compact') {
    return (
      <div
        data-visit-story-skeleton="compact"
        className="px-0.5 pb-1"
        aria-hidden
      >
        <div className="h-8 w-full max-w-[180px] animate-pulse rounded-lg border border-white/10 bg-white/[0.06]" />
      </div>
    );
  }
  return (
    <div
      data-visit-story-skeleton="cards"
      className="flex gap-2.5 overflow-hidden px-0.5 pb-2"
      aria-hidden
    >
      <div className="flex w-[220px] shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
        <div className="h-[118px] animate-pulse bg-white/[0.08]" />
        <div className="flex min-h-[86px] flex-col gap-2 px-2.5 py-2">
          <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
          <div className="h-3 w-full animate-pulse rounded bg-white/[0.07]" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.07]" />
        </div>
      </div>
    </div>
  );
}