import { isSyntheticOrEmptyPlaceDesc } from './placeDescText.js';
import { peekCachedPlaceChatIntroEn } from './placeChatIntroDisplay.js';
import { isPlaceIntroLocked } from './placeIntroProtection.js';
import { isGateoPlaceIntroOverSsotEnabled } from '../../../shared/gateoFeatureFlags.js';
import { PLACE_SEO_EN_OVERRIDES } from '../../../data/placeSeoEnOverrides.js';
import { PLACE_SEO_KO_TAB_OVERRIDES } from '../../../data/placeSeoKoTabOverrides.js';
import { hubAttractionOverview } from '../../../data/hubAttractionOverviews.js';
import {
  getPlaceSearchQuerySuffixes,
  getPlaceSearchTabDescLead,
  getPlaceSearchTabTitle,
} from '../../../data/placeSearchIntent.js';
import { getLocalizedCountryName, getLocalizedPlaceName } from '../../../components/PlaceCard/common/locationDisplay.js';
import {
  getPlaceFlightRouteSeoDescSnippet,
  getPlaceFlightRouteSeoKeywords,
} from './placeFlightRouteSeo.js';
import { ensurePlaceNameInDescription } from '../../../shared/seo/ensureSearchPlaceName.js';

const HANGUL_REGEX = /[\u3131-\u318e\uac00-\ud7a3]/;

function catalogDescEn(slug) {
  return String(hubAttractionOverview(slug)?.desc_en || '').trim();
}

const CATEGORY_LABEL_EN = {
  paradise: 'beach and island getaway',
  culture: 'cultural heritage destination',
  urban: 'city travel guide',
  nature: 'nature and wildlife destination',
  adventure: 'adventure travel destination',
};

const CATEGORY_KEYWORDS_EN = {
  paradise: ['beach', 'island', 'resort', 'vacation'],
  culture: ['heritage', 'landmark', 'temple', 'history'],
  nature: ['wildlife', 'nature', 'national park', 'scenery'],
  urban: ['city guide', 'city break', 'sightseeing'],
  adventure: ['adventure', 'outdoors', 'hiking'],
};

function hasHangul(value) {
  return HANGUL_REGEX.test(String(value || ''));
}

function getCategory(location) {
  return location?.primaryCategory || location?.category || location?.categories?.[0] || '';
}

function buildSyntheticPlaceDescEn(location) {
  const name =
    getLocalizedPlaceName(location, 'en') ||
    location?.name_en ||
    location?.name ||
    'this destination';
  const country = getLocalizedCountryName(location, 'en');
  const category = getCategory(location);
  const categoryLabel = CATEGORY_LABEL_EN[category] || 'travel destination';
  const article = /^[aeiou]/i.test(categoryLabel) ? 'an' : 'a';
  return `Discover ${name}${country ? `, ${country}` : ''} — ${article} ${categoryLabel} with photos, videos, and trip planning on GATEO.`;
}

/**
 * External search — tab-aware page title (before "| GATEO").
 * Matches queries like 「푸켓 여행」「푸켓 갤러리」「Phuket travel photos」.
 */
function getPlaceKoTabSeoOverride(slug, tabKey) {
  const key = String(slug || '').trim();
  if (!key) return null;
  return PLACE_SEO_KO_TAB_OVERRIDES[key]?.[tabKey] || null;
}

function applyKoTabDescriptionPrefix(description, prefix) {
  const body = String(description || '').trim();
  const lead = String(prefix || '').trim();
  if (!body || !lead) return body;
  if (body.startsWith(lead)) return body;
  return `${lead} ${body}`;
}

export function getPlaceTabSeoTitle(location, locale, tabKey) {
  const slug = String(location?.slug || '').trim();
  if (locale === 'ko') {
    const overrideTitle = getPlaceKoTabSeoOverride(slug, tabKey)?.title;
    if (overrideTitle) return overrideTitle.trim();
  }
  const koName = getLocalizedPlaceName(location, 'ko') || location?.name || '';
  const enName = getLocalizedPlaceName(location, 'en') || location?.name_en || koName;
  const localizedLocation = { ...location, name: koName, name_en: enName };
  return getPlaceSearchTabTitle(localizedLocation, locale, tabKey);
}

/**
 * Locale-aware place blurb for summary cards and rich snippets.
 */
export function getLocalizedPlaceDesc(location, locale = 'ko') {
  const slug = String(location?.slug || '').trim();
  const koDesc = String(location?.desc || location?.description || '').trim();

  if (locale !== 'en') {
    return koDesc;
  }

  if (isGateoPlaceIntroOverSsotEnabled() && !isPlaceIntroLocked(location)) {
    const mooniEn = peekCachedPlaceChatIntroEn(location);
    if (mooniEn) return mooniEn;
  }

  const override = slug ? PLACE_SEO_EN_OVERRIDES[slug] : null;
  if (override?.desc_en) {
    return override.desc_en.trim();
  }

  const catalogEn = catalogDescEn(slug);
  if (catalogEn) return catalogEn;

  if (koDesc && !hasHangul(koDesc)) {
    return koDesc;
  }

  return '';
}

/**
 * Place card gallery overview — synthetic hub desc는 비움 · EN은 desc_en 없을 때 KO 본문 허용(한글 안내 배지).
 */
