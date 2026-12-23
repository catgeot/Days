/**
 * 지구본 지명 라벨 클릭 → uiPlace slug/name_en (순수 · 스모크용).
 * 네트워크·React 없음.
 */
import {
  formatUrlName,
  isUrlSafeEnglishLabel,
} from './formatUrlName.js';
import { placeNamesConflict } from './freeSearchPlaceVideo.js';
import { canonTravelCountryKey } from './travelRegionCountry.js';
import { resolveTourPlaceQuery } from '../../../shared/serviceRegion/tourHomonymGuard.js';
import { resolveCanonicalPlace } from './resolveCanonicalPlace.js';
import { matchNearbyCatalogPlace } from './nearbyCatalogPlace.js';

/**
 * @param {{
 *   clickedLabel: string,
 *   clickedLabelEn?: string,
 *   address?: {
 *     name_en?: string,
 *     name_ko?: string,
 *     country?: string,
 *     country_en?: string,
 *   } | null,
 *   lat: number,
 *   lng: number,
 * }} input
 * @returns {{
 *   slug: string,
 *   name: string,
 *   name_en: string,
 *   name_ko: string,
 *   country: string,
 *   country_en: string,
 *   display_name: string,
 *   labelMatchesCountry: boolean,
 * }}
 */
export function resolveGlobeLabelPinFields({
  clickedLabel,
  clickedLabelEn: clickedLabelEnRaw = '',
  address = null,
  lat,
  lng,
}) {
  const label = String(clickedLabel || '').trim();
  const clickedLabelEn = isUrlSafeEnglishLabel(clickedLabelEnRaw)
    ? String(clickedLabelEnRaw).trim()
    : '';
  const countryEn = String(address?.country_en || '').trim();
  const countryKo = String(address?.country || '').trim();

  const nearby = matchNearbyCatalogPlace({
    lat,
    lng,
    label,
    labelEn: clickedLabelEn,
    nameKo: address?.name_ko,
    nameEn: address?.name_en,
  });
  if (nearby?.pin?.slug) {
    const pin = nearby.pin;
    return {
      slug: pin.slug,
      name: pin.name,
      name_en: pin.name_en,
      name_ko: pin.name_ko || pin.name,
      country: pin.country || countryKo || 'Explore',
      country_en: pin.country_en || countryEn || 'Explore',
      display_name: pin.name,
      labelMatchesCountry: false,
    };
  }

  const labelCountryKey = canonTravelCountryKey(label) || canonTravelCountryKey(clickedLabelEn);
  const geoCountryKey = canonTravelCountryKey(countryKo) || canonTravelCountryKey(countryEn);
  const labelMatchesCountry =
    Boolean(labelCountryKey) &&
    Boolean(geoCountryKey) &&
    (labelCountryKey === geoCountryKey ||
      (countryKo && label === countryKo) ||
      (countryEn && label.toLowerCase() === countryEn.toLowerCase()) ||
      (clickedLabelEn && countryEn && clickedLabelEn.toLowerCase() === countryEn.toLowerCase()));

  const reverseEn = isUrlSafeEnglishLabel(address?.name_en)
    ? String(address.name_en).trim()
    : '';
  let tappedEn = clickedLabelEn;
  // labelEn that is only the reverse-geocoded municipality is not the label.
  if (
    tappedEn &&
    reverseEn &&
    !placeNamesConflict(tappedEn, reverseEn) &&
    label &&
    placeNamesConflict(label, tappedEn)
  ) {
    tappedEn = '';
  }
  const visibleLatin = isUrlSafeEnglishLabel(label) ? label : '';
  if (visibleLatin && tappedEn && placeNamesConflict(visibleLatin, tappedEn)) {
    tappedEn = visibleLatin;
  } else if (!tappedEn && visibleLatin) {
    tappedEn = visibleLatin;
  }
  const countryEnglish = labelMatchesCountry && isUrlSafeEnglishLabel(countryEn)
    ? countryEn
    : '';
  const slugBase = tappedEn || countryEnglish || reverseEn || '';
  const slug = formatUrlName(slugBase) || `label-${lat}-${lng}`;
  const displayName = labelMatchesCountry ? countryKo || label : label;

  const reverseKo = String(address?.name_ko || '').trim();
  const hangulLabel = /[\uAC00-\uD7A3]/.test(label) ? label : '';
  const drafted = {
    slug,
    name: hangulLabel || reverseKo || displayName,
    name_en: slugBase,
    name_ko: hangulLabel || reverseKo || displayName,
    country: countryKo || 'Explore',
    country_en: countryEn || 'Explore',
    display_name: hangulLabel || reverseKo || displayName,
    labelMatchesCountry,
    lat,
    lng,
  };
  const planned = resolveTourPlaceQuery(drafted);
  if (planned?.replaceDisplay && planned.displayEn) {
    const nameIsVillageLabel =
      !drafted.name_en ||
      drafted.name.toLowerCase() === String(drafted.name_en).toLowerCase();
    drafted.name_en = planned.displayEn;
    if (nameIsVillageLabel && !/[\uAC00-\uD7A3]/.test(drafted.name)) {
      drafted.name = planned.displayEn;
      drafted.name_ko = planned.displayEn;
      drafted.display_name = planned.displayEn;
    }
    drafted.slug = formatUrlName(planned.displayEn) || drafted.slug;
  }
  const canon = resolveCanonicalPlace(drafted);
  if (canon?.slug) {
    drafted.slug = canon.slug;
    if (canon.name_en) drafted.name_en = canon.name_en;
    if (canon.name) drafted.name = canon.name;
    if (canon.name_ko) drafted.name_ko = canon.name_ko;
    drafted.display_name = drafted.name;
  } else if (drafted.name_en) {
    drafted.slug = formatUrlName(drafted.name_en) || drafted.slug;
  }
  delete drafted.lat;
  delete drafted.lng;
  return drafted;
}
