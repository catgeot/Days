import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { isGateoPlaceDirectionsEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  buildGoogleDirectionsUrl,
  buildKakaoMapWebDirectionsUrl,
  buildNaverMapAppDirectionsUrl,
  buildNaverMapWebDirectionsUrl,
  hasDirectionsTarget,
  isMobileDirectionsUserAgent,
  isSouthKoreaDirectionsCountry,
  naverMapInstallUrlForUserAgent,
  normalizeDirectionsTarget,
} from '../../../utils/placeDirectionsUrl.js';

/**
 * Outbound directions CTA — page-agnostic (`target` = lat/lng + name + country).
 * @param {{
 *   target?: {
 *     lat?: unknown,
 *     lng?: unknown,
 *     mapx?: unknown,
 *     mapy?: unknown,
 *     name?: unknown,
 *     country?: unknown,
 *     placeId?: unknown,
 *     address?: unknown,
 *   } | null,
 *   className?: string,
 *   variant?: 'panel' | 'compact',
 *   onClick?: (event: React.MouseEvent) => void,
 * }} props
 */
export default function PlaceDirectionsLink({
  target = null,
  className = '',
  variant = 'panel',
  onClick,
}) {
  const { t } = useTranslation();

  const enabled = isGateoPlaceDirectionsEnabled();
  const normalized = useMemo(() => normalizeDirectionsTarget(target), [target]);
  const googleHref = useMemo(() => buildGoogleDirectionsUrl(normalized), [normalized]);
  const isKr = useMemo(
    () => isSouthKoreaDirectionsCountry(normalized.country),
    [normalized.country],
  );
  const naverWebHref = useMemo(
    () => (isKr ? buildNaverMapWebDirectionsUrl(normalized) : ''),
    [isKr, normalized],
  );
  const naverAppHref = useMemo(
    () => (isKr ? buildNaverMapAppDirectionsUrl(normalized) : ''),
    [isKr, normalized],
  );
  const kakaoWebHref = useMemo(
    () => (isKr ? buildKakaoMapWebDirectionsUrl(normalized) : ''),
    [isKr, normalized],
  );

  const showGoogle = useMemo(
    () => enabled && hasDirectionsTarget(normalized) && Boolean(googleHref),
    [enabled, normalized, googleHref],
  );
  const showKrExtras = enabled && isKr && Boolean(naverWebHref || kakaoWebHref);

  const onNaverClick = useCallback(
    (event) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      if (typeof window === 'undefined' || !naverAppHref) return;
      const ua = navigator.userAgent || '';
      if (!isMobileDirectionsUserAgent(ua)) return;
      event.preventDefault();
      const kakaoFallback = kakaoWebHref;
      const install = naverMapInstallUrlForUserAgent(ua);
      const openedAt = Date.now();
      window.location.assign(naverAppHref);
      window.setTimeout(() => {
        if (document.hidden) return;
        if (Date.now() - openedAt > 1800) return;
        try {
          window.open(install, '_blank', 'noopener,noreferrer');
        } catch {
          if (kakaoFallback) window.open(kakaoFallback, '_blank', 'noopener,noreferrer');
        }
      }, 1200);
    },
    [kakaoWebHref, naverAppHref, onClick],
  );

  if (!showGoogle && !showKrExtras) return null;

  const placeName = String(normalized?.name ?? '').trim();

  const panelLinkClass =
    'inline-flex w-full min-h-11 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2.5 text-sm font-semibold text-sky-50 transition-colors hover:border-sky-300/55 hover:bg-sky-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400';
  const compactLinkClass =
    'inline-flex shrink-0 items-center justify-center min-h-11 rounded-lg border border-sky-800/35 bg-sky-100 px-2.5 text-xs font-semibold text-sky-950 shadow-sm transition-colors hover:border-sky-900/55 hover:bg-sky-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800';
  const krPanelLinkClass =
    'inline-flex w-full min-h-11 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2.5 text-sm font-semibold text-emerald-50 transition-colors hover:border-emerald-300/50 hover:bg-emerald-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400';
  const krCompactLinkClass =
    'inline-flex shrink-0 items-center justify-center min-h-11 rounded-lg border border-emerald-800/30 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-950 shadow-sm transition-colors hover:border-emerald-900/45 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';

  const wrapperClass =
    variant === 'compact'
      ? `flex min-w-0 flex-wrap items-center gap-1.5 ${className}`
      : `flex w-full flex-col gap-2 ${className}`;

  return (
    <div className={wrapperClass} data-place-directions-group="">
      {showGoogle ? (
        <a
          href={googleHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('place.directions.ariaLabel', { name: placeName })}
          title={variant === 'compact' ? t('place.directions.ariaLabel', { name: placeName }) : undefined}
          onClick={onClick}
          className={variant === 'compact' ? compactLinkClass : panelLinkClass}
          data-place-directions=""
          data-google-maps-directions=""
        >
          <span className="min-w-0 truncate">{t('place.directions.label')}</span>
        </a>
      ) : null}
      {showKrExtras && naverWebHref ? (
        <a
          href={naverWebHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('place.directions.naver.ariaLabel', { name: placeName })}
          title={
            variant === 'compact'
              ? t('place.directions.naver.ariaLabel', { name: placeName })
              : undefined
          }
          onClick={onNaverClick}
          className={variant === 'compact' ? krCompactLinkClass : krPanelLinkClass}
          data-place-directions=""
          data-naver-map-directions=""
        >
          <span className="min-w-0 truncate">{t('place.directions.naver.label')}</span>
        </a>
      ) : null}
      {showKrExtras && kakaoWebHref ? (
        <a
          href={kakaoWebHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('place.directions.kakao.ariaLabel', { name: placeName })}
          title={
            variant === 'compact'
              ? t('place.directions.kakao.ariaLabel', { name: placeName })
              : undefined
          }
          onClick={onClick}
          className={variant === 'compact' ? krCompactLinkClass : krPanelLinkClass}
          data-place-directions=""
          data-kakao-map-directions=""
        >
          <span className="min-w-0 truncate">{t('place.directions.kakao.label')}</span>
        </a>
      ) : null}
    </div>
  );
}