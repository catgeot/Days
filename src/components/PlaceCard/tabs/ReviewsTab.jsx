import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { EditorialReviewText } from './EditorialReviewText.jsx';
import { ReviewLinkChips } from './ReviewLinkChips.jsx';
import ReviewPlaceLinkRow from './ReviewPlaceLinkRow.jsx';
import { contentAffiliateSubTag } from '../../../utils/contentAffiliateHref.js';
import { reviewDestinationEnglishName } from '../../../utils/reviewPlaceMapSearchUrl.js';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation, Trans } from 'react-i18next';
import { PenSquare, Star, MessageSquare, Image as ImageIcon, MoreVertical, Trash2, Edit, X, ChevronLeft, ChevronRight, Heart, Eye, BookOpen } from 'lucide-react';
import { usePlaceReviews } from '../../../hooks/usePlaceReviews';
import { buildPlaceSlugReadKeys, canonicalPlaceWriteSlug } from '../../../pages/Home/lib/placeSlugReadKeys.js';
import { useRelatedBlogs } from '../hooks/useRelatedBlogs';
import { subscribeAuthUser } from '../../../shared/Auth/sessionUser.js';
import ReviewEditorModal from '../modals/ReviewEditorModal';
import HorizontalDragScrollRow from '../../common/HorizontalDragScrollRow.jsx';
import {
  mobilePlaceHeaderSpacerClass,
  mobilePlaceReviewsFooterScrollPadding,
  mobilePlaceReviewGalleryCreditTailInset,
  mobileLandscapeChromeHidden,
} from '../common/mobilePlaceHeaderInset';
import { placeScrollSurfaceClass, resetPlaceMediaScrollInstant } from '../common/placeScrollSurface';
import {
  PLACE_GALLERY_SECTION,
  queuePlaceGallerySectionAfterReview,
} from '../../../utils/placeGallerySectionFocus.js';
import { usePlaceMediaScrollToTop } from '../common/usePlaceMediaScrollToTop';
import { formatGateoReviewerBadge } from '../../../utils/placeReviewEditorial';
import {
  consumeArticleNestedScroll,
  peekArticleNestedScroll,
  rememberLogbookDetailReturn,
} from '../../../shared/navigation/logbookDetailBack.js';
import { isEditorialLogbook, publicLogbookDetailPath } from '../../../utils/logbookEditorial';
import { logbookHeroImageUrl } from '../../../utils/logbookImageSrc';
import LogbookResolvedImage from '../../LogbookResolvedImage.jsx';
import { collectUniqueEditorialReviewImageCredits } from '../../../utils/editorialReviewImageCredit';
import { EditorialStockPhotoCreditLine } from '../common/StockPhotoCreditLine';
import { EditorialReviewPhotoNote } from '../common/EditorialReviewPhotoNote';
import { resolveEditorialReviewPhotoNoteText } from '../../../utils/editorialReviewPhotoNote';
import { howReviewsAreMadeHref } from '../../../pages/DailyReport/howReviewsAreMadeCopy.js';
import {
  getCollapsedPreviewText,
  getGalleryImageEntries,
  getReviewLeadThumbnailImageIndex,
  hasReviewContentBlocks,
  normalizeReviewContentBlocks,
  dedupeReviewLinkItems,
  reviewBodyLinkUrlKeys,
  resolveReviewImageSrc,
  resolveReviewThumbnailSrc,
  shouldShowReviewBottomGallery,
  shouldShowReviewExpandToggle,
} from '../../../utils/placeReviewContentBlocks';
import { shouldToggleReviewBodyFromClick } from '../../../utils/placeReviewExpandInteraction.js';
import { reviewPlainTextForAccessibility } from '../../../utils/reviewInlineMarkdown.js';
import {
  orderPlaceReviewsForDeepLink,
  parsePlaceReviewFocusId,
  placeReviewDomId,
  PLACE_REVIEW_USER_INPUT_EVENTS,
  readPlaceReviewFocusIdFromBrowser,
  readPlaceReviewFocusIdFromHistory,
  scrollPlaceReviewIntoView,
  shouldStartPlaceReviewExpanded,
  startPlaceReviewFocusSession,
} from '../../../utils/placeReviewFocus.js';
import {
  clearPlaceGalleryScrollBack,
  consumeScrollAfterOverlay,
  scheduleOneGalleryScrollRealignAfterImages,
  snapshotScrollBeforeOverlay,
} from '../common/placeScrollMemory.js';
import { useLightboxHistory } from '../../../shared/useLightboxHistory.js';
import { useGateoPhotoLightboxA11y } from '../../../shared/useGateoPhotoLightboxA11y.js';
import { isGateoOfficialEditorialPlaceReview } from '../../../logbookOfficialReviews/gateoOfficialEditorialPlaceReview.js';
import { isLogbookEditorialReviewDetailLayoutActive } from '../../../utils/logbookReviewFilterFlag.js';
import LogbookEditorialReviewDetailHero from '../../../logbookOfficialReviews/LogbookEditorialReviewDetailHero.jsx';
import { resolveEditorialReviewHubHeroImageIndex } from '../../../logbookOfficialReviews/editorialReviewHubThumb.js';

const RelatedBlogCardThumbnail = ({ src }) => {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="h-28 bg-gradient-to-br from-emerald-50 to-teal-50 flex items-center justify-center">
        <BookOpen className="w-8 h-8 text-emerald-200" />
      </div>
    );
  }

  return (
    <div className="h-28 overflow-hidden bg-gray-100 relative">
      <LogbookResolvedImage
        src={src}
        alt=""
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </div>
  );
};

