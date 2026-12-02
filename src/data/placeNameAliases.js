import { normalizeDestinationKey } from '../pages/Home/lib/mooniPlaceChatLabel.js';

/** Country-scoped alternate place name → canonical (TRAVEL_SPOTS / saved row label). */
const PLACE_NAME_ALIASES_KO = Object.freeze({
  일본: Object.freeze({
    쓰시마: '대마도',
  }),
});

const PLACE_NAME_ALIASES_EN = Object.freeze({
  Japan: Object.freeze({
    Tsushima: 'Tsushima (Daemado)',
  }),
});

function aliasMapForLocale(locale) {
  return locale === 'en' ? PLACE_NAME_ALIASES_EN : PLACE_NAME_ALIASES_KO;
}

/**
 * @param {string} placeName localized place label
 * @param {string} country localized country label (ko: 일본, en: Japan)
 * @param {'ko'|'en'} [locale]
 * @returns {{ canonical: string, original: string, aliased: boolean }}
 */
export function resolveCanonicalPlaceName(placeName, country, locale = 'ko') {
  const original = normalizeDestinationKey(placeName);
  const countryKey = normalizeDestinationKey(country);
  if (!original || !countryKey) {
    return { canonical: original, original, aliased: false };
  }
  const map = aliasMapForLocale(locale);
  const canonical = map[countryKey]?.[original] ?? original;
  return {
    canonical: normalizeDestinationKey(canonical),
    original,
    aliased: canonical !== original,
  };
}