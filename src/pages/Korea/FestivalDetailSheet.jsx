import React, {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { lazyDefault as lazy } from '../../shared/lib/lazyDefault.js';
import { flushSync } from 'react-dom';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Expand,
  Loader2,
  Phone,
  Route,
  Star,
  X,
} from 'lucide-react';
import {
  fetchTourApiFestivalDetail,
  fetchTourApiFestivalImages,
} from '../../utils/fetchTourApiFestivals';
import AppOutlineBackButton from '../../shared/navigation/AppOutlineBackButton';
import { useLightboxHistory } from '../../shared/useLightboxHistory';
import { useGateoPhotoLightboxA11y } from '../../shared/useGateoPhotoLightboxA11y';
import { consumeGateoPhotoLightboxEscapeHandled } from '../../shared/gateoPhotoLightboxLayer';
import { useTrustBarOverlayLockEffect } from '../../shared/hooks/useTrustBarOverlayLockEffect.js';
import { OutboundSearchButtons } from '../../shared/outbound/OutboundSearchButtons.jsx';
import { useLocale } from '../../i18n/LocaleProvider';
import { koreanApiTextProps } from '../../i18n/koreanApiText';
import { localizedPackageCtaLabel } from '../../i18n/exploreUi';
import {
  localizedHubLabel,
  localizedScenicMajorRegion,
} from '../../i18n/koreaRegionLabels';
import {
  fetchFestivalVideos,
  fetchFestivalVideosCacheOnly,
  FESTIVAL_VIDEOS_MAX,
  FESTIVAL_VIDEOS_PAGE,
} from '../../utils/fetchFestivalVideos';
import { decodeHtmlEntities } from '../../utils/decodeHtmlEntities';
import { fetchNearbyTourAttractions } from '../../utils/fetchNearbyTourAttractions';
import { readNearbyAttractionCache } from './lib/nearbyAttractionCache';
import { beginFestivalRestaurantLoad } from './lib/festivalRestaurantLoad.js';
import {
  fetchNearbyTourRestaurants,
  RESTAURANT_CONTENT_TYPE_ID,
} from '../../utils/fetchNearbyTourRestaurants';
import {
  CULTURE_CONTENT_TYPE_ID,
  fetchNearbyTourCulture,
  fetchNearbyTourLeports,
  LEPORTS_CONTENT_TYPE_ID,
} from '../../utils/fetchNearbyTourLeisureCulture';
import {
  COURSE_CONTENT_TYPE_ID,
  fetchNearbyTourCourses,
} from '../../utils/fetchNearbyTourCourses';
import { fetchTourApiCourseDetail } from '../../utils/fetchTourApiCourses';
import { listKoreaScenicSpots } from '../Home/lib/koreaScenicSpots';
import FestivalDetailProse from './FestivalDetailProse';
import FestivalDetailReviewsSection from './FestivalDetailReviewsSection.jsx';
import {
  groupNearbySpotsWithLocalScenic,
  isNearbyAttractionRowClickable,
  mergeNearbyRowWithLocalScenicDetail,
} from '../Home/lib/koreaLocalScenicLists';
import { resolveCityAttractionHub } from '../Home/lib/cityAttractionHubs.js';
import { setPlaceReturnTo } from '../Home/lib/placeReturnTo.js';
import {
  festivalCityPlaceFromCross,
  festivalCityPlaceHref,
} from './lib/festivalCityPlaceLink.js';
import {
  applyFestivalSheetPlaceScroll,
  clearFestivalSheetPlaceScroll,
  festivalSheetPlaceScrollSettled,
  peekFestivalSheetPlaceScroll,
  rememberFestivalSheetPlaceScroll,
} from './lib/festivalSheetPlaceScroll.js';
import {
  mergeFestivalNearbySights,
  nearbySightStableKey,
  mergeNearbyTourAttractionSpots,
  nextNearbySightsBaseline,
  rankMooniNearbySights,
  resolveFestivalNearbySightsPresentation,
  stripTrailingHubName,
} from './lib/festivalNearbySights.js';
import {
  FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE,
  FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP,
} from './lib/festivalDetailBottomSectionOrder.js';
import {
  nearbySightsMoreButtonRevealCount,
  shouldShowFestivalNearbySightsMoreButton,
} from './lib/festivalNearbySightsExpand.js';
import {
  hiddenOrdinaryNearbySightKeys,
  ordinaryNearbySightCount,
} from './lib/festivalNearbySightsCollapse.js';
import {
  captureNearbyLoadMoreScrollAnchor,
  resolveNearbyLoadMorePinTargetScrollTop,
  startNearbyLoadMoreScrollPin,
} from './lib/festivalSheetNearbyScroll.js';
import {
  fetchKoreaTourAttractionFirstImagesByIds,
  peekKoreaTourAttractionFirstImagesByIds,
  rememberKoreaTourAttractionFirstImage,
  rememberKoreaTourAttractionFirstImageMiss,
} from '../Home/lib/koreaTourAttractions';
import { fetchTourApiFirstImage } from '../../utils/fetchTourApiAttractionDetail';
import {
  mergeNearbyItemImages,
  missingNearbySightImageIds,
  nearbyRowThumbCandidateUrls,
  nearbySightIdsWithoutDisplayableThumb,
  nearbySightImagePending,
  usableNearbyImageUrl,
} from './lib/nearbySightImages.js';
import { scenicRegionForAreaCode } from '../Home/lib/koreaTourAttractionMap';
import {
  festivalMapTitle,
  formatScenicSpotPlaceLabel,
} from '../Home/lib/scenicSpotPlaceLabel.js';
import { resolveFestivalThemeCrossLinks } from '../Home/lib/koreaThemeCrossLinks';
import { pushThemeNavBack } from '../Home/lib/koreaThemeNavBack';
import { buildMrtTnaSearchMoreUrl } from '../../utils/fetchMrtTnas';
import FestivalStayStrip from './FestivalStayStrip';
import { FESTIVAL_LODGING_EVENT, FESTIVAL_LODGING_SECTION_ID } from '../../shared/korea/mooniKoreaFestivalAssist.js';
import FestivalTnaStrip from './FestivalTnaStrip';
import { useFestivalMooniEntry } from './FestivalMooniEntry.jsx';
import { festivalDetailSummaryWillRender } from './lib/festivalMooniFabVisibility.js';
import { trackMooniOpenIfRising } from '../../shared/analytics/trackEvent.js';
import { FestivalBookingActions } from './FestivalBookingActions.jsx';
import { FestivalDetailFirstSummary } from './FestivalDetailFirstSummary.jsx';
import FestivalAccessCard from './FestivalAccessCard.jsx';
import FestivalMooniInlineButton from './FestivalMooniInlineButton.jsx';
import { isGateoNearbyCardsEnabled } from '../../shared/gateoFeatureFlags.js';
import ShareToFriendButton from '../../shared/share/ShareToFriendButton.jsx';
import FestivalNearbyCardsSection from './components/FestivalNearbyCardsSection.jsx';
import { nearbyCardThumbUrls } from './components/FestivalNearbyPhotoCard.jsx';
import { formatFestivalDistKm } from './lib/formatFestivalDistKm.js';

// Static env compare so a flag-OFF production build drops the road chunk.
const FestivalRoadBlock =
  import.meta.env.VITE_GATEO_FESTIVAL_ROAD === '1'
    ? lazy(() => import('./FestivalRoadBlock.jsx'))
    : null;
import { FestivalDetailOverviewCollapse } from './FestivalDetailOverviewCollapse.jsx';
import {
  earliestBookingVerifiedDate,
  getVisibleBookingLinks,
  shouldHideOfficialHomepage,
} from './lib/festivalBookingLinks.js';
import {
  buildFestivalDetailSummary,
  localizeFestivalDetailField,
} from './lib/festivalDetailSummary.js';
import { festivalLngLat } from './koreaFestivalCorridors';
import { detectSidoCode } from './festivalRegionTags';
import { rankSpotsByDistance } from '../KoreaTheme/nearbyScenicRank';
import { resolveListImageUrl } from '../../utils/listImageUrl';
import ThemeSpotDetailModal from '../KoreaTheme/ThemeSpotDetailModal';
import {
  loadScenicFavorites,
  toggleScenicFavorite,
} from '../KoreaTheme/scenicPersonalStore';
import CourseDetailModal from '../KoreaTheme/CourseDetailModal';
import { useLightboxPinchTransform } from '../../components/PlaceCard/common/useLightboxPinchTransform';
import { resetIosZoomAfterInput } from '../../shared/lib/mobileViewport';
import {
  FESTIVAL_TOURAPI_INFO_INTRO,
  FESTIVAL_TOURAPI_INFO_PROGRAM,
} from './festivalTourApiMatchLabels';
import {
  FestivalDetailAsOfLine,
  FestivalEndedBadge,
  isFestivalEnded,
} from './festivalDeepLinkItem';
import { FestivalDetailPhotoFallback } from './festivalListThumbBox.jsx';
import { FestivalPhotoFrame } from './festivalPhotoFrame';
import { shouldShowFestivalNearbyListSection } from './lib/festivalDetailSectionGate.js';
import { formatFestivalPhotoCreditLine } from './festivalPhotoCredit.js';
import {
  detectPosterEditionYear,
  festivalEditionYearFromEventFields,
  festivalEditionYearFromStart,
  festivalPosterMetaAtIndex,
  reorderFestivalGallerySlides,
  shouldMarkPriorEditionPosterMeta,
} from './lib/festivalPosterEdition.js';
import { resolveFestivalPublicHomepage, preferHttpsFestivalHomepage } from './lib/festivalPublicHomepage.js';
import { queryFestivalHeroImg, useFestivalHeroPhotoDecoded } from './useFestivalHeroPhotoDecoded.js';
import { isFestivalPhotoDecoded } from './festivalPhotoFrame.js';
import { loadNearbyParkingFacts } from './lib/festivalNearbyParking.js';
import {
  FestivalHeroThumbStrip,
  festivalHeroStripMode,
  canOpenFestivalLightbox,
  festivalLightboxSlides,
  stepFestivalLightbox,
} from './festivalHeroThumbs';
import { FestivalHeroPhoto } from './festivalHeroPhoto';
import {
  festivalEditionEndedForItem,
  festivalOmitsOfficialEventHours,
  getManualFestivalEntry,
  isManualFestivalContentId,
  manualFestivalTourDetail,
} from './manualFestivalEntries';
import { formatFestivalEditionDateRange } from './festivalDateFilter.js';
import { scrollFestivalOverviewToTop } from './festivalSheetOverviewScroll.js';
import {
  isHttpOnlyHomepage,
  markFestivalSheetExternalReturn,
} from './lib/festivalHomepageProtocol.js';
import { useFestivalSheetInteractionRestore } from './useFestivalSheetInteractionRestore.js';
import { runFestivalSheetInteractionRestore } from './lib/festivalSheetInteractionRestore.js';

const FESTIVAL_SHEET_OVERLAY_WRAP =
  'fixed inset-0 z-40 flex items-end md:items-stretch justify-center p-0 md:py-2 md:px-3 lg:px-4 pointer-events-none';
const FESTIVAL_SHEET_SCRIM =
  'absolute inset-0 pointer-events-auto cursor-default border-0 bg-stone-900/30 backdrop-blur-sm';

const COURSES_PATH = '/korea/theme/courses';
const FESTIVAL_RETURN = '/korea';
const SCENIC_LIST_LIMIT = 8;
const NEARBY_SIGHTS_RADIUS_KM = 8;
const NEARBY_SIGHTS_RADIUS_EXPANDED_KM = 50;
const NEARBY_SIGHTS_LIMIT = 8;
const NEARBY_SIGHTS_LIMIT_EXPANDED = 40;
const NEARBY_SIGHTS_INITIAL_VISIBLE = FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE;
const NEARBY_SIGHTS_VISIBLE_STEP = FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP;

function nearbySightsFetchOpts(expanded) {
  return expanded
    ? {
        radiusKm: NEARBY_SIGHTS_RADIUS_EXPANDED_KM,
        limit: NEARBY_SIGHTS_LIMIT_EXPANDED,
      }
    : { radiusKm: NEARBY_SIGHTS_RADIUS_KM, limit: NEARBY_SIGHTS_LIMIT };
}
const PHOTO_SWIPE_THRESHOLD_PX = 48;
const PHOTO_SWIPE_DIRECTION_RATIO = 1.25;
const LIGHTBOX_TAP_SLOP_PX = 18;
const lightboxTouchHandled = new WeakMap();

/** object-contain box. The swipe layer covers the letterbox, so a click never reaches the root scrim. */
function lightboxTapOutsidePaintedPhoto(swipeEl, x, y) {
  const img = swipeEl?.querySelector?.('img');
  if (!img?.naturalWidth || !img.naturalHeight) return false;
  const box = img.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return false;
  const fit = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const paintedW = img.naturalWidth * fit;
  const paintedH = img.naturalHeight * fit;
  const left = box.left + (box.width - paintedW) / 2;
  const top = box.top + (box.height - paintedH) / 2;
  return x < left || x > left + paintedW || y < top || y > top + paintedH;
}

function festivalImage(item) {
  return item?.firstimage || item?.imageUrl || item?.firstimage2 || '';
}

function pickFirst(data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  return items[0] || null;
}

