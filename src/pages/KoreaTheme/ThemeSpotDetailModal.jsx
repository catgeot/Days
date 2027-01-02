import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OutboundSearchButtons } from '../../shared/outbound/OutboundSearchButtons.jsx';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Expand,
  ExternalLink,
  Landmark,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Route,
  Sparkles,
  Star,
  Utensils,
  X,
  Youtube,
} from 'lucide-react';
import {
  getThemeMembership,
  resolveThemeCrossLinks,
  resolveThemeSpotAreaCode,
  scenicHomePathForHubId,
} from '../Home/lib/koreaThemeCrossLinks';
import {
  buildThemeModulePath,
  pushThemeNavBack,
  themeNavBackEntryForSpot,
} from '../Home/lib/koreaThemeNavBack';
import { buildMooniBoundSpotFromLocation } from '../Home/lib/placeChatIntro';
import MooniBoundChatHost from '../Home/components/MooniBoundChatHost';
import { useGateoBodyScrollLockEffect } from '../../shared/hooks/useGateoBodyScrollLockEffect.js';
import { useTrustBarOverlayLockEffect } from '../../shared/hooks/useTrustBarOverlayLockEffect.js';
import { formatFestivalDetailDateRange } from '../Korea/festivalDateFilter.js';
import mooniChar from '../../assets/MOONI_transparent.webp';
import { resolveListImageUrl } from '../../utils/listImageUrl';
import { useLightboxPinchTransform } from '../../components/PlaceCard/common/useLightboxPinchTransform';
import { useGateoPhotoLightboxA11y } from '../../shared/useGateoPhotoLightboxA11y';
import { consumeGateoPhotoLightboxEscapeHandled } from '../../shared/gateoPhotoLightboxLayer';
import { resetIosZoomAfterInput } from '../../shared/lib/mobileViewport';
import { fetchTourApiAttractionDetail } from '../../utils/fetchTourApiAttractionDetail';
import { showThemeSpotPlaceCardLink } from '../Home/lib/placeScenicPlaceLinksRollout';

const THEME_SPOT_MODAL_SAFE_PAD =
  'p-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] md:items-center md:p-5';
const THEME_SPOT_MODAL_SCRIM =
  'absolute inset-0 pointer-events-auto cursor-default border-0 bg-stone-900/40 backdrop-blur-[2px]';
import { fetchNearbyTourAttractions } from '../../utils/fetchNearbyTourAttractions';
import {
  groupNearbySpotsWithLocalScenic,
  hasLocalScenicCuratedGalleryOverlay,
  isNearbyAttractionRowClickable,
  lookupLocalScenicMemberOverlayForSpot,
  mergeNearbyRowWithLocalScenicDetail,
  missingNearbyThumbContentIds,
} from '../Home/lib/koreaLocalScenicLists';
import {
  fetchKoreaTourAttractionFirstImagesByIds,
  peekKoreaTourAttractionFirstImagesByIds,
} from '../Home/lib/koreaTourAttractions';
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
  fetchScenicSpotVideos,
  SCENIC_VIDEOS_MAX,
  SCENIC_VIDEOS_PAGE,
} from '../../utils/fetchScenicSpotVideos';
import { freeSearchYouTubeUrl } from '../Home/lib/freeSearchYouTubeLink.js';
import { decodeHtmlEntities } from '../../utils/decodeHtmlEntities';
import { getMrtAccommodationSearchUrl } from '../../utils/affiliate';
import { buildMrtTnaSearchMoreUrl } from '../../utils/fetchMrtTnas';
import { resolveTourAreaForHub } from '../Home/lib/koreaSigunguByHub';
import { koreanApiTextProps } from '../../i18n/koreanApiText';
import { openExternalHomepageFromAnchorClick } from '../Korea/lib/festivalHomepageProtocol.js';
import {
  clearThemeSpotChromePointerBlockers,
  nudgeFestivalSheetScrollAndRepaint,
} from '../Korea/lib/festivalSheetInteractionRestore.js';
import { useLocale } from '../../i18n/LocaleProvider';
import {
  formatScenicSpotPlaceLabel,
  scenicSpotMapTitle,
} from '../Home/lib/scenicSpotPlaceLabel.js';
import { usePrunedImageGallery } from './themeSpotGalleryImages.js';
import { localizedHubLabel, localizedScenicMajorRegion } from '../../i18n/koreaRegionLabels';
import { localizedPackageCtaLabel } from '../../i18n/exploreUi';
import { fetchNearbyFestivals } from '../../utils/fetchNearbyFestivals';
import {
  fetchNearbyTourCourses,
} from '../../utils/fetchNearbyTourCourses';
import { fetchTourApiCourseDetail } from '../../utils/fetchTourApiCourses';
import { detectSidoCode } from '../Korea/festivalRegionTags';
import CourseDetailModal from './CourseDetailModal';
import ScenicStayStrip from './ScenicStayStrip';
import ScenicTnaStrip from './ScenicTnaStrip';
import ScenicNearbyCardGrid from './ScenicNearbyCardGrid.jsx';
import ScenicNearbySectionHeader from './ScenicNearbySectionHeader.jsx';
import { SCENIC_NEARBY_SECTION_COPY } from './scenicNearbySectionCopy.js';
import ReadableDetailProse from '../../shared/readableDetail/ReadableDetailProse';
import { shouldUseReadableDetailProse } from '../../shared/readableDetail/splitTourApiDetailParagraphs';

function localizedSpotModalSubtitle(spot, locale) {
  const place = formatScenicSpotPlaceLabel(spot, locale);
  if (place) return place;
  const raw = String(spot?.subtitle || '').trim();
  if (!raw) return '';
  return localizedScenicMajorRegion(locale, raw) || raw;
}

/** 본문·확대보기 — 가로 스와이프 vs 세로 스크롤·탭 */
const PHOTO_SWIPE_THRESHOLD_PX = 48;
const PHOTO_SWIPE_DIRECTION_RATIO = 1.25;

function appendLocaleQuery(path, locale) {
  const raw = String(path || '').trim();
  if (!raw || !String(locale || '').startsWith('en')) return raw;
  const qIdx = raw.indexOf('?');
  const pathname = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
  if (!params.has('lang')) params.set('lang', 'en');
  const q = params.toString();
  return q ? `${pathname}?${q}` : pathname;
}
function youtubeThumb(videoId) {
  const id = String(videoId || '').trim();
  if (!id) return '';
  return `https://img.youtube.com/vi/${id}/mqdefault.jpg`;
}

const MODULE_CHIP = {
  scenic: { path: '/korea/theme/scenic' },
};

const ACTIVE_MODULE_CHIPS = new Set(['scenic']);

function membershipDeepPath(moduleId, membership) {
  if (!membership) return MODULE_CHIP[moduleId]?.path || '/korea/theme/scenic';
  if (moduleId === 'scenic' && membership.scenic?.id) {
    return buildThemeModulePath('/korea/theme/scenic', {
      spotId: membership.scenic.id,
    });
  }
  return MODULE_CHIP[moduleId]?.path || '/korea/theme/scenic';
}

function CrossRailSection({ title, children }) {
  if (!children) return null;
  return (
    <section className="space-y-2 border-t border-stone-200/80 pt-4">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-500">
        {title}
      </h3>
      {children}
    </section>
  );
}

function ScenicNearbyListSection({ variant, status, count = 0, children }) {
  const { t } = useTranslation();
  const copy = SCENIC_NEARBY_SECTION_COPY[variant];
  if (!copy || status === 'idle' || status === 'nocoords') return null;
  return (
    <section
      className="space-y-3 border-t border-stone-200 pt-5"
      data-scenic-nearby-section=""
      data-scenic-nearby-section-variant={variant}
    >
      <ScenicNearbySectionHeader
        variant={variant}
        title={t(copy.titleKey)}
        description={t(copy.descriptionKey)}
        count={count}
      />
      {children}
    </section>
  );
}

function CrossChipButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:border-amber-300/80 hover:bg-amber-50"
    >
      {children}
    </button>
  );
}

function CrossTextButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full rounded-xl border border-stone-200/90 bg-white px-3 py-2 text-left text-sm font-semibold text-stone-800 hover:border-amber-300/80 hover:bg-amber-50/50"
    >
      {children}
    </button>
  );
}

function themeSpotCrossInput(spot, detail) {
  if (!spot) return null;
  const fromDetailLat = Number(detail?.mapy);
  const fromDetailLng = Number(detail?.mapx);
  const lat = Number(spot.lat);
  const lng = Number(spot.lng);
  const addr1 = String(detail?.addr1 || spot.addr1 || '').trim();
  const addr2 = String(detail?.addr2 || spot.addr2 || '').trim();
  return {
    hubId: spot.hubId,
    placeSlug: spot.placeSlug,
    name: spot.name,
    nameEn: spot.nameEn,
    region: spot.region,
    areaCode: spot.areaCode,
    areaLabel: spot.areaLabel,
    locality: spot.locality,
    addr1: addr1 || undefined,
    addr2: addr2 || undefined,
    lat: Number.isFinite(lat) ? lat : fromDetailLat,
    lng: Number.isFinite(lng) ? lng : fromDetailLng,
    mapx: detail?.mapx,
    mapy: detail?.mapy,
    contentId: spot.contentId,
  };
}

/**
 * §2.5.4 모달 하단 크로스 레일 — 매처는 koreaThemeCrossLinks만 사용.
 * 숙소 스트립은 본문(개요·주소 다음, 주변 맛집 위)에서 렌더.
 * 맛집·레포츠·문화 본문에서는 hub「인근 여행지」대신 DB 주변 관광지로 크로스.
 */