export function getPlaceOverviewDescForDisplay(location, locale = 'ko') {
  const slug = String(location?.slug || '').trim();
  const koDesc = String(location?.desc || location?.description || '').trim();

  if (koDesc && isSyntheticOrEmptyPlaceDesc({ ...location, desc: koDesc })) {
    return '';
  }

  if (locale !== 'en') {
    return koDesc;
  }

  if (isGateoPlaceIntroOverSsotEnabled() && !isPlaceIntroLocked(location)) {
    const mooniEn = peekCachedPlaceChatIntroEn(location);
    if (mooniEn) return mooniEn;
  }

  const override = slug ? PLACE_SEO_EN_OVERRIDES[slug] : null;
  if (override?.desc_en) {
    return override.desc_en.trim();
  }

  const catalogEn = catalogDescEn(slug);
  if (catalogEn) return catalogEn;

  if (koDesc && !hasHangul(koDesc)) {
    return koDesc;
  }

  if (koDesc && hasHangul(koDesc)) {
    return koDesc;
  }

  return '';
}

export function isPlaceDescKoreanOnly(location) {
  const slug = String(location?.slug || '').trim();
  const koDesc = String(location?.desc || location?.description || '').trim();
  if (!koDesc || !hasHangul(koDesc)) return false;
  const override = slug ? PLACE_SEO_EN_OVERRIDES[slug] : null;
  if (override?.desc_en) return false;
  return !catalogDescEn(slug);
}

/** EN UI — 개요 본문이 한글만일 때( Tour · intro ) */
export function overviewTextIsKoreanOnly(text) {
  const s = String(text || '').trim();
  return Boolean(s) && hasHangul(s);
}

export function getLocalizedPlaceKeywords(location, locale = 'ko') {
  const slug = String(location?.slug || '').trim();
  const koKeywords = Array.isArray(location?.keywords) ? location.keywords.filter(Boolean) : [];

  if (locale !== 'en') {
    return koKeywords;
  }

  const override = slug ? PLACE_SEO_EN_OVERRIDES[slug] : null;
  if (override?.keywords_en?.length) {
    return override.keywords_en;
  }

  const name = getLocalizedPlaceName(location, 'en') || location?.name_en || '';
  const country = getLocalizedCountryName(location, 'en') || '';
  const category = getCategory(location);
  const categoryKeywords = CATEGORY_KEYWORDS_EN[category] || ['travel'];

  return [name, country, `${name} travel`, ...categoryKeywords, 'GATEO'].filter(Boolean);
}

/**
 * Tab-aware meta description — photo/video queries get search-friendly lead-ins.
 */
export function getPlaceTabSeoDescription(location, locale, tabKey, t) {
  const slug = String(location?.slug || '').trim();
  const koDescPrefix =
    locale === 'ko' ? getPlaceKoTabSeoOverride(slug, tabKey)?.descriptionPrefix : '';
  const name = getLocalizedPlaceName(location, locale) || t('place.fallback.destination');
  const finishDesc = (desc) =>
    applyKoTabDescriptionPrefix(ensurePlaceNameInDescription(desc, name), koDescPrefix);
  let richDesc = getLocalizedPlaceDesc(location, locale);
  const metaSyntheticEn =
    locale === 'en' && !richDesc ? buildSyntheticPlaceDescEn(location) : '';
  if (metaSyntheticEn) richDesc = metaSyntheticEn;
  const hasRichDesc =
    Boolean(richDesc) &&
    (Boolean(metaSyntheticEn) ||
      !isSyntheticOrEmptyPlaceDesc({ ...location, desc: richDesc }));

  if (hasRichDesc) {
    const koName = getLocalizedPlaceName(location, 'ko') || location?.name || '';
    const enName = getLocalizedPlaceName(location, 'en') || location?.name_en || koName;
    const lead = getPlaceSearchTabDescLead(
      { ...location, name: koName, name_en: enName },
      locale,
      tabKey,
    );
    if (lead) {
      let desc = `${lead} ${richDesc}`;
      if (tabKey === 'planner') {
        const routeSnippet = getPlaceFlightRouteSeoDescSnippet(location, locale);
        if (routeSnippet) desc = `${routeSnippet} ${desc}`;
      }
      return finishDesc(desc);
    }
    if (tabKey === 'planner') {
      const routeSnippet = getPlaceFlightRouteSeoDescSnippet(location, locale);
      if (routeSnippet) return finishDesc(`${routeSnippet} ${richDesc}`);
    }
    return finishDesc(richDesc);
  }

  if (tabKey === 'planner') {
    const routeSnippet = getPlaceFlightRouteSeoDescSnippet(location, locale);
    if (routeSnippet) {
      const fallback = t(`place.tab.${tabKey}.desc`, { name });
      return finishDesc(`${routeSnippet} ${fallback}`);
    }
  }

  const fallback = t(`place.tab.${tabKey}.desc`, { name });
  return finishDesc(fallback);
}

export function getPlaceTabSeoKeywords(location, locale, tabKey) {
  const koName = getLocalizedPlaceName(location, 'ko') || location?.name || '';
  const enName = getLocalizedPlaceName(location, 'en') || location?.name_en || '';
  const base = getLocalizedPlaceKeywords(location, locale);
  const intents = getPlaceSearchQuerySuffixes(tabKey, locale);
  const displayName = locale === 'en' ? enName : koName;

  const compound =
    locale === 'en'
      ? intents.map((w) => `${displayName} ${w}`).concat(intents)
      : intents.map((w) => `${displayName} ${w}`).concat(intents);

  const flightRouteKw =
    tabKey === 'planner'
      ? getPlaceFlightRouteSeoKeywords(location, locale, displayName)
      : [];

  return [...new Set([...base, ...compound, ...flightRouteKw, displayName, enName].filter(Boolean))];
}

export function getPlaceSeoKeywords(location, locale, tabKey = 'gallery') {
  return getPlaceTabSeoKeywords(location, locale, tabKey).join(', ');
}
