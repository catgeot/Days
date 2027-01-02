import React, { useMemo, useCallback, useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Landmark, ChevronRight, Sparkles, Compass, MapPin } from 'lucide-react';
import { resolveScenicSpotForPlace } from '../../../pages/Home/lib/placeScenicGateway';
import { listRegionalScenicPlaceCardsIfEnabled } from '../../../pages/Home/lib/placeScenicPlaceLinksRollout';
import { resolveListImageUrl } from '../../../utils/listImageUrl';
import { placeGalleryMobileToolbarInsetClass } from './placeGalleryRowChrome.js';

const SCENIC_THUMB_LOAD_TIMEOUT_MS = 8000;

function ScenicSpotThumb({ imageUrl }) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const resolvedSrc = imageUrl ? resolveListImageUrl(imageUrl, { role: 'list' }) : '';
  const showFallback = !resolvedSrc || broken;
  const showLoading = Boolean(resolvedSrc) && !broken && !loaded;

  useEffect(() => {
    if (!resolvedSrc || broken || loaded) return undefined;
    const timer = setTimeout(() => setBroken(true), SCENIC_THUMB_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [resolvedSrc, broken, loaded]);

  const placeholder = (
    <div
      className="absolute inset-0 flex items-center justify-center rounded-lg bg-amber-500/25 text-amber-100"
      aria-hidden
    >
      <MapPin size={18} />
    </div>
  );

  if (showFallback) {
    return (
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-amber-500/15 ring-1 ring-amber-400/40"
        data-scenic-thumb-state="fallback"
      >
        {placeholder}
      </div>
    );
  }

  return (
    <div
      className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-amber-500/10"
      data-scenic-thumb-state={showLoading ? 'loading' : 'ok'}
    >
      {showLoading ? placeholder : null}
      <img
        src={resolvedSrc}
        alt=""
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
        loading="eager"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setBroken(true);
          setLoaded(false);
        }}
      />
    </div>
  );
}

/**
 * 장소카드 갤러리(기본 홈)에서 한국 테마 명승/명소 본문 상세 페이지로 자연스럽게 연결하는 게이트웨이 카드.
 *
 * @param {{
 *   location?: object | null,
 *   variant?: 'dark' | 'summary',
 *   className?: string
 * }} props
 */