function ThemeSpotCrossRail({
  spot,
  detail,
  returnTo,
  onClose,
  onOpenSameHub,
  hideNearbyHubs = false,
  hideStayStrip = false,
  hideTnaStrip = false,
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();

  const crossSpot = useMemo(
    () => themeSpotCrossInput(spot, detail),
    [spot, detail],
  );

  const cross = useMemo(
    () => resolveThemeCrossLinks(crossSpot),
    [crossSpot],
  );

  const membership = useMemo(
    () => getThemeMembership(spot?.placeSlug),
    [spot?.placeSlug],
  );

  const backEntry = useMemo(
    () => themeNavBackEntryForSpot(spot, returnTo),
    [spot, returnTo],
  );

  const goThemePath = (to) => {
    if (!to) return;
    const dest = appendLocaleQuery(to, locale);
    // 축제 오버레이(`/korea`)에서 테마 모듈로 나갈 때만 시트 닫기.
    // 명승 홈에서는 closeModal이 spot query를 지워 deep-link와 경합할 수 있음.
    const leavingFestivalOverlay =
      String(returnTo || '').split('?')[0] === '/korea';
    if (backEntry) {
      pushThemeNavBack(backEntry);
      if (leavingFestivalOverlay) onClose?.();
      navigate(dest, { state: { themeBack: backEntry } });
      return;
    }
    if (leavingFestivalOverlay) onClose?.();
    navigate(dest);
  };

  const stayDisplayKeyword =
    localizedHubLabel(locale, { hubId: crossSpot?.hubId, name: cross.stay?.keyword }) ||
    cross.stay?.keyword ||
    '';
  const tnaDisplayKeyword =
    localizedHubLabel(locale, { hubId: crossSpot?.hubId, name: cross.tna?.keyword }) ||
    cross.tna?.keyword ||
    '';

  if (!spot || !cross) return null;

  const moduleChips = (cross.membership?.modules || [])
    .filter((id) => ACTIVE_MODULE_CHIPS.has(id))
    .map((id) => {
      const chip = MODULE_CHIP[id];
      if (!chip) return null;
      return {
        id,
        label: t('korea.theme.spotDetail.moduleScenic'),
        path: membershipDeepPath(id, membership),
      };
    })
    .filter(Boolean);

  const showStayStrip = !hideStayStrip && Boolean(cross.stay?.location);
  const stayHref =
    !showStayStrip && cross.stay?.keyword
      ? getMrtAccommodationSearchUrl(cross.stay.keyword, { isDomestic: true })
      : '';
  const showTnaStrip = !hideTnaStrip && Boolean(cross.tna?.location);
  const tnaHref =
    !showTnaStrip && cross.tna?.keyword
      ? buildMrtTnaSearchMoreUrl(cross.tna.keyword)
      : '';

  const openNearbyScenicHome = (hub) => {
    const path =
      String(hub?.scenicPath || '').trim() ||
      scenicHomePathForHubId(hub?.hubId);
    if (!path) return;
    // 검색 모달이 열린 채 hub만 바뀌면 이전 검색어로 빈 결과가 남음
    const navState = { clearScenicSearch: true };
    if (backEntry) {
      pushThemeNavBack(backEntry);
      onClose?.();
      navigate(path, { state: { ...navState, themeBack: backEntry } });
      return;
    }
    onClose?.();
    navigate(path, { state: navState });
  };

  const showNearbyHubs = !hideNearbyHubs && cross.nearbyHubs.length > 0;

  const hasAny =
    moduleChips.length > 0 ||
    cross.sameHub.length > 0 ||
    showNearbyHubs ||
    stayHref ||
    tnaHref ||
    cross.deepLinks?.festivals ||
    cross.deepLinks?.courses ||
    cross.packageCta;

  if (!hasAny) return null;

  return (
    <div className="space-y-4" aria-label={t('korea.theme.spotDetail.crossRailAria')}>
      {moduleChips.length > 0 ? (
        <CrossRailSection title={t('korea.theme.spotDetail.crossThemeTitle')}>
          <div className="flex flex-wrap gap-1.5">
            {moduleChips.map((m) => (
              <CrossChipButton
                key={m.id + m.path}
                onClick={() => goThemePath(m.path)}
              >
                {m.label}
              </CrossChipButton>
            ))}
          </div>
        </CrossRailSection>
      ) : null}

      {cross.sameHub.length > 0 ? (
        <CrossRailSection title={t('korea.theme.spotDetail.crossSameHub')}>
          <ul className="space-y-1.5">
            {cross.sameHub.map((row) => (
              <li key={row.placeSlug}>
                <CrossTextButton
                  onClick={() => {
                    // 중첩 모달 우선 — 축제→명소 상세에서 deepPath로 명소홈 튕김 방지
                    if (row.modalSpot && onOpenSameHub) {
                      onOpenSameHub(row.modalSpot);
                      return;
                    }
                    if (row.deepPath) {
                      goThemePath(row.deepPath);
                      return;
                    }
                  }}
                >
                  {scenicSpotMapTitle(row.modalSpot || { name: row.name }, locale) ||
                    row.name}
                </CrossTextButton>
              </li>
            ))}
          </ul>
        </CrossRailSection>
      ) : null}

      {showNearbyHubs ? (
        <CrossRailSection title={t('korea.theme.spotDetail.crossNearbyHubs')}>
          <ScenicNearbyCardGrid
            variant="hub"
            ariaLabel={t('korea.theme.spotDetail.crossNearbyHubs')}
            items={cross.nearbyHubs.map((h) => ({
              key: String(h.hubId),
              title:
                localizedHubLabel(locale, { hubId: h.hubId, name: h.name }) ||
                h.name,
              meta: t('korea.theme.spotDetail.scenicChip'),
              thumbUrls: [],
              onActivate: () => openNearbyScenicHome(h),
            }))}
          />
        </CrossRailSection>
      ) : null}

      {stayHref || tnaHref ? (
        <CrossRailSection title={t('korea.theme.spotDetail.crossStayTour')}>
          <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
            {stayHref ? (
              <a
                href={stayHref}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex max-w-full min-w-0 items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100 break-keep break-words"
              >
                {t('korea.theme.spotDetail.stayKeyword', {
                  keyword: stayDisplayKeyword,
                })}
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : null}
            {tnaHref ? (
              <a
                href={tnaHref}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex max-w-full min-w-0 items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 break-keep break-words"
              >
                {t('korea.theme.spotDetail.tourKeyword', {
                  keyword: tnaDisplayKeyword,
                })}
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </CrossRailSection>
      ) : null}

      <CrossRailSection title={t('korea.theme.spotDetail.crossFestivalsCourses')}>
        <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={() => goThemePath(cross.deepLinks.festivals)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:border-amber-300/80 hover:bg-amber-50"
          >
            <Sparkles size={13} className="text-amber-700" aria-hidden="true" />
            {t('korea.theme.spotDetail.festivalsInArea')}
          </button>
          <button
            type="button"
            onClick={() => goThemePath(cross.deepLinks.courses)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:border-amber-300/80 hover:bg-amber-50"
          >
            <Route size={13} className="text-amber-700" aria-hidden="true" />
            {t('korea.theme.spotDetail.coursesInArea')}
          </button>
        </div>
      </CrossRailSection>

      {cross.packageCta?.url ? (
        <CrossRailSection title={t('korea.theme.spotDetail.crossPackages')}>
          <a
            href={cross.packageCta.url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
          >
            {localizedPackageCtaLabel(
              t,
              cross.packageCta.key,
              cross.packageCta.ctaLabel,
            ) || t('korea.theme.spotDetail.packageCtaFallback')}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </CrossRailSection>
      ) : null}
    </div>
  );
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

/** SSOT curated overview — TourAPI 부재 안내 문장은 사용자 본문에서 제거 */
function stripCuratedOverviewMeta(raw) {
  return String(raw || '')
    .replace(/[^.]*TourAPI[^.]*\./g, '')
    .replace(/[^.]*Tour\s*관광지[^.]*\./g, '')
    .replace(/[^.]*한국관광공사[^.]*상세가 없어[^.]*\./g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function toHttps(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('http://')) return `https://${s.slice('http://'.length)}`;
  return s;
}

function nearbyThumbUrls(spot, extraThumb) {
  const out = [];
  const seen = new Set();
  for (const raw of [spot?.firstImage, spot?.imageUrl, extraThumb]) {
    const url = resolveListImageUrl(toHttps(raw), { role: 'list' });
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

function nearbyListCardItem(spot, { title, meta, onActivate, textProps, extraThumb } = {}) {
  return {
    key: String(spot?.contentId || spot?.id || title || spot?.name || ''),
    title: String(title || spot?.name || ''),
    meta: meta || '',
    distLabel: formatDistKm(spot?.distKm),
    thumbUrls: nearbyThumbUrls(spot, extraThumb),
    onActivate,
    textProps,
  };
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

/**
 * @param {string} href
 * @param {import('i18next').TFunction} t
 */
function homepageDisplayLabel(href, t) {
  const raw = String(href || '').trim();
  if (!raw) return t('korea.theme.spotDetail.officialSite');
  let host = '';
  try {
    host = new URL(raw).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    host = raw
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .replace(/^www\./i, '')
      .toLowerCase();
  }
  if (!host) return t('korea.theme.spotDetail.officialSite');
  if (host.endsWith('heritage.go.kr') || host.endsWith('cha.go.kr')) {
    return t('korea.theme.spotDetail.officialHeritage');
  }
  if (host.endsWith('visitkorea.or.kr')) {
    return t('korea.theme.spotDetail.officialVisitKorea');
  }
  if (host.endsWith('mcst.go.kr')) return t('korea.theme.spotDetail.officialMcst');
  if (host.endsWith('korea.kr')) return t('korea.theme.spotDetail.officialKoreaKr');
  if (host.length > 40) return t('korea.theme.spotDetail.officialSite');
  return host;
}

function normalizeCompareText(raw) {
  return stripHtml(raw)
    .replace(/\s+/g, '')
    .toLowerCase();
}

function textsSimilarOrEqual(a, b) {
  const left = normalizeCompareText(a);
  const right = normalizeCompareText(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 40 && right.includes(left)) return true;
  if (right.length >= 40 && left.includes(right)) return true;
  return false;
}

/** TourAPI 본문 — keep-all + 긴 URL·공백 없는 구간은 break-words로 가로 넘침 방지 */
const DETAIL_BODY_TEXT_CLASS =
  'min-w-0 max-w-full whitespace-pre-line leading-relaxed text-stone-700 break-keep break-words';

function DetailRow({ label, children, prose = false, highlight = false, textProps = {} }) {
  if (!children) return null;
  const proseText = prose && typeof children === 'string' ? children : null;
  return (
    <div
      className={
        highlight
          ? 'min-w-0 space-y-2.5 rounded-2xl border border-stone-200/90 bg-gradient-to-b from-amber-50/55 to-stone-50/85 px-3.5 py-3.5 text-sm'
          : 'min-w-0 space-y-1 text-sm'
      }
    >
      <dt
        className={
          highlight
            ? 'text-[10px] font-bold uppercase tracking-widest text-stone-400'
            : 'text-[11px] font-bold tracking-wide text-stone-500'
        }
      >
        {label}
      </dt>
      {proseText ? (
        <dd className="min-w-0 max-w-full">
          <ReadableDetailProse
            text={proseText}
            textProps={textProps}
            variant={highlight ? 'overview' : 'body'}
          />
        </dd>
      ) : (
        <dd className={DETAIL_BODY_TEXT_CLASS}>{children}</dd>
      )}
    </div>
  );
}

const INTRO_FIELD_KEYS = [
  'infocenter',
  'infocenterfood',
  'infocenterculture',
  'infocenterleports',
  'usetime',
  'opentimefood',
  'usetimeculture',
  'usetimeleports',
  'restdate',
  'restdatefood',
  'restdateculture',
  'restdateleports',
  'parking',
  'parkingfood',
  'parkingculture',
  'parkingleports',
  'usefee',
  'usefeeleports',
  'openperiod',
  'reservation',
  'firstmenu',
  'treatmenu',
  'reservationfood',
  'packing',
  'scalefood',
  'seatingtype',
  'smoking',
  'kidsfacility',
  'discountinfofood',
  'chkcreditcardfood',
  'useseason',
  'opendate',
  'expguide',
  'expagerange',
  'accomcount',
  'chkbabycarriage',
  'chkpet',
  'chkcreditcard',
];

function formatDistKm(km) {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.max(1, Math.round(km * 1000))}m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)}km`;
}

function foodPlaceLabel(spot) {
  return String(spot?.locality || spot?.region || '').trim();
}

/**
 * 외부 검색 쿼리.
 * 맛집(동명 많음)만 지역+상호 · 관광지·명소·명승·레포츠·문화는 고유명만
 * (지역을 붙이면 본문/플레이스 직행이 깨지기 쉬움).
 * @param {{
 *   name?: string,
 *   locality?: string,
 *   region?: string,
 *   areaLabel?: string,
 *   contentTypeId?: string | null,
 * } | null} spot
 * @param {{ addr1?: string, addr2?: string } | null} [detail]
 */
function spotOutboundSearchQuery(spot, detail) {
  const name = String(spot?.name || '').trim();
  if (!name) return '';
  const isFood =
    String(spot?.contentTypeId || '') === RESTAURANT_CONTENT_TYPE_ID;
  if (!isFood) return name;
  const locality = String(spot?.locality || '').trim();
  const areaLabel = String(spot?.areaLabel || '').trim();
  const region = String(spot?.region || '').trim();
  const addrHint = String(detail?.addr1 || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');
  const place = locality || areaLabel || addrHint || region;
  return [place, name].filter(Boolean).join(' ');
}

function spotNaverSearchUrl(spot, detail) {
  const q = spotOutboundSearchQuery(spot, detail);
  if (!q) return '';
  return `https://search.naver.com/search.naver?query=${encodeURIComponent(q)}`;
}

function spotGoogleSearchUrl(spot, detail, locale = 'ko') {
  const q = spotOutboundSearchQuery(spot, detail);
  if (!q) return '';
  const hl = String(locale || '').startsWith('en') ? 'en' : 'ko';
  return `https://www.google.com/search?q=${encodeURIComponent(q)}&hl=${hl}`;
}

function SpotOutboundSearchButtons({ naverHref, googleHref }) {
  return (
    <div className="min-w-0" data-scenic-outbound-search="">
      <OutboundSearchButtons
        naverHref={naverHref}
        googleHref={googleHref}
        naverLabelKey="korea.theme.spotDetail.naverSearch"
        googleLabelKey="korea.theme.spotDetail.googleSearch"
        naverAriaKey="korea.theme.spotDetail.naverSearchAria"
        googleAriaKey="korea.theme.spotDetail.googleSearchAria"
      />
    </div>
  );
}

function toTypedModalSpot(spot, contentTypeId) {
  if (!spot) return null;
  const place = foodPlaceLabel(spot);
  return {
    id: spot.id || spot.contentId,
    name: spot.name,
    subtitle: [place, formatDistKm(spot.distKm)].filter(Boolean).join(' · '),
    blurb: spot.blurb,
    placeSlug: spot.placeSlug,
    contentId: spot.contentId,
    contentTypeId: contentTypeId || spot.contentTypeId || null,
    hubId: spot.hubId,
    region: spot.region,
    locality: spot.locality,
    areaLabel: spot.areaLabel,
    addr1: spot.addr1,
    addr2: spot.addr2,
    nameEn: spot.attractionNameEn || null,
    lat: spot.lat,
    lng: spot.lng,
    areaCode: spot.areaCode,
  };
}

function toFoodModalSpot(spot) {
  return toTypedModalSpot(spot, RESTAURANT_CONTENT_TYPE_ID);
}

function toAttractionModalSpot(spot) {
  const merged = mergeNearbyRowWithLocalScenicDetail(spot);
  const base = toTypedModalSpot(merged, '12');
  if (!base) return null;
  return {
    ...base,
    overview: merged.overview,
    galleryUrls: merged.galleryUrls,
    imageUrl: merged.imageUrl || merged.firstImage,
    addr1: merged.addr1,
    homepage: merged.homepage,
  };
}

function toLeportsModalSpot(spot) {
  return toTypedModalSpot(spot, LEPORTS_CONTENT_TYPE_ID);
}

function toCultureModalSpot(spot) {
  return toTypedModalSpot(spot, CULTURE_CONTENT_TYPE_ID);
}

/**
 * @param {{
 *   spot: {
 *     id: string,
 *     name: string,
 *     subtitle?: string,
 *     blurb?: string,
 *     placeSlug?: string | null,
 *     contentId?: string | null,
 *     contentTypeId?: string | null,
 *     hubId?: string | null,
 *     region?: string | null,
 *     areaCode?: string | number | null,
 *     nameEn?: string | null,
 *     lat?: number | null,
 *     lng?: number | null,
 *   } | null,
 *   eyebrow?: string,
 *   returnTo: string,
 *   onClose: () => void,
 *   overlayZClass?: string,
 *   favorited?: boolean,
 *   onToggleFavorite?: (spot: Record<string, unknown>) => void,
 *   mooniFab?: boolean,
 *   onOfficialHomeNavigate?: () => void,
 * }} props
 */
export default function ThemeSpotDetailModal({
  spot,
  eyebrow,
  returnTo,
  onClose,
  overlayZClass = 'z-[55]',
  favorited = false,
  onToggleFavorite,
  mooniFab = false,
  onOfficialHomeNavigate,
}) {
  useTrustBarOverlayLockEffect(Boolean(spot));
  useGateoBodyScrollLockEffect(Boolean(spot));
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isEnglish = String(locale || '').startsWith('en');
  const koText = koreanApiTextProps(isEnglish);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const navigate = useNavigate();
  const scrollRef = useRef(null);
  const dialogRef = useRef(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [nearbyFood, setNearbyFood] = useState([]);
  const [nearbyFoodStatus, setNearbyFoodStatus] = useState('idle');
  const [nearbyLeports, setNearbyLeports] = useState([]);
  const [nearbyLeportsStatus, setNearbyLeportsStatus] = useState('idle');
  const [nearbyCulture, setNearbyCulture] = useState([]);
  const [nearbyCultureStatus, setNearbyCultureStatus] = useState('idle');
  const [nearbyAttractions, setNearbyAttractions] = useState([]);
  const [nearbyAttractionsStatus, setNearbyAttractionsStatus] = useState('idle');
  const [nearbyThumbById, setNearbyThumbById] = useState(() => new Map());
  const [nearbyFestivals, setNearbyFestivals] = useState([]);
  const [nearbyFestivalsStatus, setNearbyFestivalsStatus] = useState('idle');
  const [nearbyCourses, setNearbyCourses] = useState([]);
  const [nearbyCoursesStatus, setNearbyCoursesStatus] = useState('idle');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseDetail, setCourseDetail] = useState(null);
  const [courseDetailLoading, setCourseDetailLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState(null);
  const [selectedLeports, setSelectedLeports] = useState(null);
  const [selectedCulture, setSelectedCulture] = useState(null);
  const [selectedAttraction, setSelectedAttraction] = useState(null);
  const [selectedSameHub, setSelectedSameHub] = useState(null);
  const [videosOpen, setVideosOpen] = useState(false);
  const [videos, setVideos] = useState([]);
  const [videosLoading, setVideosLoading] = useState(false);
  const [videosError, setVideosError] = useState('');
  const [videosQuota, setVideosQuota] = useState(false);
  const [videosLoadedFor, setVideosLoadedFor] = useState('');
  const [videosExpanded, setVideosExpanded] = useState(false);
  const [mooniOpen, setMooniOpen] = useState(false);
  const [mooniBound, setMooniBound] = useState(null);
  const [mooniRestoreScrollTop, setMooniRestoreScrollTop] = useState(null);
  const [mooniRestoreChatId, setMooniRestoreChatId] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const heroSwipeStartRef = useRef(null);
  const suppressHeroTapRef = useRef(false);
  const lightboxSwipeStartRef = useRef(null);
  const lightboxRootRef = useRef(null);

  const spotType = String(spot?.contentTypeId || '');
  const isRestaurant = spotType === RESTAURANT_CONTENT_TYPE_ID;
  const isLeports = spotType === LEPORTS_CONTENT_TYPE_ID;
  const isCulture = spotType === CULTURE_CONTENT_TYPE_ID;
  const isApiPoiCross = isRestaurant || isLeports || isCulture;
  const nearbyAttractionsGrouped = useMemo(() => {
    const lat = Number(spot?.lat);
    const lng = Number(spot?.lng);
    return groupNearbySpotsWithLocalScenic(nearbyAttractions, {
      hubId: spot?.hubId,
      lat: Number.isFinite(lat) ? lat : undefined,
      lng: Number.isFinite(lng) ? lng : undefined,
      locale,
    });
  }, [nearbyAttractions, spot?.hubId, spot?.lat, spot?.lng, locale]);
  const nearbyAttractionsHasLocalScenic = nearbyAttractionsGrouped.groups.some(
    (g) => g.items.length,
  );
  const nearbyMissingThumbIds = useMemo(
    () => missingNearbyThumbContentIds(nearbyAttractionsGrouped),
    [nearbyAttractionsGrouped],
  );

  useEffect(() => {
    const ids = nearbyMissingThumbIds;
    if (!ids.length) return undefined;
    let cancelled = false;
    const peeked = peekKoreaTourAttractionFirstImagesByIds(ids);
    if (peeked.size) {
      setNearbyThumbById((prev) => {
        const next = new Map(prev);
        for (const [key, url] of peeked) next.set(key, url);
        return next;
      });
    }
    fetchKoreaTourAttractionFirstImagesByIds(ids).then((dbMap) => {
      if (cancelled || !dbMap?.size) return;
      setNearbyThumbById((prev) => {
        const next = new Map(prev);
        for (const [key, url] of dbMap) next.set(key, url);
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [nearbyMissingThumbIds]);
  const overlayElevated =
    overlayZClass === 'z-50' ||
    overlayZClass === 'z-[50]' ||
    overlayZClass === 'z-[55]' ||
    overlayZClass === 'z-55';
  const nestedChildZ = overlayElevated ? 'z-[60]' : 'z-[55]';
  const THEME_SPOT_LIGHTBOX_Z = 'z-[80]';

  const restoreThemeSpotInteraction = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    nudgeFestivalSheetScrollAndRepaint(dialog);
    clearThemeSpotChromePointerBlockers(dialog);
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  useEffect(() => {
    if (!spot) return undefined;

    const onPageShow = (event) => {
      if (event.persisted) restoreThemeSpotInteraction();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') restoreThemeSpotInteraction();
    };
    const onFocus = () => {
      restoreThemeSpotInteraction();
      window.requestAnimationFrame(() => restoreThemeSpotInteraction());
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    restoreThemeSpotInteraction();

    return () => {
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [spot, restoreThemeSpotInteraction]);

  const handleOfficialHomeClick = useCallback(
    (event) => {
      openExternalHomepageFromAnchorClick(event, () => {
        onOfficialHomeNavigate?.();
        restoreThemeSpotInteraction();
        window.setTimeout(() => restoreThemeSpotInteraction(), 120);
      });
    },
    [onOfficialHomeNavigate, restoreThemeSpotInteraction],
  );

  const imageUrls = useMemo(() => {
    const heroUrl = toHttps(detail?.imageUrl || spot?.imageUrl || spot?.firstImage);
    const gallerySource =
      Array.isArray(detail?.galleryUrls) && detail.galleryUrls.length
        ? detail.galleryUrls
        : Array.isArray(spot?.galleryUrls)
          ? spot.galleryUrls
          : [];
    const gallery = gallerySource.map(toHttps).filter(Boolean);
    const out = [];
    const seen = new Set();
    for (const url of [heroUrl, ...gallery]) {
      if (!url || seen.has(url)) continue;
      seen.add(url);
      out.push(url);
    }
    return out;
  }, [detail, spot?.imageUrl, spot?.firstImage, spot?.galleryUrls]);

  const { visibleUrls: galleryUrls, markBroken: markGalleryImageBroken } =
    usePrunedImageGallery(imageUrls, spot?.id);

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
    restoreThemeSpotInteraction();
  }, [resetLightboxPinch, restoreThemeSpotInteraction]);

  const openLightboxAt = useCallback(
    (index) => {
      if (!galleryUrls.length) return;
      const next = Math.max(0, Math.min(galleryUrls.length - 1, Number(index) || 0));
      setActiveImage(next);
      setLightboxOpen(true);
    },
    [galleryUrls.length],
  );

  const stepLightbox = useCallback(
    (delta) => {
      if (galleryUrls.length < 2) return;
      setActiveImage((i) => (i + delta + galleryUrls.length) % galleryUrls.length);
    },
    [galleryUrls.length],
  );

  useGateoPhotoLightboxA11y({
    open: lightboxOpen,
    onClose: closeLightbox,
    rootRef: lightboxRootRef,
    onArrowLeft: () => stepLightbox(-1),
    onArrowRight: () => stepLightbox(1),
  });

  const consumeHorizontalSwipe = useCallback(
    (start, endX, endY) => {
      if (!start || galleryUrls.length < 2) return false;
      const dx = endX - start.x;
      const dy = endY - start.y;
      if (Math.abs(dx) < PHOTO_SWIPE_THRESHOLD_PX) return false;
      if (Math.abs(dx) < Math.abs(dy) * PHOTO_SWIPE_DIRECTION_RATIO) return false;
      stepLightbox(dx > 0 ? -1 : 1);
      return true;
    },
    [galleryUrls.length, stepLightbox],
  );

  const onHeroTouchStart = useCallback((e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    heroSwipeStartRef.current = { x: t.clientX, y: t.clientY };
    suppressHeroTapRef.current = false;
  }, []);

  const onHeroTouchEnd = useCallback(
    (e) => {
      const start = heroSwipeStartRef.current;
      heroSwipeStartRef.current = null;
      const t = e.changedTouches?.[0];
      if (!t) return;
      if (consumeHorizontalSwipe(start, t.clientX, t.clientY)) {
        suppressHeroTapRef.current = true;
      }
    },
    [consumeHorizontalSwipe],
  );

  const onHeroTouchCancel = useCallback(() => {
    heroSwipeStartRef.current = null;
  }, []);

  const onLightboxTouchStart = useCallback(
    (e) => {
      onPinchTouchStart(e);
      if (e.touches.length !== 1 || isLightboxZoomed()) {
        lightboxSwipeStartRef.current = null;
        return;
      }
      const t = e.touches[0];
      lightboxSwipeStartRef.current = { x: t.clientX, y: t.clientY };
    },
    [isLightboxZoomed, onPinchTouchStart],
  );

  const onLightboxTouchEnd = useCallback(
    (e) => {
      onPinchTouchEnd(e);
      const start = lightboxSwipeStartRef.current;
      lightboxSwipeStartRef.current = null;
      if (!start || isLightboxZoomed()) return;
      const t = e.changedTouches?.[0];
      if (!t) return;
      consumeHorizontalSwipe(start, t.clientX, t.clientY);
    },
    [consumeHorizontalSwipe, isLightboxZoomed, onPinchTouchEnd],
  );

  const onLightboxTouchCancel = useCallback(() => {
    onPinchTouchCancel();
    lightboxSwipeStartRef.current = null;
  }, [onPinchTouchCancel]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        if (consumeGateoPhotoLightboxEscapeHandled()) return;
        if (mooniOpen) {
          setMooniOpen(false);
          setMooniBound(null);
          return;
        }
        if (lightboxOpen) {
          closeLightbox();
          return;
        }
        if (videosOpen) {
          setVideosOpen(false);
          return;
        }
        if (selectedCourse) {
          setSelectedCourse(null);
          setCourseDetail(null);
          setCourseDetailLoading(false);
          return;
        }
        if (
          selectedFood ||
          selectedLeports ||
          selectedCulture ||
          selectedAttraction
        ) {
          return;
        }
        onClose();
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [
    onClose,
    mooniOpen,
    lightboxOpen,
    closeLightbox,
    videosOpen,
    selectedFood,
    selectedLeports,
    selectedCulture,
    selectedAttraction,
    selectedCourse,
  ]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    setVideosOpen(false);
    setVideos([]);
    setVideosError('');
    setVideosLoadedFor('');
    setVideosExpanded(false);
    setVideosLoading(false);
    setActiveImage(0);
    setLightboxOpen(false);
    resetLightboxPinch();
  }, [spot?.id, resetLightboxPinch]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      setShowScrollTop(false);
      return undefined;
    }
    setShowScrollTop(false);
    const onScroll = () => setShowScrollTop(el.scrollTop > 160);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [spot?.id]);

  useEffect(() => {
    const sheet = scrollRef.current;
    if (!sheet || !selectedCourse) return undefined;

    const pinnedTop = sheet.scrollTop;
    const freezeSheetScroll = () => {
      if (sheet.scrollTop !== pinnedTop) sheet.scrollTop = pinnedTop;
    };

    const prevOverflow = sheet.style.overflow;
    const prevOverscroll = sheet.style.overscrollBehavior;
    sheet.style.overflow = 'hidden';
    sheet.style.overscrollBehavior = 'none';
    sheet.addEventListener('scroll', freezeSheetScroll);

    return () => {
      sheet.removeEventListener('scroll', freezeSheetScroll);
      sheet.style.overflow = prevOverflow;
      sheet.style.overscrollBehavior = prevOverscroll;
    };
  }, [selectedCourse]);

  useEffect(() => {
    if (activeImage >= galleryUrls.length) {
      setActiveImage(0);
    }
  }, [activeImage, galleryUrls.length]);

  useEffect(() => {
    if (!spot) {
      setDetail(null);
      setDetailLoading(false);
      setDetailError('');
      return undefined;
    }

    const memberOverlay = lookupLocalScenicMemberOverlayForSpot(spot);
    const spotForDetail = memberOverlay
      ? {
          ...spot,
          overview: memberOverlay.overview || spot.overview,
          galleryUrls: memberOverlay.galleryUrls || spot.galleryUrls,
          imageUrl: memberOverlay.imageUrl || spot.imageUrl,
          firstImage: memberOverlay.firstImage || spot.firstImage,
          addr1: memberOverlay.addr1 || spot.addr1,
          homepage: memberOverlay.homepage || spot.homepage,
        }
      : spot;

    if (spot.source === 'cha') {
      const overview = String(spot.content || spot.blurb || '').trim();
      const imageUrl = String(spot.imageUrl || '').trim() || null;
      const galleryFromSpot = Array.isArray(spot.galleryUrls)
        ? spot.galleryUrls.map((u) => String(u || '').trim()).filter(Boolean)
        : [];
      const galleryUrls = [...galleryFromSpot];
      if (imageUrl && !galleryUrls.includes(imageUrl)) galleryUrls.unshift(imageUrl);
      const addr1 = String(spot.addr1 || '').trim() || null;
      const homepage = String(spot.homepage || '').trim() || null;
      const heritageMeta = [
        spot.designationNo
          ? {
              labelKey: 'heritageDesignationNo',
              text: t('korea.theme.spotDetail.heritageDesignationNoValue', {
                no: spot.designationNo,
              }),
            }
          : null,
        spot.nameHanja
          ? { labelKey: 'heritageHanja', text: String(spot.nameHanja) }
          : null,
        spot.designatedAt
          ? { labelKey: 'heritageDesignatedAt', text: String(spot.designatedAt) }
          : null,
        spot.heritageType || spot.heritageKind || spot.category
          ? {
              labelKey: 'heritageCategory',
              text: [spot.heritageType, spot.heritageKind, spot.category, spot.subCategory]
                .filter(Boolean)
                .join(' · '),
            }
          : null,
        spot.quantity
          ? { labelKey: 'heritageArea', text: String(spot.quantity) }
          : null,
        spot.owner ? { labelKey: 'heritageOwner', text: String(spot.owner) } : null,
        spot.manager
          ? { labelKey: 'heritageManager', text: String(spot.manager) }
          : null,
      ].filter(Boolean);
      setDetail({
        title: spot.name,
        overview: overview || null,
        imageUrl: imageUrl || galleryUrls[0] || null,
        galleryUrls,
        addr1,
        addr2: null,
        homepage,
        tel: null,
        mapx: Number.isFinite(Number(spot.lng)) ? Number(spot.lng) : null,
        mapy: Number.isFinite(Number(spot.lat)) ? Number(spot.lat) : null,
        heritageMeta,
      });
      setDetailLoading(false);
      setDetailError('');
      return undefined;
    }

    const contentId = String(spotForDetail.contentId || '').trim();
    const curatedOverviewOnly = stripCuratedOverviewMeta(spotForDetail.overview);
    const useCuratedLocalScenic =
      hasLocalScenicCuratedGalleryOverlay(spotForDetail) && curatedOverviewOnly;

    if (!/^\d{1,32}$/.test(contentId) || useCuratedLocalScenic) {
      // Tour contentId 부재 — SSOT overview가 있으면 LIVE 대신 GATEO 안내 본문
      if (curatedOverviewOnly) {
        const imageUrl = String(spotForDetail.imageUrl || '').trim() || null;
        const galleryFromSpot = Array.isArray(spotForDetail.galleryUrls)
          ? spotForDetail.galleryUrls.map((u) => String(u || '').trim()).filter(Boolean)
          : [];
        const galleryUrls = [...galleryFromSpot];
        if (imageUrl && !galleryUrls.includes(imageUrl)) {
          galleryUrls.unshift(imageUrl);
        }
        setDetail({
          title: spotForDetail.name,
          overview: curatedOverviewOnly,
          imageUrl: imageUrl || galleryUrls[0] || null,
          galleryUrls,
          addr1: spotForDetail.addr1 || null,
          addr2: null,
          homepage: spotForDetail.homepage || null,
          tel: null,
          mapx: Number.isFinite(Number(spotForDetail.lng)) ? Number(spotForDetail.lng) : null,
          mapy: Number.isFinite(Number(spotForDetail.lat)) ? Number(spotForDetail.lat) : null,
          heritageMeta: null,
          intro: null,
          infoItems: [],
          curated: true,
        });
      } else {
        setDetail(null);
      }
      setDetailLoading(false);
      setDetailError('');
      return undefined;
    }

    let cancelled = false;
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);

    (async () => {
      const data = await fetchTourApiAttractionDetail({
        contentId,
        contentTypeId: spot.contentTypeId || undefined,
      });
      if (cancelled) return;
      setDetailLoading(false);
      if (!data) {
        setDetail(null);
        setDetailError(t('korea.theme.spotDetail.detailLoadError'));
        return;
      }
      const spotGallery = Array.isArray(spot.galleryUrls)
        ? spot.galleryUrls.map((u) => String(u || '').trim()).filter(Boolean)
        : [];
      const mergedGallery = [...(data.galleryUrls || [])];
      for (const u of spotGallery) {
        if (!mergedGallery.includes(u)) mergedGallery.push(u);
      }
      const finalImage =
        data.imageUrl ||
        mergedGallery[0] ||
        spot.imageUrl ||
        spot.firstImage ||
        null;
      if (finalImage && !mergedGallery.includes(finalImage)) {
        mergedGallery.unshift(finalImage);
      }
      setDetail({
        ...data,
        imageUrl: finalImage,
        galleryUrls: mergedGallery,
        overview: data.overview || spot.overview || null,
        addr1: data.addr1 || spot.addr1 || null,
        homepage: spot.homepage || data.homepage || null,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    spot?.id,
    spot?.contentId,
    spot?.contentTypeId,
    spot?.source,
    spot?.content,
    spot?.blurb,
    spot?.overview,
    spot?.imageUrl,
    spot?.galleryUrls,
    spot?.addr1,
    spot?.homepage,
    spot?.lat,
    spot?.lng,
    spot?.name,
    spot?.nameHanja,
    spot?.designatedAt,
    spot?.designationNo,
    spot?.quantity,
    spot?.heritageType,
    spot?.heritageKind,
    spot?.category,
    spot?.subCategory,
    spot?.owner,
    spot?.manager,
    t,
  ]);

  useEffect(() => {
    setSelectedFood(null);
    setSelectedLeports(null);
    setSelectedCulture(null);
    setSelectedAttraction(null);
    setSelectedSameHub(null);
    setSelectedCourse(null);
    setCourseDetail(null);
    setCourseDetailLoading(false);
    if (!spot) {
      setNearbyFood([]);
      setNearbyFoodStatus('idle');
      setNearbyLeports([]);
      setNearbyLeportsStatus('idle');
      setNearbyCulture([]);
      setNearbyCultureStatus('idle');
      setNearbyAttractions([]);
      setNearbyAttractionsStatus('idle');
      setNearbyFestivals([]);
      setNearbyFestivalsStatus('idle');
      setNearbyCourses([]);
      setNearbyCoursesStatus('idle');
      return undefined;
    }

    const fromDetailLat = Number(detail?.mapy);
    const fromDetailLng = Number(detail?.mapx);
    const lat = Number(spot.lat);
    const lng = Number(spot.lng);
    const useLat = Number.isFinite(lat) ? lat : fromDetailLat;
    const useLng = Number.isFinite(lng) ? lng : fromDetailLng;

    if (isApiPoiCross) {
      setNearbyFood([]);
      setNearbyFoodStatus('idle');
      setNearbyLeports([]);
      setNearbyLeportsStatus('idle');
      setNearbyCulture([]);
      setNearbyCultureStatus('idle');
      if (!Number.isFinite(useLat) || !Number.isFinite(useLng)) {
        setNearbyAttractions([]);
        setNearbyAttractionsStatus(detailLoading ? 'idle' : 'nocoords');
        return undefined;
      }
      let cancelled = false;
      setNearbyAttractionsStatus('loading');
      fetchNearbyTourAttractions({
        lat: useLat,
        lng: useLng,
        radiusKm: 8,
        limit: 8,
      }).then((res) => {
        if (cancelled) return;
        const spots = Array.isArray(res?.spots) ? res.spots : [];
        setNearbyAttractions(spots);
        if (res?.error) setNearbyAttractionsStatus('error');
        else if (!spots.length) setNearbyAttractionsStatus('empty');
        else setNearbyAttractionsStatus('ok');
      });
      return () => {
        cancelled = true;
      };
    }

    setNearbyAttractions([]);
    setNearbyAttractionsStatus('idle');
    if (!Number.isFinite(useLat) || !Number.isFinite(useLng)) {
      setNearbyFood([]);
      setNearbyFoodStatus(detailLoading ? 'idle' : 'nocoords');
      setNearbyLeports([]);
      setNearbyLeportsStatus(detailLoading ? 'idle' : 'nocoords');
      setNearbyCulture([]);
      setNearbyCultureStatus(detailLoading ? 'idle' : 'nocoords');
      return undefined;
    }

    const tourArea = resolveTourAreaForHub(spot.hubId);
    const areaCode = tourArea?.areaCode || null;
    const sigunguCode = tourArea?.sigunguCode || null;

    let cancelled = false;
    setNearbyFoodStatus('loading');
    setNearbyLeportsStatus('loading');
    setNearbyCultureStatus('loading');
    fetchNearbyTourRestaurants({
      lat: useLat,
      lng: useLng,
      radiusKm: 3,
      limit: 6,
      areaCode,
      sigunguCode,
    }).then((res) => {
      if (cancelled) return;
      const spots = Array.isArray(res?.spots) ? res.spots : [];
      setNearbyFood(spots);
      if (res?.error) setNearbyFoodStatus('error');
      else if (!spots.length) setNearbyFoodStatus('empty');
      else setNearbyFoodStatus('ok');
    });
    fetchNearbyTourLeports({
      lat: useLat,
      lng: useLng,
      radiusKm: 5,
      limit: 5,
      areaCode,
      sigunguCode,
    }).then((res) => {
      if (cancelled) return;
      const spots = Array.isArray(res?.spots) ? res.spots : [];
      setNearbyLeports(spots);
      if (res?.error) setNearbyLeportsStatus('error');
      else if (!spots.length) setNearbyLeportsStatus('empty');
      else setNearbyLeportsStatus('ok');
    });
    fetchNearbyTourCulture({
      lat: useLat,
      lng: useLng,
      radiusKm: 5,
      limit: 5,
      areaCode,
      sigunguCode,
    }).then((res) => {
      if (cancelled) return;
      const spots = Array.isArray(res?.spots) ? res.spots : [];
      setNearbyCulture(spots);
      if (res?.error) setNearbyCultureStatus('error');
      else if (!spots.length) setNearbyCultureStatus('empty');
      else setNearbyCultureStatus('ok');
    });

    return () => {
      cancelled = true;
    };
  }, [
    spot?.id,
    spot?.lat,
    spot?.lng,
    spot?.hubId,
    spot?.contentTypeId,
    isApiPoiCross,
    detail?.mapx,
    detail?.mapy,
    detailLoading,
  ]);

  useEffect(() => {
    if (!spot || isApiPoiCross) {
      setNearbyFestivals([]);
      setNearbyFestivalsStatus('idle');
      return undefined;
    }

    const fromDetailLat = Number(detail?.mapy);
    const fromDetailLng = Number(detail?.mapx);
    const lat = Number(spot.lat);
    const lng = Number(spot.lng);
    const useLat = Number.isFinite(lat) ? lat : fromDetailLat;
    const useLng = Number.isFinite(lng) ? lng : fromDetailLng;
    const areaCode = String(
      spot.areaCode || resolveThemeSpotAreaCode(spot) || detectSidoCode(spot.addr1) || '',
    ).trim();
    const hasCoords =
      Number.isFinite(useLat) &&
      Number.isFinite(useLng) &&
      !(useLat === 0 && useLng === 0);

    if (!areaCode && !hasCoords) {
      setNearbyFestivals([]);
      setNearbyFestivalsStatus(detailLoading ? 'idle' : 'nocoords');
      return undefined;
    }

    let cancelled = false;
    setNearbyFestivalsStatus('loading');
    fetchNearbyFestivals({
      lat: hasCoords ? useLat : undefined,
      lng: hasCoords ? useLng : undefined,
      areaCode: areaCode || undefined,
      radiusKm: 50,
      limit: 6,
      locale,
    }).then((res) => {
      if (cancelled) return;
      const list = Array.isArray(res?.festivals) ? res.festivals : [];
      setNearbyFestivals(list);
      if (res?.error) setNearbyFestivalsStatus('error');
      else if (!list.length) setNearbyFestivalsStatus('empty');
      else setNearbyFestivalsStatus('ok');
    });

    return () => {
      cancelled = true;
    };
  }, [
    spot?.id,
    spot?.lat,
    spot?.lng,
    spot?.areaCode,
    spot?.addr1,
    spot?.hubId,
    isApiPoiCross,
    detail?.mapx,
    detail?.mapy,
    detailLoading,
    locale,
  ]);

  useEffect(() => {
    if (!spot) {
      setNearbyCourses([]);
      setNearbyCoursesStatus('idle');
      return undefined;
    }

    const fromDetailLat = Number(detail?.mapy);
    const fromDetailLng = Number(detail?.mapx);
    const lat = Number(spot.lat);
    const lng = Number(spot.lng);
    const useLat = Number.isFinite(lat) ? lat : fromDetailLat;
    const useLng = Number.isFinite(lng) ? lng : fromDetailLng;
    const areaCode = String(
      spot.areaCode || resolveThemeSpotAreaCode(spot) || detectSidoCode(spot.addr1) || '',
    ).trim();
    const hasCoords =
      Number.isFinite(useLat) &&
      Number.isFinite(useLng) &&
      !(useLat === 0 && useLng === 0);

    if (!areaCode && !hasCoords) {
      setNearbyCourses([]);
      setNearbyCoursesStatus(detailLoading ? 'idle' : 'nocoords');
      return undefined;
    }

    let cancelled = false;
    setNearbyCoursesStatus('loading');
    fetchNearbyTourCourses({
      lat: hasCoords ? useLat : undefined,
      lng: hasCoords ? useLng : undefined,
      areaCode: areaCode || undefined,
      radiusKm: 80,
      limit: 6,
    })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.spots) ? res.spots : [];
        setNearbyCourses(list);
        if (res?.error) setNearbyCoursesStatus('error');
        else if (!list.length) setNearbyCoursesStatus('empty');
        else setNearbyCoursesStatus('ok');
      })
      .catch(() => {
        if (cancelled) return;
        setNearbyCourses([]);
        setNearbyCoursesStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [
    spot?.id,
    spot?.lat,
    spot?.lng,
    spot?.areaCode,
    spot?.addr1,
    spot?.hubId,
    detail?.mapx,
    detail?.mapy,
    detailLoading,
  ]);

  const overview = useMemo(
    () => stripHtml(detail?.overview || ''),
    [detail?.overview],
  );

  const homepage = useMemo(
    () => normalizeHomepage(detail?.homepage || spot?.homepage),
    [detail?.homepage, spot?.homepage],
  );

  const address = useMemo(() => {
    const a1 = String(detail?.addr1 || '').trim();
    const a2 = String(detail?.addr2 || '').trim();
    return [a1, a2].filter(Boolean).join(' ');
  }, [detail?.addr1, detail?.addr2]);

  const naverSearchUrl = useMemo(
    () => spotNaverSearchUrl(spot, detail),
    [spot, detail],
  );

  const googleSearchUrl = useMemo(
    () => spotGoogleSearchUrl(spot, detail, locale),
    [spot, detail, locale],
  );

  const stayCrossInput = useMemo(
    () => (isApiPoiCross ? null : themeSpotCrossInput(spot, detail)),
    [isApiPoiCross, spot, detail],
  );
  const stayCross = useMemo(
    () => (stayCrossInput ? resolveThemeCrossLinks(stayCrossInput) : null),
    [stayCrossInput],
  );
  const showStayStrip = Boolean(stayCross?.stay?.location);
  const showTnaStrip = Boolean(stayCross?.tna?.location && stayCross?.tna?.keyword);

  const tel = String(detail?.tel || '').trim();

  const introRows = useMemo(() => {
    const intro = detail?.intro;
    if (!intro) return [];
    return INTRO_FIELD_KEYS.map((key) => ({
      key,
      label: t(`korea.theme.spotDetail.introFields.${key}`),
      text: stripHtml(intro[key] || ''),
    })).filter((row) => row.text);
  }, [detail?.intro, t]);

  const infoSections = useMemo(() => {
    const rows = (detail?.infoItems || [])
      .map((row) => ({
        name: stripHtml(row?.infoname || ''),
        text: stripHtml(row?.infotext || ''),
      }))
      .filter((row) => row.name || row.text);

    const out = [];
    for (const row of rows) {
      if (
        (row.name.includes('개요') || row.name.includes('소개')) &&
        overview &&
        textsSimilarOrEqual(row.text, overview)
      ) {
        continue;
      }
      out.push(row);
    }
    return out;
  }, [detail?.infoItems, overview]);

  useEffect(() => {
    if (!videosOpen || !spot?.name) return;
    const contentId = String(spot.contentId || '').trim();
    const cacheKey =
      String(spot.placeSlug || spot.hubId || spot.id || '').trim() || '';
    const loadKey = /^\d{1,32}$/.test(contentId) ? contentId : cacheKey;
    if (!loadKey || videosLoadedFor === loadKey) return;

    let cancelled = false;
    setVideosLoading(true);
    setVideosError('');
    setVideosQuota(false);

    (async () => {
      const result = await fetchScenicSpotVideos({
        contentId: /^\d{1,32}$/.test(contentId) ? contentId : null,
        title: String(spot.name),
        titleEn: spot.nameEn || null,
        cacheKey: cacheKey || null,
      });
      if (cancelled) return;
      setVideosLoadedFor(loadKey);
      setVideosLoading(false);
      setVideosExpanded(false);
      if (!result.ok) {
        setVideos([]);
        const quotaCode = result.error === 'ip_quota' || result.error === 'global_quota'
          ? result.error
          : '';
        setVideosQuota(Boolean(quotaCode));
        setVideosError(
          quotaCode === 'ip_quota'
            ? t('place.video.ipQuotaEmpty')
            : quotaCode === 'global_quota'
              ? t('place.video.globalQuotaEmpty')
              : t('korea.theme.spotDetail.videosNotFound'),
        );
        return;
      }
      setVideosQuota(false);
      const list = Array.isArray(result.videos)
        ? result.videos.slice(0, SCENIC_VIDEOS_MAX)
        : [];
      setVideos(list);
      if (!list.length) {
        setVideosError(t('korea.theme.spotDetail.videosNotFound'));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    videosOpen,
    spot?.name,
    spot?.nameEn,
    spot?.contentId,
    spot?.placeSlug,
    spot?.hubId,
    spot?.id,
    videosLoadedFor,
    t,
  ]);

  if (!spot) return null;

  const modalEyebrow =
    eyebrow || t('korea.theme.spotDetail.eyebrowDefault');
  const displayTitle =
    scenicSpotMapTitle(spot, locale) ||
    t('korea.theme.spotDetail.fallbackTitle');
  const displaySubtitle = localizedSpotModalSubtitle(spot, locale);
  const hasContentId = /^\d{1,32}$/.test(String(spot.contentId || '').trim());
  const hero = galleryUrls[activeImage] || galleryUrls[0] || '';
  const galleryList = galleryUrls;
  const placeCardSlug = String(spot.placeSlug || '').trim().toLowerCase();
  const placeCardHref =
    showThemeSpotPlaceCardLink(placeCardSlug) ? `/place/${placeCardSlug}` : '';

  const spotAreaCode = useMemo(
    () =>
      String(
        spot?.areaCode ||
          resolveThemeSpotAreaCode(spot) ||
          detectSidoCode(spot?.addr1 || detail?.addr1) ||
          '',
      ).trim(),
    [spot, detail?.addr1],
  );

  const COURSES_PATH = '/korea/theme/courses';
  const coursesPageHref = useMemo(() => {
    if (!spotAreaCode) return COURSES_PATH;
    return `${COURSES_PATH}?area=${encodeURIComponent(spotAreaCode)}`;
  }, [spotAreaCode]);

  const openCoursesPage = () => {
    const backEntry = themeNavBackEntryForSpot(spot, returnTo);
    if (backEntry) pushThemeNavBack(backEntry);
    onClose?.();
    navigate(coursesPageHref, { state: backEntry ? { themeBack: backEntry } : undefined });
  };

  const openCourseModal = async (row) => {
    const contentId = String(row?.contentId || '').trim();
    if (!contentId) return;
    setSelectedCourse(row);
    setCourseDetail(null);
    setCourseDetailLoading(true);
    const loaded = await fetchTourApiCourseDetail({ contentId });
    setCourseDetail(loaded || { empty: true });
    setCourseDetailLoading(false);
  };

  const openFestival = (fest) => {
    const festId = String(fest?.contentId || '').trim();
    if (!festId) return;
    const params = new URLSearchParams();
    params.set('festival', festId);
    if (isEnglish) params.set('lang', 'en');
    const backEntry = themeNavBackEntryForSpot(spot, returnTo);
    if (backEntry) pushThemeNavBack(backEntry);
    onClose?.();
    navigate(`/korea?${params.toString()}`);
  };

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMooni = () => {
    const lat = Number(spot.lat);
    const lng = Number(spot.lng);
    const fromDetailLat = Number(detail?.mapy);
    const fromDetailLng = Number(detail?.mapx);
    const boundSpot = buildMooniBoundSpotFromLocation({
      name: spot.name,
      slug: spot.placeSlug || spot.hubId || null,
      name_en: spot.nameEn || null,
      country: '대한민국',
      country_en: 'South Korea',
      lat: Number.isFinite(lat)
        ? lat
        : Number.isFinite(fromDetailLat)
          ? fromDetailLat
          : null,
      lng: Number.isFinite(lng)
        ? lng
        : Number.isFinite(fromDetailLng)
          ? fromDetailLng
          : null,
    });
    if (!boundSpot?.name) return;
    setMooniBound(boundSpot);
    setMooniOpen(true);
  };

  const visibleVideos = videosExpanded
    ? videos
    : videos.slice(0, SCENIC_VIDEOS_PAGE);
  const canLoadMoreVideos =
    !videosLoading &&
    !videosExpanded &&
    videos.length > SCENIC_VIDEOS_PAGE;

  const hideSpotChrome =
    lightboxOpen ||
    mooniOpen ||
    videosOpen ||
    selectedFood ||
    selectedLeports ||
    selectedCulture ||
    selectedAttraction ||
    selectedSameHub;
  const showViewportClose = !hideSpotChrome && !selectedCourse;
  const showEdgeActions = !hideSpotChrome;
  const edgeActionsInert = Boolean(selectedCourse);

  return (
    <>
    <div
      className={`fixed inset-0 ${overlayZClass} flex items-stretch justify-center pointer-events-none ${THEME_SPOT_MODAL_SAFE_PAD}`}
      role="presentation"
    >
      <button
        type="button"
        data-theme-spot-modal-scrim=""
        className={THEME_SPOT_MODAL_SCRIM}
        aria-label={t('korea.common.close')}
        onClick={() => {
          if (mooniOpen || videosOpen || lightboxOpen) return;
          onClose();
        }}
      />
      <div
        ref={dialogRef}
        inert={lightboxOpen || selectedCourse ? true : undefined}
        className="relative z-10 flex h-full w-full max-w-lg items-stretch justify-center gap-2 pointer-events-none md:max-w-[min(100%,90rem)]"
        role="dialog"
        aria-modal={lightboxOpen ? undefined : 'true'}
        aria-labelledby="korea-theme-spot-modal-title"
      >
      <div
        className="pointer-events-auto flex h-full min-w-0 w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white text-stone-900 shadow-2xl md:h-full md:max-h-full md:max-w-2xl md:rounded-3xl lg:max-w-6xl xl:max-w-7xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-stone-200/80 px-4 py-2.5 sm:gap-3 sm:px-5 sm:py-3">
          <div className="min-w-0 pr-1">
            <p className="text-[10px] font-bold leading-snug text-amber-700 break-keep">
              <span className="uppercase tracking-[0.16em]">{modalEyebrow}</span>
              {displaySubtitle ? (
                <>
                  <span className="mx-1.5 font-normal text-stone-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className="font-semibold normal-case tracking-normal text-stone-500"
                    {...koText}
                  >
                    {displaySubtitle}
                  </span>
                </>
              ) : null}
            </p>
            <h2
              id="korea-theme-spot-modal-title"
              className="mt-0.5 text-base font-extrabold leading-tight tracking-tight text-stone-900 break-keep sm:text-lg"
              {...koText}
            >
              {displayTitle}
            </h2>
            {placeCardHref ? (
              <Link
                to={placeCardHref}
                onClick={() => onClose?.()}
                data-theme-spot-place-card-cta=""
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-500/90 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-950 shadow-sm hover:bg-amber-100 sm:py-2.5"
              >
                <MapPin size={15} aria-hidden="true" />
                {t('korea.theme.spotDetail.viewPlaceCard', '장소 카드 보기')}
              </Link>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onToggleFavorite ? (
              <button
                type="button"
                onClick={() => onToggleFavorite(spot)}
                aria-label={
                  favorited
                    ? t('korea.common.favoriteRemove')
                    : t('korea.common.favoriteAdd')
                }
                aria-pressed={favorited}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 hover:border-amber-300 hover:bg-amber-50"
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
            ) : null}
            {showViewportClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label={t('korea.common.close')}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 md:hidden"
              >
                <X size={18} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div
          ref={scrollRef}
          data-theme-spot-modal-scroll=""
          className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar ${
            mooniFab
              ? 'max-md:pb-[max(7.25rem,calc(env(safe-area-inset-bottom)+5.75rem))]'
              : 'max-md:pb-[max(3.6rem,calc(env(safe-area-inset-bottom)+2.85rem))]'
          }`}
        >
          {hero ? (
            <button
              type="button"
              onClick={() => {
                if (suppressHeroTapRef.current) {
                  suppressHeroTapRef.current = false;
                  return;
                }
                openLightboxAt(activeImage);
              }}
              onTouchStart={onHeroTouchStart}
              onTouchEnd={onHeroTouchEnd}
              onTouchCancel={onHeroTouchCancel}
              className="group relative block w-full touch-pan-y text-left"
              aria-label={
                galleryUrls.length > 1
                  ? t('korea.theme.spotDetail.heroExpandSwipe')
                  : t('korea.theme.spotDetail.heroExpand')
              }
            >
              <img
                src={hero}
                alt=""
                draggable={false}
                fetchPriority="high"
                decoding="async"
                onError={() => markGalleryImageBroken(hero)}
                className="pointer-events-none mx-auto block h-auto max-h-[min(34vh,280px)] w-full max-w-full object-contain object-center select-none bg-stone-100 md:max-h-[min(38vh,360px)]"
              />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-stone-900/55 px-2.5 py-1 text-[11px] font-bold text-white opacity-95 group-hover:bg-stone-900/70">
                <Expand size={13} aria-hidden="true" />
                {t('korea.theme.spotDetail.expandView')}
              </span>
              {galleryUrls.length > 1 ? (
                <span className="absolute bottom-3 right-3 rounded-full bg-stone-900/55 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {activeImage + 1}/{galleryUrls.length}
                </span>
              ) : null}
            </button>
          ) : (
            <div
              className={`flex aspect-[16/9] max-h-[min(34vh,280px)] w-full items-center justify-center md:max-h-[min(38vh,360px)] ${
                isRestaurant
                  ? 'bg-orange-50 text-orange-800'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {isRestaurant ? (
                <Utensils size={28} aria-hidden="true" />
              ) : (
                <Landmark size={28} aria-hidden="true" />
              )}
            </div>
          )}

          <div className="min-w-0 space-y-4 px-4 py-4 pb-6 sm:px-5 sm:pb-7 lg:px-8">
            {spot.source !== 'cha' && spot.blurb ? (
              <p
                className="text-sm font-semibold leading-relaxed text-amber-950/90 break-keep break-words"
                {...koText}
              >
                {spot.blurb}
              </p>
            ) : null}

            {detailLoading ? (
              <p className="text-xs text-stone-500">
                {t('korea.theme.spotDetail.loadingDetail')}
              </p>
            ) : null}

            {!detailLoading && normalizeHomepage(spot?.homepage) && !homepage ? (
              <dl className="min-w-0 space-y-4">
                <DetailRow label={t('korea.theme.spotDetail.labelHomepage')}>
                  <a
                    href={normalizeHomepage(spot.homepage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-theme-spot-official-home=""
                    onClick={handleOfficialHomeClick}
                    className="inline-flex max-w-full min-w-0 items-center gap-1 font-semibold text-amber-900 underline-offset-2 hover:underline break-keep break-words"
                  >
                    {homepageDisplayLabel(normalizeHomepage(spot.homepage), t)}
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </DetailRow>
              </dl>
            ) : null}

            {!detailLoading && hasContentId && detailError ? (
              <p className="text-xs text-stone-500 break-keep">{detailError}</p>
            ) : null}

            {!detailLoading &&
            !hasContentId &&
            !detail &&
            spot.source !== 'cha' ? (
              <p className="text-xs text-stone-500 break-keep">
                {t('korea.theme.spotDetail.noTourDetailHint')}
              </p>
            ) : null}

            {!detailLoading && (detail || homepage) ? (
              <dl className="min-w-0 space-y-4">
                {detail && overview ? (
                  <DetailRow
                    label={t('korea.theme.spotDetail.labelOverview')}
                    prose
                    highlight
                    textProps={koText}
                  >
                    {overview}
                  </DetailRow>
                ) : null}
                {naverSearchUrl || googleSearchUrl ? (
                  <SpotOutboundSearchButtons
                    naverHref={naverSearchUrl}
                    googleHref={googleSearchUrl}
                  />
                ) : null}
                {detail && Array.isArray(detail.heritageMeta)
                  ? detail.heritageMeta.map((row) => (
                      <DetailRow
                        key={row.labelKey}
                        label={t(`korea.theme.spotDetail.${row.labelKey}`)}
                        textProps={koText}
                      >
                        <span {...koText}>{row.text}</span>
                      </DetailRow>
                    ))
                  : null}
                {address ? (
                  <DetailRow
                    label={t('korea.theme.spotDetail.labelAddress')}
                    textProps={koText}
                  >
                    <span {...koText}>{address}</span>
                  </DetailRow>
                ) : null}
                {tel ? (
                  <DetailRow label={t('korea.theme.spotDetail.labelPhone')}>
                    <a
                      href={`tel:${tel.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-amber-900 underline-offset-2 hover:underline"
                    >
                      <Phone size={14} aria-hidden="true" />
                      {tel}
                    </a>
                  </DetailRow>
                ) : null}
                {homepage ? (
                  <DetailRow label={t('korea.theme.spotDetail.labelHomepage')}>
                    <a
                      href={homepage}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={homepage}
                      data-theme-spot-official-home=""
                      onClick={(event) =>
                        handleOfficialHomeClick(event)
                      }
                      className="inline-flex max-w-full min-w-0 items-center gap-1 font-semibold text-amber-900 underline-offset-2 hover:underline break-keep break-words"
                    >
                      {homepageDisplayLabel(homepage, t)}
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </DetailRow>
                ) : null}
                {introRows.map((row) => (
                  <DetailRow
                    key={row.key}
                    label={row.label}
                    prose={shouldUseReadableDetailProse(row.text)}
                    textProps={koText}
                  >
                    {shouldUseReadableDetailProse(row.text)
                      ? row.text
                      : <span {...koText}>{row.text}</span>}
                  </DetailRow>
                ))}
                {infoSections.map((row, idx) => (
                  <DetailRow
                    key={`${row.name || 'info'}-${idx}`}
                    label={row.name || t('korea.theme.spotDetail.labelInfoFallback')}
                    prose={shouldUseReadableDetailProse(row.text)}
                    textProps={koText}
                  >
                    {shouldUseReadableDetailProse(row.text)
                      ? row.text
                      : <span {...koText}>{row.text}</span>}
                  </DetailRow>
                ))}
              </dl>
            ) : null}

            {(detailLoading || !detail) && (naverSearchUrl || googleSearchUrl) ? (
              <SpotOutboundSearchButtons
                naverHref={naverSearchUrl}
                googleHref={googleSearchUrl}
              />
            ) : null}

            {galleryList.length > 0 ? (
              <div className="space-y-2" aria-label={t('korea.theme.spotDetail.photosAria')}>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-500">
                  {t('korea.theme.spotDetail.photosCount', {
                    count: galleryList.length,
                  })}
                </p>
                <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
                  {galleryList.map((url, index) => (
                    <button
                      key={`${url}-${index}`}
                      type="button"
                      onClick={() => openLightboxAt(index)}
                      className="relative aspect-[3/2] overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
                      aria-label={t('korea.theme.spotDetail.photoExpandAria', {
                        index: index + 1,
                      })}
                    >
                      <img
                        src={resolveListImageUrl(url, { role: 'list' })}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onError={() => markGalleryImageBroken(url)}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {showStayStrip ? (
              <div className="border-t border-stone-200/80 pt-4">
                <ScenicStayStrip
                  spot={stayCrossInput}
                  stay={stayCross.stay}
                  stayAreas={stayCross.stayAreas}
                  locale={locale}
                />
              </div>
            ) : null}

            {showTnaStrip ? (
              <div className="border-t border-stone-200/80 pt-4">
                <ScenicTnaStrip
                  spot={stayCrossInput}
                  tna={stayCross.tna}
                  locale={locale}
                />
              </div>
            ) : null}

            <section className="space-y-2 border-t border-stone-200/80 pt-4">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-500">
                {t('korea.theme.spotDetail.readMore')}
              </h3>
              <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                {!mooniFab ? (
                  <button
                    type="button"
                    onClick={openMooni}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
                  >
                    <MessageCircle size={15} aria-hidden="true" />
                    {t('korea.theme.spotDetail.askMooni')}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setVideosOpen(true)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-bold text-stone-800 hover:border-amber-300/80 hover:bg-amber-50"
                >
                  <Youtube size={15} className="text-red-600" aria-hidden="true" />
                  {t('korea.theme.spotDetail.youtubeVideos')}
                </button>
              </div>
            </section>

            {!isApiPoiCross ? (
              <ScenicNearbyListSection
                variant="food"
                status={nearbyFoodStatus}
                count={nearbyFood.length}
              >
                {nearbyFoodStatus === 'loading' && (
                  <div className="flex items-center gap-2 text-sm text-stone-500 py-1">
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t('korea.theme.spotDetail.nearFoodLoading')}
                  </div>
                )}
                {nearbyFoodStatus === 'error' && nearbyFood.length === 0 && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearFoodError')}
                  </p>
                )}
                {nearbyFoodStatus === 'empty' && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearFoodEmpty')}
                  </p>
                )}
                {nearbyFood.length > 0 && (
                  <ScenicNearbyCardGrid
                    variant="food"
                    ariaLabel={t('korea.theme.spotDetail.nearFoodAria')}
                    items={nearbyFood.map((food) =>
                      nearbyListCardItem(food, {
                        meta: foodPlaceLabel(food),
                        onActivate: () => setSelectedFood(food),
                      }),
                    )}
                  />
                )}
              </ScenicNearbyListSection>
            ) : null}

            {!isApiPoiCross ? (
              <ScenicNearbyListSection
                variant="leports"
                status={nearbyLeportsStatus}
                count={nearbyLeports.length}
              >
                {nearbyLeportsStatus === 'loading' && (
                  <div className="flex items-center gap-2 text-sm text-stone-500 py-1">
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t('korea.theme.spotDetail.nearLeportsLoading')}
                  </div>
                )}
                {nearbyLeportsStatus === 'error' &&
                  nearbyLeports.length === 0 && (
                    <p className="text-xs text-stone-500">
                      {t('korea.theme.spotDetail.nearLeportsError')}
                    </p>
                  )}
                {nearbyLeportsStatus === 'empty' && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearLeportsEmpty')}
                  </p>
                )}
                {nearbyLeports.length > 0 && (
                  <ScenicNearbyCardGrid
                    variant="leports"
                    ariaLabel={t('korea.theme.spotDetail.nearLeportsAria')}
                    items={nearbyLeports.map((row) =>
                      nearbyListCardItem(row, {
                        meta: foodPlaceLabel(row),
                        onActivate: () => setSelectedLeports(row),
                      }),
                    )}
                  />
                )}
              </ScenicNearbyListSection>
            ) : null}

            {!isApiPoiCross ? (
              <ScenicNearbyListSection
                variant="culture"
                status={nearbyCultureStatus}
                count={nearbyCulture.length}
              >
                {nearbyCultureStatus === 'loading' && (
                  <div className="flex items-center gap-2 text-sm text-stone-500 py-1">
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t('korea.theme.spotDetail.nearCultureLoading')}
                  </div>
                )}
                {nearbyCultureStatus === 'error' &&
                  nearbyCulture.length === 0 && (
                    <p className="text-xs text-stone-500">
                      {t('korea.theme.spotDetail.nearCultureError')}
                    </p>
                  )}
                {nearbyCultureStatus === 'empty' && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearCultureEmpty')}
                  </p>
                )}
                {nearbyCulture.length > 0 && (
                  <ScenicNearbyCardGrid
                    variant="culture"
                    ariaLabel={t('korea.theme.spotDetail.nearCultureAria')}
                    items={nearbyCulture.map((row) =>
                      nearbyListCardItem(row, {
                        meta: foodPlaceLabel(row),
                        onActivate: () => setSelectedCulture(row),
                      }),
                    )}
                  />
                )}
              </ScenicNearbyListSection>
            ) : null}

            {isApiPoiCross ? (
              <ScenicNearbyListSection
                variant="attraction"
                status={nearbyAttractionsStatus}
                count={
                  nearbyAttractionsGrouped.groups.reduce(
                    (sum, g) => sum + (g.items?.length || 0),
                    0,
                  ) + nearbyAttractionsGrouped.rest.length
                }
              >
                {nearbyAttractionsStatus === 'loading' && (
                  <div className="flex items-center gap-2 text-sm text-stone-500 py-1">
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t('korea.theme.spotDetail.nearAttractionsLoading')}
                  </div>
                )}
                {nearbyAttractionsStatus === 'error' &&
                  nearbyAttractions.length === 0 && (
                    <p className="text-xs text-stone-500">
                      {t('korea.theme.spotDetail.nearAttractionsError')}
                    </p>
                  )}
                {nearbyAttractionsStatus === 'empty' &&
                  !nearbyAttractionsHasLocalScenic && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearAttractionsEmpty')}
                  </p>
                )}
                {(nearbyAttractions.length > 0 ||
                  nearbyAttractionsHasLocalScenic) && (
                  <div
                    className="space-y-3"
                    aria-label={t('korea.theme.spotDetail.nearAttractionsAria')}
                  >
                    {nearbyAttractionsGrouped.groups.map((group) => (
                      <div key={group.listId} className="space-y-2">
                        <ScenicNearbySectionHeader
                          variant="attraction"
                          title={group.title}
                          count={group.items?.length || 0}
                          compact
                        />
                        <ScenicNearbyCardGrid
                            variant="attraction"
                            items={group.items.map((attr) => {
                              const rankBlurb = String(attr?.rankBlurb || '').trim();
                              const clickable = isNearbyAttractionRowClickable(attr);
                              return nearbyListCardItem(attr, {
                                meta: rankBlurb || foodPlaceLabel(attr),
                                extraThumb: nearbyThumbById.get(
                                  String(attr.contentId || '').trim(),
                                ),
                                onActivate: clickable
                                  ? () =>
                                      setSelectedAttraction(
                                        mergeNearbyRowWithLocalScenicDetail(attr),
                                      )
                                  : undefined,
                              });
                            })}
                          />
                        </div>
                      ))}
                      {nearbyAttractionsGrouped.rest.length > 0 ? (
                        <ScenicNearbyCardGrid
                          variant="attraction"
                          items={nearbyAttractionsGrouped.rest.map((attr) => {
                            const rankBlurb = String(attr?.rankBlurb || '').trim();
                            const clickable = isNearbyAttractionRowClickable(attr);
                            return nearbyListCardItem(attr, {
                              meta: rankBlurb || foodPlaceLabel(attr),
                              extraThumb: nearbyThumbById.get(
                                String(attr.contentId || '').trim(),
                              ),
                              onActivate: clickable
                                ? () =>
                                    setSelectedAttraction(
                                      mergeNearbyRowWithLocalScenicDetail(attr),
                                    )
                                : undefined,
                            });
                          })}
                        />
                      ) : null}
                    </div>
                  )}
              </ScenicNearbyListSection>
            ) : null}

            {!isApiPoiCross ? (
              <ScenicNearbyListSection
                variant="festival"
                status={nearbyFestivalsStatus}
                count={nearbyFestivals.length}
              >
                {nearbyFestivalsStatus === 'loading' && (
                  <div className="flex items-center gap-2 text-sm text-stone-500 py-1">
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t('korea.theme.spotDetail.nearFestivalsLoading')}
                  </div>
                )}
                {nearbyFestivalsStatus === 'error' && nearbyFestivals.length === 0 && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearFestivalsError')}
                  </p>
                )}
                {nearbyFestivalsStatus === 'empty' && (
                  <p className="text-xs text-stone-500">
                    {t('korea.theme.spotDetail.nearFestivalsEmpty')}
                  </p>
                )}
                {nearbyFestivals.length > 0 && (
                  <ScenicNearbyCardGrid
                    variant="festival"
                    ariaLabel={t('korea.theme.spotDetail.nearFestivalsAria')}
                    items={nearbyFestivals.map((fest) => {
                      const when = formatFestivalDetailDateRange(
                        fest.eventStartDate,
                        fest.eventEndDate,
                        undefined,
                        locale,
                      );
                      const place = String(fest.locality || fest.region || '').trim();
                      return nearbyListCardItem(fest, {
                        title: fest.title || fest.name,
                        meta: [place, when].filter(Boolean).join(' · '),
                        onActivate: () => openFestival(fest),
                        textProps: koText,
                      });
                    })}
                  />
                )}
              </ScenicNearbyListSection>
            ) : null}

            <ScenicNearbyListSection
              variant="course"
              status={nearbyCoursesStatus}
              count={nearbyCourses.length}
            >
                <div className="space-y-2" data-theme-spot-section="nearCourses">
                  {nearbyCoursesStatus === 'error' && nearbyCourses.length === 0 ? (
                    <p className="text-xs text-stone-500">
                      {t('korea.festival.detail.nearCoursesError')}
                    </p>
                  ) : null}
                  {nearbyCoursesStatus === 'empty' ? (
                    <p className="text-xs text-stone-500">
                      {t('korea.festival.detail.nearCoursesEmpty')}
                    </p>
                  ) : null}
                  {nearbyCourses.length > 0 ? (
                    <ScenicNearbyCardGrid
                      variant="attraction"
                      ariaLabel={t('korea.festival.detail.nearCoursesAria')}
                      items={nearbyCourses.map((row) =>
                        nearbyListCardItem(row, {
                          title: row.title || row.name,
                          meta: [foodPlaceLabel(row), formatDistKm(row.distKm)]
                            .filter(Boolean)
                            .join(' · '),
                          onActivate: () => openCourseModal(row),
                          textProps: koText,
                        }),
                      )}
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={openCoursesPage}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-400/90 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
                  >
                    {t('korea.festival.detail.moreCourses')}
                    <ExternalLink size={14} aria-hidden="true" />
                  </button>
                </div>
            </ScenicNearbyListSection>

            <ThemeSpotCrossRail
              spot={spot}
              detail={detail}
              returnTo={returnTo}
              onClose={onClose}
              onOpenSameHub={setSelectedSameHub}
              hideNearbyHubs={isApiPoiCross}
              hideStayStrip={isApiPoiCross}
              hideTnaStrip={isApiPoiCross}
            />
          </div>
        </div>

      </div>
      {showEdgeActions ? (
        <div
          data-theme-spot-edge-actions=""
          className={`hidden shrink-0 flex-col gap-2 self-center md:flex ${
            edgeActionsInert
              ? 'invisible pointer-events-none'
              : 'pointer-events-auto'
          }`}
        >
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex h-10 min-h-10 min-w-10 items-center justify-center rounded-full border border-amber-400/60 bg-amber-500 px-3.5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(245,158,11,0.45)] hover:bg-amber-600"
          >
            {t('korea.common.scrollToTop')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 min-h-10 min-w-10 items-center justify-center rounded-full border border-amber-400/60 bg-amber-500 px-3.5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(245,158,11,0.45)] hover:bg-amber-600"
          >
            {t('korea.theme.spotDetail.close')}
          </button>
        </div>
      ) : null}
      </div>

      <button
        type="button"
        aria-label={t('korea.common.scrollToTop')}
        onClick={(e) => {
          e.stopPropagation();
          scrollToTop();
        }}
        className={`md:hidden fixed bottom-[max(3.6rem,calc(env(safe-area-inset-bottom)+2.85rem))] right-3 z-20 flex h-10 items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500 px-3.5 text-white shadow-[0_4px_18px_rgba(245,158,11,0.45)] transition-all duration-300 ${
          showScrollTop &&
          !lightboxOpen &&
          !mooniOpen &&
          !videosOpen &&
          !selectedFood &&
          !selectedLeports &&
          !selectedCulture &&
          !selectedAttraction &&
          !selectedSameHub &&
          !selectedCourse
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp size={18} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
        <span className="text-xs font-bold">{t('korea.common.scrollUp')}</span>
      </button>

      {mooniFab &&
      !mooniOpen &&
      !lightboxOpen &&
      !videosOpen &&
      !selectedFood &&
      !selectedLeports &&
      !selectedCulture &&
      !selectedAttraction &&
      !selectedSameHub &&
      !selectedCourse ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openMooni();
          }}
          className={`pointer-events-auto fixed right-3 z-20 flex h-14 w-14 items-center justify-center rounded-full border border-cyan-200 bg-gradient-to-br from-sky-200 via-cyan-200 to-teal-300 shadow-[0_8px_24px_rgba(34,211,238,0.35)] ring-2 ring-white/80 transition-[transform,bottom] duration-300 hover:scale-105 active:scale-95 sm:right-4 ${
            showScrollTop
              ? 'bottom-[max(7.35rem,calc(env(safe-area-inset-bottom)+6.6rem))] sm:bottom-[8.5rem]'
              : 'bottom-[max(3.6rem,calc(env(safe-area-inset-bottom)+2.85rem))] sm:bottom-24'
          }`}
          aria-label={t('worldEventDetail.askMooni')}
          title={t('worldEventDetail.askMooni')}
        >
          <img src={mooniChar} alt="" className="h-10 w-10 object-contain" draggable={false} />
        </button>
      ) : null}

      {selectedFood ? (
        <ThemeSpotDetailModal
          spot={toFoodModalSpot(selectedFood)}
          eyebrow={t('korea.theme.spotDetail.nearEyebrowFood')}
          returnTo={returnTo}
          overlayZClass={nestedChildZ}
          mooniFab={mooniFab}
          onClose={() => setSelectedFood(null)}
        />
      ) : null}
      {selectedLeports ? (
        <ThemeSpotDetailModal
          spot={toLeportsModalSpot(selectedLeports)}
          eyebrow={t('korea.theme.spotDetail.nearEyebrowLeports')}
          returnTo={returnTo}
          overlayZClass={nestedChildZ}
          mooniFab={mooniFab}
          onClose={() => setSelectedLeports(null)}
        />
      ) : null}
      {selectedCulture ? (
        <ThemeSpotDetailModal
          spot={toCultureModalSpot(selectedCulture)}
          eyebrow={t('korea.theme.spotDetail.nearEyebrowCulture')}
          returnTo={returnTo}
          overlayZClass={nestedChildZ}
          mooniFab={mooniFab}
          onClose={() => setSelectedCulture(null)}
        />
      ) : null}
      {selectedAttraction ? (
        <ThemeSpotDetailModal
          spot={toAttractionModalSpot(selectedAttraction)}
          eyebrow={t('korea.theme.spotDetail.nearEyebrowAttraction')}
          returnTo={returnTo}
          overlayZClass={nestedChildZ}
          mooniFab={mooniFab}
          onClose={() => setSelectedAttraction(null)}
        />
      ) : null}
      {selectedSameHub ? (
        <ThemeSpotDetailModal
          spot={selectedSameHub}
          eyebrow={t('korea.theme.spotDetail.nearEyebrowSameHub')}
          returnTo={returnTo}
          overlayZClass={nestedChildZ}
          mooniFab={mooniFab}
          onClose={() => setSelectedSameHub(null)}
        />
      ) : null}

      {selectedCourse ? (
        <CourseDetailModal
          course={{
            ...selectedCourse,
            title: selectedCourse.title || selectedCourse.name,
            areaCode: selectedCourse.areaCode || spotAreaCode,
          }}
          detail={courseDetail}
          detailLoading={courseDetailLoading}
          onClose={() => {
            setSelectedCourse(null);
            setCourseDetail(null);
            setCourseDetailLoading(false);
          }}
        />
      ) : null}

      {lightboxOpen && hero && typeof document !== 'undefined'
        ? createPortal(
          <div
            ref={lightboxRootRef}
            data-theme-spot-lightbox=""
            className={`fixed inset-0 ${THEME_SPOT_LIGHTBOX_Z} flex items-center justify-center touch-none pointer-events-auto bg-stone-950/90 p-3 md:p-8`}
            onClick={(e) => {
              e.stopPropagation();
              closeLightbox();
            }}
            role="presentation"
          >
            <div
              data-gateo-photo-lightbox=""
              data-gateo-photo-lightbox-focus=""
              className="relative flex h-full w-full max-w-6xl flex-col"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={t('korea.theme.spotDetail.lightboxAria')}
            >
              <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
                <p className="text-sm font-bold text-white/90 tabular-nums">
                  {galleryUrls.length > 1
                    ? `${activeImage + 1} / ${galleryUrls.length}`
                    : t('korea.theme.spotDetail.lightboxPhoto')}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeLightbox();
                  }}
                  aria-label={t('korea.theme.spotDetail.lightboxClose')}
                  className="pointer-events-auto flex h-10 w-10 min-h-10 min-w-10 touch-manipulation items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="relative min-h-0 flex-1">
                <div
                  className="flex h-full items-center justify-center touch-none"
                  onTouchStart={onLightboxTouchStart}
                  onTouchMove={onPinchTouchMove}
                  onTouchEnd={onLightboxTouchEnd}
                  onTouchCancel={onLightboxTouchCancel}
                >
                  <img
                    src={hero}
                    alt=""
                    draggable={false}
                    style={lightboxTransformStyle}
                    onError={() => markGalleryImageBroken(hero)}
                    className="max-h-full max-w-full object-contain select-none"
                  />
                </div>
                {galleryUrls.length > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepLightbox(-1);
                      }}
                      aria-label={t('korea.theme.spotDetail.lightboxPrev')}
                      className="pointer-events-auto absolute left-0 top-1/2 flex h-10 w-10 min-h-10 min-w-10 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full border border-white/20 bg-stone-900/55 text-white hover:bg-stone-900/75 md:left-2"
                    >
                      <ChevronLeft size={22} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepLightbox(1);
                      }}
                      aria-label={t('korea.theme.spotDetail.lightboxNext')}
                      className="pointer-events-auto absolute right-0 top-1/2 flex h-10 w-10 min-h-10 min-w-10 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full border border-white/20 bg-stone-900/55 text-white hover:bg-stone-900/75 md:right-2"
                    >
                      <ChevronRight size={22} aria-hidden="true" />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>,
          document.body,
        )
        : null}

      {videosOpen ? (
        <div
          className={`fixed inset-0 ${nestedChildZ} flex items-stretch justify-center pointer-events-none ${THEME_SPOT_MODAL_SAFE_PAD}`}
          role="presentation"
        >
          <button
            type="button"
            data-theme-spot-modal-scrim=""
            className={THEME_SPOT_MODAL_SCRIM}
            aria-label={t('korea.common.close')}
            onClick={() => setVideosOpen(false)}
          />
          <div
            className="relative z-10 pointer-events-auto flex h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white text-stone-900 shadow-2xl md:h-auto md:max-h-[min(90dvh,40rem)] md:rounded-3xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="korea-theme-spot-videos-title"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-stone-200/80 px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">
                  {t('korea.theme.spotDetail.relatedVideos')}
                </p>
                <h2
                  id="korea-theme-spot-videos-title"
                  className="mt-0.5 text-base font-extrabold tracking-tight text-stone-900 break-keep sm:text-lg"
                >
                  {displayTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setVideosOpen(false)}
                aria-label={t('korea.common.close')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 sm:px-5 custom-scrollbar">
              {videosLoading && (
                <div className="flex items-center gap-2 text-sm text-stone-500 py-2">
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  {t('korea.theme.spotDetail.videosLoading')}
                </div>
              )}
              {!videosLoading && videosError && videos.length === 0 && (
                <div className="space-y-3">
                  <p className="text-xs text-stone-500">{videosError}</p>
                  {videosQuota && (
                    <a
                      href={freeSearchYouTubeUrl({
                        name: displayTitle,
                        addr1: detail?.addr1 || spot.addr1 || '',
                        locality: spot.locality || '',
                        city: spot.locality || '',
                      })}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex items-center text-sm font-semibold text-red-600 hover:text-red-500"
                    >
                      {t('place.video.openOnYouTube')}
                    </a>
                  )}
                </div>
              )}
              {!videosLoading && videos.length > 0 && (
                <>
                  <ul
                    className="space-y-2"
                    aria-label={t('korea.theme.spotDetail.relatedVideos')}
                  >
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
                            {thumb ? (
                              <img
                                src={thumb}
                                alt=""
                                className="h-16 w-28 shrink-0 rounded-xl object-cover bg-stone-200"
                              />
                            ) : (
                              <div className="h-16 w-28 shrink-0 rounded-xl bg-stone-200" />
                            )}
                            <span className="min-w-0 flex-1 text-sm font-bold text-stone-800 leading-snug line-clamp-3 break-keep">
                              {decodeHtmlEntities(video.title || '') || t('korea.theme.spotDetail.youtubeFallback')}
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
                      {t('korea.theme.spotDetail.videosMore')}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <MooniBoundChatHost
        isOpen={mooniOpen}
        boundSpot={mooniBound}
        restoreScrollTop={mooniRestoreScrollTop}
        onScrollRestoreConsumed={() => setMooniRestoreScrollTop(null)}
        restoreChatId={mooniRestoreChatId}
        onRestoreFromDetail={(bundle) => {
          const spot = bundle?.mooniPlaceContext;
          if (!spot?.name) return;
          setMooniBound(spot);
          setMooniRestoreScrollTop(bundle.scrollTop ?? 0);
          setMooniRestoreChatId(bundle.activeChatId ?? 'draft');
          setMooniOpen(true);
        }}
        onClose={() => {
          setMooniOpen(false);
          setMooniBound(null);
          setMooniRestoreScrollTop(null);
          setMooniRestoreChatId(null);
        }}
      />
    </div>
    </>
  );
}
