import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { isGateoPlaceDirectionsEnabled } from '../../../shared/gateoFeatureFlags.js';
import { buildDirectionsUrl, hasDirectionsTarget, normalizeDirectionsTarget } from '../../../utils/placeDirectionsUrl.js';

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
  const href = useMemo(() => buildDirectionsUrl(normalized), [normalized]);
  const show = useMemo(
    () => enabled && hasDirectionsTarget(normalized) && Boolean(href),
    [enabled, normalized, href],
  );

  if (!show) return null;

  const label = t('place.directions.label');
  const placeName = String(normalized?.name ?? '').trim();
  const ariaLabel = t('place.directions.ariaLabel', { name: placeName });

  const linkClass =
    variant === 'compact'
      ? `inline-flex shrink-0 items-center justify-center min-h-11 rounded-lg border border-sky-800/35 bg-sky-100 px-2.5 text-xs font-semibold text-sky-950 shadow-sm transition-colors hover:border-sky-900/55 hover:bg-sky-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800 ${className}`
      : `inline-flex w-full min-h-11 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2.5 text-sm font-semibold text-sky-50 transition-colors hover:border-sky-300/55 hover:bg-sky-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${className}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      title={variant === 'compact' ? ariaLabel : undefined}
      onClick={onClick}
      className={linkClass}
      data-place-directions=""
      data-google-maps-directions=""
    >
      <span className="min-w-0 truncate">{label}</span>
    </a>
  );
}