export default function PlaceScenicGateway({
  location = null,
  variant = 'dark',
  className = '',
}) {
  const { t, i18n } = useTranslation();
  const routeLocation = useLocation();

  const returnPath = useMemo(() => {
    if (routeLocation?.pathname?.startsWith('/place/')) {
      return routeLocation.pathname + (routeLocation.search || '');
    }
    const placeSlug =
      location?.slug || location?.placeSlug || location?.canonical_slug;
    if (placeSlug) {
      return `/place/${placeSlug}/gallery`;
    }
    return null;
  }, [
    routeLocation?.pathname,
    routeLocation?.search,
    location?.slug,
    location?.placeSlug,
    location?.canonical_slug,
  ]);

  const scenicInfo = useMemo(() => {
    return resolveScenicSpotForPlace(location, { returnTo: returnPath });
  }, [location, returnPath]);

  const regionalCards = useMemo(() => {
    if (!location || scenicInfo?.type !== 'hub') return null;
    return listRegionalScenicPlaceCardsIfEnabled(location);
  }, [location, scenicInfo?.type]);

  const regionalHubLabel = useMemo(() => {
    if (!regionalCards?.hubName) return '';
    const lang = String(i18n.language || '').toLowerCase();
    if (regionalCards.hubNameEn && lang.startsWith('en')) return regionalCards.hubNameEn;
    return regionalCards.hubName;
  }, [regionalCards, i18n.language]);

  const handleHubListClick = useCallback(() => {
    if (!returnPath) return;
    try {
      sessionStorage.setItem('gateo:scenic-gateway-return-to', returnPath);
    } catch {
      /* private mode */
    }
  }, [returnPath]);

  const handleClick = useCallback(() => {
    handleHubListClick();
  }, [handleHubListClick]);

  if (!scenicInfo) return null;

  const isSummary = variant === 'summary';

  const shellClass = isSummary
    ? 'rounded-xl border border-amber-400/25 bg-gradient-to-br from-amber-500/10 via-black/40 to-black/60 p-3 backdrop-blur-md transition-all duration-300 hover:border-amber-400/40 hover:from-amber-500/15'
    : 'rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/10 via-black/45 to-black/70 p-4 backdrop-blur-md shadow-lg shadow-black/20 transition-all duration-300 hover:border-amber-400/45 hover:from-amber-500/15';

  const badgeText =
    scenicInfo.type === 'heritage'
      ? t('place.scenicGateway.badgeHeritage', '국가지정 명승')
      : scenicInfo.type === 'hub'
        ? t('place.scenicGateway.badgeHub', '지역 명소 컬렉션')
        : t('place.scenicGateway.badgeTheme', '한국의 명승 · 테마 명소');

  const actionText =
    scenicInfo.type === 'hub'
      ? t('place.scenicGateway.actionHub', '명소 목록 보기')
      : t('place.scenicGateway.actionSpot', '명소 본문 보기');

  if (scenicInfo.type === 'hub' && regionalCards?.spots?.length) {
    const hubTitle = t('place.scenicGateway.hubSectionTitle', {
      hub: regionalHubLabel,
      defaultValue: `${regionalHubLabel} 지역 명소`,
    });

    return (
      <div
        data-testid="place-scenic-gateway"
        className={`animate-fade-in ${placeGalleryMobileToolbarInsetClass()} ${className}`.trim()}
      >
        <div className={shellClass}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Landmark size={12} className="shrink-0 text-amber-300" aria-hidden />
              <span>{badgeText}</span>
            </div>
            <Link
              to={regionalCards.viewAllHref}
              state={returnPath ? { returnTo: returnPath } : undefined}
              onClick={handleHubListClick}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-amber-200/90 hover:text-amber-100"
            >
              {t('place.scenicGateway.viewAll', '전체 보기')}
              <ChevronRight size={14} className="shrink-0" aria-hidden />
            </Link>
          </div>

          <h4 className="mb-2.5 flex items-center gap-1.5 text-[14px] font-bold text-white">
            <Sparkles size={13} className="shrink-0 text-amber-400/90" aria-hidden />
            <span className="truncate">{hubTitle}</span>
          </h4>

          <ul className="grid grid-cols-3 gap-2 lg:grid-cols-4" aria-label={hubTitle}>
            {regionalCards.spots.slice(0, 4).map((spot, index) => (
              <li
                key={spot.id || spot.placeSlug}
                className={index === 3 ? 'hidden lg:block' : undefined}
              >
                <Link
                  to={spot.href}
                  className="group flex flex-col gap-1.5 rounded-xl border border-white/10 bg-black/30 p-2 hover:border-amber-400/35 hover:bg-amber-500/10 transition-colors"
                >
                  <ScenicSpotThumb
                    key={spot.imageUrl || spot.id || spot.placeSlug}
                    imageUrl={spot.imageUrl}
                  />
                  <span className="text-[12px] font-semibold leading-snug text-gray-100 group-hover:text-amber-50 break-keep text-center">
                    {spot.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to={regionalCards.viewAllHref}
            state={returnPath ? { returnTo: returnPath } : undefined}
            onClick={handleHubListClick}
            data-testid="place-scenic-view-all-count"
            className="mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 text-[13px] font-bold text-amber-100 hover:bg-amber-400/20"
          >
            {t('place.scenicGateway.viewAllCount', {
              hub: regionalHubLabel,
              count: regionalCards.totalSpots || regionalCards.spots.length,
            })}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="place-scenic-gateway"
      className={`animate-fade-in ${placeGalleryMobileToolbarInsetClass()} ${className}`.trim()}
    >
      <Link
        to={scenicInfo.deepPath}
        state={returnPath ? { returnTo: returnPath } : undefined}
        onClick={handleClick}
        className={`group block w-full text-left ${shellClass}`}
        aria-label={`${scenicInfo.name} ${actionText}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
            <Landmark size={12} className="shrink-0 text-amber-300" aria-hidden />
            <span>{badgeText}</span>
          </div>

          <div className="inline-flex items-center gap-1 text-[12px] font-medium text-amber-200/90 transition-transform duration-200 group-hover:text-amber-100 group-hover:translate-x-0.5">
            <span>{actionText}</span>
            <ChevronRight size={14} className="shrink-0 text-amber-300/80 group-hover:text-amber-200" aria-hidden />
          </div>
        </div>

        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-[14px] font-bold text-white group-hover:text-amber-100 transition-colors">
            <Sparkles size={13} className="shrink-0 text-amber-400/90" aria-hidden />
            <span className="truncate">
              「{scenicInfo.name}」 {t('place.scenicGateway.titleSuffix', '상세 해설 & 스토리')}
            </span>
          </h4>

          {scenicInfo.blurb && (
            <p
              data-place-scenic-gateway-blurb=""
              className="line-clamp-2 text-[12px] leading-relaxed text-gray-300/90"
            >
              {scenicInfo.blurb}
            </p>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/5">
          <span className="inline-flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 text-[10px] font-medium text-gray-300/80">
            <Compass size={10} className="text-amber-300/70" aria-hidden />
            {t('place.scenicGateway.tagStory', '개요 & 사진')}
          </span>
          <span
            data-scenic-gateway-chip="surroundings"
            className="inline-flex items-center rounded bg-white/5 px-2 py-0.5 text-[10px] font-medium text-gray-300/80"
          >
            {t('place.scenicGateway.tagSurroundings', '주변 맛집·숙소')}
          </span>
          {scenicInfo.region && (
            <span className="inline-flex items-center rounded bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-200/80">
              {scenicInfo.region}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
