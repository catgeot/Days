import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  GYG_ACTIVITIES_ITEM_COUNT,
  GYG_PARTNER_ID,
  buildGygPlannerCmp,
  getGygHomeUrl,
  resolveGygCurrency,
  resolveGygLocale,
} from '../../../../../utils/affiliate';
import { recordTravelAgencyVisit } from '../../../../../utils/travelAgencyVisits.js';
import { buildGygActivitiesSearchQuery } from '../locationRules';
import { selectTourListing } from '../../../../../shared/serviceRegion/tourHomonymGuard.js';
import activitiesFrameMap from '../../../../../shared/serviceRegion/gygActivitiesFrameMap.json' with { type: 'json' };
import { getLocalizedPlaceName } from '../../../common/locationDisplay';
import {
  PLACE_BOOKING_PLACEMENTS,
  trackPlaceBookingClick,
} from '../../../../../shared/analytics/placeBookingClick.js';

/** 파트너 프리뷰 공식 폭 — 740에서 Activities 2열 (560은 패딩 후 1열로 남는 경우 많음) */
export const GYG_ACTIVITIES_FRAME_WIDTH = 740;

const FRAME_LOAD_FALLBACK_MS = 6000;
/** cross-origin iframe은 이미 load된 뒤 listener를 못 붙일 수 있어, 등장 후 짧게 확정 */
const FRAME_APPEAR_SETTLE_MS = 900;

/**
 * 제휴 홈 CTA — cmp 유지 · 스케치/모달/플래너 하단 공통
 * @param {{ location?: object, cmp?: string, label?: string, compact?: boolean, tone?: 'dark'|'light', className?: string }} props
 */
export function GygHomeMoreLink({
  location,
  cmp: cmpProp,
  label,
  compact = false,
  tone = 'dark',
  className = '',
  partnerBookingPlacement = PLACE_BOOKING_PLACEMENTS.place_planner,
  hasDates = false,
}) {
  const { t, i18n } = useTranslation();
  const cmp = cmpProp || buildGygPlannerCmp(location);
  const href = getGygHomeUrl({ cmp, locale: i18n.language });
  const placeLabel = location?.name || location?.name_ko || location?.name_en || '';
  const linkLabel = label ?? t('place.planner.banners.gyg.moreLink');
  const toneClass =
    tone === 'light'
      ? compact
        ? 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-orange-700 underline-offset-2 transition-colors hover:text-orange-800 hover:underline'
        : 'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-orange-700 underline-offset-2 transition-colors hover:text-orange-800 hover:underline'
      : compact
        ? 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-orange-100/80 underline-offset-2 transition-colors hover:text-orange-50 hover:underline'
        : 'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-orange-100/85 underline-offset-2 transition-colors hover:text-orange-50 hover:underline';
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      data-gateo-place={placeLabel}
      onClick={(e) => {
        e.stopPropagation();
        recordTravelAgencyVisit({ href, placeLabel, kind: 'tour' });
        trackPlaceBookingClick({
          placeSlug: location?.slug,
          service: 'tour',
          provider: 'getyourguide',
          placement: partnerBookingPlacement,
          hasDates: Boolean(hasDates),
          priceShown: false,
          uiLang: i18n.language?.startsWith('en') ? 'en' : 'ko',
          url: href,
        });
      }}
      className={className || toneClass}
    >
      <span>{linkLabel}</span>
      <ExternalLink size={compact ? 12 : 13} className="shrink-0 opacity-70" aria-hidden />
    </a>
  );
}

/**
 * @param {'boxed'|'open'} [variant]
 * boxed — 플래너 map_poi: Sponsored 박스 · 짧은 리스트+링크
 * open — 써머리 모달: 박스 없이 패널 스크롤
 * @param {number} [itemCount] — data-gyg-number-of-items (플래너 3 · 그 외 12)
 * @param {number|null} [frameWidth] — open일 때 공식 폭(px). null이면 부모 폭
 * @param {boolean} [showMoreLink] — 하단 제휴 홈 CTA (iframe 로드 후에만)
 * @param {boolean} [linkSponsoredLabel] — Sponsored·GetYourGuide 라벨을 제휴 홈 링크로
 * @param {import('react').ReactNode} [regionSearch] — 투어 모달 검색. 있으면 복사 칩 자리를 대체
 * @param {boolean} [omitQueryChip] — 검색이 헤더 아래에 있을 때 복사 칩을 비움
 */
