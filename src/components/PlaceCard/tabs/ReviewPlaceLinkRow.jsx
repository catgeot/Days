import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PlaceDirectionsLink from '../common/PlaceDirectionsLink.jsx';
import { normalizeDirectionsTarget } from '../../../utils/placeDirectionsUrl.js';
import { buildPlacePath } from '../../../utils/placePlannerPath.js';

/**
 * @param {{
 *   block: {
 *     slug?: string,
 *     name?: string,
 *     lat?: unknown,
 *     lng?: unknown,
 *     mapx?: unknown,
 *     mapy?: unknown,
 *     google_place_id?: string,
 *     addr1?: string,
 *     suffix?: string,
 *   },
 * }} props
 */
export default function ReviewPlaceLinkRow({ block }) {
  const { t } = useTranslation();
  const slug = String(block?.slug ?? '').trim().toLowerCase();
  const name = String(block?.name ?? '').trim();
  if (!slug || !name) return null;

  const href = buildPlacePath(slug) || `/place/${slug}`;
  const suffix = String(block?.suffix ?? '').trim() || t('place.reviewPlaceLink.suffix');

  const directionsTarget = useMemo(
    () =>
      normalizeDirectionsTarget({
        name,
        country: block?.country,
        lat: block?.lat,
        lng: block?.lng,
        mapx: block?.mapx,
        mapy: block?.mapy,
        placeId: block?.google_place_id,
        address: block?.addr1,
      }),
    [block, name],
  );

  return (
    <div
      className="mt-3 flex min-w-0 items-center gap-1.5"
      data-review-place-link=""
    >
      <Link
        to={href}
        className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-800 hover:text-blue-700"
        title={t('place.reviewPlaceLink.aria', { name })}
        onClick={(event) => event.stopPropagation()}
      >
        <span aria-hidden="true" className="mr-0.5">
          📍
        </span>
        <span className="truncate align-middle">{name}</span>
        <span className="font-medium text-stone-500"> · {suffix}</span>
      </Link>
      <PlaceDirectionsLink
        target={directionsTarget}
        variant="compact"
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  );
}