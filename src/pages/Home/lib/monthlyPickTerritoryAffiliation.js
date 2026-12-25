import {
  getLocalizedCountryName,
} from '../../../components/PlaceCard/common/locationDisplay.js';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve.js';
import { monthlyPickDisplayName } from './exploreMonthlyPicks.js';

/** Monthly-card country slot only. Catalog `country` values stay unchanged. */
export const MONTHLY_PICK_TERRITORY_AFFILIATION = {
  guam: { ko: '미국령', en: 'U.S. territory' },
  saipan: { ko: '미국령', en: 'U.S. territory' },
  'midway-atoll': { ko: '미국령', en: 'U.S. territory' },
  tahiti: { ko: '프랑스령', en: 'French territory' },
  'bora-bora': { ko: '프랑스령', en: 'French territory' },
  'new-caledonia': { ko: '프랑스령', en: 'French territory' },
  'la-reunion': { ko: '프랑스령', en: 'French territory' },
  'kerguelen-islands': { ko: '프랑스령', en: 'French territory' },
  rarotonga: { ko: '뉴질랜드 자치령', en: 'New Zealand associated' },
  aitutaki: { ko: '뉴질랜드 자치령', en: 'New Zealand associated' },
  bermuda: { ko: '영국령', en: 'British territory' },
  'falkland-islands': { ko: '영국령', en: 'British territory' },
  'pitcairn-islands': { ko: '영국령', en: 'British territory' },
  'st-helena': { ko: '영국령', en: 'British territory' },
  'diego-garcia': { ko: '영국령', en: 'British territory' },
  greenland: { ko: '덴마크령', en: 'Danish territory' },
  'faroe-islands': { ko: '덴마크령', en: 'Danish territory' },
  'cocos-islands': { ko: '호주령', en: 'Australian territory' },
};

function affiliationLang(language) {
  return String(language || '')
    .trim()
    .toLowerCase()
    .startsWith('en')
    ? 'en'
    : 'ko';
}

export function monthlyPickTerritoryAffiliation(slug, language = 'ko') {
  const key = String(slug || '')
    .trim()
    .toLowerCase();
  const row = MONTHLY_PICK_TERRITORY_AFFILIATION[key];
  if (!row) return '';
  return row[affiliationLang(language)] || row.ko || '';
}

/**
 * Monthly card country slot. Territories show affiliation; a place whose
 * display name is the country (Singapore) shows the name once.
 */
export function monthlyPickCountryLabel(spot, slug = '', language = 'ko') {
  const affiliation = monthlyPickTerritoryAffiliation(slug || spot?.slug, language);
  if (affiliation) return affiliation;

  const lang = affiliationLang(language);
  const rawCountry =
    getLocalizedCountryName(spot, lang) || String(spot?.country || '').trim();
  const countryLabel = isPlaceholderCountry(rawCountry) ? '' : rawCountry;
  if (!countryLabel) return '';

  const displayName =
    monthlyPickDisplayName(spot, slug, language) || String(spot?.name || '').trim();
  if (displayName && displayName === countryLabel) return '';
  return countryLabel;
}
