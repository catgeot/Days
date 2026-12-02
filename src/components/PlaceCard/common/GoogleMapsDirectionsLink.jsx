import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigation } from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrlFromLocation,
  resolveGoogleMapsDirectionsTarget,
} from '../../../utils/googleMapsDirectionsUrl.js';

/**
 * @param {{
 *   location?: object | null,
 *   className?: string,
 *   variant?: 'panel' | 'compact',
 *   onClick?: (event: React.MouseEvent) => void,
 * }} props
 */
export default function GoogleMapsDirectionsLink({
  location = null,
  className = '',
  variant = 'panel',
  onClick,
}) {
  const { t } = useTranslation();

  const href = useMemo(() => buildGoogleMapsDirectionsUrlFromLocation(location), [location]);
  const hasTarget = useMemo(() => {
    const target = resolveGoogleMapsDirectionsTarget(location);
    return Boolean(target.coords || target.placeId || target.address);
  }, [location]);

  if (!hasTarget || !href) return null;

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
        className={`inline-flex shrink-0 items-center justify-center min-h-11 min-w-11 rounded-lg border border-sky-400/35 bg-sky-500/15 text-sky-100 transition-colors hover:border-sky-300/55 hover:bg-sky-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${className}`}
        data-google-maps-directions=""
      >
        <Navigation size={18} aria-hidden="true" className="shrink-0" />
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
      data-google-maps-directions=""
    >
      <Navigation size={16} aria-hidden="true" className="shrink-0 text-sky-200" />
      <span className="min-w-0 truncate">{label}</span>
    </a>
  );
}