const EditorialReviewImageCredits = ({ images, compact = false }) => {
  const credits = collectUniqueEditorialReviewImageCredits(images);
  if (credits.length === 0) return null;

  const className = compact
    ? 'mt-0.5 text-[9px] text-gray-400 leading-snug text-right w-full min-w-0 flex flex-wrap justify-end gap-x-0.5'
    : 'mt-1.5 text-[10px] text-gray-400 leading-snug';

  return (
    <p className={className} translate="no" data-testid="editorial-review-image-credit">
      {credits.map((credit, index) => (
        <React.Fragment key={`${credit.type}-${index}`}>
          {index > 0 ? <span className="text-gray-300"> · </span> : null}
          {credit.type === 'plain' ? (
            credit.text
          ) : (
            <EditorialStockPhotoCreditLine credit={credit} allowAuthorWrap />
          )}
        </React.Fragment>
      ))}
    </p>
  );
};

const ReviewPerImageAttribution = ({ img, variant = 'thumbnail' }) => (
  <div className={variant === 'thumbnail' ? 'min-w-0 w-full' : ''}>
    <EditorialReviewPhotoNote image={img} variant={variant === 'thumbnail' ? 'thumbnail' : 'inline'} />
    <EditorialReviewImageCredits images={[img]} compact={variant === 'thumbnail'} />
  </div>
);

const ReviewPerImageCredit = ReviewPerImageAttribution;

const ReviewLightboxImageCredit = ({ img }) => {
  const credits = collectUniqueEditorialReviewImageCredits([img]);
  if (credits.length === 0) return null;

  return (
    <p
      className="pointer-events-auto max-w-[min(100%,40rem)] px-3 text-center text-xs leading-snug text-white/85"
      data-testid="gateo-review-lightbox-credit"
      translate="no"
      onClick={(event) => event.stopPropagation()}
    >
      {credits.map((credit, index) => (
        <React.Fragment key={`${credit.type}-${index}`}>
          {index > 0 ? <span className="text-white/40"> · </span> : null}
          {credit.type === 'plain' ? (
            credit.text
          ) : (
            <EditorialStockPhotoCreditLine credit={credit} tone="lightbox" allowAuthorWrap />
          )}
        </React.Fragment>
      ))}
    </p>
  );
};

const CollapsedReviewLeadThumbnail = ({ review, onImageClick }) => {
  const { t } = useTranslation();
  const images = review.images || [];
  const leadIndex = getReviewLeadThumbnailImageIndex(review);
  if (leadIndex == null || leadIndex >= images.length) return null;
  const leadImg = images[leadIndex];
  const thumbSrc = resolveReviewThumbnailSrc(leadImg);
  if (!thumbSrc) return null;

  return (
    <div className="shrink-0 w-[4.25rem] sm:w-[4.75rem] flex flex-col gap-0.5 min-w-0">
      <button
        type="button"
        onClick={() => onImageClick(images, leadIndex)}
        className="block w-full aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-100 cursor-pointer hover:opacity-95 transition-opacity"
        aria-label={t('place.reviews.thumbnailPreviewAria')}
      >
        <img
          src={thumbSrc}
          alt=""
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          width={76}
          height={76}
          onError={(e) => {
            e.target.onerror = null;
            e.target.src = 'https://placehold.co/76x76?text=Error';
          }}
        />
      </button>
      <ReviewPerImageCredit img={leadImg} variant="thumbnail" />
    </div>
  );
};

const ReviewStatsBlock = ({ stats, layout = 'desktop' }) => {
  const { t } = useTranslation();
  const countLine = t('place.reviews.countSplit', {
    traveler: stats.travelerCount,
    editorial: stats.editorialCount,
  });

  if (layout === 'mobile') {
    return (
      <div
        className="flex flex-col items-end gap-0.5 min-w-0 max-w-[min(55%,calc(100%-3.5rem))]"
        data-place-reviews-stats-summary=""
      >
        <p className="text-[10px] text-gray-500 leading-snug text-right truncate w-full">{countLine}</p>
        {stats.averageRatingDisplay ? (
          <div className="flex items-center gap-0.5 bg-yellow-50 px-1.5 py-0.5 rounded shrink-0">
            <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
            <span className="font-bold text-yellow-700 text-xs">{stats.averageRatingDisplay}</span>
          </div>
        ) : (
          <p className="text-[10px] text-gray-400 text-right leading-snug">{t('place.reviews.noTravelerRating')}</p>
        )}
      </div>
    );
  }

  return (
    <div
      className="text-left flex flex-col items-start max-w-full"
      data-place-reviews-stats-summary=""
    >
      {stats.averageRatingDisplay ? (
        <div className="flex items-center gap-1 mb-1">
          <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
          <span className="font-bold text-lg text-gray-800">{stats.averageRatingDisplay}</span>
        </div>
      ) : (
        <p className="text-xs text-gray-500 mb-1 leading-snug">{t('place.reviews.noTravelerRating')}</p>
      )}
      <p className="text-xs text-gray-500 leading-snug">{countLine}</p>
    </div>
  );
};