const GetYourGuideActivitiesWidget = ({
  location,
  query: queryProp,
  variant = 'boxed',
  itemCount = GYG_ACTIVITIES_ITEM_COUNT,
  frameWidth = null,
  showMoreLink = false,
  linkSponsoredLabel = false,
  regionSearch = null,
  omitQueryChip = false,
  className = '',
  /** Mock or fetched titles. Unrelated homonym hits are not rendered. */
  products = undefined,
  partnerBookingPlacement = PLACE_BOOKING_PLACEMENTS.place_planner,
}) => {
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [frameReady, setFrameReady] = useState(() => frameWidth == null);
  const [widgetLoaded, setWidgetLoaded] = useState(false);
  const frameHostRef = useRef(null);
  const gygLocale = resolveGygLocale(i18n.language);
  const gygCurrency = resolveGygCurrency(i18n.language);
  const listing = useMemo(() => {
    const passed = queryProp != null ? queryProp : buildGygActivitiesSearchQuery(location);
    return selectTourListing(location, products, passed, activitiesFrameMap);
  }, [
    queryProp,
    products,
    location?.slug,
    location?.name,
    location?.name_ko,
    location?.name_en,
    location?.country,
    location?.country_en,
    location?.lat,
    location?.lng,
    location?.parentNameEn,
    location?.parentCity,
    location?.curation_data?.locationEn,
  ]);
  const nearbyCandidates = listing.status === 'nearby' ? listing.candidates || [] : [];
  const nearbyKey = nearbyCandidates.map((candidate) => candidate.query).join('|');
  const [nearbyPick, setNearbyPick] = useState({ key: '', index: 0 });
  const nearbyIndex = nearbyPick.key === nearbyKey ? nearbyPick.index : 0;
  const selectedNearby = nearbyCandidates[nearbyIndex] || nearbyCandidates[0] || null;
  const query = selectedNearby?.query || listing.query;
  const cmp = useMemo(() => buildGygPlannerCmp(location), [location?.slug]);
  const isBoxed = variant !== 'open';
  const items = Math.max(1, Number(itemCount) || GYG_ACTIVITIES_ITEM_COUNT);
  const openFramePx =
    !isBoxed && frameWidth != null && Number(frameWidth) > 0 ? Number(frameWidth) : null;
  const remountKey = `${location?.slug || 'gyg'}|${query || ''}|${items}|${openFramePx || 'fluid'}|${gygLocale}|${gygCurrency}`;
  const homeHref = useMemo(
    () => getGygHomeUrl({ cmp, locale: i18n.language }),
    [cmp, i18n.language]
  );

  // 패널 폭 전환 후 한 프레임 뒤 마운트 — 좁은 폭으로 iframe이 고정되는 것 방지
  useEffect(() => {
    if (openFramePx == null) {
      setFrameReady(true);
      return undefined;
    }
    setFrameReady(false);
    let cancelled = false;
    const id = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!cancelled) setFrameReady(true);
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(id);
    };
  }, [openFramePx, remountKey]);

  useEffect(() => {
    setWidgetLoaded(false);
  }, [remountKey]);

  // GYG analyzer가 iframe을 주입·로드할 때까지 로딩 UI · 더보기는 로드 후
  useEffect(() => {
    if (!frameReady || !query) return undefined;
    const host = frameHostRef.current;
    if (!host) return undefined;

    let settled = false;
    let fallbackTimer = null;
    let appearTimer = null;
    let iframeEl = null;

    const settle = () => {
      if (settled) return;
      settled = true;
      if (fallbackTimer != null) window.clearTimeout(fallbackTimer);
      if (appearTimer != null) window.clearTimeout(appearTimer);
      if (iframeEl) iframeEl.removeEventListener('load', settle);
      setWidgetLoaded(true);
    };

    const watchIframe = (iframe) => {
      if (!iframe || iframeEl === iframe) return;
      if (iframeEl) iframeEl.removeEventListener('load', settle);
      iframeEl = iframe;
      iframe.addEventListener('load', settle);
      if (appearTimer != null) window.clearTimeout(appearTimer);
      appearTimer = window.setTimeout(settle, FRAME_APPEAR_SETTLE_MS);
    };

    const existing = host.querySelector('iframe');
    if (existing) watchIframe(existing);

    const observer = new MutationObserver(() => {
      const iframe = host.querySelector('iframe');
      if (iframe) watchIframe(iframe);
    });
    observer.observe(host, { childList: true, subtree: true });

    fallbackTimer = window.setTimeout(settle, FRAME_LOAD_FALLBACK_MS);

    return () => {
      settled = true;
      if (fallbackTimer != null) window.clearTimeout(fallbackTimer);
      if (appearTimer != null) window.clearTimeout(appearTimer);
      observer.disconnect();
      if (iframeEl) iframeEl.removeEventListener('load', settle);
    };
  }, [frameReady, remountKey, query]);

  const copyQuery = useCallback(async () => {
    if (!query) return;
    try {
      await navigator.clipboard.writeText(query);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      console.warn('[GetYourGuideActivitiesWidget] 검색어 복사 실패', err);
    }
  }, [query]);

  const placeLabel =
    getLocalizedPlaceName(location, i18n.language) || location?.name || location?.name_en || '';
  const regionLabel =
    listing.label && i18n.language?.startsWith('en')
      ? listing.label.labelEn
      : listing.label?.labelKo;
  const fallbackNotice =
    listing.status === 'fallback' && regionLabel ? (
      <p
        data-tour-region-fallback=""
        className={`mb-3 text-center text-[12px] font-medium leading-snug break-keep ${
          isBoxed ? 'text-orange-800/85' : 'text-orange-100/80'
        }`}
      >
        {t('home.tourStrip.regionFallback', { place: placeLabel, region: regionLabel })}
      </p>
    ) : null;
  const nearbyLabel = selectedNearby
    ? i18n.language?.startsWith('en')
      ? selectedNearby.labelEn
      : selectedNearby.labelKo
    : '';
  const nearbyNotice = selectedNearby ? (
    <p
      data-tour-nearby-fallback=""
      className={`mb-3 text-center text-[12px] font-medium leading-snug break-keep ${
        isBoxed ? 'text-orange-800/85' : 'text-orange-100/80'
      }`}
    >
      {t('home.tourStrip.nearbyFallback', { place: placeLabel, nearby: nearbyLabel })}
    </p>
  ) : null;
  const nearbyChips = nearbyCandidates.length ? (
    <div
      role="group"
      aria-label={t('home.tourStrip.nearbyChips')}
      data-tour-nearby-chips=""
      className="mb-3 flex flex-wrap gap-2"
    >
      {nearbyCandidates.map((candidate, index) => {
        const label = i18n.language?.startsWith('en') ? candidate.labelEn : candidate.labelKo;
        const selected = index === nearbyIndex;
        return (
          <button
            key={candidate.query}
            type="button"
            data-tour-nearby-chip={candidate.query}
            aria-pressed={selected}
            style={{ minHeight: 44, minWidth: 44 }}
            onClick={(event) => {
              event.stopPropagation();
              setNearbyPick({ key: nearbyKey, index });
            }}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border px-3 text-[13px] font-medium ${
              selected
                ? isBoxed
                  ? 'border-orange-400 bg-white text-orange-900'
                  : 'border-orange-200/70 bg-white/15 text-orange-50'
                : isBoxed
                  ? 'border-orange-200 bg-white/70 text-orange-800'
                  : 'border-white/20 bg-white/5 text-orange-100/85'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  ) : null;

  if (!query) {
    return (
      <p
        data-tour-listing="empty"
        className={`px-2 py-6 text-center text-[13px] leading-relaxed break-keep ${
          isBoxed ? 'text-orange-900/70' : 'text-white/70'
        }`}
      >
        {t('home.tourStrip.noMatchingTours')}
      </p>
    );
  }

  const sponsoredText = (
    <span className="inline-flex items-baseline gap-1 uppercase tracking-wide">
      <span
        className={`text-[10px] font-medium ${
          isBoxed ? 'text-orange-500/55' : 'text-orange-200/45'
        }`}
      >
        {t('place.planner.banners.sponsored')}
      </span>
      <span
        className={`text-[10px] font-medium ${
          isBoxed ? 'text-orange-400/40' : 'text-orange-200/30'
        }`}
        aria-hidden
      >
        ·
      </span>
      <span
        className={`text-[10px] font-bold ${
          isBoxed ? 'text-orange-600' : 'text-orange-300/90'
        }`}
      >
        GetYourGuide
      </span>
    </span>
  );

  const sponsoredLabel = linkSponsoredLabel ? (
    <a
      href={homeHref}
      target="_blank"
      rel="noopener noreferrer sponsored"
      data-gateo-place={query}
      onClick={(e) => {
        e.stopPropagation();
        recordTravelAgencyVisit({ href: homeHref, placeLabel: query, kind: 'tour' });
        trackPlaceBookingClick({
          placeSlug: location?.slug,
          service: 'tour',
          provider: 'getyourguide',
          placement: partnerBookingPlacement,
          hasDates: false,
          priceShown: false,
          uiLang: i18n.language?.startsWith('en') ? 'en' : 'ko',
          url: homeHref,
        });
      }}
      className={`inline-flex items-center gap-1 underline-offset-2 hover:underline ${
        isBoxed ? 'hover:opacity-90' : 'hover:opacity-95'
      }`}
    >
      {sponsoredText}
      <ExternalLink
        size={10}
        className={`shrink-0 ${isBoxed ? 'text-orange-600/70' : 'text-orange-300/70'}`}
        aria-hidden
      />
    </a>
  ) : (
    <div className="inline-flex items-center">{sponsoredText}</div>
  );

  let querySlot = null;
  if (regionSearch) {
    querySlot = <div className="min-w-0">{regionSearch}</div>;
  } else if (!omitQueryChip) {
    querySlot = (
      <button
        type="button"
        onClick={copyQuery}
        title={t('place.planner.banners.gyg.copyQueryTitle')}
        className={`max-w-full truncate rounded-md border px-2 py-0.5 text-[10px] font-medium select-text ${
          isBoxed
            ? 'border-orange-200/80 bg-white/70 text-orange-800 hover:bg-white'
            : 'border-white/15 bg-white/10 text-orange-100/90 hover:bg-white/15'
        }`}
      >
        {copied ? t('place.planner.banners.gyg.copied') : t('place.planner.banners.gyg.queryLabel', { query })}
      </button>
    );
  }

  const chrome = (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 ${
        isBoxed ? 'mb-2' : 'mb-4 px-0.5'
      }`}
    >
      {sponsoredLabel}
      {querySlot}
    </div>
  );

  const loadingOverlay = !widgetLoaded ? (
    <div
      className={`pointer-events-none absolute inset-0 z-[1] flex flex-col items-center justify-center gap-2.5 rounded-lg px-4 ${
        isBoxed ? 'bg-orange-50/90' : 'bg-black/55'
      }`}
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={22}
        className={`animate-spin ${isBoxed ? 'text-orange-500' : 'text-orange-200/90'}`}
        aria-hidden
      />
      <p
        className={`break-keep text-center text-[12px] font-medium leading-relaxed ${
          isBoxed ? 'text-orange-800/85' : 'text-white/75'
        }`}
      >
        {t('place.planner.banners.gyg.loadingPrimary')}
      </p>
      <p
        className={`break-keep text-center text-[11px] leading-relaxed ${
          isBoxed ? 'text-orange-700/60' : 'text-white/45'
        }`}
      >
        {t('place.planner.banners.gyg.loadingSecondary')}
      </p>
    </div>
  ) : null;

  const frame = frameReady ? (
    <div className="relative w-full min-w-0">
      <div
        ref={frameHostRef}
        key={remountKey}
        data-gyg-href="https://widget.getyourguide.com/default/activities.frame"
        data-gyg-widget="activities"
        data-gyg-partner-id={GYG_PARTNER_ID}
        data-gyg-locale-code={gygLocale}
        data-gyg-currency={gygCurrency}
        data-gyg-number-of-items={String(items)}
        data-gyg-q={query}
        data-gyg-cmp={cmp}
        className={`min-h-[160px] w-full min-w-0 [&_iframe]:!w-full ${
          widgetLoaded ? '' : 'opacity-0'
        }`}
        aria-busy={!widgetLoaded}
      />
      {loadingOverlay}
    </div>
  ) : (
    <div
      className={`flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-lg ${
        isBoxed ? 'bg-orange-50/80' : 'bg-white/5'
      }`}
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={22}
        className={`animate-spin ${isBoxed ? 'text-orange-500' : 'text-orange-200/80'}`}
        aria-hidden
      />
      <p
        className={`text-[12px] ${isBoxed ? 'text-orange-800/80' : 'text-white/55'}`}
      >
        {t('place.planner.banners.gyg.loadingPrimary')}
      </p>
    </div>
  );

  const moreFooter =
    showMoreLink && widgetLoaded ? (
      <div
        className={
          isBoxed
            ? 'mt-3 flex w-full flex-col items-center pb-1 pt-1'
            : 'mt-6 flex w-full flex-col items-center pb-10 pt-2'
        }
      >
        <GygHomeMoreLink
          location={location}
          cmp={cmp}
          tone={isBoxed ? 'light' : 'dark'}
          partnerBookingPlacement={partnerBookingPlacement}
        />
      </div>
    ) : null;

  if (!isBoxed) {
    return (
      <div data-tour-listing={listing.status} className={`mt-0 w-full min-w-0 ${className}`.trim()}>
        {chrome}
        {fallbackNotice}
        {nearbyNotice}
        {nearbyChips}
        <div
          className="min-w-0"
          style={
            openFramePx
              ? { width: openFramePx, maxWidth: '100%', minWidth: 0 }
              : undefined
          }
        >
          {frame}
        </div>
        {moreFooter}
      </div>
    );
  }

  return (
    <div
      data-tour-listing={listing.status}
      className={`mt-3 rounded-xl border border-orange-100 bg-orange-50/50 p-3 ${className}`.trim()}
    >
      {chrome}
      {fallbackNotice}
      {nearbyNotice}
      {nearbyChips}
      <div className="w-full min-w-0">{frame}</div>
      {moreFooter}
    </div>
  );
};

export default GetYourGuideActivitiesWidget;