function toHttps(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.startsWith('//')) return `https:${s}`;
  if (!/^https?:\/\//i.test(s)) return '';
  return s.replace(/^http:\/\//i, 'https://');
}

function stripHtml(raw) {
  return String(raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanUrlCandidate(raw) {
  return String(raw || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .trim()
    .replace(/[),\];.'"”’]+$/g, '');
}

function normalizeHomepage(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';

  const href = s.match(/href=["']([^"']+)["']/i)?.[1];
  if (href) {
    const fromHref = cleanUrlCandidate(href);
    if (/^https?:\/\//i.test(fromHref)) return fromHref;
    if (/^[\w.-]+\.[\w.-]+/.test(fromHref)) return `https://${fromHref}`;
  }

  const urlInText = s.match(/https?:\/\/[^\s<>"']+/i)?.[0];
  if (urlInText) return cleanUrlCandidate(urlInText);

  const candidate = cleanUrlCandidate(stripHtml(s));
  if (!candidate) return '';
  if (/^https?:\/\//i.test(candidate)) return candidate;
  if (/^[\w.-]+\.[\w.-]+(?:\/\S*)?$/.test(candidate)) {
    return `https://${candidate}`;
  }
  return '';
}

function normalizeCompareText(raw) {
  return stripHtml(raw)
    .replace(/\s+/g, '')
    .toLowerCase();
}

function textsEqual(a, b) {
  const left = normalizeCompareText(a);
  const right = normalizeCompareText(b);
  return Boolean(left) && left === right;
}

/** 개요 ↔ 행사소개: 동일하거나 한쪽이 다른 쪽을 포함하면 중복으로 본다. */
function textsSimilarOrEqual(a, b) {
  const left = normalizeCompareText(a);
  const right = normalizeCompareText(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 40 && right.includes(left)) return true;
  if (right.length >= 40 && left.includes(right)) return true;
  return false;
}

function collectImageUrls(imageData, fallbackUrl) {
  return collectFestivalGallerySlides(imageData, fallbackUrl).map((row) => row.url);
}

function collectFestivalGallerySlides(imageData, fallbackUrl) {
  const slides = [];
  const seen = new Set();
  const push = (raw, caption = '') => {
    const url = toHttps(raw);
    if (!url || seen.has(url)) return;
    seen.add(url);
    slides.push({
      url,
      caption: String(caption || '').trim(),
    });
  };
  const items = Array.isArray(imageData?.items) ? imageData.items : [];
  for (const it of items) {
    const caption = String(it?.imgname || it?.imgName || it?.title || '').trim();
    push(it?.imageUrl || it?.originimgurl || it?.smallimageurl || it?.firstimage, caption);
  }
  push(fallbackUrl, '');
  return slides;
}

function DetailRow({ label, children, prose = false, highlight = false }) {
  if (!children) return null;
  const body =
    prose && typeof children === 'string' ? (
      <FestivalDetailProse
        text={children}
        variant={highlight ? 'overview' : 'body'}
      />
    ) : (
      <div className="text-sm md:text-[15px] text-stone-700 leading-relaxed md:leading-relaxed whitespace-pre-wrap break-keep">
        {children}
      </div>
    );
  return (
    <div
      className={
        highlight
          ? 'space-y-2 rounded-2xl border border-stone-200/90 bg-gradient-to-b from-amber-50/50 to-stone-50/80 px-3.5 py-3'
          : 'space-y-0.5'
      }
    >
      <p className="text-[10px] md:text-[11px] font-bold tracking-widest text-stone-400 uppercase">
        {label}
      </p>
      {body}
    </div>
  );
}

const TAB_INFO = 'info';
const TAB_PROGRAM = 'program';
const TAB_PHOTOS = 'photos';
const TAB_READING = 'reading';

function youtubeThumb(videoId) {
  const id = String(videoId || '').trim();
  if (!id) return '';
  return `https://img.youtube.com/vi/${id}/mqdefault.jpg`;
}

function festivalSearchQuery(title) {
  let s = String(title || '').trim();
  if (!s) return '';
  // 검색용: 「2026 …」「제22회 …」「00회 …」접두 제거
  s = s.replace(/^(?:19|20)\d{2}\s*년?\s*/u, '');
  s = s.replace(/^제?\s*\d{1,3}\s*회\s*/u, '');
  s = s.trim();
  return s || String(title || '').trim();
}

function formatDistKm(km) {
  return formatFestivalDistKm(km);
}

const festivalNearbyCardsEnabled = isGateoNearbyCardsEnabled();

const NEARBY_ATTRACTION_TYPE_LABELS = new Map([
  ['A02020700', '공원'],
  ['A02020600', '테마파크'],
  ['A02010800', '사찰'],
  ['A02010700', '유적'],
  ['A02010100', '고궁'],
  ['A02010300', '성문'],
  ['A02010900', '성지'],
  ['A01011200', '해변'],
  ['A01011100', '해안'],
  ['A01010400', '산'],
  ['A01011300', '섬'],
  ['A01011400', '포구'],
  ['A01011800', '강'],
  ['A01010500', '생태'],
  ['A01010700', '수목원'],
  ['A01010600', '휴양림'],
  ['A02030100', '체험'],
  ['A02030200', '체험'],
  ['A02030400', '체험'],
  ['A02030600', '거리'],
  ['A02050600', '건축'],
  ['A02050200', '전망대'],
  ['A02050100', '다리'],
  ['A02050300', '분수'],
  ['A02020200', '관광단지'],
  ['A02020300', '온천'],
  ['A02020800', '유람선'],
]);

function nearbyAttractionTypeLabel(spot) {
  if (String(spot?.contentTypeId || spot?.contenttypeid || '').trim() !== '12') {
    return '';
  }
  return NEARBY_ATTRACTION_TYPE_LABELS.get(String(spot?.cat3 || '').trim().toUpperCase()) || '';
}

function nearbyDistanceBandLimit(distKm) {
  if (!Number.isFinite(distKm)) return 'unknown';
  return Math.max(5, Math.ceil(distKm / 5) * 5);
}

function nearbyDistanceBandTitle(limit) {
  return limit === 'unknown' ? '거리 미상' : `${limit}km 이내`;
}

function nearbyListRowsWithBandsForVisibility(items, hiddenKeys) {
  const rows = [];
  let lastBand = null;
  /** @type {{ kind: 'band', key: string, title: string } | null} */
  let pendingBand = null;
  for (const spot of items || []) {
    const band = nearbyDistanceBandLimit(spot?.distKm);
    const hidden = hiddenKeys?.has(nearbySightStableKey(spot));
    if (band !== lastBand) {
      pendingBand = {
        kind: 'band',
        key: `band-${band}-${rows.length}`,
        title: nearbyDistanceBandTitle(band),
      };
      lastBand = band;
    }
    if (!hidden && pendingBand) {
      rows.push(pendingBand);
      pendingBand = null;
    }
    rows.push({ kind: 'spot', spot });
  }
  return rows;
}

function nearbyPlaceLabel(spot) {
  return String(spot?.locality || spot?.region || '').trim();
}

function nearbyThumbUrls(spot, extraThumb) {
  return nearbyRowThumbCandidateUrls(spot, extraThumb);
}

function NearbyThumbPlaceholder() {
  return (
    <div
      className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl"
      data-nearby-thumb="empty"
    >
      <FestivalDetailPhotoFallback size="sm" />
    </div>
  );
}

function NearbyThumbSkeleton() {
  return (
    <div
      className="h-[72px] w-[72px] shrink-0 rounded-xl bg-stone-200 animate-pulse"
      data-nearby-thumb="pending"
      data-nearby-thumb-pending=""
      aria-hidden="true"
    />
  );
}

function NearbyRowThumb({ spot, extraThumb, imagePending = false }) {
  const urls = nearbyThumbUrls(spot, extraThumb);
  const urlKey = urls.join('\n');
  const [thumbIndex, setThumbIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [seenKey, setSeenKey] = useState(urlKey);
  if (seenKey !== urlKey) {
    setSeenKey(urlKey);
    setThumbIndex(0);
    setReady(false);
  }
  if (!urls.length) {
    if (imagePending) return <NearbyThumbSkeleton />;
    return <NearbyThumbPlaceholder />;
  }
  if (thumbIndex >= urls.length) {
    if (imagePending) return <NearbyThumbSkeleton />;
    return <NearbyThumbPlaceholder />;
  }
  const thumb = urls[thumbIndex];
  return (
    <span
      className="relative block h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-stone-200"
      data-nearby-thumb={ready ? 'photo' : 'pending'}
    >
      {ready ? null : (
        <span
          className="absolute inset-0 z-[1] animate-pulse bg-stone-200"
          data-nearby-thumb="pending"
          data-nearby-thumb-pending=""
          aria-hidden="true"
        />
      )}
      <FestivalPhotoFrame
        key={thumb}
        src={thumb}
        alt=""
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        className="relative h-[72px] w-[72px] object-cover"
        fallback={
          thumbIndex + 1 < urls.length ? (
            <NearbyThumbSkeleton />
          ) : (
            <NearbyThumbPlaceholder />
          )
        }
        onLoaded={() => setReady(true)}
        onFailed={() => {
          setReady(false);
          setThumbIndex((i) => i + 1);
        }}
      />
    </span>
  );
}

function nearbySightTitle(spot) {
  const hubName = spot?.hubId ? resolveCityAttractionHub(spot.hubId)?.name : '';
  return stripTrailingHubName(spot?.name, hubName);
}

const NEARBY_ATTRACTION_ROW_BASE =
  'flex w-full gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-2.5 text-left';
const NEARBY_ATTRACTION_ROW_CLICKABLE = `${NEARBY_ATTRACTION_ROW_BASE} focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/90 focus-visible:ring-offset-1 [@media(hover:hover)]:hover:bg-amber-50 [@media(hover:hover)]:hover:border-amber-300 transition-colors`;

function NearbyAttractionRow({
  spot,
  extraThumb,
  imagePending = false,
  onSelect,
  collapseHidden = false,
}) {
  const dist = formatDistKm(spot.distKm);
  const place = nearbyPlaceLabel(spot);
  const rankBlurb = String(spot?.rankBlurb || '').trim();
  const title = nearbySightTitle(spot);
  const typeLabel = nearbyAttractionTypeLabel(spot);
  const clickable =
    Boolean(spot?.placeSlug) || isNearbyAttractionRowClickable(spot);
  const Inner = clickable ? 'button' : 'div';
  const innerProps = clickable
    ? {
        type: 'button',
        onClick: (event) => {
          onSelect?.(mergeNearbyRowWithLocalScenicDetail(spot));
          event.currentTarget.blur();
        },
      }
    : {};
  return (
    <li
      data-nearby-attraction-row=""
      data-nearby-row-key={String(spot?.contentId || spot?.id || title || '').trim()}
      className={collapseHidden ? 'hidden' : undefined}
      aria-hidden={collapseHidden || undefined}
    >
      <Inner
        {...innerProps}
        tabIndex={clickable ? undefined : -1}
        className={
          clickable
            ? NEARBY_ATTRACTION_ROW_CLICKABLE
            : `${NEARBY_ATTRACTION_ROW_BASE} outline-none`
        }
      >
        <NearbyRowThumb spot={spot} extraThumb={extraThumb} imagePending={imagePending} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-x-2">
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-stone-800 leading-snug break-keep">
              {title}
            </span>
            {typeLabel ? (
              <span className="shrink-0 text-[11px] font-semibold text-amber-700 break-keep">
                {typeLabel}
              </span>
            ) : null}
            {rankBlurb ? (
              <span className="shrink-0 text-[11px] font-semibold text-stone-500 break-keep">
                {rankBlurb}
              </span>
            ) : null}
            {dist ? (
              <span className="shrink-0 rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-stone-600">
                {dist}
              </span>
            ) : null}
          </span>
          {!rankBlurb && place ? (
            <span className="mt-0.5 block text-[11px] text-stone-500 tabular-nums break-keep">
              {place}
            </span>
          ) : null}
        </span>
      </Inner>
    </li>
  );
}

function scenicSpotFavoriteKey(spot) {
  if (!spot) return '';
  return String(spot.id || spot.contentId || '').trim();
}

function toNearbyModalSpot(spot) {
  if (!spot) return null;
  const merged = mergeNearbyRowWithLocalScenicDetail(spot);
  const place = nearbyPlaceLabel(merged);
  return {
    id: merged.id || merged.contentId,
    name: merged.name,
    subtitle: [place, formatDistKm(merged.distKm)].filter(Boolean).join(' · '),
    blurb: merged.blurb,
    placeSlug: merged.placeSlug,
    contentId: merged.contentId,
    contentTypeId: merged.contentTypeId || null,
    hubId: merged.hubId,
    region: merged.region,
    nameEn: merged.attractionNameEn || null,
    lat: merged.lat,
    lng: merged.lng,
    areaCode: merged.areaCode,
    overview: merged.overview,
    galleryUrls: merged.galleryUrls,
    imageUrl: merged.imageUrl || merged.firstImage,
    addr1: merged.addr1,
    homepage: merged.homepage,
  };
}

function naverSearchUrl(title) {
  const q = festivalSearchQuery(title);
  if (!q) return '';
  return `https://search.naver.com/search.naver?query=${encodeURIComponent(q)}`;
}

function googleSearchUrl(title) {
  const q = festivalSearchQuery(title);
  if (!q) return '';
  return `https://www.google.com/search?q=${encodeURIComponent(q)}&hl=ko`;
}

function toScenicModalSpot(spot, locale = 'ko') {
  if (!spot) return null;
  return {
    id: spot.id || spot.contentId,
    name: spot.name,
    subtitle:
      formatScenicSpotPlaceLabel(spot, locale) ||
      localizedScenicMajorRegion(locale, spot.region) ||
      spot.region ||
      '',
    blurb: spot.blurb,
    placeSlug: spot.placeSlug,
    contentId: spot.contentId,
    contentTypeId: '12',
    hubId: spot.hubId,
    region: spot.region,
    locality: spot.locality,
    areaLabel: spot.areaLabel,
    areaCode: spot.areaCode || null,
    nameEn: spot.attractionNameEn || null,
    lat: spot.lat,
    lng: spot.lng,
  };
}

function FestivalDetailPending({ label, onClose }) {
  return (
    <div className={FESTIVAL_SHEET_OVERLAY_WRAP} role="presentation">
      <button
        type="button"
        data-festival-sheet-scrim=""
        className={FESTIVAL_SHEET_SCRIM}
        aria-label={label}
        onClick={onClose}
      />
      <div
        className="relative z-10 pointer-events-auto flex w-full max-w-lg md:max-w-6xl xl:max-w-7xl max-h-[100dvh] md:my-0 md:h-full md:max-h-none flex-col overflow-hidden rounded-t-3xl md:rounded-3xl border border-stone-200 bg-white text-stone-900 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-busy="true"
        aria-label={label}
      >
        <div className="flex items-center gap-2 px-5 py-8 text-sm text-stone-500">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          {label}
        </div>
      </div>
    </div>
  );
}

/**
 * @param {{
 *   item?: Record<string, unknown> | null,
 *   pending?: boolean,
 *   prefetchedTourDetail?: object | null,
 *   favorited?: boolean,
 *   onToggleFavorite?: (item: Record<string, unknown>) => void,
 *   onClose: () => void,
 * }} props
 */
export default function FestivalDetailSheet({
  item,
  pending = false,
  prefetchedTourDetail = null,
  favorited = false,
  onToggleFavorite,
  onClose,
  onOpenHub,
  festivalPool = undefined,
}) {
  const { t } = useTranslation();
  useTrustBarOverlayLockEffect(true);
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { isEnglish, locale } = useLocale();
  const koText = koreanApiTextProps(isEnglish);
  const festivalModuleLabel = t('korea.theme.nav.module.festival');
  const nearbyEyebrow = useCallback(
    (spot) => {
      const typeId = String(spot?.contentTypeId || '');
      if (typeId === RESTAURANT_CONTENT_TYPE_ID) {
        return t('korea.festival.detail.nearEyebrowFood');
      }
      if (typeId === LEPORTS_CONTENT_TYPE_ID) {
        return t('korea.festival.detail.nearEyebrowLeports');
      }
      if (typeId === CULTURE_CONTENT_TYPE_ID) {
        return t('korea.festival.detail.nearEyebrowCulture');
      }
      if (typeId === COURSE_CONTENT_TYPE_ID) {
        return t('korea.festival.detail.nearEyebrowCourse');
      }
      return t('korea.festival.detail.nearEyebrowAttraction');
    },
    [t],
  );
  const [intro, setIntro] = useState(null);
  const [common, setCommon] = useState(null);
  const [infoItems, setInfoItems] = useState([]);
  const [imageUrls, setImageUrls] = useState([]);
  const [heroStrip, setHeroStrip] = useState({ loadedCount: 0, loadedUrls: [], failedUrls: [] });
  const [imageCredits, setImageCredits] = useState([]);
  const [imageCaptions, setImageCaptions] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [heroReady, setHeroReady] = useState(false);
  const heroColRef = useRef(null);
  const heroColMin = useRef(0);
  const detailSlotRef = useRef(null);
  const detailMinPx = useRef(0);
  const detailMinOwner = useRef('');
  const imageOwnerRef = useRef('');
  const [detailError, setDetailError] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const heroUrlForDecodeProbe = imageUrls[activeImage] || imageUrls[0] || '';
  const heroPhotoDecoded = useFestivalHeroPhotoDecoded(heroUrlForDecodeProbe, locale);
  const [heroNaturalAspect, setHeroNaturalAspect] = useState(null);

  useLayoutEffect(() => {
    if (!heroPhotoDecoded) {
      setHeroNaturalAspect(null);
      return undefined;
    }
    const img = queryFestivalHeroImg();
    if (!isFestivalPhotoDecoded(img)) {
      setHeroNaturalAspect(null);
      return undefined;
    }
    setHeroNaturalAspect(img.naturalWidth / img.naturalHeight);
    return undefined;
  }, [heroPhotoDecoded, heroUrlForDecodeProbe, activeImage]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_INFO);
  const [videos, setVideos] = useState([]);
  const [videosLoading, setVideosLoading] = useState(false);
  const [videosError, setVideosError] = useState('');
  const [videosCacheCheckedFor, setVideosCacheCheckedFor] = useState('');
  const [videosFullFetchFor, setVideosFullFetchFor] = useState('');
  const [videosLoadSettled, setVideosLoadSettled] = useState(false);
  const [videosKnownEmptyFromCache, setVideosKnownEmptyFromCache] = useState(false);
  const [videosUserEmptyOnTab, setVideosUserEmptyOnTab] = useState(false);
  const [videosInvokeFailed, setVideosInvokeFailed] = useState(false);
  const [videosExpanded, setVideosExpanded] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [mooniOpen, setMooniOpen] = useState(false);
  const mooniWasOpenRef = useRef(false);
  const [nearbySpots, setNearbySpots] = useState([]);
  const nearbySpotsRef = useRef(nearbySpots);
  nearbySpotsRef.current = nearbySpots;
  const [nearbySightsExpanded, setNearbySightsExpanded] = useState(false);
  const [expandedNearbyBundleIds, setExpandedNearbyBundleIds] = useState(() => new Set());
  const [nearbySightsVisibleCount, setNearbySightsVisibleCount] = useState(
    NEARBY_SIGHTS_INITIAL_VISIBLE,
  );
  const [nearbySightsBaseline, setNearbySightsBaseline] = useState(null);
  const [nearbyStatus, setNearbyStatus] = useState('idle');
  const [nearbyParking, setNearbyParking] = useState([]);
  const [nearbyParkingReady, setNearbyParkingReady] = useState(false);
  const nearbyCacheOwnerRef = useRef('');
  const nearbyCacheKey = `${item?.contentId || ''}:${item?.mapx || ''}:${item?.mapy || ''}`;
  if (nearbyCacheOwnerRef.current !== nearbyCacheKey) {
    nearbyCacheOwnerRef.current = nearbyCacheKey;
    const cachedPt = festivalLngLat(item?.mapx, item?.mapy);
    const cachedSpots = cachedPt
      ? readNearbyAttractionCache({
        lat: cachedPt.lat,
        lng: cachedPt.lng,
        ...nearbySightsFetchOpts(false),
      })
      : null;
    if (cachedSpots) {
      setNearbySpots(cachedSpots);
      setNearbyStatus(cachedSpots.length ? 'ok' : 'empty');
    } else if (nearbyCacheKey) {
      setNearbySpots([]);
      setNearbyStatus(cachedPt ? 'idle' : 'nocoords');
    }
  }
  const [nearbyThumbById, setNearbyThumbById] = useState(() => new Map());
  const [nearbyImageMiss, setNearbyImageMiss] = useState(() => new Set());
  const [scenicFavoriteVersion, setScenicFavoriteVersion] = useState(0);
  const scenicFavoriteIds = useMemo(
    () => new Set(loadScenicFavorites().map((r) => String(r.id))),
    [scenicFavoriteVersion],
  );
  const handleScenicSpotFavorite = useCallback((spot) => {
    toggleScenicFavorite(spot);
    setScenicFavoriteVersion((v) => v + 1);
  }, []);
  const [nearbyFood, setNearbyFood] = useState([]);
  const [nearbyFoodStatus, setNearbyFoodStatus] = useState('idle');
  const [nearbyLeports, setNearbyLeports] = useState([]);
  const [nearbyLeportsStatus, setNearbyLeportsStatus] = useState('idle');
  const [nearbyCulture, setNearbyCulture] = useState([]);
  const [nearbyCultureStatus, setNearbyCultureStatus] = useState('idle');
  const [nearbyCourses, setNearbyCourses] = useState([]);
  const [nearbyCoursesStatus, setNearbyCoursesStatus] = useState('idle');
  const [stayStripStatus, setStayStripStatus] = useState('idle');
  const [tnaStripStatus, setTnaStripStatus] = useState('idle');
  useEffect(() => {
    setStayStripStatus('idle');
    setTnaStripStatus('idle');
  }, [item?.contentId]);
  const [selectedNearby, setSelectedNearby] = useState(null);
  const [selectedScenic, setSelectedScenic] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseDetail, setCourseDetail] = useState(null);
  const [courseDetailLoading, setCourseDetailLoading] = useState(false);
  const sheetScrollRef = useRef(null);
  const nearbyLoadMoreScrollRestoreRef = useRef(null);
  const nearbyLoadMoreScrollPinCancelRef = useRef(null);
  const heroSwipeStartRef = useRef(null);
  const lightboxSwipeStartRef = useRef(null);
  const lightboxRootRef = useRef(null);
  const lightboxTouchRef = useRef(null);
  const suppressHeroTapRef = useRef(false);
  const tabListRef = useRef(null);
  const overviewScrollPendingRef = useRef(false);
  const detailFetchGenRef = useRef(0);

  const festivalAreaCode = useMemo(() => {
    // searchFestival2 응답에 areaCode가 비는 경우가 많아 addr1 시도 감지 폴백
    const code =
      item?.areaCode ?? item?.areacode ?? detectSidoCode(item?.addr1);
    return code != null ? String(code).trim() : '';
  }, [item?.areaCode, item?.areacode, item?.addr1]);

  const scenicRegion = useMemo(
    () => scenicRegionForAreaCode(festivalAreaCode),
    [festivalAreaCode],
  );
  const scenicRegionLabel = useMemo(
    () => localizedScenicMajorRegion(locale, scenicRegion),
    [locale, scenicRegion],
  );

  const scenicSpotsRanked = useMemo(() => {
    if (!scenicRegion) return [];
    const spots = listKoreaScenicSpots(scenicRegion);
    const origin = festivalLngLat(item?.mapx, item?.mapy);
    if (!origin) {
      return spots.slice(0, SCENIC_LIST_LIMIT).map((spot) => ({
        spot,
        km: null,
      }));
    }
    return rankSpotsByDistance(spots, origin.lat, origin.lng)
      .slice(0, SCENIC_LIST_LIMIT)
      .map(({ item: spot, km }) => ({
        spot,
        km: Number.isFinite(km) ? km : null,
      }));
  }, [scenicRegion, item?.mapx, item?.mapy]);

  const festivalCross = useMemo(
    () =>
      resolveFestivalThemeCrossLinks(item, {
        areaCode: festivalAreaCode,
        region: scenicRegion || undefined,
        utmContentPrefix: 'korea-festival-cross',
      }),
    [item, festivalAreaCode, scenicRegion],
  );

  const festivalTnaHref = festivalCross?.tna?.keyword
    ? buildMrtTnaSearchMoreUrl(festivalCross.tna.keyword)
    : '';
  const nearestHub = festivalCross?.nearbyHubs?.[0];
  const cityPlace = useMemo(
    () => festivalCityPlaceFromCross(festivalCross, item),
    [festivalCross, item],
  );
  const cityPlaceHref = festivalCityPlaceHref(cityPlace?.slug, isEnglish);
  const openCityPlace = useCallback(
    (event) => {
      if (event.defaultPrevented) return;
      if (
        event.button !== 0
        || event.metaKey
        || event.ctrlKey
        || event.shiftKey
        || event.altKey
      ) {
        return;
      }
      const contentId = String(item?.contentId || '').trim();
      if (contentId) rememberFestivalSheetPlaceScroll(sheetScrollRef.current, contentId);
      const returnTo = `${routeLocation.pathname}${routeLocation.search}` || '/korea';
      setPlaceReturnTo(returnTo);
      if (typeof onOpenHub !== 'function' || !cityPlace?.slug) return;
      event.preventDefault();
      onOpenHub(cityPlace.slug);
    },
    [cityPlace?.slug, item?.contentId, onOpenHub, routeLocation.pathname, routeLocation.search],
  );
  const nearbyGrouped = useMemo(() => {
    const pt = festivalLngLat(item?.mapx, item?.mapy);
    return groupNearbySpotsWithLocalScenic(nearbySpots, {
      hubId: nearestHub?.hubId,
      lat: pt?.lat,
      lng: pt?.lng,
      locale,
      areaCode: festivalAreaCode || undefined,
    });
  }, [nearbySpots, nearestHub?.hubId, item?.mapx, item?.mapy, locale, festivalAreaCode]);
  const nearbyFallbackCenters = useMemo(() => {
    const hub = nearestHub?.hubId ? resolveCityAttractionHub(nearestHub.hubId) : null;
    const lat = Number(hub?.lat);
    const lng = Number(hub?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [{ lat, lng }];
  }, [nearestHub?.hubId]);
  const nearbySightsMerged = useMemo(() => {
    const origin = festivalLngLat(item?.mapx, item?.mapy);
    return mergeFestivalNearbySights({
      scenicSpots: scenicSpotsRanked.map(({ spot }) => ({
        ...spot,
        locality:
          spot.locality ||
          [localizedScenicMajorRegion(locale, spot.region) || spot.region, spot.blurb]
            .filter(Boolean)
            .join(' · '),
      })),
      grouped: nearbyGrouped,
      origin,
      venue: {
        contentIds: [item?.venueContentId, intro?.venueContentId],
        eventPlace: String(intro?.eventplace || item?.eventplace || ''),
        addr: String(item?.addr1 || intro?.addr1 || ''),
      },
      fallbackCenters: nearbyFallbackCenters,
    });
  }, [
    scenicSpotsRanked,
    nearbyGrouped,
    nearbyFallbackCenters,
    item?.mapx,
    item?.mapy,
    item?.addr1,
    item?.eventplace,
    item?.venueContentId,
    intro?.eventplace,
    intro?.addr1,
    intro?.venueContentId,
    locale,
  ]);

  useLayoutEffect(() => {
    setNearbySightsBaseline((prev) =>
      nextNearbySightsBaseline(nearbySightsExpanded, nearbySightsMerged, prev),
    );
  }, [nearbySightsExpanded, nearbySightsMerged]);

  const nearbySights = useMemo(
    () =>
      resolveFestivalNearbySightsPresentation(
        nearbySightsExpanded,
        nearbySightsMerged,
        nearbySightsBaseline,
        nearbySightsVisibleCount,
      ),
    [
      nearbySightsExpanded,
      nearbySightsMerged,
      nearbySightsBaseline,
      nearbySightsVisibleCount,
    ],
  );
  const ordinaryNearbyTotal = ordinaryNearbySightCount(nearbySights.rest);
  const hiddenOrdinaryNearbyKeys = useMemo(
    () => hiddenOrdinaryNearbySightKeys(nearbySights.rest, nearbySightsVisibleCount),
    [nearbySights.rest, nearbySightsVisibleCount],
  );
  const toggleNearbyBundle = useCallback((listId) => {
    const id = String(listId || '').trim();
    if (!id) return;
    setExpandedNearbyBundleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const nearbyMissingImageKey = useMemo(() => {
    if (nearbyStatus === 'loading' || nearbyStatus === 'idle') return '';
    return missingNearbySightImageIds(nearbySights.items).join(',');
  }, [nearbySights.items, nearbyStatus]);

  useEffect(() => {
    const ids = nearbyMissingImageKey ? nearbyMissingImageKey.split(',').filter(Boolean) : [];
    if (!ids.length) return undefined;
    let cancelled = false;
    const spotById = new Map();
    for (const spot of nearbySights.items || []) {
      const id = String(spot?.contentId || '').trim();
      if (id) spotById.set(id, spot);
    }
    /** @type {Map<string, string>} */
    const localThumbById = new Map();
    const commitMisses = (missIds) => {
      const unique = [
        ...new Set(
          missIds.map((id) => String(id || '').trim()).filter((id) => /^\d{1,32}$/.test(id)),
        ),
      ];
      if (!unique.length) return;
      setNearbyImageMiss((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const id of unique) {
          if (next.has(id)) continue;
          next.add(id);
          changed = true;
          rememberKoreaTourAttractionFirstImageMiss(id);
        }
        return changed ? next : prev;
      });
    };
    const applyUrls = (entries) => {
      const usable = [];
      for (const [key, url] of entries) {
        const image = usableNearbyImageUrl(url);
        if (!image) continue;
        usable.push([String(key), image]);
      }
      if (!usable.length) return;
      for (const [key, image] of usable) {
        localThumbById.set(key, image);
      }
      setNearbyThumbById((prev) => {
        const next = new Map(prev);
        for (const [key, image] of usable) {
          next.set(key, image);
          rememberKoreaTourAttractionFirstImage(key, image);
        }
        return next;
      });
      setNearbyImageMiss((prev) => {
        if (![...prev].some((id) => usable.some(([key]) => key === id))) return prev;
        const next = new Set(prev);
        for (const [key] of usable) next.delete(key);
        return next;
      });
    };
    const liveTargetsFrom = (thumbMap) =>
      ids.filter(
        (id) =>
          nearbySightIdsWithoutDisplayableThumb([id], spotById, thumbMap).includes(id),
      );
    const peeked = peekKoreaTourAttractionFirstImagesByIds(ids);
    applyUrls([...peeked.entries()]);
    for (const [key, image] of peeked.entries()) {
      if (image) localThumbById.set(key, image);
    }
    (async () => {
      let dbMap = new Map();
      try {
        dbMap = (await fetchKoreaTourAttractionFirstImagesByIds(ids)) || new Map();
      } catch {
        dbMap = new Map();
      }
      if (cancelled) return;
      applyUrls([...dbMap.entries()]);
      for (const [key, image] of dbMap.entries()) {
        if (image) localThumbById.set(key, image);
      }
      const liveTargets = liveTargetsFrom(localThumbById);
      if (!liveTargets.length) {
        commitMisses(nearbySightIdsWithoutDisplayableThumb(ids, spotById, localThumbById));
        return;
      }
      const liveHits = await Promise.all(
        liveTargets.map(async (id) => {
          try {
            const url = await fetchTourApiFirstImage(id, {
              onConfirmedEmpty: () => {
                if (cancelled) return;
                setNearbyImageMiss((prev) => {
                  if (prev.has(id)) return prev;
                  const next = new Set(prev);
                  next.add(id);
                  return next;
                });
              },
            });
            return [id, url];
          } catch {
            return [id, ''];
          }
        }),
      );
      if (cancelled) return;
      for (const [id, url] of liveHits) {
        const image = usableNearbyImageUrl(url);
        if (image) localThumbById.set(String(id), image);
        else rememberKoreaTourAttractionFirstImageMiss(id);
      }
      applyUrls(liveHits);
      commitMisses(nearbySightIdsWithoutDisplayableThumb(ids, spotById, localThumbById));
    })();
    return () => {
      cancelled = true;
    };
  }, [nearbyMissingImageKey, nearbySights.items]);
  const tnaDisplayKeyword =
    localizedHubLabel(locale, {
      hubId: nearestHub?.hubId,
      name: festivalCross?.tna?.keyword,
    }) ||
    festivalCross?.tna?.keyword ||
    '';
  const showFestivalStayStrip = Boolean(festivalCross?.stay?.location);
  const scrollToFestivalLodgingSection = useCallback(() => {
    const el = document.getElementById(FESTIVAL_LODGING_SECTION_ID);
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, []);
  const showFestivalTnaStrip = Boolean(
    (festivalCross?.tna?.location || festivalCross?.stay?.location) &&
      festivalCross?.tna?.keyword,
  );
  const belowSectionsLoading =
    nearbyFoodStatus === 'loading' ||
    nearbyLeportsStatus === 'loading' ||
    nearbyCultureStatus === 'loading' ||
    nearbyCoursesStatus === 'loading' ||
    (showFestivalStayStrip && stayStripStatus === 'loading') ||
    (showFestivalTnaStrip && tnaStripStatus === 'loading');

  const representativeNearbyGroups = nearbySights.groups || [];
  const representativeNearbyVenueNotes = useMemo(() => {
    const notes = new Map();
    for (const block of nearbySights.blocks || []) {
      if (block?.kind === 'heading' && block.listId && block.venueNote) {
        notes.set(block.listId, block.venueNote);
      }
    }
    return notes;
  }, [nearbySights.blocks]);
  const nearbySightListItems = nearbySights.rest || [];
  const visibleNearbySightListItems = useMemo(
    () => nearbySightListItems,
    [nearbySightListItems],
  );
  const visibleNearbySightRows = useMemo(
    () =>
      nearbyListRowsWithBandsForVisibility(
        visibleNearbySightListItems,
        hiddenOrdinaryNearbyKeys,
      ),
    [visibleNearbySightListItems, hiddenOrdinaryNearbyKeys],
  );
  useEffect(() => {
    const sheet = sheetScrollRef.current;
    if (!sheet) return;
    try {
      sheet.dataset.nearbyRestJson = JSON.stringify(
        nearbySightListItems.map((spot) => ({
          id: String(spot?.contentId || spot?.id || '').trim(),
          title: nearbySightTitle(spot),
          distanceKm: Number.isFinite(Number(spot?.distKm)) ? Number(spot.distKm) : null,
          localScenicListId: String(spot?.localScenicListId || '').trim(),
        })),
      );
      sheet.dataset.nearbyRestVisible = String(nearbySightsVisibleCount);
    } catch {
      /* dataset quota */
    }
  }, [nearbySightListItems, nearbySightsVisibleCount]);

  const festivalCoordsForNearby = festivalLngLat(item?.mapx, item?.mapy);
  const nearbySightsMoreRevealCount = nearbySightsMoreButtonRevealCount(
    nearbySightsVisibleCount,
    ordinaryNearbyTotal,
    nearbySightsExpanded,
    NEARBY_SIGHTS_VISIBLE_STEP,
  );
  const showNearbySightsMoreButton = shouldShowFestivalNearbySightsMoreButton({
    visibleCount: nearbySightsVisibleCount,
    totalOrdinary: ordinaryNearbyTotal,
    nearbySightsExpanded,
    hasFestivalCoords: Boolean(festivalCoordsForNearby),
    initialFetchLimit: NEARBY_SIGHTS_LIMIT,
    step: NEARBY_SIGHTS_VISIBLE_STEP,
  });
  const expandNearbySights = useCallback(() => {
    if (nearbySightsExpanded) return;
    setNearbySightsExpanded(true);
  }, [nearbySightsExpanded]);
  const queueNearbyLoadMoreScrollRestore = useCallback(() => {
    const sheet = sheetScrollRef.current;
    if (!sheet) return;
    const anchor = captureNearbyLoadMoreScrollAnchor(sheet);
    const list =
      sheet.querySelector('[data-nearby-list]') ||
      sheet.querySelector('[data-nearby-cards-section]');
    if (list instanceof HTMLElement) {
      list.style.minHeight = `${list.offsetHeight}px`;
    }
    nearbyLoadMoreScrollRestoreRef.current = {
      plannedScrollTop: sheet.scrollTop,
      scrollHeightAtPin: sheet.scrollHeight,
      anchorKey: anchor?.anchorKey ?? '',
      anchorDelta: anchor?.anchorDelta ?? null,
    };
  }, []);

  const armNearbyLoadMoreScrollRestore = useCallback(
    (event) => {
      const type = event?.pointerType || event?.type;
      if (type === 'mouse' || type === 'mousedown') {
        event.preventDefault();
      }
      queueNearbyLoadMoreScrollRestore();
    },
    [queueNearbyLoadMoreScrollRestore],
  );

  const loadMoreNearbySights = useCallback(
    (event) => {
      if (nearbyLoadMoreScrollRestoreRef.current == null) {
        queueNearbyLoadMoreScrollRestore();
      }
      const btn = event?.currentTarget;
      if (btn instanceof HTMLButtonElement) {
        btn.blur();
      }
      const sheet = sheetScrollRef.current;
      const revealStep = nearbySightsMoreButtonRevealCount(
        nearbySightsVisibleCount,
        ordinaryNearbyTotal,
        nearbySightsExpanded,
        NEARBY_SIGHTS_VISIBLE_STEP,
      );
      flushSync(() => {
        if (revealStep > 0) {
          setNearbySightsVisibleCount((count) => count + revealStep);
        }
        if (!nearbySightsExpanded) setNearbySightsExpanded(true);
      });
      const pin = nearbyLoadMoreScrollRestoreRef.current;
      if (sheet && pin && pin.plannedScrollTop != null) {
        sheet.scrollTop = resolveNearbyLoadMorePinTargetScrollTop(sheet, pin.plannedScrollTop, {
          anchorKey: pin.anchorKey,
          anchorDelta: pin.anchorDelta,
          scrollHeightAtPin: pin.scrollHeightAtPin,
        });
      }
    },
    [
      nearbySightsExpanded,
      nearbySightsVisibleCount,
      ordinaryNearbyTotal,
      queueNearbyLoadMoreScrollRestore,
    ],
  );

  useLayoutEffect(() => {
    const pin = nearbyLoadMoreScrollRestoreRef.current;
    if (!pin || pin.plannedScrollTop == null) return undefined;
    const sheet = sheetScrollRef.current;
    if (!sheet) return undefined;
    nearbyLoadMoreScrollPinCancelRef.current?.();
    sheet.scrollTop = resolveNearbyLoadMorePinTargetScrollTop(sheet, pin.plannedScrollTop, {
      anchorKey: pin.anchorKey,
      anchorDelta: pin.anchorDelta,
      scrollHeightAtPin: pin.scrollHeightAtPin,
    });
    const cancel = startNearbyLoadMoreScrollPin(sheet, pin.plannedScrollTop, {
      scrollHeightAtPin: pin.scrollHeightAtPin,
      anchorKey: pin.anchorKey,
      anchorDelta: pin.anchorDelta,
      onEnd: (ok) => {
        const list =
          sheet.querySelector('[data-nearby-list]') ||
          sheet.querySelector('[data-nearby-cards-section]');
        if (list instanceof HTMLElement) list.style.minHeight = '';
        if (ok) nearbyLoadMoreScrollRestoreRef.current = null;
      },
    });
    nearbyLoadMoreScrollPinCancelRef.current = cancel;
    return () => {
      cancel();
      nearbyLoadMoreScrollPinCancelRef.current = null;
    };
  }, [nearbySightsVisibleCount, nearbyStatus]);

  const coursesPageHref = useMemo(() => {
    if (!festivalAreaCode) return COURSES_PATH;
    return `${COURSES_PATH}?area=${encodeURIComponent(festivalAreaCode)}`;
  }, [festivalAreaCode]);

  const openCoursesPage = () => {
    const back = {
      path: FESTIVAL_RETURN,
      label:
        String(item?.title || '').trim() ||
        t('korea.festival.detail.fallbackTitle'),
      moduleLabel: festivalModuleLabel,
    };
    pushThemeNavBack(back);
    onClose();
    navigate(coursesPageHref, { state: { themeBack: back } });
  };

  const openCourseModal = async (spot) => {
    if (!spot?.contentId) return;
    setSelectedCourse(spot);
    setCourseDetail(null);
    setCourseDetailLoading(true);
    const detail = await fetchTourApiCourseDetail({
      contentId: spot.contentId,
    });
    setCourseDetail(detail || { empty: true });
    setCourseDetailLoading(false);
  };

  useEffect(() => {
    if (!item?.contentId) {
      setIntro(null);
      setCommon(null);
      setInfoItems([]);
      setImageUrls([]);
      setImageCredits([]);
      setDetailError('');
      setDetailLoading(false);
      setActiveImage(0);
      setLightboxOpen(false);
      setActiveTab(TAB_INFO);
      setVideos([]);
      setVideosLoading(false);
      setVideosError('');
      setVideosCacheCheckedFor('');
      setVideosFullFetchFor('');
      setVideosLoadSettled(false);
      setVideosKnownEmptyFromCache(false);
      setVideosUserEmptyOnTab(false);
      setVideosInvokeFailed(false);
      setVideosExpanded(false);
      setNearbySpots([]);
      setNearbyStatus('idle');
      setNearbyFood([]);
      setNearbyFoodStatus('idle');
      setNearbyCourses([]);
      setNearbyCoursesStatus('idle');
      setSelectedNearby(null);
      setSelectedScenic(null);
      setSelectedCourse(null);
      setCourseDetail(null);
      setCourseDetailLoading(false);
      return undefined;
    }

    const gen = ++detailFetchGenRef.current;
    const seed = festivalImage(item);
    const contentId = item.contentId;
    const contentTypeId = item.contentTypeId || '15';
    setActiveImage(0);
    setLightboxOpen(false);
    setActiveTab(TAB_INFO);
    setDetailError('');
    setDetailLoading(true);
    setVideos([]);
    setVideosLoading(false);
    setVideosError('');
    setVideosCacheCheckedFor('');
    setVideosFullFetchFor('');
    setVideosLoadSettled(false);
    setVideosKnownEmptyFromCache(false);
    setVideosUserEmptyOnTab(false);
    setVideosInvokeFailed(false);
    setVideosExpanded(false);
    setSelectedNearby(null);
    setSelectedScenic(null);
    setSelectedCourse(null);
    setCourseDetail(null);
    setCourseDetailLoading(false);

    const prefetchMatches =
      prefetchedTourDetail &&
      prefetchedTourDetail.ok !== false &&
      String(
        prefetchedTourDetail.contentId ||
          prefetchedTourDetail.intro?.contentId ||
          prefetchedTourDetail.intro?.contentid ||
          prefetchedTourDetail.common?.contentId ||
          prefetchedTourDetail.common?.contentid ||
          '',
      ) === String(contentId);

    const applyDetailPayload = (detailData, imageData) => {
      const introHit = detailData?.intro || pickFirst(detailData) || null;
      const commonHit = detailData?.common || null;
      const infoRows = Array.isArray(detailData?.info) ? detailData.info : [];
      const festivalYear =
        festivalEditionYearFromEventFields(introHit)
        || festivalEditionYearFromEventFields(commonHit)
        || festivalEditionYearFromEventFields(item)
        || festivalEditionYearFromStart(item?.eventStartDate);
      let slides = collectFestivalGallerySlides(imageData, seed);
      slides = reorderFestivalGallerySlides(slides, { festivalYear, contentId });
      const commonHero = toHttps(
        commonHit?.firstimage || commonHit?.firstImage || commonHit?.imageUrl || '',
      );
      if (commonHero) {
        slides = slides.filter((row) => row.url !== commonHero);
        slides.unshift({ url: commonHero, caption: '' });
      }
      let credits = [];
      let captions = [];
      if (Array.isArray(detailData?.manualImages) && detailData.manualImages.length) {
        slides = [];
        credits = [];
        captions = [];
        for (const row of detailData.manualImages) {
          const url = toHttps(row?.url);
          if (!url) continue;
          slides.push({ url, caption: String(row?.title || row?.caption || '').trim() });
          credits.push(String(row?.credit || '').trim());
          captions.push(String(row?.title || row?.caption || '').trim());
        }
        slides = reorderFestivalGallerySlides(slides, { festivalYear, contentId });
      } else {
        captions = slides.map((row) => row.caption);
      }
      const urls = slides.map((row) => row.url);
      setImageCredits(credits);
      setImageCaptions((prevCaptions) => {
        if (
          imageOwnerRef.current === String(contentId)
          && prevCaptions.length > captions.length
          && urls.length <= 1
        ) {
          return prevCaptions;
        }
        return captions;
      });

      if (!detailData?.ok && !imageData?.ok) {
        setIntro(null);
        setCommon(null);
        setInfoItems([]);
        setDetailError(t('korea.festival.detail.detailLoadError'));
        return;
      }

      setIntro(introHit);
      setCommon(commonHit);
      setInfoItems(infoRows);
      setImageUrls((prev) => {
        if (imageOwnerRef.current === String(contentId) && prev.length > urls.length && urls.length <= 1) {
          return prev;
        }
        return urls;
      });
      setActiveImage(0);
      setDetailError('');
    };

    const seeded = seed ? [toHttps(seed)].filter(Boolean) : [];
    const isNewFestival = imageOwnerRef.current !== String(contentId);
    if (isNewFestival) {
      imageOwnerRef.current = String(contentId);
      setImageUrls(seeded);
      setHeroReady(seeded.length === 0);
      if (!prefetchMatches) {
        setIntro(null);
        setCommon(null);
        setInfoItems([]);
      }
    } else {
      setImageUrls((prev) => (prev.length > 1 ? prev : seeded));
    }

    const manualEntry = getManualFestivalEntry(contentId);
    if (manualEntry) {
      applyDetailPayload(manualFestivalTourDetail(manualEntry), { ok: true });
      setDetailLoading(false);
      return () => {
        detailFetchGenRef.current += 1;
      };
    }

    if (prefetchMatches) {
      const introHit = prefetchedTourDetail?.intro || pickFirst(prefetchedTourDetail) || null;
      const commonHit = prefetchedTourDetail?.common || null;
      if (introHit) setIntro(introHit);
      if (commonHit) setCommon(commonHit);
    }

    const nearbyPt = festivalLngLat(item?.mapx, item?.mapy);
    const nearbyOpts = nearbySightsFetchOpts(false);
    if (
      nearbyPt &&
      !readNearbyAttractionCache({
        lat: nearbyPt.lat,
        lng: nearbyPt.lng,
        ...nearbyOpts,
      })
    ) {
      fetchNearbyTourAttractions({
        lat: nearbyPt.lat,
        lng: nearbyPt.lng,
        ...nearbyOpts,
      });
    }

    (async () => {
      try {
        const [detailData, imageData] = await Promise.all([
          prefetchMatches ? prefetchedTourDetail : fetchTourApiFestivalDetail({ contentId, contentTypeId }),
          fetchTourApiFestivalImages({ contentId, numOfRows: 12 }),
        ]);
        if (detailFetchGenRef.current !== gen) return;
        applyDetailPayload(detailData, imageData);
      } finally {
        if (detailFetchGenRef.current === gen) {
          setDetailLoading(false);
        }
      }
    })();

    return () => {
      detailFetchGenRef.current += 1;
    };
  }, [item?.contentId, item?.contentTypeId, prefetchedTourDetail, t]);

  const onSelectHeroImage = useCallback((index) => {
    setActiveImage(index);
  }, []);

  useEffect(() => {
    const seed = toHttps(festivalImage(item));
    if (!item?.contentId || !seed) return undefined;
    let cancelled = false;
    const img = new Image();
    const done = () => {
      if (!cancelled) setHeroReady(true);
    };
    img.onload = done;
    img.onerror = done;
    img.src = seed;
    if (img.complete) done();
    return () => {
      cancelled = true;
    };
  }, [item?.contentId, item?.firstimage, item?.imageUrl, item?.firstimage2]);

  const onHeroStripChange = useCallback((next) => {
    setHeroStrip((prev) => {
      const prevKey = prev.loadedUrls.join('\n');
      const nextKey = next.loadedUrls.join('\n');
      const prevFailed = (prev.failedUrls || []).join('\n');
      const nextFailed = (next.failedUrls || []).join('\n');
      if (
        prev.loadedCount === next.loadedCount
        && prevKey === nextKey
        && prevFailed === nextFailed
      ) return prev;
      return {
        loadedCount: next.loadedCount,
        loadedUrls: next.loadedUrls,
        failedUrls: next.failedUrls || [],
      };
    });
  }, []);

  if (detailMinOwner.current !== String(item?.contentId || '')) {
    detailMinOwner.current = String(item?.contentId || '');
    detailMinPx.current = 0;
    heroColMin.current = 0;
    if (heroStrip.loadedCount !== 0 || heroStrip.loadedUrls.length || heroStrip.failedUrls?.length) {
      setHeroStrip({ loadedCount: 0, loadedUrls: [], failedUrls: [] });
    }
  }
  if (heroStrip.loadedCount <= 1) heroColMin.current = 0;

  useLayoutEffect(() => {
    const el = detailSlotRef.current;
    if (!el || !detailLoading) return;
    const height = Math.ceil(el.getBoundingClientRect().height);
    if (height > 0) detailMinPx.current = height;
  }, [detailLoading, item?.contentId]);

  useLayoutEffect(() => {
    if (heroStrip.loadedCount <= 1) {
      heroColMin.current = 0;
      return;
    }
    const heading = document.querySelector('[data-nearby-heading]');
    const col = heroColRef.current;
    if (!heading || !col) return;
    const height = Math.ceil(col.getBoundingClientRect().height);
    if (height > heroColMin.current) heroColMin.current = height;
  }, [heroReady, detailLoading, imageUrls.length, item?.contentId, heroStrip.loadedCount]);

  const {
    transformStyle: lightboxTransformStyle,
    isZoomed: isLightboxZoomed,
    reset: resetLightboxPinch,
    onPinchTouchStart,
    onPinchTouchMove,
    onPinchTouchEnd,
    onPinchTouchCancel,
  } = useLightboxPinchTransform(activeImage);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    resetLightboxPinch();
    resetIosZoomAfterInput();
  }, [resetLightboxPinch]);

  useLightboxHistory(lightboxOpen, closeLightbox, { always: true });

  const lightboxControlProps = useCallback((fn) => ({
    onPointerDown: (event) => {
      event.stopPropagation();
    },
    onMouseDown: (event) => {
      event.stopPropagation();
    },
    onTouchStart: (event) => {
      event.stopPropagation();
      const touch = event.touches?.[0];
      lightboxTouchRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd: (event) => {
      event.stopPropagation();
      if (event.cancelable) event.preventDefault();
      const touch = event.changedTouches?.[0];
      const origin = lightboxTouchRef.current;
      lightboxTouchRef.current = null;
      if (touch && origin && Math.hypot(touch.clientX - origin.x, touch.clientY - origin.y) > 18) {
        return;
      }
      if (event.currentTarget) lightboxTouchHandled.set(event.currentTarget, true);
      fn();
    },
    onClick: (event) => {
      event.stopPropagation();
      event.preventDefault();
      if (event.currentTarget && lightboxTouchHandled.get(event.currentTarget)) {
        lightboxTouchHandled.set(event.currentTarget, false);
        return;
      }
      fn();
    },
  }), []);

  useEffect(() => {
    if (!lightboxOpen || typeof document === 'undefined') return undefined;
    const sheet = sheetScrollRef.current;
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY || 0;
    const sheetTop = sheet?.scrollTop || 0;
    const prev = {
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      bodyTouchAction: body.style.touchAction,
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      sheetOverflow: sheet?.style.overflow || '',
      sheetTouchAction: sheet?.style.touchAction || '',
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    body.style.touchAction = 'none';
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    if (sheet) {
      sheet.style.overflow = 'hidden';
      sheet.style.touchAction = 'none';
    }
    const scrollers = sheet
      ? [...sheet.querySelectorAll('[data-festival-hero-thumbs-scroller]')]
      : [];
    const frozenLeft = scrollers.map((el) => el.scrollLeft);
    const freezeScroll = () => {
      scrollers.forEach((el, index) => {
        if (el.scrollLeft !== frozenLeft[index]) el.scrollLeft = frozenLeft[index];
      });
      if (sheet && sheet.scrollTop !== sheetTop) sheet.scrollTop = sheetTop;
    };
    scrollers.forEach((el) => el.addEventListener('scroll', freezeScroll));
    sheet?.addEventListener('scroll', freezeScroll);
    return () => {
      scrollers.forEach((el) => el.removeEventListener('scroll', freezeScroll));
      sheet?.removeEventListener('scroll', freezeScroll);
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      body.style.overflow = prev.bodyOverflow;
      body.style.touchAction = prev.bodyTouchAction;
      html.style.overflow = prev.htmlOverflow;
      html.style.overscrollBehavior = prev.htmlOverscroll;
      if (sheet) {
        sheet.style.overflow = prev.sheetOverflow;
        sheet.style.touchAction = prev.sheetTouchAction;
      }
      window.scrollTo(0, scrollY);
    };
  }, [lightboxOpen]);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const root = lightboxRootRef.current;
    if (!root) return undefined;
    const blockMove = (event) => {
      if (event.cancelable) event.preventDefault();
    };
    root.addEventListener('touchmove', blockMove, { passive: false });
    return () => root.removeEventListener('touchmove', blockMove);
  }, [lightboxOpen]);

  const resetFestivalSheetOverlayUi = useCallback(() => {
    setLightboxOpen(false);
    resetLightboxPinch();
    setMooniOpen(false);
    mooniWasOpenRef.current = false;
    setSelectedNearby(null);
    setSelectedScenic(null);
    setSelectedCourse(null);
    setCourseDetail(null);
    setCourseDetailLoading(false);
  }, [resetLightboxPinch]);

  useFestivalSheetInteractionRestore({
    enabled: Boolean(item?.contentId),
    contentId: String(item?.contentId || ''),
    sheetScrollRef,
    onResetUi: resetFestivalSheetOverlayUi,
  });

  const hadNestedSpotRef = useRef(false);
  useEffect(() => {
    const nestedOpen = Boolean(selectedNearby || selectedScenic || selectedCourse);
    if (nestedOpen) {
      hadNestedSpotRef.current = true;
      return;
    }
    if (!hadNestedSpotRef.current || !item?.contentId) return;
    hadNestedSpotRef.current = false;
    runFestivalSheetInteractionRestore({
      contentId: String(item.contentId),
      sheetScrollRef,
      onResetUi: resetFestivalSheetOverlayUi,
      forceFull: false,
    });
  }, [selectedNearby, selectedScenic, selectedCourse, item?.contentId, resetFestivalSheetOverlayUi]);

  const openLightbox = useCallback((index) => {
    const target = Number.isInteger(index) ? index : activeImage;
    const decodedHero = heroPhotoDecoded ? (imageUrls[activeImage] || imageUrls[0] || '') : '';
    if (!canOpenFestivalLightbox(imageUrls, heroStrip.loadedUrls, target, decodedHero)) return;
    if (target !== activeImage) setActiveImage(target);
    setLightboxOpen(true);
  }, [activeImage, heroPhotoDecoded, heroStrip.loadedUrls, imageUrls]);

  const stepLightbox = useCallback((delta) => {
    setActiveImage((i) => {
      const next = stepFestivalLightbox(
        imageUrls,
        heroStrip.loadedUrls,
        i,
        delta,
        heroStrip.failedUrls,
      );
      if (next.urls.length < 2) return i;
      return next.rawIndex;
    });
  }, [heroStrip.failedUrls, heroStrip.loadedUrls, imageUrls]);

  useGateoPhotoLightboxA11y({
    open: lightboxOpen,
    onClose: closeLightbox,
    rootRef: lightboxRootRef,
    onArrowLeft: () => stepLightbox(-1),
    onArrowRight: () => stepLightbox(1),
  });

  // A URL that left the filmstrip must not stay selected, including while the lightbox is open.
  useEffect(() => {
    const slides = festivalLightboxSlides(
      imageUrls,
      heroStrip.loadedUrls,
      activeImage,
      heroStrip.failedUrls,
    );
    if (slides.rawIndex < 0 || slides.rawIndex === activeImage) return;
    const current = imageUrls[activeImage] || '';
    const failed = (heroStrip.failedUrls || []).includes(current);
    const pending = Boolean(current) && !failed && !(heroStrip.loadedUrls || []).includes(current);
    if (pending && !lightboxOpen) return;
    if (!slides.urls.length) {
      if (lightboxOpen && failed) closeLightbox();
      return;
    }
    setActiveImage(slides.rawIndex);
  }, [
    activeImage,
    closeLightbox,
    heroStrip.failedUrls,
    heroStrip.loadedUrls,
    imageUrls,
    lightboxOpen,
  ]);

  const consumeHorizontalSwipe = useCallback((start, endX, endY) => {
    const slides = festivalLightboxSlides(
      imageUrls,
      heroStrip.loadedUrls,
      activeImage,
      heroStrip.failedUrls,
    );
    if (!start || slides.urls.length < 2) return false;
    const dx = endX - start.x;
    const dy = endY - start.y;
    if (Math.abs(dx) < PHOTO_SWIPE_THRESHOLD_PX) return false;
    if (Math.abs(dx) < Math.abs(dy) * PHOTO_SWIPE_DIRECTION_RATIO) return false;
    stepLightbox(dx > 0 ? -1 : 1);
    return true;
  }, [activeImage, heroStrip.failedUrls, heroStrip.loadedUrls, imageUrls, stepLightbox]);

  const onHeroTouchStart = useCallback((e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    heroSwipeStartRef.current = { x: t.clientX, y: t.clientY };
    suppressHeroTapRef.current = false;
  }, []);

  const onHeroTouchEnd = useCallback((e) => {
    const start = heroSwipeStartRef.current;
    heroSwipeStartRef.current = null;
    const t = e.changedTouches?.[0];
    if (!t) return;
    if (consumeHorizontalSwipe(start, t.clientX, t.clientY)) {
      suppressHeroTapRef.current = true;
    }
  }, [consumeHorizontalSwipe]);

  const onHeroTouchCancel = useCallback(() => {
    heroSwipeStartRef.current = null;
  }, []);

  const onLightboxTouchStart = useCallback((e) => {
    onPinchTouchStart(e);
    if (e.touches.length !== 1 || isLightboxZoomed()) {
      lightboxSwipeStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    lightboxSwipeStartRef.current = { x: t.clientX, y: t.clientY };
  }, [isLightboxZoomed, onPinchTouchStart]);

  const onLightboxTouchEnd = useCallback((e) => {
    onPinchTouchEnd(e);
    const start = lightboxSwipeStartRef.current;
    lightboxSwipeStartRef.current = null;
    if (!start || isLightboxZoomed()) return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    if (consumeHorizontalSwipe(start, t.clientX, t.clientY)) return;
    if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > LIGHTBOX_TAP_SLOP_PX) return;
    if (lightboxTapOutsidePaintedPhoto(e.currentTarget, t.clientX, t.clientY)) {
      closeLightbox();
    }
  }, [closeLightbox, consumeHorizontalSwipe, isLightboxZoomed, onPinchTouchEnd]);

  const onLightboxTouchCancel = useCallback(() => {
    onPinchTouchCancel();
    lightboxSwipeStartRef.current = null;
  }, [onPinchTouchCancel]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        if (consumeGateoPhotoLightboxEscapeHandled()) return;
        if (lightboxOpen) {
          closeLightbox();
          return;
        }
        if (mooniOpen) return;
        if (selectedNearby || selectedScenic || selectedCourse) return;
        onClose();
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    lightboxOpen,
    mooniOpen,
    onClose,
    selectedNearby,
    selectedScenic,
    selectedCourse,
    closeLightbox,
  ]);

  useEffect(() => {
    setNearbySightsExpanded(false);
    setExpandedNearbyBundleIds(new Set());
    setNearbySightsVisibleCount(NEARBY_SIGHTS_INITIAL_VISIBLE);
    setNearbySightsBaseline(null);
    nearbyLoadMoreScrollRestoreRef.current = null;
  }, [item?.contentId]);

  useEffect(() => {
    if (!item?.contentId) return undefined;
    const pt = festivalLngLat(item?.mapx, item?.mapy);
    if (!pt) {
      setNearbySpots([]);
      setNearbyStatus('nocoords');
      setNearbyFood([]);
      setNearbyFoodStatus('nocoords');
      setNearbyLeports([]);
      setNearbyLeportsStatus('nocoords');
      setNearbyCulture([]);
      setNearbyCultureStatus('nocoords');
    } else {
      let cancelled = false;
      const fetchOpts = nearbySightsFetchOpts(nearbySightsExpanded);
      const cachedSpots = readNearbyAttractionCache({
        lat: pt.lat,
        lng: pt.lng,
        ...fetchOpts,
      });
      const applyNearbySpots = (spots) => {
        setNearbySpots((prev) =>
          nearbySightsExpanded && prev.length
            ? mergeNearbyTourAttractionSpots(prev, spots)
            : spots,
        );
        setNearbyStatus(spots.length ? 'ok' : 'empty');
      };
      if (cachedSpots) {
        applyNearbySpots(cachedSpots);
      } else {
        const retainVisibleList =
          nearbySightsExpanded && (nearbySpotsRef.current?.length ?? 0) > 0;
        if (!retainVisibleList) {
          setNearbyStatus('loading');
        }
        fetchNearbyTourAttractions({
          lat: pt.lat,
          lng: pt.lng,
          ...fetchOpts,
        }).then((res) => {
          if (cancelled) return;
          const spots = Array.isArray(res?.spots) ? res.spots : [];
          applyNearbySpots(spots);
          if (res?.error) setNearbyStatus('error');
          else if (!spots.length) setNearbyStatus('empty');
          else setNearbyStatus('ok');
        });
      }

      return () => {
        cancelled = true;
      };
    }
    return undefined;
  }, [item?.contentId, item?.mapx, item?.mapy, nearbySightsExpanded]);

  useEffect(() => {
    if (!item?.contentId) return undefined;
    const pt = festivalLngLat(item?.mapx, item?.mapy);
    if (!pt) return undefined;
    const nearbySectionsWaitForSights =
      nearbyStatus === 'loading' || nearbyStatus === 'idle';
    if (nearbySectionsWaitForSights) return undefined;

    let cancelled = false;
    const startDeferredNearbySections = () => {
      if (cancelled) return;
      setNearbyFoodStatus('loading');
      setNearbyLeportsStatus('loading');
      setNearbyCultureStatus('loading');
      const foodPromise = fetchNearbyTourRestaurants({
        lat: pt.lat,
        lng: pt.lng,
        radiusKm: 3,
        limit: 8,
        areaCode: festivalAreaCode,
      });
      beginFestivalRestaurantLoad(item.contentId, foodPromise);
      foodPromise.then((res) => {
        if (cancelled) return;
        const spots = Array.isArray(res?.spots) ? res.spots : [];
        setNearbyFood(spots);
        if (res?.error) setNearbyFoodStatus('error');
        else if (!spots.length) setNearbyFoodStatus('empty');
        else setNearbyFoodStatus('ok');
      });
      fetchNearbyTourLeports({
        lat: pt.lat,
        lng: pt.lng,
        radiusKm: 5,
        limit: 6,
        areaCode: festivalAreaCode,
      }).then((res) => {
        if (cancelled) return;
        const spots = Array.isArray(res?.spots) ? res.spots : [];
        setNearbyLeports(spots);
        if (res?.error) setNearbyLeportsStatus('error');
        else if (!spots.length) setNearbyLeportsStatus('empty');
        else setNearbyLeportsStatus('ok');
      });
      fetchNearbyTourCulture({
        lat: pt.lat,
        lng: pt.lng,
        radiusKm: 5,
        limit: 6,
        areaCode: festivalAreaCode,
      }).then((res) => {
        if (cancelled) return;
        const spots = Array.isArray(res?.spots) ? res.spots : [];
        setNearbyCulture(spots);
        if (res?.error) setNearbyCultureStatus('error');
        else if (!spots.length) setNearbyCultureStatus('empty');
        else setNearbyCultureStatus('ok');
      });
    };
    const deferredTimer = window.setTimeout(startDeferredNearbySections, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(deferredTimer);
    };
  }, [item?.contentId, item?.mapx, item?.mapy, nearbyStatus, festivalAreaCode]);

  useEffect(() => {
    if (!item?.contentId) return undefined;
    if (!festivalAreaCode) {
      setNearbyCourses([]);
      setNearbyCoursesStatus('noarea');
      return undefined;
    }
    if (nearbyStatus === 'loading' || nearbyStatus === 'idle') return undefined;

    const pt = festivalLngLat(item?.mapx, item?.mapy);
    let cancelled = false;
    const deferredTimer = window.setTimeout(() => {
      if (cancelled) return;
      setNearbyCoursesStatus('loading');
      fetchNearbyTourCourses({
        lat: pt?.lat,
        lng: pt?.lng,
        areaCode: festivalAreaCode,
        radiusKm: 80,
        limit: 6,
      }).then((res) => {
        if (cancelled) return;
        const spots = Array.isArray(res?.spots) ? res.spots : [];
        setNearbyCourses(spots);
        if (res?.error) setNearbyCoursesStatus('error');
        else if (!spots.length) setNearbyCoursesStatus('empty');
        else setNearbyCoursesStatus('ok');
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(deferredTimer);
    };
  }, [item?.contentId, item?.mapx, item?.mapy, festivalAreaCode, nearbyStatus]);

  const overview = useMemo(
    () => stripHtml(common?.overview || ''),
    [common?.overview],
  );

  const homepage = useMemo(() => {
    const fromIntro = normalizeHomepage(intro?.eventhomepage);
    const fromCommon = normalizeHomepage(common?.homepage);
    const raw = fromIntro || fromCommon;
    const resolved = resolveFestivalPublicHomepage(item?.contentId, raw);
    if (resolved) return resolved;
    return preferHttpsFestivalHomepage(raw);
  }, [intro?.eventhomepage, common?.homepage, item?.contentId]);

  const bookingLinks = useMemo(
    () => getVisibleBookingLinks(item?.contentId, { uiLang: locale }),
    [item?.contentId, locale],
  );
  const hideOfficialHomepage = shouldHideOfficialHomepage(homepage, bookingLinks);

  const omitEventHours = festivalOmitsOfficialEventHours(item);

  const summaryFields = useMemo(() => {
    const dateRange = formatFestivalEditionDateRange(
      [
        {
          eventStartDate: item?.eventStartDate,
          eventEndDate: item?.eventEndDate,
        },
        {
          eventStartDate: intro?.eventStartDate || intro?.eventstartdate,
          eventEndDate: intro?.eventEndDate || intro?.eventenddate,
        },
      ],
      undefined,
      locale,
    );
    const introForSummary = (() => {
      const fromDetail = omitEventHours && intro ? { ...intro, playtime: '' } : intro;
      if (omitEventHours) return fromDetail;
      const listPlaytime = String(item?.playtime || '').trim();
      const listFee = String(item?.usetimefestival || '').trim();
      if (!listPlaytime && !listFee) return fromDetail;
      if (!fromDetail) {
        return {
          ...(listPlaytime ? { playtime: listPlaytime } : {}),
          ...(listFee ? { usetimefestival: listFee } : {}),
        };
      }
      return {
        ...fromDetail,
        ...(!String(fromDetail.playtime || '').trim() && listPlaytime
          ? { playtime: listPlaytime }
          : {}),
        ...(!String(fromDetail.usetimefestival || '').trim() && listFee
          ? { usetimefestival: listFee }
          : {}),
      };
    })();
    const base = buildFestivalDetailSummary({
      item,
      intro: introForSummary,
      range: dateRange,
      freeLabel: t('korea.festival.detail.feeFree'),
      locale,
    });
    return omitEventHours ? { ...base, timeText: '' } : base;
  }, [item, intro, omitEventHours, locale, t]);

  const mooniEntryLocation = festivalCross?.stay?.location;
  const mooniEntryEnabled = Boolean(
    String(item?.title || '').trim() || mooniEntryLocation?.name,
  );
  const mooniSummaryCardWillRender = useMemo(
    () =>
      festivalDetailSummaryWillRender({
        dateText: summaryFields.dateText,
        timeText: summaryFields.timeText,
        feeText: summaryFields.fee?.text,
        placeText: summaryFields.placeText,
        hasBooking: bookingLinks.length > 0,
        showOfficialHomepage: Boolean(homepage) && !hideOfficialHomepage,
        mooniEnabled: mooniEntryEnabled,
      }),
    [
      summaryFields.dateText,
      summaryFields.timeText,
      summaryFields.fee?.text,
      summaryFields.placeText,
      bookingLinks.length,
      homepage,
      hideOfficialHomepage,
      mooniEntryEnabled,
    ],
  );

  const mooniNearbyPlaces = useMemo(() => {
    const names = [];
    for (const spot of rankMooniNearbySights(nearbySights.items, 6)) {
      const name = String(spot?.name || '').trim();
      if (!name || names.includes(name)) continue;
      names.push(name);
    }
    return names;
  }, [nearbySights]);

  const mooniNearbyRestaurants = useMemo(() => {
    const rows = [];
    const seen = new Set();
    for (const spot of nearbyFood) {
      const name = String(spot?.name || '').trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const distKm = Number(spot?.distKm);
      const homepage = String(spot?.homepage || '').trim();
      rows.push({
        name,
        distKm: Number.isFinite(distKm) ? distKm : null,
        locality: String(spot?.locality || '').trim(),
        addr1: String(spot?.addr1 || '').trim(),
        cat3: String(spot?.cat3 || '').trim(),
        url: /^https?:\/\//i.test(homepage) ? homepage : '',
      });
      if (rows.length >= 24) break;
    }
    return rows;
  }, [nearbyFood]);

  const [accessFacts, setAccessFacts] = useState(null);

  useEffect(() => {
    const id = String(item?.contentId || '');
    if (!id) return undefined;
    if (nearbyStatus === 'nocoords' || nearbyStatus === 'empty' || nearbyStatus === 'error') {
      setNearbyParking([]);
      setNearbyParkingReady(true);
      return undefined;
    }
    if (nearbyStatus !== 'ok') {
      setNearbyParkingReady(false);
      return undefined;
    }
    let cancelled = false;
    setNearbyParkingReady(false);
    const matchBlob = `${item?.title || ''} ${intro?.eventplace || ''}`;
    loadNearbyParkingFacts(nearbySpots, { matchBlob }).then((facts) => {
      if (cancelled) return;
      setNearbyParking(facts);
      setNearbyParkingReady(true);
    }).catch(() => {
      if (cancelled) return;
      setNearbyParking([]);
      setNearbyParkingReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [item?.contentId, item?.title, intro?.eventplace, nearbyStatus, nearbySpots]);

  const festivalMooni = useFestivalMooniEntry({
    item: item || {},
    intro,
    location: mooniEntryLocation,
    homepage,
    summaryFields,
    overview,
    program: stripHtml(intro?.program || ''),
    nearbyPlaces: mooniNearbyPlaces,
    nearbyRestaurants: mooniNearbyRestaurants,
    nearbyParking,
    stayAreas: festivalCross?.stayAreas,
    info: infoItems,
    transportFacts: accessFacts,
    detailPending: detailLoading,
    raised: showScrollTop && !lightboxOpen,
    inlineAnchorExpected: mooniSummaryCardWillRender,
    onOpenChange: (open) => {
      if (!open) {
        mooniWasOpenRef.current = false;
        setMooniOpen(false);
        return;
      }
      setMooniOpen(true);
    },
    onOpenTrack: (placement) => {
      trackMooniOpenIfRising(mooniWasOpenRef.current, true, {
        placement,
        festival_id: String(item?.contentId ?? ''),
        ui_lang: locale,
      });
      mooniWasOpenRef.current = true;
    },
  });

  const programText = useMemo(
    () => stripHtml(intro?.program || ''),
    [intro?.program],
  );

  const detailSections = useMemo(() => {
    const rows = (infoItems || [])
      .map((row) => ({
        name: stripHtml(row?.infoname || ''),
        text: stripHtml(row?.infotext || ''),
        serial: String(row?.serialnum || ''),
      }))
      .filter((row) => row.name || row.text);

    const out = [];
    for (const row of rows) {
      // Keep overview / program; drop detailInfo duplicates only
      if (
        row.name.includes(FESTIVAL_TOURAPI_INFO_INTRO) &&
        overview &&
        textsSimilarOrEqual(row.text, overview)
      ) {
        continue;
      }
      if (
        row.name.includes(FESTIVAL_TOURAPI_INFO_PROGRAM) &&
        programText &&
        textsEqual(row.text, programText)
      ) {
        continue;
      }
      out.push(row);
    }
    return out;
  }, [infoItems, overview, programText]);

  const showProgram = Boolean(programText);
  const hasProgramTab = showProgram || detailSections.length > 0;
  const photoLatchRef = useRef({ id: '', on: false });
  if (photoLatchRef.current.id !== String(item?.contentId || '')) {
    photoLatchRef.current = { id: String(item?.contentId || ''), on: false };
  }
  if (imageUrls.length > 1) photoLatchRef.current.on = true;
  const hasPhotoTab = imageUrls.length > 1 || photoLatchRef.current.on;
  const hasVideoTab =
    videosUserEmptyOnTab ||
    videosInvokeFailed ||
    videos.length > 0 ||
    videosLoading ||
    !videosLoadSettled ||
    !videosKnownEmptyFromCache;
  const showTabs = true;
  const nearbyPending = nearbyStatus === 'loading' || nearbyStatus === 'idle';
  const nearbySightsMoreButtonEl =
    !nearbyPending &&
    nearbySights.items.length > 0 &&
    showNearbySightsMoreButton &&
    nearbySightsMoreRevealCount > 0 ? (
      <button
        type="button"
        onClick={loadMoreNearbySights}
        onPointerDown={armNearbyLoadMoreScrollRestore}
        onMouseDown={armNearbyLoadMoreScrollRestore}
        onTouchStart={armNearbyLoadMoreScrollRestore}
        disabled={nearbyPending}
        data-festival-near-scenic-more=""
        data-festival-nearby-sights-expand=""
        data-nearby-more-reveal-count={nearbySightsMoreRevealCount}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100 [overflow-anchor:none] disabled:opacity-60"
      >
        {nearbySightsExpanded && nearbyPending ? (
          <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />
        ) : null}
        {t('korea.festival.detail.nearbySightsRemainMore', {
          count: nearbySightsMoreRevealCount,
        })}
      </button>
    ) : null;

  useEffect(() => {
    if (activeTab === TAB_PROGRAM && !hasProgramTab) {
      setActiveTab(TAB_INFO);
    } else if (activeTab === TAB_PHOTOS && !hasPhotoTab) {
      setActiveTab(TAB_INFO);
    } else if (activeTab === TAB_READING && !hasVideoTab) {
      setActiveTab(TAB_INFO);
    }
  }, [activeTab, hasProgramTab, hasPhotoTab, hasVideoTab]);

  const festivalVideoQuery = useMemo(() => {
    const ymd = String(item?.eventStartDate || intro?.eventStartDate || '');
    const year = /^\d{8}$/.test(ymd) ? ymd.slice(0, 4) : '';
    const searchTitle = festivalSearchQuery(item?.title || '');
    return {
      year,
      title: searchTitle || String(item?.title || ''),
    };
  }, [item?.title, item?.eventStartDate, intro?.eventStartDate]);

  useEffect(() => {
    if (!item?.contentId || !item?.title) return;
    const id = String(item.contentId);
    if (videosCacheCheckedFor === id) return;

    let cancelled = false;
    setVideosLoading(true);
    setVideosError('');
    setVideosLoadSettled(false);

    (async () => {
      const result = await fetchFestivalVideosCacheOnly({ contentId: id });
      if (cancelled) return;
      setVideosCacheCheckedFor(id);
      setVideosExpanded(false);
      if (result.cacheMiss) {
        setVideos([]);
        setVideosKnownEmptyFromCache(false);
        setVideosLoading(false);
        return;
      }
      const list = Array.isArray(result.videos)
        ? result.videos.slice(0, FESTIVAL_VIDEOS_MAX)
        : [];
      setVideos(list);
      setVideosKnownEmptyFromCache(Boolean(result.knownEmpty));
      setVideosLoading(false);
      setVideosLoadSettled(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [item?.contentId, item?.title, videosCacheCheckedFor, t]);

  useEffect(() => {
    if (activeTab !== TAB_READING || !item?.contentId || !item?.title) return;
    const id = String(item.contentId);
    if (videosFullFetchFor === id) return;
    if (videos.length > 0 && videosLoadSettled) return;

    let cancelled = false;
    setVideosLoading(true);
    setVideosError('');

    (async () => {
      const result = await fetchFestivalVideos({
        contentId: id,
        title: festivalVideoQuery.title,
        year: festivalVideoQuery.year,
      });
      if (cancelled) return;
      setVideosFullFetchFor(id);
      setVideosLoading(false);
      setVideosExpanded(false);
      setVideosLoadSettled(true);
      if (!result.ok) {
        setVideos([]);
        setVideosInvokeFailed(true);
        setVideosError(t('korea.festival.detail.videosLoadFailed'));
        return;
      }
      setVideosInvokeFailed(false);
      const list = Array.isArray(result.videos)
        ? result.videos.slice(0, FESTIVAL_VIDEOS_MAX)
        : [];
      setVideos(list);
      if (list.length === 0) {
        setVideosUserEmptyOnTab(true);
      } else {
        setVideosUserEmptyOnTab(false);
        setVideosKnownEmptyFromCache(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    item?.contentId,
    item?.title,
    videosFullFetchFor,
    videos.length,
    videosLoadSettled,
    festivalVideoQuery.title,
    festivalVideoQuery.year,
    t,
  ]);

  const retryFestivalVideos = useCallback(() => {
    if (!item?.contentId) return;
    setVideosFullFetchFor('');
    setVideosInvokeFailed(false);
    setVideosUserEmptyOnTab(false);
    setVideosError('');
    setVideosLoadSettled(false);
    if (activeTab !== TAB_READING) {
      setActiveTab(TAB_READING);
    }
  }, [item?.contentId, activeTab]);

  useEffect(() => {
    const el = sheetScrollRef.current;
    const contentId = String(item?.contentId || '').trim();
    if (!el || !contentId) {
      setShowScrollTop(false);
      return undefined;
    }
    const savedTops = peekFestivalSheetPlaceScroll(contentId);
    const restored = applyFestivalSheetPlaceScroll(el, contentId);
    if (!restored) el.scrollTo({ top: 0 });
    const syncTopButton = () => setShowScrollTop(el.scrollTop > 180);
    syncTopButton();
    el.addEventListener('scroll', syncTopButton, { passive: true });
    let cancelled = false;
    let raf = 0;
    if (savedTops?.length) {
      const started = performance.now();
      const tick = () => {
        if (cancelled) return;
        applyFestivalSheetPlaceScroll(el, contentId);
        syncTopButton();
        raf = requestAnimationFrame(() => {
          if (cancelled) return;
          const settled = festivalSheetPlaceScrollSettled(el, contentId);
          if (settled || performance.now() - started > 8000) {
            clearFestivalSheetPlaceScroll(contentId);
            return;
          }
          tick();
        });
      };
      raf = requestAnimationFrame(tick);
    }
    return () => {
      cancelled = true;
      el.removeEventListener('scroll', syncTopButton);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [item?.contentId]);

  useEffect(() => {
    const id = String(item?.contentId || '');
    if (!id || !showFestivalStayStrip) return undefined;
    const scrollToLodging = () => {
      const el = document.getElementById(FESTIVAL_LODGING_SECTION_ID);
      if (!el) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    };
    const onLodging = (event) => {
      if (String(event.detail?.contentId || '') !== id) return;
      window.setTimeout(scrollToLodging, 280);
    };
    const onHash = () => {
      if (window.location.hash !== `#${FESTIVAL_LODGING_SECTION_ID}`) return;
      const params = new URLSearchParams(window.location.search);
      if (params.get('festival') !== id) return;
      window.setTimeout(scrollToLodging, 80);
    };
    window.addEventListener(FESTIVAL_LODGING_EVENT, onLodging);
    window.addEventListener('hashchange', onHash);
    onHash();
    return () => {
      window.removeEventListener(FESTIVAL_LODGING_EVENT, onLodging);
      window.removeEventListener('hashchange', onHash);
    };
  }, [item?.contentId, showFestivalStayStrip]);

  const scrollFestivalSheetToTop = useCallback(() => {
    const sheet = sheetScrollRef.current;
    if (!sheet) return;
    scrollFestivalOverviewToTop(sheet);
  }, []);

  const returnToOverviewTab = useCallback(() => {
    overviewScrollPendingRef.current = true;
    setActiveTab(TAB_INFO);
  }, []);

  useLayoutEffect(() => {
    if (activeTab !== TAB_INFO || !overviewScrollPendingRef.current) return;
    overviewScrollPendingRef.current = false;
    scrollFestivalSheetToTop();
  }, [activeTab, scrollFestivalSheetToTop]);

  const festivalEnded = festivalEditionEndedForItem(item, intro);

  if (!item) {
    if (!pending) return null;
    return (
      <FestivalDetailPending
        label={t('korea.festival.detail.loadingDetail')}
        onClose={onClose}
      />
    );
  }

  const tel = String(intro?.sponsor1tel || item.tel || '').trim();
  const sponsor2tel = String(intro?.sponsor2tel || '').trim();
  const hero = imageUrls[activeImage] || imageUrls[0] || '';
  const lightboxSlides = festivalLightboxSlides(
    imageUrls,
    heroStrip.loadedUrls,
    activeImage,
    heroStrip.failedUrls,
  );
  const lightboxPhoto = lightboxSlides.urls[lightboxSlides.index] || '';
  const photoStripMode = festivalHeroStripMode(
    heroStrip.loadedCount,
    detailLoading,
    imageUrls.length,
  );
  const loadedPhotoIndex = heroStrip.loadedUrls.indexOf(hero);
  const heroCanExpand = canOpenFestivalLightbox(
    imageUrls,
    heroStrip.loadedUrls,
    activeImage,
    heroPhotoDecoded ? hero : '',
  );
  const activePhotoCredit = formatFestivalPhotoCreditLine(
    imageCredits[activeImage],
    locale,
  );
  const festivalEditionYear =
    festivalEditionYearFromEventFields(intro)
    ?? festivalEditionYearFromEventFields(item)
    ?? festivalEditionYearFromEventFields(common);
  const priorPosterLabelAt = (index) => {
    const meta = festivalPosterMetaAtIndex(index, imageUrls, imageCaptions, imageCredits);
    const posterEditionYear = detectPosterEditionYear(meta);
    return shouldMarkPriorEditionPosterMeta({
      posterYear: posterEditionYear,
      festivalYear: festivalEditionYear,
      caption: meta.caption,
      credit: meta.credit,
    });
  };
  const showPriorEditionPosterLabel = priorPosterLabelAt(activeImage);
  const lightboxPosterIndex = lightboxSlides.rawIndex >= 0
    ? lightboxSlides.rawIndex
    : activeImage;
  const showLightboxPriorEditionPosterLabel = priorPosterLabelAt(lightboxPosterIndex);
  const lightboxPhotoCredit = formatFestivalPhotoCreditLine(
    imageCredits[lightboxPosterIndex],
    locale,
  );
  const koTitle = String(item?.title || common?.title || '').trim();
  const displayTitle =
    festivalMapTitle(item, locale) ||
    koTitle ||
    t('korea.festival.detail.fallbackTitle');
  const headerUsesKoTitle =
    !isEnglish || !displayTitle || displayTitle === koTitle;
  const eventplace = String(intro?.eventplace || '').trim();
  const showEventPlace =
    Boolean(eventplace) && eventplace !== String(item.addr1 || '').trim();
  const naverHref = naverSearchUrl(item.title);
  const googleHref = googleSearchUrl(item.title);
  const sponsor1 = String(intro?.sponsor1 || '').trim();
  const sponsor2 = String(intro?.sponsor2 || '').trim();
  const showSponsor2 =
    Boolean(sponsor2) &&
    normalizeCompareText(sponsor2) !== normalizeCompareText(sponsor1);

  const scrollTabsIntoView = () => {
    const sheet = sheetScrollRef.current;
    const tabs = tabListRef.current;
    if (!sheet || !tabs) return;
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches) {
      return;
    }
    const sheetRect = sheet.getBoundingClientRect();
    const tabsRect = tabs.getBoundingClientRect();
    const nextTop = sheet.scrollTop + (tabsRect.top - sheetRect.top) - 12;
    sheet.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
  };

  const selectTab = (tab) => {
    setActiveTab(tab);
    requestAnimationFrame(() => {
      requestAnimationFrame(scrollTabsIntoView);
    });
  };

  const visibleVideos = videosExpanded
    ? videos
    : videos.slice(0, FESTIVAL_VIDEOS_PAGE);
  const canLoadMoreVideos =
    !videosLoading &&
    !videosExpanded &&
    videos.length > FESTIVAL_VIDEOS_PAGE;

  const showViewportClose =
    !lightboxOpen &&
    !mooniOpen &&
    !selectedNearby &&
    !selectedScenic &&
    !selectedCourse;

  const nestedSpotModalOpen = Boolean(
    selectedNearby || selectedScenic || selectedCourse,
  );

  return (
    <>
      {showViewportClose ? (
        <AppOutlineBackButton
          icon="close"
          variant="onBrightPhoto"
          onClick={onClose}
          ariaLabel={t('korea.common.close')}
          title={t('korea.common.close')}
        />
      ) : null}
    <div className={FESTIVAL_SHEET_OVERLAY_WRAP} role="presentation">
      <button
        type="button"
        data-festival-sheet-scrim=""
        className={FESTIVAL_SHEET_SCRIM}
        aria-label={t('korea.common.close')}
        onClick={() => {
          if (mooniOpen || lightboxOpen) return;
          onClose();
        }}
      />
      <div
        inert={
          lightboxOpen || selectedNearby || selectedScenic || selectedCourse
            ? true
            : undefined
        }
        className="relative z-10 pointer-events-auto flex w-full max-w-lg md:max-w-6xl xl:max-w-7xl max-h-[100dvh] md:my-0 md:h-full md:max-h-none flex-col overflow-hidden rounded-t-3xl md:rounded-3xl border border-stone-200 bg-white text-stone-900 shadow-2xl"
        role="dialog"
        aria-modal={lightboxOpen ? undefined : 'true'}
        aria-labelledby="korea-festival-sheet-title"
        data-nearby-parking={nearbyParkingReady ? 'ready' : 'loading'}
      >
        <div
          ref={sheetScrollRef}
          data-festival-sheet-scroll=""
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [overflow-anchor:none] custom-scrollbar"
        >
        {hero ? (
          <div
            ref={heroColRef}
            className="relative flex w-full shrink-0 flex-col bg-stone-100 md:items-center"
            data-festival-photo-strip={photoStripMode}
            data-festival-prior-poster={showPriorEditionPosterLabel ? '1' : '0'}
            style={
              heroStrip.loadedCount > 1 && heroColMin.current > 0
                ? { minHeight: heroColMin.current }
                : undefined
            }
          >
            <button
              type="button"
              disabled={!heroCanExpand}
              data-festival-hero-expand={heroCanExpand ? 'ready' : 'wait'}
              onClick={() => {
                if (!heroCanExpand || suppressHeroTapRef.current) {
                  suppressHeroTapRef.current = false;
                  return;
                }
                openLightbox();
              }}
              onTouchStart={onHeroTouchStart}
              onTouchEnd={onHeroTouchEnd}
              onTouchCancel={onHeroTouchCancel}
              data-festival-hero-frame=""
              style={
                heroNaturalAspect
                  ? { '--festival-hero-ar': String(heroNaturalAspect) }
                  : undefined
              }
              data-festival-hero-sized={heroNaturalAspect ? '1' : undefined}
              className="group relative flex h-[min(40vh,18rem)] w-full shrink-0 items-center justify-center overflow-hidden bg-stone-200/70 text-left touch-pan-y md:mx-auto md:h-auto md:w-auto md:max-h-[min(46vh,28rem)] md:max-w-full md:data-[festival-hero-sized]:[aspect-ratio:var(--festival-hero-ar)]"
              aria-label={
                heroStrip.loadedCount > 1
                  ? t('korea.festival.detail.heroExpandSwipe')
                  : t('korea.festival.detail.heroExpand')
              }
            >
              <FestivalHeroPhoto
                key={hero || 'hero'}
                src={hero}
                decoded={heroPhotoDecoded}
                onLoaded={() => {
                  setHeroReady(true);
                }}
                onFailed={() => {
                  setHeroReady(true);
                }}
                fallback={(
                  <div
                    className="absolute inset-0"
                    data-festival-hero-fallback=""
                    aria-hidden="true"
                  >
                    <FestivalDetailPhotoFallback size="lg" />
                  </div>
                )}
              />
              {heroPhotoDecoded ? (
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-stone-900/55 px-2.5 py-1 text-[11px] font-bold text-white opacity-95 group-hover:bg-stone-900/70">
                  <Expand size={13} aria-hidden="true" />
                  {t('korea.festival.detail.expandView')}
                </span>
              ) : null}
              {photoStripMode === 'open' && (
                <span className="absolute bottom-3 right-3 rounded-full bg-stone-900/55 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {(loadedPhotoIndex >= 0 ? loadedPhotoIndex : 0) + 1}/{heroStrip.loadedCount}
                </span>
              )}
            </button>
            {(showPriorEditionPosterLabel || (activePhotoCredit && heroPhotoDecoded)) ? (
              <p
                className="px-4 py-1.5 text-[10px] leading-snug text-stone-500 bg-white border-b border-stone-100"
                data-festival-photo-credit=""
              >
                {showPriorEditionPosterLabel ? (
                  <span className="font-semibold text-stone-600">
                    {t('korea.festival.detail.posterPriorEdition')}
                    {' · '}
                  </span>
                ) : null}
                {activePhotoCredit && heroPhotoDecoded ? activePhotoCredit : null}
              </p>
            ) : null}
            {detailLoading &&
              imageUrls.length <= 1 &&
              !isManualFestivalContentId(item?.contentId) && (
              <div
                className="flex gap-2 overflow-x-auto px-4 py-2.5 border-b border-stone-100 bg-white"
                data-festival-photo-reserve=""
                aria-hidden="true"
              >
                <div className="h-14 w-14 shrink-0" />
              </div>
            )}
            <FestivalHeroThumbStrip
              urls={imageUrls}
              detailLoading={detailLoading}
              activeIndex={activeImage}
              locked={lightboxOpen}
              onSelect={onSelectHeroImage}
              onOpen={(index) => {
                openLightbox(index);
              }}
              resolveSrc={(url) => resolveListImageUrl(url, { role: 'list' })}
              photosAria={t('korea.festival.detail.photosAria')}
              onStripChange={onHeroStripChange}
            />
          </div>
        ) : null}

        <div
          data-festival-sheet-content=""
          className="min-w-0 shrink-0 overflow-visible px-5 pt-5 max-md:pb-[max(11.5rem,calc(env(safe-area-inset-bottom)+10.5rem))] md:p-7 lg:p-8 md:pb-8 space-y-4 md:space-y-5"
        >
          <div className="space-y-1.5 pr-10">
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 flex-1" aria-hidden="true" />
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(item)}
                  aria-label={
                    favorited
                      ? t('korea.common.favoriteRemove')
                      : t('korea.common.favoriteAdd')
                  }
                  aria-pressed={favorited}
                  className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 hover:bg-amber-50 hover:border-amber-300"
                >
                  <Star
                    size={16}
                    className={
                      favorited
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-stone-400'
                    }
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
            {festivalEnded ? (
              <FestivalEndedBadge label={t('korea.festival.detail.endedBadge')} />
            ) : null}
            <h3
              id="korea-festival-sheet-title"
              className="text-xl md:text-2xl lg:text-3xl font-extrabold leading-snug text-stone-900"
              {...(headerUsesKoTitle ? koText : {})}
            >
              {displayTitle}
            </h3>
          </div>
          <ShareToFriendButton
            surface="festival"
            itemId={item?.contentId}
            title={displayTitle}
            tone="light"
            className="self-start"
          />

          <FestivalDetailFirstSummary
            dateLabel={t('korea.festival.detail.labelDates')}
            timeLabel={t('korea.festival.detail.labelTime')}
            feeLabel={t('korea.festival.detail.labelFee')}
            placeLabel={t('korea.festival.detail.labelVenue')}
            dateText={summaryFields.dateText}
            timeText={summaryFields.timeText}
            feeText={summaryFields.fee?.text}
            placeText={summaryFields.placeText}
            homepage={homepage}
            hideOfficialHomepage={hideOfficialHomepage}
            officialLabel={
              isHttpOnlyHomepage(homepage)
                ? t('korea.festival.detail.officialSiteHttp')
                : t('korea.festival.detail.officialSite')
            }
            officialHttpNotice={
              isHttpOnlyHomepage(homepage)
                ? t('korea.festival.detail.officialSiteHttpNotice')
                : null
            }
            onOfficialHomeClick={() => {
              if (item?.contentId) {
                markFestivalSheetExternalReturn(String(item.contentId));
              }
            }}
            lodgingJumpLabel={
              !festivalEnded && showFestivalStayStrip
                ? t('korea.festival.detail.lodgingJump')
                : undefined
            }
            onLodgingJump={
              !festivalEnded && showFestivalStayStrip
                ? scrollToFestivalLodgingSection
                : undefined
            }
              footnote={
              item.detailAsOf?.fromDetailDeepLink ? (
                <FestivalDetailAsOfLine
                  asOf={item.detailAsOf}
                  datedLabel={t('korea.festival.detail.asOfDated', {
                    date: item.detailAsOf.asOfDate,
                  })}
                  officialHomepageLabel={
                    item.detailAsOf.fromManualOfficial
                      ? t('korea.festival.detail.asOfOfficialHomepage', {
                          date: item.detailAsOf.checkedOnDate,
                        })
                      : undefined
                  }
                  genericLabel={t('korea.festival.detail.asOfGeneric')}
                  linkLabel={t('korea.festival.detail.officialSite')}
                />
              ) : null
            }
            bookingSlot={
              festivalEnded ? null : (
                <FestivalBookingActions
                  contentId={item?.contentId}
                  links={bookingLinks}
                  bookNowLabel={t('korea.festival.detail.bookNow')}
                  uiLang={locale}
                  programsTitle={t('korea.festival.detail.bookPrograms')}
                  moreLabel={t('korea.festival.detail.bookMore')}
                  providerLabel={t('korea.festival.detail.bookProviderTicketlink')}
                />
              )
            }
            mooniSlot={mooniSummaryCardWillRender ? festivalMooni.inlineButton : null}
            reserveDetail={detailLoading}
            hideEventHours={omitEventHours}
            afterPlace={
              FestivalRoadBlock ? (
                <Suspense fallback={null}>
                  <FestivalRoadBlock
                    item={item}
                    festivalPool={festivalPool}
                    onSelectNearby={setSelectedNearby}
                    onAskMooni={festivalMooni.enabled ? festivalMooni.openInline : null}
                  />
                </Suspense>
              ) : null
            }
          />

          <FestivalAccessCard
            contentId={item?.contentId}
            eventStartDate={item?.eventStartDate || intro?.eventStartDate || intro?.eventstartdate}
            eventEndDate={item?.eventEndDate || intro?.eventEndDate || intro?.eventenddate}
            detailSettled={!detailLoading}
            onAskMooni={festivalMooni.enabled ? festivalMooni.openInline : null}
            onTransportFacts={setAccessFacts}
            destination={festivalLngLat(item?.mapx, item?.mapy)}
          />

          {overview ? (
            <FestivalDetailOverviewCollapse
              text={overview}
              overviewLabel={t('korea.festival.detail.labelOverview')}
              expandLabel={t('korea.festival.detail.overviewExpand')}
              collapseLabel={t('korea.festival.detail.overviewCollapse')}
            />
          ) : detailLoading ? (
            <div
              className="h-[157px] animate-pulse rounded-2xl bg-stone-100/80"
              data-festival-overview-reserve=""
              aria-hidden="true"
            />
          ) : null}

          {(naverHref || googleHref) && (
            <div
              className="flex min-w-0 flex-wrap gap-1.5 opacity-90 [&_a]:px-2 [&_a]:py-1.5 [&_a]:text-[11px] [&_a]:font-semibold"
              data-festival-outbound-search=""
            >
              <OutboundSearchButtons
                naverHref={naverHref}
                googleHref={googleHref}
                naverLabelKey="korea.festival.detail.naverSearch"
                googleLabelKey="korea.festival.detail.googleSearch"
                naverAriaKey="korea.festival.detail.naverSearchAria"
                googleAriaKey="korea.festival.detail.googleSearchAria"
              />
            </div>
          )}

          {!detailLoading && detailError && (
            <p className="text-xs text-stone-500">{detailError}</p>
          )}

          {showTabs && (
            <div
              ref={tabListRef}
              className="flex gap-1.5 overflow-x-auto border-b border-stone-200 pb-2 custom-scrollbar"
              role="tablist"
              aria-label={t('korea.festival.detail.tabListAria')}
            >
              <TabChip
                selected={activeTab === TAB_INFO}
                onClick={() => selectTab(TAB_INFO)}
              >
                {t('korea.festival.detail.tabInfo')}
              </TabChip>
              {hasProgramTab && (
                <TabChip
                  selected={activeTab === TAB_PROGRAM}
                  onClick={() => selectTab(TAB_PROGRAM)}
                >
                  {t('korea.festival.detail.tabProgram')}
                </TabChip>
              )}
              {hasPhotoTab && (
                <TabChip
                  selected={activeTab === TAB_PHOTOS}
                  onClick={() => selectTab(TAB_PHOTOS)}
                >
                  {t('korea.festival.detail.tabPhotos')}
                </TabChip>
              )}
              {hasVideoTab && (
                <TabChip
                  selected={activeTab === TAB_READING}
                  onClick={() => selectTab(TAB_READING)}
                >
                  {t('korea.festival.detail.tabReading')}
                </TabChip>
              )}
            </div>
          )}

          {activeTab === TAB_INFO && (
            <div className="space-y-3">
              <div
                ref={detailSlotRef}
                className="space-y-3"
                data-festival-detail-slot=""
                style={detailMinPx.current > 0 ? { minHeight: detailMinPx.current } : undefined}
              >
              {detailLoading ? (
                <div data-festival-detail-skeleton="" aria-hidden="true" className="space-y-3">
                  {[0, 1, 2].map((key) => (
                    <div key={key} className="space-y-0.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-transparent">주최</p>
                      <div className="text-sm leading-relaxed">
                        <span className="inline-block h-5 w-36 animate-pulse rounded bg-stone-200" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (intro || scenicRegion) ? (
                <div className="space-y-3">
                  {!summaryFields.placeText && (
                    <DetailRow label={t('korea.festival.detail.labelVenue')}>
                      {showEventPlace
                        ? localizeFestivalDetailField(eventplace, locale)
                        : null}
                    </DetailRow>
                  )}
                  {!omitEventHours && !summaryFields.timeText && (
                    <DetailRow label={t('korea.festival.detail.labelTime')}>
                      {stripHtml(intro?.playtime || '') || null}
                    </DetailRow>
                  )}
                  {!summaryFields.fee?.text && (
                    <DetailRow label={t('korea.festival.detail.labelFee')}>
                      {localizeFestivalDetailField(intro?.usetimefestival || '', locale) || null}
                    </DetailRow>
                  )}
                  <DetailRow label={t('korea.festival.detail.labelAge')}>
                    {stripHtml(intro?.agelimit || '') || null}
                  </DetailRow>
                  <DetailRow label={t('korea.festival.detail.labelDuration')}>
                    {stripHtml(intro?.spendtimefestival || '') || null}
                  </DetailRow>
                  <DetailRow label={t('korea.festival.detail.labelDiscount')}>
                    {stripHtml(intro?.discountinfofestival || '') || null}
                  </DetailRow>
                  <DetailRow label={t('korea.festival.detail.labelBooking')}>
                    {stripHtml(intro?.bookingplace || '') || null}
                  </DetailRow>
                  <DetailRow label={t('korea.festival.detail.labelOrganizer')}>
                    {sponsor1 || null}
                  </DetailRow>
                  <DetailRow label={t('korea.festival.detail.labelSponsor')}>
                    {showSponsor2 ? (
                      <>
                        {sponsor2}
                        {sponsor2tel ? (
                          <>
                            {'\n'}
                            <a
                              href={`tel:${sponsor2tel.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1.5 text-amber-800 hover:text-amber-950"
                            >
                              <Phone size={13} aria-hidden="true" />
                              {sponsor2tel}
                            </a>
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </DetailRow>
                  {tel && (
                    <DetailRow label={t('korea.festival.detail.labelContact')}>
                      <a
                        href={`tel:${tel.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 text-amber-800 hover:text-amber-950"
                      >
                        <Phone size={13} aria-hidden="true" />
                        {tel}
                      </a>
                    </DetailRow>
                  )}
                  <DetailRow
                    label={t('korea.festival.detail.labelPlaceInfo')}
                    prose
                  >
                    {stripHtml(intro?.placeinfo || '') || null}
                  </DetailRow>
                  <DetailRow
                    label={t('korea.festival.detail.labelSideEvents')}
                    prose
                  >
                    {stripHtml(intro?.subevent || '') || null}
                  </DetailRow>
                </div>
              ) : null}
              </div>

              <FestivalDetailReviewsSection contentId={item?.contentId} />

              {!festivalEnded && showFestivalStayStrip && stayStripStatus === 'loading' ? (
                <div
                  className="h-28 rounded-2xl bg-stone-100"
                  data-festival-lodging-reserve=""
                  aria-hidden="true"
                />
              ) : null}
              {(nearbyFoodStatus === 'loading' ||
                nearbyLeportsStatus === 'loading' ||
                nearbyCultureStatus === 'loading') && (
                <div className="space-y-3" data-festival-below-reserve="" aria-hidden="true">
                  {nearbyFoodStatus === 'loading' ? (
                    <div
                      className="h-16 rounded-2xl bg-stone-100"
                      data-festival-food-reserve=""
                    />
                  ) : null}
                  {nearbyLeportsStatus === 'loading' ? (
                    <div
                      className="h-16 rounded-2xl bg-stone-100"
                      data-festival-leports-reserve=""
                    />
                  ) : null}
                  {nearbyCultureStatus === 'loading' ? (
                    <div
                      className="h-16 rounded-2xl bg-stone-100"
                      data-festival-culture-reserve=""
                    />
                  ) : null}
                </div>
              )}

              {!detailLoading && (
              <>
              {!festivalEnded && showFestivalStayStrip && !nearbyPending ? (
                <div
                  className="scroll-mt-4 pt-1"
                  id={FESTIVAL_LODGING_SECTION_ID}
                  data-festival-section="lodging"
                >
                  <FestivalStayStrip
                    item={item}
                    festivalCross={festivalCross}
                    locale={locale}
                    onFetchStatusChange={setStayStripStatus}
                    suppressInlineStayLoading={belowSectionsLoading}
                  />
                </div>
              ) : null}

              {!festivalEnded && showFestivalTnaStrip ? (
                <div className="pt-1" data-festival-section="packages">
                  <FestivalTnaStrip
                    item={item}
                    festivalCross={festivalCross}
                    locale={locale}
                    onFetchStatusChange={setTnaStripStatus}
                    suppressInlineLoading={belowSectionsLoading}
                  />
                </div>
              ) : null}

              {!festivalEnded &&
              ((!showFestivalTnaStrip && festivalTnaHref) || festivalCross?.packageCta?.url) && (
                <div className="space-y-3 pt-1" data-festival-section="packages">
                  {!showFestivalTnaStrip && festivalTnaHref ? (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                        {t('korea.festival.detail.stayTour')}
                      </p>
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                        <a
                          href={festivalTnaHref}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                        >
                          {t('korea.festival.detail.tourKeyword', {
                            keyword: tnaDisplayKeyword,
                          })}
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : null}
                  {festivalCross?.packageCta?.url ? (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                        {t('korea.festival.detail.packages')}
                      </p>
                      <a
                        href={festivalCross.packageCta.url}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
                      >
                        {localizedPackageCtaLabel(
                          t,
                          festivalCross.packageCta.key,
                          festivalCross.packageCta.ctaLabel,
                        ) || t('korea.festival.detail.packageCtaFallback')}
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    </div>
                  ) : null}
                </div>
              )}

              {(scenicRegion ||
                nearbySights.items.length > 0 ||
                nearbyPending ||
                (nearbyStatus !== 'idle' && nearbyStatus !== 'nocoords')) && (
                <div
                  className="space-y-2 pt-1"
                  data-festival-section="nearAttractions"
                >
                  {!(
                    festivalNearbyCardsEnabled &&
                    !nearbyPending &&
                    nearbySights.items.length > 0
                  ) ? (
                    <p
                      className="text-[11px] font-bold tracking-widest text-stone-400 uppercase"
                      data-nearby-heading=""
                    >
                      {t('korea.festival.detail.nearbySights')}
                    </p>
                  ) : null}
                  {nearbyPending && (
                    <div className="flex items-center gap-2 text-sm text-stone-500 py-1">
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                      {t('korea.festival.detail.nearbySightsLoading')}
                    </div>
                  )}
                  {!nearbyPending && nearbyStatus === 'error' && nearbySights.items.length === 0 && (
                    <p className="text-xs text-stone-500">
                      {t('korea.festival.detail.nearbySightsError')}
                    </p>
                  )}
                  {!nearbyPending &&
                    nearbyStatus !== 'error' &&
                    nearbySights.items.length === 0 && (
                      <p className="text-xs text-stone-500">
                        {t('korea.festival.detail.nearbySightsEmpty')}
                      </p>
                    )}
                  {!nearbyPending &&
                    nearbySights.items.length > 0 &&
                    festivalNearbyCardsEnabled && (
                      <FestivalNearbyCardsSection
                        sectionId="nearAttractions"
                        title={t('korea.festival.detail.nearbySights')}
                        ariaLabel={t('korea.festival.detail.nearbySightsAria')}
                        variant="sights"
                        blocks={nearbySights.blocks}
                        hiddenSpotKeys={hiddenOrdinaryNearbyKeys}
                        expandedBundleIds={expandedNearbyBundleIds}
                        onToggleBundle={toggleNearbyBundle}
                        headingAttr
                        spotHasPhoto={(spot) => {
                          const merged = mergeNearbyItemImages([spot], nearbyThumbById)[0];
                          const extraThumb = nearbyThumbById.get(
                            String(merged.contentId || '').trim(),
                          );
                          if (nearbySightImagePending(merged, nearbyImageMiss)) return false;
                          return nearbyRowThumbCandidateUrls(merged, extraThumb).length > 0;
                        }}
                        onSpotActivate={(row) => {
                          const merged = mergeNearbyRowWithLocalScenicDetail(row);
                          if (merged?.placeSlug && !merged?.localScenicListId) {
                            setSelectedScenic(merged);
                          } else {
                            setSelectedNearby(merged);
                          }
                        }}
                        renderSpotMeta={(spot) => {
                          const merged = mergeNearbyItemImages([spot], nearbyThumbById)[0];
                          const extraThumb = nearbyThumbById.get(
                            String(merged.contentId || '').trim(),
                          );
                          const rankBlurb = String(merged?.rankBlurb || '').trim();
                          const place = nearbyPlaceLabel(merged);
                          const title = nearbySightTitle(merged);
                          const clickable =
                            Boolean(merged?.placeSlug) ||
                            isNearbyAttractionRowClickable(merged);
                          return {
                            title,
                            subtitleLines: rankBlurb
                              ? [rankBlurb]
                              : place
                                ? [place]
                                : [],
                            thumbUrls: nearbyCardThumbUrls(merged, extraThumb),
                            imagePending: nearbySightImagePending(merged, nearbyImageMiss),
                            clickable,
                          };
                        }}
                        afterGeneralSlot={nearbySightsMoreButtonEl}
                      />
                    )}
                  {!nearbyPending &&
                    nearbySights.items.length > 0 &&
                    !festivalNearbyCardsEnabled && (
                    <div
                      className="space-y-2 [overflow-anchor:none] [&_*]:[overflow-anchor:none]"
                      data-nearby-list=""
                    >
                    <ul
                      className="space-y-2"
                      aria-label={t('korea.festival.detail.nearbySightsAria')}
                    >
                      {visibleNearbySightRows.map((row) => {
                        if (row.kind === 'band') {
                          return (
                            <li
                              key={row.key}
                              className="list-none pt-2"
                              data-nearby-distance-band=""
                            >
                              <p className="inline-flex rounded-full bg-stone-800 px-3 py-1 text-[11px] font-bold text-white break-keep">
                                {row.title}
                              </p>
                            </li>
                          );
                        }
                        const spot = mergeNearbyItemImages([row.spot], nearbyThumbById)[0];
                        return (
                          <NearbyAttractionRow
                            key={spot.contentId || spot.id || spot.name}
                            spot={spot}
                            imagePending={nearbySightImagePending(spot, nearbyImageMiss)}
                            extraThumb={nearbyThumbById.get(
                              String(spot.contentId || '').trim(),
                            )}
                            collapseHidden={hiddenOrdinaryNearbyKeys.has(
                              nearbySightStableKey(spot),
                            )}
                            onSelect={(row) => {
                              if (row?.placeSlug && !row?.localScenicListId) {
                                setSelectedScenic(row);
                              } else {
                                setSelectedNearby(row);
                              }
                            }}
                          />
                        );
                      })}
                    </ul>
                    {nearbySightsMoreButtonEl}
                    <ul className="space-y-2" data-nearby-bundle-list="">
                      {representativeNearbyGroups.map((group) => {
                        const listId = String(group.listId || '').trim();
                        const bundleOpen = expandedNearbyBundleIds.has(listId);
                        const bundleCount = group.items?.length ?? 0;
                        if (!listId || bundleCount === 0) return null;
                        return (
                          <li
                            key={`group-${listId}`}
                            className="list-none space-y-2 pt-1"
                            data-nearby-representative-group=""
                            data-bundle-list-id={listId}
                          >
                            <button
                              type="button"
                              data-nearby-bundle-collapsed=""
                              aria-expanded={bundleOpen}
                              aria-controls={`nearby-bundle-panel-${listId}`}
                              onClick={() => toggleNearbyBundle(listId)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault();
                                  toggleNearbyBundle(listId);
                                }
                              }}
                              className="inline-flex w-full items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-left hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                            >
                              <span className="min-w-0 flex-1 text-base font-bold text-stone-800 break-keep">
                                {t('korea.festival.detail.nearbyBundleCollapsed', {
                                  title: group.title,
                                  count: bundleCount,
                                })}
                              </span>
                              {bundleOpen ? (
                                <ChevronDown
                                  size={18}
                                  className="shrink-0 text-stone-500"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronRight
                                  size={18}
                                  className="shrink-0 text-stone-500"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                            {bundleOpen && representativeNearbyVenueNotes.get(listId) ? (
                              <p
                                data-scenic-venue-note=""
                                className="min-w-0 text-[11px] leading-snug text-stone-500 break-keep whitespace-pre-line"
                              >
                                {representativeNearbyVenueNotes.get(listId)}
                              </p>
                            ) : null}
                            <ul
                              id={`nearby-bundle-panel-${listId}`}
                              className="space-y-2"
                              hidden={!bundleOpen}
                            >
                              {bundleOpen
                                ? group.items.map((rawSpot) => {
                                    const spot = mergeNearbyItemImages([rawSpot], nearbyThumbById)[0];
                                    return (
                                      <NearbyAttractionRow
                                        key={spot.contentId || spot.id || spot.name}
                                        spot={spot}
                                        imagePending={nearbySightImagePending(
                                          spot,
                                          nearbyImageMiss,
                                        )}
                                        extraThumb={nearbyThumbById.get(
                                          String(spot.contentId || '').trim(),
                                        )}
                                        onSelect={(row) => {
                                          if (row?.placeSlug && !row?.localScenicListId) {
                                            setSelectedScenic(row);
                                          } else {
                                            setSelectedNearby(row);
                                          }
                                        }}
                                      />
                                    );
                                  })
                                : null}
                            </ul>
                          </li>
                        );
                      })}
                    </ul>
                    </div>
                  )}


                              </div>
              )}

              {belowSectionsLoading ? (
                <div
                  className="flex items-center gap-2 py-1 text-sm text-stone-500"
                  data-festival-below-loading=""
                >
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  {t('korea.festival.detail.nearSectionsLoading')}
                </div>
              ) : null}

              {shouldShowFestivalNearbyListSection(nearbyFoodStatus, nearbyFood.length) && (
                <div className="space-y-2 pt-1" data-festival-section="nearFood">
                  {!(festivalNearbyCardsEnabled && nearbyFood.length > 0) ? (
                    <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                      {t('korea.festival.detail.nearFood')}
                    </p>
                  ) : null}
                  {nearbyFoodStatus === 'error' && nearbyFood.length === 0 && (
                    <p className="text-xs text-stone-500">
                      {t('korea.festival.detail.nearFoodError')}
                    </p>
                  )}
                  {nearbyFood.length > 0 && festivalNearbyCardsEnabled && (
                    <FestivalNearbyCardsSection
                      sectionId="nearFood"
                      title={t('korea.festival.detail.nearFood')}
                      ariaLabel={t('korea.festival.detail.nearFoodAria')}
                      variant="food"
                      items={nearbyFood}
                      spotHasPhoto={(spot) =>
                        Boolean(String(spot?.firstImage || spot?.imageUrl || '').trim())
                      }
                      onSpotActivate={(spot) => setSelectedNearby(spot)}
                      renderSpotMeta={(spot) => {
                        const thumb = toHttps(spot.firstImage);
                        const place = nearbyPlaceLabel(spot);
                        return {
                          title: String(spot.name || ''),
                          subtitleLines: place ? [place] : [],
                          thumbUrls: thumb ? [thumb] : [],
                          imagePending: false,
                          clickable: true,
                        };
                      }}
                    />
                  )}
                  {nearbyFood.length > 0 && !festivalNearbyCardsEnabled && (
                    <ul
                      className="space-y-2"
                      aria-label={t('korea.festival.detail.nearFoodAria')}
                    >
                      {nearbyFood.map((spot) => {
                        const thumb = toHttps(spot.firstImage);
                        const dist = formatDistKm(spot.distKm);
                        const place = nearbyPlaceLabel(spot);
                        return (
                          <li key={`food-${spot.contentId || spot.id}`}>
                            <button
                              type="button"
                              onClick={() => setSelectedNearby(spot)}
                              className="flex w-full gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-2.5 text-left hover:bg-amber-50 hover:border-amber-300 transition-colors"
                            >
                              <FestivalPhotoFrame
                                src={thumb}
                                alt=""
                                className="h-14 w-14 shrink-0 rounded-xl object-cover bg-stone-200"
                                fallback={
                                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                                    <FestivalDetailPhotoFallback size="sm" />
                                  </div>
                                }
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-bold text-stone-800 leading-snug line-clamp-2 break-keep">
                                  {spot.name}
                                </span>
                                <span className="mt-0.5 block text-[11px] text-stone-500 tabular-nums break-keep">
                                  {[place, dist].filter(Boolean).join(' · ')}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {shouldShowFestivalNearbyListSection(nearbyLeportsStatus, nearbyLeports.length) && (
                  <div className="space-y-2 pt-1" data-festival-section="nearLeports">
                    <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                      {t('korea.festival.detail.nearLeports')}
                    </p>
                    {nearbyLeportsStatus === 'error' &&
                      nearbyLeports.length === 0 && (
                        <p className="text-xs text-stone-500">
                          {t('korea.festival.detail.nearLeportsError')}
                        </p>
                      )}
                    {nearbyLeports.length > 0 && (
                      <ul
                        className="space-y-2"
                        aria-label={t('korea.festival.detail.nearLeportsAria')}
                      >
                        {nearbyLeports.map((spot) => {
                          const thumb = toHttps(spot.firstImage);
                          const dist = formatDistKm(spot.distKm);
                          const place = nearbyPlaceLabel(spot);
                          return (
                            <li key={`leports-${spot.contentId || spot.id}`}>
                              <button
                                type="button"
                                onClick={() => setSelectedNearby(spot)}
                                className="flex w-full gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-2.5 text-left hover:bg-amber-50 hover:border-amber-300 transition-colors"
                              >
                                <FestivalPhotoFrame
                                  src={thumb}
                                  alt=""
                                  className="h-14 w-14 shrink-0 rounded-xl object-cover bg-stone-200"
                                  fallback={
                                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                                      <FestivalDetailPhotoFallback size="sm" />
                                    </div>
                                  }
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-bold text-stone-800 leading-snug line-clamp-2 break-keep">
                                    {spot.name}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-stone-500 tabular-nums break-keep">
                                    {[place, dist].filter(Boolean).join(' · ')}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

              {shouldShowFestivalNearbyListSection(nearbyCultureStatus, nearbyCulture.length) && (
                  <div className="space-y-2 pt-1" data-festival-section="nearCulture">
                    <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                      {t('korea.festival.detail.nearCulture')}
                    </p>
                    {nearbyCultureStatus === 'error' &&
                      nearbyCulture.length === 0 && (
                        <p className="text-xs text-stone-500">
                          {t('korea.festival.detail.nearCultureError')}
                        </p>
                      )}
                    {nearbyCulture.length > 0 && (
                      <ul
                        className="space-y-2"
                        aria-label={t('korea.festival.detail.nearCultureAria')}
                      >
                        {nearbyCulture.map((spot) => {
                          const dist = formatDistKm(spot.distKm);
                          const place = nearbyPlaceLabel(spot);
                          return (
                            <li key={`culture-${spot.contentId || spot.id}`}>
                              <button
                                type="button"
                                onClick={() => setSelectedNearby(spot)}
                                className="flex w-full gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-2.5 text-left hover:bg-amber-50 hover:border-amber-300 transition-colors"
                              >
                                <NearbyRowThumb spot={spot} />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-bold text-stone-800 leading-snug line-clamp-2 break-keep">
                                    {spot.name}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-stone-500 tabular-nums break-keep">
                                    {[place, dist].filter(Boolean).join(' · ')}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

              {nearbyCoursesStatus !== 'idle' &&
                nearbyCoursesStatus !== 'noarea' &&
                nearbyCoursesStatus !== 'loading' && (
                  <div className="space-y-2 pt-1" data-festival-section="nearCourses">
                    <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                      {t('korea.festival.detail.nearCourses')}
                    </p>
                    {nearbyCoursesStatus === 'error' &&
                      nearbyCourses.length === 0 && (
                        <p className="text-xs text-stone-500">
                          {t('korea.festival.detail.nearCoursesError')}
                        </p>
                      )}
                    {nearbyCoursesStatus === 'empty' && (
                      <p className="text-xs text-stone-500">
                        {t('korea.festival.detail.nearCoursesEmpty')}
                      </p>
                    )}
                    {nearbyCourses.length > 0 && (
                      <ul
                        className="space-y-2"
                        aria-label={t('korea.festival.detail.nearCoursesAria')}
                      >
                        {nearbyCourses.map((spot) => {
                          const dist = formatDistKm(spot.distKm);
                          const place = nearbyPlaceLabel(spot);
                          return (
                            <li key={`course-${spot.contentId || spot.id}`}>
                              <button
                                type="button"
                                onClick={() => openCourseModal(spot)}
                                className="flex w-full gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-2.5 text-left hover:bg-amber-50 hover:border-amber-300 transition-colors"
                              >
                                <NearbyRowThumb spot={{ firstImage: spot.firstImage }} />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-bold text-stone-800 leading-snug line-clamp-2 break-keep">
                                    {spot.name}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-stone-500 tabular-nums break-keep">
                                    {[place, dist].filter(Boolean).join(' · ')}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <button
                      type="button"
                      onClick={openCoursesPage}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
                    >
                      {t('korea.festival.detail.moreCourses')}
                      <ExternalLink size={14} aria-hidden="true" />
                    </button>
                  </div>
                )}

              {!festivalEnded && bookingLinks.length > 0 && (
                <p
                  className="text-[11px] leading-snug text-stone-500 break-keep"
                  data-festival-booking-note=""
                >
                  {t('korea.festival.detail.bookingChecked', {
                    date: earliestBookingVerifiedDate(bookingLinks),
                  })}
                </p>
              )}
              </>
              )}
            </div>
          )}

          {!detailLoading && activeTab === TAB_PROGRAM && hasProgramTab && (
            <div className="space-y-3">
              {showProgram && (
                <DetailRow
                  label={t('korea.festival.detail.labelProgram')}
                  prose
                  highlight
                >
                  {programText}
                </DetailRow>
              )}
              {detailSections.map((row, index) => (
                <DetailRow
                  key={`${row.serial || row.name}-${index}`}
                  label={row.name || t('korea.festival.detail.labelDetailFallback')}
                  prose
                >
                  {row.text || null}
                </DetailRow>
              ))}
            </div>
          )}

          {!detailLoading && activeTab === TAB_PHOTOS && hasPhotoTab && (
            <div className="space-y-3">
              <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                {t('korea.festival.detail.photosCount', {
                  count: imageUrls.length,
                })}
              </p>
              <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
                {imageUrls.map((url, index) => (
                  <button
                    key={`tab-photo-${url}-${index}`}
                    type="button"
                    onClick={() => {
                      openLightbox(index);
                    }}
                    className="relative aspect-square overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
                    aria-label={t('korea.festival.detail.photoExpandAria', {
                      index: index + 1,
                    })}
                  >
                    <FestivalPhotoFrame
                      src={url}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                      fallback={
                        <div
                          className="absolute inset-0"
                          data-festival-photo-fallback=""
                          aria-hidden="true"
                        >
                          <FestivalDetailPhotoFallback size="md" />
                        </div>
                      }
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {!detailLoading && activeTab === TAB_READING && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">
                  {t('korea.festival.detail.relatedVideos')}
                </p>
                {videosLoading && (
                  <div className="flex items-center gap-2 text-sm text-stone-500 py-2">
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t('korea.festival.detail.videosLoading')}
                  </div>
                )}
                {!videosLoading && videosError && videos.length === 0 && (
                  <div className="space-y-2 py-1">
                    <p className="text-xs text-stone-500">{videosError}</p>
                    {videosInvokeFailed && (
                      <button
                        type="button"
                        onClick={retryFestivalVideos}
                        className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                      >
                        {t('korea.common.retry')}
                      </button>
                    )}
                  </div>
                )}
                {!videosLoading &&
                  !videosError &&
                  videos.length === 0 &&
                  videosUserEmptyOnTab && (
                    <p className="text-sm text-stone-500 py-2">
                      {t('korea.festival.detail.videosNotFound')}
                    </p>
                  )}
                {!videosLoading && videos.length > 0 && (
                  <>
                    <ul className="space-y-2">
                      {visibleVideos.map((video) => {
                        const id = String(video?.id || '').trim();
                        if (!id) return null;
                        const thumb = youtubeThumb(id);
                        const href = `https://www.youtube.com/watch?v=${id}`;
                        return (
                          <li key={id}>
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-2.5 hover:bg-amber-50 hover:border-amber-300 transition-colors"
                            >
                              <FestivalPhotoFrame
                                src={thumb}
                                alt=""
                                className="h-16 w-28 shrink-0 rounded-xl object-cover bg-stone-200"
                                fallback={<div className="h-16 w-28 shrink-0 rounded-xl bg-stone-200" />}
                              />
                              <span className="min-w-0 flex-1 text-sm font-bold text-stone-800 leading-snug line-clamp-3 break-keep">
                                {decodeHtmlEntities(video.title || '') ||
                                  t('korea.festival.detail.youtubeFallback')}
                              </span>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                    {canLoadMoreVideos && (
                      <button
                        type="button"
                        onClick={() => setVideosExpanded(true)}
                        className="w-full py-2.5 rounded-2xl text-sm font-bold border border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100"
                      >
                        {t('korea.festival.detail.videosMore')}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {cityPlaceHref ? (
            <p className="pt-1 text-sm leading-snug">
              <Link
                to={cityPlaceHref}
                state={{
                  returnTo: `${routeLocation.pathname}${routeLocation.search}` || '/korea',
                }}
                data-festival-city-place=""
                className="font-semibold text-amber-800 underline decoration-amber-800/40 underline-offset-4 hover:text-amber-950"
                onClick={openCityPlace}
              >
                {t('korea.festival.detail.cityPlace')}
              </Link>
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => {
              if (activeTab === TAB_INFO) {
                onClose();
                return;
              }
              returnToOverviewTab();
            }}
            className="w-full py-3 rounded-2xl text-sm font-bold border border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100"
          >
            {activeTab === TAB_INFO
              ? t('korea.common.close')
              : t('korea.festival.detail.backToOverview')}
          </button>
          <div className="h-28 shrink-0 md:h-24" data-festival-fab-clearance="" aria-hidden="true" />
        </div>
        </div>

        {!nestedSpotModalOpen ? festivalMooni.fabNode : null}
        {festivalMooni.chatNode}
      </div>

      <button
        type="button"
        aria-label={t('korea.common.scrollToTop')}
        onClick={(e) => {
          e.stopPropagation();
          sheetScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      className={`fixed bottom-[max(3.6rem,calc(env(safe-area-inset-bottom)+2.85rem))] right-3 z-[45] flex h-11 items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500 px-3.5 text-white shadow-[0_4px_18px_rgba(245,158,11,0.45)] transition-all duration-300 md:hidden ${
          showScrollTop && !lightboxOpen && !mooniOpen && !nestedSpotModalOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp size={18} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
        <span className="text-xs font-bold">{t('korea.common.scrollUp')}</span>
      </button>

      {selectedNearby && (
        <ThemeSpotDetailModal
          spot={toNearbyModalSpot(selectedNearby)}
          eyebrow={nearbyEyebrow(selectedNearby)}
          returnTo="/korea"
          favorited={scenicFavoriteIds.has(scenicSpotFavoriteKey(selectedNearby))}
          onToggleFavorite={handleScenicSpotFavorite}
          mooniFab
          onOfficialHomeNavigate={() => {
            if (item?.contentId) {
              markFestivalSheetExternalReturn(String(item.contentId));
            }
          }}
          onClose={() => setSelectedNearby(null)}
        />
      )}

      {selectedScenic && (
        <ThemeSpotDetailModal
          spot={toScenicModalSpot(selectedScenic, locale)}
          eyebrow={t('korea.festival.detail.nearScenic')}
          returnTo="/korea"
          favorited={scenicFavoriteIds.has(scenicSpotFavoriteKey(selectedScenic))}
          onToggleFavorite={handleScenicSpotFavorite}
          mooniFab
          onOfficialHomeNavigate={() => {
            if (item?.contentId) {
              markFestivalSheetExternalReturn(String(item.contentId));
            }
          }}
          onClose={() => setSelectedScenic(null)}
        />
      )}

      {selectedCourse && (
        <CourseDetailModal
          course={{
            ...selectedCourse,
            title: selectedCourse.title || selectedCourse.name,
            areaCode: selectedCourse.areaCode || festivalAreaCode,
          }}
          detail={courseDetail}
          detailLoading={courseDetailLoading}
          onClose={() => {
            setSelectedCourse(null);
            setCourseDetail(null);
            setCourseDetailLoading(false);
          }}
        />
      )}

      {lightboxOpen && lightboxPhoto && typeof document !== 'undefined'
        ? createPortal(
          <div
            ref={lightboxRootRef}
            data-festival-lightbox=""
            className="fixed inset-0 z-[80] flex items-center justify-center p-3 touch-none pointer-events-auto md:p-8"
            style={{
              touchAction: 'none',
              overscrollBehavior: 'none',
              backgroundColor: '#000',
            }}
            onClick={(e) => {
              e.stopPropagation();
              closeLightbox();
            }}
            role="presentation"
          >
            <div
              aria-hidden="true"
              data-festival-lightbox-scrim=""
              className="absolute inset-0"
              style={{ backgroundColor: '#000' }}
            />
            <div
              data-gateo-photo-lightbox=""
              data-gateo-photo-lightbox-focus=""
              className="relative z-10 flex h-full w-full max-w-6xl flex-col"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={t('korea.festival.detail.lightboxAria')}
            >
              <div className="relative z-30 flex shrink-0 items-center justify-between gap-3 pb-3">
                <p
                  className="text-sm font-bold text-white/90 tabular-nums"
                  data-festival-lightbox-index={lightboxSlides.index}
                >
                  {lightboxSlides.urls.length > 1
                    ? `${lightboxSlides.index + 1} / ${lightboxSlides.urls.length}`
                    : t('korea.festival.detail.lightboxPhoto')}
                </p>
                <button
                  type="button"
                  {...lightboxControlProps(closeLightbox)}
                  aria-label={t('korea.festival.detail.lightboxClose')}
                  className="relative z-30 flex h-11 w-11 min-h-11 min-w-11 touch-manipulation pointer-events-auto items-center justify-center rounded-full border-2 border-white bg-stone-950 text-white shadow-[0_2px_14px_rgba(0,0,0,0.72)]"
                >
                  <X size={22} strokeWidth={2.5} className="pointer-events-none" aria-hidden="true" />
                </button>
              </div>

              <div className="relative z-0 min-h-0 flex-1">
                <div className="absolute inset-y-0 left-0 right-0 overflow-hidden md:left-16 md:right-16">
                <div
                  data-festival-lightbox-swipe=""
                  className="absolute inset-0 z-0 flex items-center justify-center touch-none"
                  onTouchStart={onLightboxTouchStart}
                  onTouchMove={onPinchTouchMove}
                  onTouchEnd={onLightboxTouchEnd}
                  onTouchCancel={onLightboxTouchCancel}
                >
                  <FestivalPhotoFrame
                    src={lightboxPhoto}
                    alt=""
                    draggable={false}
                    loading="eager"
                    pendingShimmer
                    style={lightboxTransformStyle}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain object-center select-none"
                    fallback={
                      <div
                        className="absolute inset-0 flex items-center justify-center bg-stone-200"
                        data-festival-photo-fallback=""
                        aria-hidden="true"
                      >
                        <div className="h-32 w-32 overflow-hidden rounded-2xl">
                          <FestivalDetailPhotoFallback size="lg" />
                        </div>
                      </div>
                    }
                  />
                </div>
                </div>
                {lightboxSlides.urls.length > 1 && (
                  <>
                    <button
                      type="button"
                      {...lightboxControlProps(() => stepLightbox(-1))}
                      aria-label={t('korea.festival.detail.lightboxPrev')}
                      className="absolute left-0 top-1/2 z-20 flex h-11 w-11 min-h-11 min-w-11 -translate-y-1/2 touch-manipulation pointer-events-auto items-center justify-center rounded-full border border-white/20 bg-stone-900/55 text-white hover:bg-stone-900/75"
                    >
                      <ChevronLeft size={22} className="pointer-events-none" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      {...lightboxControlProps(() => stepLightbox(1))}
                      aria-label={t('korea.festival.detail.lightboxNext')}
                      className="absolute right-0 top-1/2 z-20 flex h-11 w-11 min-h-11 min-w-11 -translate-y-1/2 touch-manipulation pointer-events-auto items-center justify-center rounded-full border border-white/20 bg-stone-900/55 text-white hover:bg-stone-900/75"
                    >
                      <ChevronRight size={22} className="pointer-events-none" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
              {(showLightboxPriorEditionPosterLabel || lightboxPhotoCredit) ? (
                <p
                  className="relative z-30 mt-3 shrink-0 px-1 text-center text-xs leading-snug text-white/85"
                  data-festival-lightbox-caption=""
                >
                  {showLightboxPriorEditionPosterLabel ? (
                    <span className="font-semibold text-white">
                      {t('korea.festival.detail.posterPriorEdition')}
                      {lightboxPhotoCredit ? ' · ' : null}
                    </span>
                  ) : null}
                  {lightboxPhotoCredit || null}
                </p>
              ) : null}
            </div>
          </div>,
          document.body,
        )
        : null}
    </div>
    </>
  );
}

function TabChip({ selected, onClick, children }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={[
        'shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors',
        selected
          ? 'border-amber-400 bg-amber-50 text-amber-900'
          : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