// --- 추가: 긴 글 접기 및 이미지 썸네일 렌더링을 담당하는 단일 리뷰 카드 컴포넌트 ---
export const ReviewItem = ({
  review,
  user,
  onEdit,
  onDelete,
  onImageClick,
  onToggleLike,
  onVisible,
  onRequireLogin,
  focused = false,
  initialExpanded = false,
  onFocusedExpandedLayout,
}) => {
  const { t, i18n } = useTranslation();
  const routeLocation = useLocation();
  const [isExpanded, setIsExpanded] = useState(initialExpanded || focused);
  const [hasViewed, setHasViewed] = useState(false);
  const hubDetailLayout =
    isGateoOfficialEditorialPlaceReview(review) && isLogbookEditorialReviewDetailLayoutActive();

  const recordViewOnce = useCallback(() => {
    if (hasViewed || !onVisible) return;
    onVisible(review.id);
    setHasViewed(true);
  }, [hasViewed, onVisible, review.id]);

  useEffect(() => {
    if (!focused) return;
    queueMicrotask(() => recordViewOnce());
  }, [focused, recordViewOnce]);

  useEffect(() => {
    if (!focused) return;
    setIsExpanded(true);
  }, [focused]);

  const didRunInitialFocusExpandAlignRef = useRef(false);

  useLayoutEffect(() => {
    if (!focused || !isExpanded) return;
    if (didRunInitialFocusExpandAlignRef.current) return;
    didRunInitialFocusExpandAlignRef.current = true;
    onFocusedExpandedLayout?.();
  }, [focused, isExpanded, onFocusedExpandedLayout]);

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'ko-KR', options);
  };

  const renderStars = (rating) => {
    return Array(5).fill(0).map((_, i) => (
      <Star
        key={i}
        className={`w-4 h-4 ${i < rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
      />
    ));
  };

  const handleLikeClick = () => {
    if (!user) {
      if (onRequireLogin) {
        onRequireLogin();
      } else {
        alert(t('place.reviews.loginPrompt'));
      }
      return;
    }
    if (onToggleLike) {
      onToggleLike(review.id, review.is_liked);
    }
  };

  const affiliateSubTag = contentAffiliateSubTag('review', review.slug || review.id);
  const mapCityName = reviewDestinationEnglishName(review.place_slug || review.slug);
  const usesContentBlocks = hasReviewContentBlocks(review.content_blocks);
  const contentBlocks = usesContentBlocks ? normalizeReviewContentBlocks(review.content_blocks) : [];
  const reviewPlaceBlocks = useMemo(
    () => contentBlocks.filter((block) => block.type === 'place'),
    [contentBlocks],
  );
  const collapsedPreviewText = getCollapsedPreviewText(review);
  const plainCollapsedPreview = reviewPlainTextForAccessibility(collapsedPreviewText);
  const galleryEntries = usesContentBlocks
    ? getGalleryImageEntries(review.images, review.content_blocks)
    : (review.images || []).map((img, index) => ({ img, index }));
  const showExpandToggle = shouldShowReviewExpandToggle(review);
  const showBottomGallery = shouldShowReviewBottomGallery(review, isExpanded);
  const leadThumbnailIndex = getReviewLeadThumbnailImageIndex(review);
  const hubHeroImageIndex = useMemo(() => {
    if (!hubDetailLayout) return null;
    return resolveEditorialReviewHubHeroImageIndex(review);
  }, [hubDetailLayout, review]);

  const toggleExpanded = () => setIsExpanded((value) => !value);

  const handleExpandToggleClick = (event) => {
    event.stopPropagation();
    setIsExpanded((value) => {
      const next = !value;
      if (next) queueMicrotask(() => recordViewOnce());
      return next;
    });
  };

  const handleReviewBodyClick = (event) => {
    if (!showExpandToggle) return;
    if (!shouldToggleReviewBodyFromClick(event)) return;
    toggleExpanded();
  };

  const renderInlineImage = (imageIndex, blockKey) => {
    const images = review.images || [];
    const img = images[imageIndex];
    const imgSrc = resolveReviewImageSrc(img);
    if (!imgSrc) return null;

    return (
      <div key={blockKey} className="mt-3">
        <button
          type="button"
          onClick={() => onImageClick(images, imageIndex)}
          className="block w-full rounded-lg overflow-hidden border border-gray-200 bg-gray-100 cursor-pointer hover:opacity-95 transition-opacity text-left"
        >
          <img
            src={imgSrc}
            alt={`review img ${imageIndex}`}
            className="w-full max-h-80 object-cover"
            loading="lazy"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = 'https://placehold.co/400x300?text=Error';
            }}
          />
        </button>
        {review.is_editorial &&
        !(hubDetailLayout && hubHeroImageIndex != null && hubHeroImageIndex === imageIndex) ? (
          <ReviewPerImageCredit img={img} variant="inline" />
        ) : null}
      </div>
    );
  };

  const reviewAnchorId = placeReviewDomId(review.id);

  return (
    <div
      id={reviewAnchorId || undefined}
      className={`bg-white border border-gray-100 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow scroll-mt-4${focused ? ' place-review-focus-current' : ''}`}
      data-review-id={review.id}
    >
      {hubDetailLayout ? (
        <LogbookEditorialReviewDetailHero review={review} onImageClick={onImageClick} />
      ) : (
        <div className="flex justify-between items-start mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold uppercase overflow-hidden">
              {review.user?.avatar_url ? (
                <img src={review.user.avatar_url.replace(/^http:\/\//i, 'https://')} alt="profile" className="w-full h-full object-cover" />
              ) : (
                (review.user?.display_name || 'U')[0]
              )}
            </div>
            <div>
              <div className="font-medium text-gray-900 text-sm flex flex-wrap items-center gap-2">
                {review.is_editorial ? (
                  <span className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                    {formatGateoReviewerBadge(review.persona_label)}
                  </span>
                ) : (
                  <>
                    {String(review.user?.display_name || '').trim() || t('logbook.common.traveler')}
                    {!review.is_public && (
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{t('place.reviews.private')}</span>
                    )}
                  </>
                )}
              </div>
              <div className="text-xs text-gray-400 mt-0.5">{formatDate(review.created_at)}</div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            {review.is_editorial === true ? null : (
              <div className="flex gap-0.5" data-review-stars="">
                {renderStars(review.rating)}
              </div>
            )}

            {user && user.id === review.user_id && (
              <div className="flex items-center gap-2 mt-2">
                <button onClick={() => onEdit(review)} className="text-gray-400 hover:text-blue-600 transition-colors" title={t('place.reviews.edit')}>
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => onDelete(review.id)} className="text-gray-400 hover:text-red-600 transition-colors" title={t('place.reviews.delete')}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 본문 (content_blocks 인터리브 또는 기존 content + 하단 갤러리) */}
      <div className="mt-2 flex gap-3 items-start">
        <div
          className={`flex-1 min-w-0 text-gray-700 text-sm leading-relaxed break-keep ${showExpandToggle ? 'cursor-pointer' : ''}`}
          data-review-body=""
          onClick={handleReviewBodyClick}
        >
          {usesContentBlocks ? (
            !isExpanded ? (
              <>
                {review.is_editorial === true ? (
                  <EditorialReviewText
                    text={collapsedPreviewText}
                    inline
                    className="line-clamp-3"
                    affiliateSubTag={affiliateSubTag}
                  />
                ) : (
                  <div className="whitespace-pre-wrap line-clamp-3">
                    {plainCollapsedPreview}
                  </div>
                )}
                {reviewPlaceBlocks.map((block, placeIdx) => (
                  <ReviewPlaceLinkRow key={`place-collapsed-${placeIdx}`} block={block} />
                ))}
              </>
            ) : (
              contentBlocks.map((block, blockIdx) => {
                if (block.type === 'text') {
                  if (review.is_editorial === true) {
                    return (
                      <EditorialReviewText
                        key={`text-${blockIdx}`}
                        text={block.text}
                        className="mt-3 first:mt-0"
                        affiliateSubTag={affiliateSubTag}
                      />
                    );
                  }
                  return (
                    <p key={`text-${blockIdx}`} className="whitespace-pre-wrap mt-3 first:mt-0">
                      {reviewPlainTextForAccessibility(block.text)}
                    </p>
                  );
                }
                if (block.type === 'links') {
                  if (review.is_editorial !== true) return null;
                  const chipItems = dedupeReviewLinkItems(
                    block.items,
                    reviewBodyLinkUrlKeys(contentBlocks),
                  );
                  if (chipItems.length === 0) return null;
                  return (
                    <ReviewLinkChips
                      key={`links-${blockIdx}`}
                      items={chipItems}
                      affiliateSubTag={affiliateSubTag}
                      destinationName={mapCityName}
                    />
                  );
                }
                if (block.type === 'place') {
                  return <ReviewPlaceLinkRow key={`place-${blockIdx}`} block={block} />;
                }
                if (block.type === 'image') {
                  const images = review.images || [];
                  if (block.image_index >= images.length) return null;
                  return renderInlineImage(block.image_index, `image-${blockIdx}`);
                }
                return null;
              })
            )
          ) : review.is_editorial === true ? (
            <EditorialReviewText
              text={review.content}
              inline={!isExpanded}
              className={isExpanded ? '' : 'line-clamp-3'}
              affiliateSubTag={affiliateSubTag}
            />
          ) : (
            <div className={`whitespace-pre-wrap ${isExpanded ? '' : 'line-clamp-3'}`}>
              {reviewPlainTextForAccessibility(review.content)}
            </div>
          )}
          {showExpandToggle && (
            <button
              type="button"
              data-review-expand-toggle=""
              aria-expanded={isExpanded}
              onClick={handleExpandToggleClick}
              className="mt-2 inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <span>{isExpanded ? t('place.reviews.collapse') : t('place.reviews.expand')}</span>
              <span className="text-base leading-none" aria-hidden="true">
                {isExpanded ? '▴' : '▾'}
              </span>
            </button>
          )}
        </div>
        {!hubDetailLayout && !isExpanded && leadThumbnailIndex != null ? (
          <CollapsedReviewLeadThumbnail review={review} onImageClick={onImageClick} />
        ) : null}
      </div>

      {showBottomGallery && (
        <div className={`mt-4 ${mobilePlaceReviewGalleryCreditTailInset}`}>
          <HorizontalDragScrollRow className="flex gap-2 overflow-x-auto pb-2 snap-x [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {galleryEntries.map(({ img, index: idx }) => {
              const imgSrc = resolveReviewImageSrc(img);
              if (!imgSrc) return null;

              return (
                <div key={idx} className="shrink-0 flex w-24 min-w-[6rem] flex-col gap-0.5 snap-start">
                  <button
                    type="button"
                    onClick={() => onImageClick(review.images, idx)}
                    className="relative h-24 w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-100 cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    <img
                      src={imgSrc}
                      alt={`review img ${idx}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://placehold.co/100x100?text=Error';
                      }}
                    />
                  </button>
                  {review.is_editorial ? <ReviewPerImageCredit img={img} variant="thumbnail" /> : null}
                </div>
              );
            })}
          </HorizontalDragScrollRow>
        </div>
      )}

      {review.is_editorial === true ? (
        <p className="text-[11px] text-gray-500 mt-3 leading-snug">
          {t('place.reviews.editorialDisclosure')}{' '}
          <Link
            to={howReviewsAreMadeHref(routeLocation.search, i18n.language)}
            className="underline"
            data-testid="place-review-how-reviews-are-made-link"
          >
            {t('place.reviews.howReviewsAreMadeLink')}
          </Link>
        </p>
      ) : null}

      {/* 액션 및 통계 영역 (좋아요 / 조회수 실제 데이터 연동) */}
      <div className="mt-4 flex items-center justify-between border-t border-gray-50 pt-3">
        <button
          onClick={handleLikeClick}
          className={`flex items-center gap-1.5 transition-colors group ${review.is_liked ? 'text-red-500' : 'text-gray-400 hover:text-red-500'}`}
        >
          <Heart className={`w-4 h-4 ${review.is_liked ? 'fill-red-500' : 'group-hover:fill-red-500'}`} />
          <span className="text-xs font-medium">{review.likes_count || 0}</span>
        </button>
        <div className="flex items-center gap-1 text-gray-400">
          <Eye className="w-4 h-4" />
          <span className="text-[10px] font-medium">{t('place.reviews.reads', { count: review.views_count || 0 })}</span>
        </div>
      </div>
    </div>
  );
};
// --------------------------------------------------------------------------

