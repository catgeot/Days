import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigation } from 'lucide-react';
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

  const normalized = useMemo(() => normalizeDirectionsTarget(target), [target]);
  const href = useMemo(() => buildDirectionsUrl(normalized), [normalized]);
  const show = useMemo(() => hasDirectionsTarget(normalized) && Boolean(href), [normalized, href]);

  if (!show) return null;

  const label = t('place.directions.label');
  const ariaLabel = t('place.directions.ariaLabel');

  if (variant === 'compact') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        title={label}
        onClick={onClick}
        className={`inline-flex shrink-0 items-center justify-center min-h-11 min-w-11 rounded-lg border border-sky-800/35 bg-sky-100 text-sky-950 shadow-sm transition-colors hover:border-sky-900/55 hover:bg-sky-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800 ${className}`}
        data-place-directions=""
        data-google-maps-directions=""
      >
        <Navigation
          size={18}
          aria-hidden="true"
          className="shrink-0 text-sky-950"
          strokeWidth={2.35}
        />
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      onClick={onClick}
      className={`inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2.5 text-sm font-semibold text-sky-50 transition-colors hover:border-sky-300/55 hover:bg-sky-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${className}`}
      data-place-directions=""
      data-google-maps-directions=""
    >
      <Navigation size={16} aria-hidden="true" className="shrink-0 text-sky-200" />
      <span className="min-w-0 truncate">{label}</span>
    </a>
  );
}