const ReviewsTab = ({ location, setMediaMode, mobileSecondaryNav = null, isActive = true }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const [searchParams] = useSearchParams();
  const queryFocusId = parsePlaceReviewFocusId(searchParams);
  const scrollContainerRef = useRef(null);
  const focusSessionRef = useRef(null);
  const articleScrollHoldRef = useRef(false);
  const pendingNestedRef = useRef(null);
  const articleScrollPath = `${routeLocation.pathname}${routeLocation.search}`;
  if (!articleScrollHoldRef.current) {
    const pending = peekArticleNestedScroll(articleScrollPath);
    if (pending?.kind === 'place-reviews') {
      articleScrollHoldRef.current = true;
      pendingNestedRef.current = pending;
    }
  }
  const userCancelledDeepLinkRef = useRef(false);
  const consumedReviewDeepLinkRef = useRef(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    return subscribeAuthUser(setUser);
  }, []);

  // 좌표·검색 기반 장소는 id(search-/loc-)가 리뷰·URL의 단일 키. 지오코딩 slug가 유명 도시와 겹칠 수 있어 id 우선.
  const idStr = location?.id != null ? String(location.id) : '';
  const placeSlug = canonicalPlaceWriteSlug(location) || (
    idStr.startsWith('search-') || idStr.startsWith('loc-')
      ? idStr
      : (location.slug || idStr)
  );
  const placeSlugReadKeys = buildPlaceSlugReadKeys(location);

  const historyFocusId = readPlaceReviewFocusIdFromHistory(routeLocation.state, placeSlug)
    || readPlaceReviewFocusIdFromBrowser(placeSlug);
  // Query wins on the shared-link load. History keeps that review first after replace and Back.
  const activeFocusId = queryFocusId || historyFocusId;
  const prevFocusReviewIdRef = useRef(activeFocusId);
  usePlaceMediaScrollToTop('REVIEWS', scrollContainerRef, !queryFocusId);

  useEffect(() => {
    if (!isActive || !placeSlug) return;
    try {
      const nav = performance.getEntriesByType?.('navigation')?.[0];
      if (nav?.type === 'reload') {
        clearPlaceGalleryScrollBack(placeSlug);
      }
    } catch {
      /* ignore */
    }
  }, [isActive, placeSlug]);

  useLayoutEffect(() => {
    const hadFocus = Boolean(prevFocusReviewIdRef.current);
    prevFocusReviewIdRef.current = activeFocusId;
    if (articleScrollHoldRef.current) return;
    if (activeFocusId) return;
    if (hadFocus) return;
    resetPlaceMediaScrollInstant(scrollContainerRef.current);
  }, [placeSlug, activeFocusId]);

  const {
    reviews,
    isLoading,
    filter,
    setFilter,
    stats,
    deleteReview,
    toggleLike,
    incrementView,
    refetch
  } = usePlaceReviews(placeSlug, user, placeSlugReadKeys);

  useLayoutEffect(() => {
    if (!articleScrollHoldRef.current) return undefined;
    const nested = pendingNestedRef.current;
    if (!nested || nested.kind !== 'place-reviews') return undefined;
    let frame = 0;
    let raf = 0;
    const tick = () => {
      const el = scrollContainerRef.current;
      if (el) el.scrollTop = nested.top;
      frame += 1;
      if (frame < 12) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const timer = window.setTimeout(() => {
      const el = scrollContainerRef.current;
      if (!el || el.scrollHeight < nested.top + 40) return;
      consumeArticleNestedScroll(articleScrollPath);
    }, 1500);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [articleScrollPath, isLoading, reviews.length]);

  const consumeReviewDeepLink = React.useCallback(() => {
    const reviewId = parsePlaceReviewFocusId(searchParams);
    if (!reviewId || consumedReviewDeepLinkRef.current === reviewId) return;
    consumedReviewDeepLinkRef.current = reviewId;
    // Keep ?review= on the opened card URL. Replacing it away left /place/:slug/reviews
    // with no review id after the body had already focused.
  }, [searchParams]);

  useEffect(() => {
    userCancelledDeepLinkRef.current = false;
    if (!isActive || !queryFocusId) return undefined;

    const listeners = [];
    const cancelFromUser = () => {
      userCancelledDeepLinkRef.current = true;
      const session = focusSessionRef.current;
      if (!session) return;
      const result = session.getResult();
      if (result?.reason === 'found' && result.ok) {
        session.release();
      } else {
        session.abort();
      }
    };

    const attach = () => {
      const root = scrollContainerRef.current;
      if (!root || listeners.length) return;
      for (const type of PLACE_REVIEW_USER_INPUT_EVENTS) {
        root.addEventListener(type, cancelFromUser, { passive: true });
        listeners.push([root, type, cancelFromUser]);
      }
    };

    attach();
    const poll = window.setInterval(attach, 50);

    return () => {
      window.clearInterval(poll);
      listeners.forEach(([root, type, handler]) => {
        root.removeEventListener(type, handler);
      });
    };
  }, [isActive, queryFocusId, placeSlug]);

  useEffect(() => {
    if (articleScrollHoldRef.current) return undefined;
    if (!isActive) {
      focusSessionRef.current?.abort();
      focusSessionRef.current = null;
      return undefined;
    }
    const blocked = Boolean(queryFocusId) && userCancelledDeepLinkRef.current;
    if (blocked) {
      consumeReviewDeepLink({ pin: false });
      return undefined;
    }
    if (!activeFocusId) return undefined;
    if (isLoading) return undefined;

    const prev = focusSessionRef.current;
    if (prev) prev.abort();

    const session = startPlaceReviewFocusSession(
      activeFocusId,
      scrollContainerRef.current,
      { behavior: 'auto' },
    );
    focusSessionRef.current = session;
    let cancelled = false;

    session.promise.then((result) => {
      if (cancelled || !queryFocusId) return;
      if (result?.reason === 'aborted' && !userCancelledDeepLinkRef.current) return;
      requestAnimationFrame(() => {
        if (cancelled) return;
        const pin = result?.reason === 'found' && result.ok && !userCancelledDeepLinkRef.current;
        consumeReviewDeepLink({ pin });
      });
    });

    return () => {
      cancelled = true;
      const result = session.getResult();
      if (result?.reason === 'found' && result.ok) {
        session.release();
      } else {
        session.abort();
      }
      if (focusSessionRef.current === session) {
        focusSessionRef.current = null;
      }
    };
  }, [isActive, activeFocusId, queryFocusId, isLoading, placeSlug, consumeReviewDeepLink]);

  useEffect(() => {
    if (!queryFocusId) consumedReviewDeepLinkRef.current = null;
  }, [queryFocusId]);

  useEffect(() => () => {
    focusSessionRef.current?.abort();
    focusSessionRef.current = null;
  }, []);

  const { blogs, isLoading: blogsLoading } = useRelatedBlogs(location.name, placeSlug);
  const orderedReviews = useMemo(
    () => orderPlaceReviewsForDeepLink(reviews, activeFocusId),
    [reviews, activeFocusId],
  );
  const focusRowReady = Boolean(activeFocusId)
    && reviews.some((review) => String(review?.id) === String(activeFocusId));

  const realignFocusedReviewScroll = useCallback(() => {
    if (!activeFocusId || userCancelledDeepLinkRef.current) return;
    const root = scrollContainerRef.current;
    if (!root) return;
    scrollPlaceReviewIntoView(root, activeFocusId, { behavior: 'auto' });
  }, [activeFocusId]);

  const nestedFocusReviewId = pendingNestedRef.current?.reviewId ?? null;

  useLayoutEffect(() => {
    if (articleScrollHoldRef.current) return undefined;
    if (!activeFocusId || !focusRowReady) return undefined;
    const align = () => {
      if (userCancelledDeepLinkRef.current) return;
      const root = scrollContainerRef.current;
      if (!root) return;
      scrollPlaceReviewIntoView(root, activeFocusId, { behavior: 'auto' });
    };
    align();
    const timer = window.setTimeout(align, 200);
    return () => clearTimeout(timer);
  }, [activeFocusId, focusRowReady, blogs.length]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);

  // Lightbox 갤러리 뷰어 관련 상태
  const [viewerImages, setViewerImages] = useState(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const reviewsOverlayKey = useMemo(
    () => (placeSlug ? `reviews:${placeSlug}` : ''),
    [placeSlug],
  );

  const reviewsLightboxRef = useRef(null);

  const closeLightbox = useCallback(() => {
    setViewerImages(null);
  }, []);

  const openLightbox = useCallback((images, startIndex) => {
    snapshotScrollBeforeOverlay(reviewsOverlayKey, scrollContainerRef.current, placeSlug);
    setViewerImages(images);
    setViewerIndex(startIndex);
  }, [reviewsOverlayKey, placeSlug]);

  useLightboxHistory(Boolean(viewerImages?.length), closeLightbox);

  useGateoPhotoLightboxA11y({
    open: Boolean(viewerImages?.length),
    onClose: closeLightbox,
    rootRef: reviewsLightboxRef,
    onArrowLeft: () => setViewerIndex((prev) => (prev === 0 ? viewerImages.length - 1 : prev - 1)),
    onArrowRight: () => setViewerIndex((prev) => (prev === viewerImages.length - 1 ? 0 : prev + 1)),
  });

  useLayoutEffect(() => {
    if (viewerImages) return undefined;
    const top = consumeScrollAfterOverlay(reviewsOverlayKey);
    const el = scrollContainerRef.current;
    if (top <= 0 || !el) return undefined;
    el.scrollTop = top;
    return scheduleOneGalleryScrollRealignAfterImages(el, top);
  }, [viewerImages, reviewsOverlayKey]);

  const prevImage = (e) => {
    e.stopPropagation();
    setViewerIndex(prev => (prev === 0 ? viewerImages.length - 1 : prev - 1));
  };

  const nextImage = (e) => {
    e.stopPropagation();
    setViewerIndex(prev => (prev === viewerImages.length - 1 ? 0 : prev + 1));
  };

  const handleRequireLogin = () => {
    if (window.confirm(t('place.reviews.loginRequiredConfirm'))) {
      navigate('/auth/login', { state: { from: window.location.pathname + window.location.search } });
    }
  };

  const handleWriteClick = () => {
    if (!user) {
      handleRequireLogin();
      return;
    }
    setEditingReview(null);
    setIsModalOpen(true);
  };

  const handleEditClick = (review) => {
    setEditingReview(review);
    setIsModalOpen(true);
  };

  const handleDeleteClick = async (reviewId) => {
    if (window.confirm(t('place.reviews.deleteConfirm'))) {
      const { error } = await deleteReview(reviewId);
      if (error) {
        alert(t('place.reviews.deleteError', { error: String(error) }));
      } else {
        alert(t('place.reviews.deleteSuccess'));
      }
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-white animate-[fadeIn_0.3s_ease-out] relative">
      {/* PC 헤더 (기존 유지) */}
      <div className="hidden lg:block p-4 border-b border-gray-100 shrink-0">
        <div
          className="mb-4 min-w-0 lg:max-w-[15.75rem]"
          data-place-reviews-desktop-header=""
        >
          <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-500" />
            {t('place.reviews.title')}
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            {t('place.reviews.subtitle')}
          </p>
          <div className="mt-3">
            <ReviewStatsBlock stats={stats} layout="desktop" />
          </div>
        </div>

        {/* 필터 및 작성 버튼 */}
        <div className="flex justify-between items-center">
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                filter === 'all' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('place.reviews.filterAll')}
            </button>
            <button
              onClick={() => setFilter('mine')}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                filter === 'mine' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('place.reviews.filterMine')}
            </button>
          </div>

          <button
            onClick={handleWriteClick}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm"
          >
            <PenSquare className="w-4 h-4" />
            {t('place.reviews.writeAction')}
          </button>
        </div>
      </div>

      {/* 모바일 우측 하단 FAB 작성 버튼 */}
      <button
        onClick={handleWriteClick}
        className={`lg:hidden fixed bottom-6 right-4 z-50 flex items-center justify-center gap-1.5 px-4 py-3 bg-blue-600 text-white rounded-full shadow-[0_4px_20px_rgba(37,99,235,0.4)] hover:bg-blue-700 active:scale-95 transition-all ${mobileLandscapeChromeHidden}`}
      >
        <PenSquare className="w-4 h-4" />
        <span className="font-bold text-sm">{t('place.reviews.write')}</span>
      </button>

      {/* 모바일: 미디어 탭 + 리뷰 헤더 + 본문 단일 스크롤 / 데스크톱: 본문만 스크롤 */}
      <div className={mobilePlaceHeaderSpacerClass} aria-hidden="true" />
      <div
        ref={scrollContainerRef}
        data-place-reviews-scroll-root=""
        className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar [overflow-anchor:none] [&_*]:[overflow-anchor:none] ${placeScrollSurfaceClass} ${mobilePlaceReviewsFooterScrollPadding} lg:pb-4 lg:pt-0`}
      >
        {mobileSecondaryNav && (
          <div
            data-place-reviews-scroll-chrome=""
            className={`lg:hidden px-2 pb-2 shrink-0 ${mobileLandscapeChromeHidden}`}
          >
            <div className="flex w-full min-w-0 items-stretch">
              <HorizontalDragScrollRow className="flex-1 min-w-0 overflow-x-auto">{mobileSecondaryNav}</HorizontalDragScrollRow>
            </div>
          </div>
        )}

        {/* 모바일 전용 압축 헤더 — sticky 제거, 스크롤과 함께 이동 */}
        <div
          data-place-reviews-mobile-header=""
          className={`lg:hidden flex flex-col shrink-0 bg-white border-b border-gray-100 shadow-sm min-h-[5.75rem] ${mobileLandscapeChromeHidden}`}
        >
          <div className="flex items-start justify-between px-3 pt-2.5 pb-1 gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMediaMode?.('GALLERY')}
                className="p-1 -ml-1 rounded-full hover:bg-gray-100 text-gray-500 transition-colors shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-1.5 min-w-0">
                <MessageSquare className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <h3 className="font-bold text-gray-900 text-sm truncate">
                  {t('place.reviews.headerShort')}
                </h3>
              </div>
            </div>

            <ReviewStatsBlock stats={stats} layout="mobile" />
          </div>
          <div className="flex items-center justify-end px-3 pb-2.5 gap-2">
            <div className="flex bg-gray-100 rounded p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors ${
                  filter === 'all' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                }`}
              >
                {t('place.reviews.filterAllShort')}
              </button>
              <button
                type="button"
                onClick={() => setFilter('mine')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors ${
                  filter === 'mine' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                }`}
              >
                {t('place.reviews.filterMine')}
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 pt-4">
          {/* 비로그인 안내 배너 */}
          {!user && !isLoading && (
            <div className="mb-4 bg-blue-50 border border-blue-100 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5 text-blue-500" />
                </div>
                <p className="text-sm text-gray-700">
                  <Trans
                    i18nKey="place.reviews.loginBanner"
                    components={{ bold: <span className="font-bold text-blue-700" /> }}
                  />
                  <br />
                  <span className="text-xs text-gray-500">{t('place.reviews.loginHint')}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate('/auth/login', {
                    state: { from: window.location.pathname + window.location.search },
                  })
                }
                className="shrink-0 w-full sm:w-auto px-5 py-2 bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 text-sm font-bold rounded-lg transition-colors shadow-sm"
              >
                {t('place.reviews.loginAction')}
              </button>
            </div>
          )}

          {/* 관련 블로그 연동 영역 */}
          {!blogsLoading && blogs.length > 0 && filter === 'all' && (
            <div className="mb-6 border border-gray-100 rounded-xl bg-gray-50/50 p-4">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-4 h-4 text-emerald-500" />
                <h4 className="font-bold text-gray-800">{t('place.reviews.sectionTitle')}</h4>
                <span className="text-[10px] text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full font-bold">
                  {t('place.reviews.blogBadge')}
                </span>
              </div>
              <HorizontalDragScrollRow className="flex gap-3 overflow-x-auto pb-2 snap-x custom-scrollbar">
                {blogs.map((blog) => {
                  const editorial = isEditorialLogbook(blog);
                  const thumb = logbookHeroImageUrl(blog.images);
                  return (
                  <a
                    key={blog.id}
                    href={publicLogbookDetailPath(blog)}
                    className={`shrink-0 w-56 bg-white border rounded-xl overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer snap-start flex flex-col group no-underline ${editorial ? 'border-indigo-100' : 'border-gray-100'}`}
                    onClick={() => rememberLogbookDetailReturn(publicLogbookDetailPath(blog))}
                  >
                    <RelatedBlogCardThumbnail src={thumb} />
                    <div className="p-3 flex flex-col gap-1">
                      <h5 className="text-sm font-bold text-gray-800 line-clamp-1 group-hover:text-emerald-600 transition-colors">
                        {blog.title}
                      </h5>
                      <p className="text-[10px] text-gray-400 font-medium truncate">
                        {editorial ? (
                          <span className="text-indigo-700 font-semibold">GATEO 에디터 · </span>
                        ) : blog.author_label ? (
                          <span className="text-gray-500">{blog.author_label} · </span>
                        ) : null}
                        {blog.date} · {blog.location}
                      </p>
                    </div>
                  </a>
                );
                })}
              </HorizontalDragScrollRow>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mb-4" />
              {t('place.reviews.loading')}
            </div>
          ) : reviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <MessageSquare className="w-8 h-8 text-gray-300" />
              </div>
              <p className="text-gray-600 font-medium mb-1">
                {filter === 'mine' ? t('place.reviews.emptyMine') : t('place.reviews.emptyAll')}
              </p>
              <p className="text-sm text-gray-400 mb-6">{t('place.reviews.empty')}</p>
              {filter !== 'mine' && (
                <button
                  type="button"
                  onClick={handleWriteClick}
                  className="text-blue-600 text-sm font-medium hover:underline"
                >
                  {t('place.reviews.writeFirst')}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {orderedReviews.map((review) => (
                <ReviewItem
                  key={review.id}
                  review={review}
                  user={user}
                  initialExpanded={shouldStartPlaceReviewExpanded({
                    reviewId: review.id,
                    activeFocusId,
                    nestedReviewId: nestedFocusReviewId,
                  })}
                  focused={String(review.id) === String(activeFocusId)}
                  onFocusedExpandedLayout={realignFocusedReviewScroll}
                  onEdit={handleEditClick}
                  onDelete={handleDeleteClick}
                  onImageClick={openLightbox}
                  onToggleLike={toggleLike}
                  onVisible={incrementView}
                  onRequireLogin={handleRequireLogin}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 에디터 모달 */}
      {isModalOpen && (
        <ReviewEditorModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          location={location}
          existingReview={editingReview}
          onSuccess={() => {
            setIsModalOpen(false);
            refetch();
            window.dispatchEvent(new Event('place-visit-stories-refresh'));
            if (!editingReview) {
              queuePlaceGallerySectionAfterReview(placeSlug, PLACE_GALLERY_SECTION.STORIES);
            }
          }}
        />
      )}

      {/* Lightbox 갤러리 뷰어 모달 */}
      {viewerImages && viewerImages.length > 0 && createPortal(
        <div
          ref={reviewsLightboxRef}
          data-gateo-photo-lightbox=""
          data-gateo-photo-lightbox-focus=""
          role="dialog"
          aria-modal="true"
          aria-label={t('place.reviews.galleryViewerAlt')}
          className="fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center"
          onClick={closeLightbox}
        >
          {/* 상단 닫기 버튼·카운터·사진 노트 */}
          <div className="absolute top-0 left-0 w-full z-[10000] bg-gradient-to-b from-black/80 to-transparent pointer-events-none">
            <div className="flex items-start gap-3 px-4 pb-4 pt-10 sm:pt-6 text-white">
              <div className="text-base font-bold tracking-widest pl-2 mt-2 shrink-0">
                {viewerIndex + 1} / {viewerImages.length}
              </div>
              {resolveEditorialReviewPhotoNoteText(viewerImages[viewerIndex]) ? (
                <div className="min-w-0 flex-1 pointer-events-auto">
                  <EditorialReviewPhotoNote image={viewerImages[viewerIndex]} variant="lightbox" />
                </div>
              ) : (
                <div className="min-w-0 flex-1" aria-hidden />
              )}
              <button
                onClick={closeLightbox}
                className="shrink-0 p-3 bg-white/20 hover:bg-white/30 rounded-full active:scale-95 transition-transform pointer-events-auto"
                aria-label={t('place.gallery.close')}
              >
                <X className="w-7 h-7" />
              </button>
            </div>
          </div>

          {/* 메인 이미지 */}
          <div className="relative w-full h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            {/* 배경 로딩 스피너 (이미지가 로드되는 동안 검게 보이지 않게) */}
            <div className="absolute inset-0 flex items-center justify-center -z-10">
               <div className="w-8 h-8 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
            </div>
            <img
              key={viewerIndex} // 키를 변경하여 재렌더링 유도
              src={viewerImages[viewerIndex]?.url || viewerImages[viewerIndex]?.publicUrl || viewerImages[viewerIndex]}
              alt={t('place.reviews.galleryViewerAlt')}
              className="max-w-full max-h-full object-contain select-none"
              loading="lazy"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = 'https://placehold.co/800x600?text=Error';
              }}
            />

            {/* 이전/다음 버튼 (여러 장일 때만 렌더링) */}
            {viewerImages.length > 1 && (
              <>
                <button
                  onClick={prevImage}
                  className="absolute left-2 md:left-8 p-3 bg-black/40 hover:bg-black/80 text-white rounded-full active:scale-95 transition-all"
                >
                  <ChevronLeft className="w-7 h-7" />
                </button>
                <button
                  onClick={nextImage}
                  className="absolute right-2 md:right-8 p-3 bg-black/40 hover:bg-black/80 text-white rounded-full active:scale-95 transition-all"
                >
                  <ChevronRight className="w-7 h-7" />
                </button>
              </>
            )}
          </div>

          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[10000] flex justify-center bg-gradient-to-t from-black/80 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-8"
            onClick={(e) => e.stopPropagation()}
          >
            <ReviewLightboxImageCredit key={viewerIndex} img={viewerImages[viewerIndex]} />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default ReviewsTab;
