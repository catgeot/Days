import { resolveCityAttractionHub, listCityAttractionHubs } from '../../../pages/Home/lib/cityAttractionHubs.js';
import { lookupCuratedScenicSpot } from '../../../pages/Home/lib/koreaLocalScenicLists.js';
import { formatScenicSpotPlaceLabel } from '../../../pages/Home/lib/scenicSpotPlaceLabel.js';
import { citiesData } from '../../../pages/Home/data/citiesData.js';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve.js';
import { latinFromVisitedSlug } from '../../../pages/Home/lib/visitedPlaceSearch.js';
import { sanitizeTourContentIdEnglishFallback } from '../../../pages/Home/lib/formatUrlName.js';
import { TRAVEL_SPOT_TOOLKIT_SYNONYMS } from '../../../../scripts/data/travel-spot-place-id-aliases.mjs';
import { resolveTourPlaceQuery } from '../../../shared/serviceRegion/tourHomonymGuard.js';

const HANGUL_REGEX = /[\u3131-\u318e\uac00-\ud7a3]/i;

/** 시·군·구 등 행정 접미사 — 「구시로」vs「구시로시」중복 판별용 */
const ADMIN_SUFFIX_RE =
  /(특별자치시|특별자치도|광역시|특별시|자치시|자치도|광역도|시|군|구|도|현|부|주)$/i;

const normalizeText = (value) => (typeof value === 'string' ? value.trim() : '');

const hasHangul = (value) => HANGUL_REGEX.test(normalizeText(value));

const hasLatin = (value) => /[a-z]/i.test(normalizeText(value));

function corePlaceName(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(ADMIN_SUFFIX_RE, '')
    .replace(/[\s\-_.']/g, '');
}

/** 같은 지명의 표기 변형(구시로/구시로시, Tokyo/Tokyo City)이면 true */
function isRedundantSecondary(primary, secondary) {
  const a = corePlaceName(primary);
  const b = corePlaceName(secondary);
  if (!a || !b) return true;
  if (a === b) return true;
  if (a.length >= 2 && b.length >= 2 && (a.includes(b) || b.includes(a))) return true;
  return false;
}

function normalizePlaceToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function englishFromToolkitSynonymRegistry(location) {
  const tokens = new Set(
    [location?.slug, location?.place_id, location?.name, location?.name_ko, location?.name_en]
      .map(normalizePlaceToken)
      .filter((t) => t.length >= 2),
  );
  if (!tokens.size) return '';
  for (const [canonicalSlug, aliases] of Object.entries(TRAVEL_SPOT_TOOLKIT_SYNONYMS)) {
    const english = latinFromVisitedSlug({ slug: canonicalSlug, place_id: canonicalSlug });
    if (!english) continue;
    if (tokens.has(normalizePlaceToken(canonicalSlug))) return english;
    for (const alias of aliases) {
      if (tokens.has(normalizePlaceToken(alias))) return english;
    }
  }
  return '';
}

function homonymEnglishLabel(location) {
  const plan = resolveTourPlaceQuery(location);
  if (plan?.replaceDisplay && plan.displayEn) return plan.displayEn;
  return '';
}

/** 검색·카드 — name_en 없을 때 slug/place_id 라틴 슬러그에서 영문 표기 */
export function resolveEnglishPlaceLabel(location) {
  const replaced = homonymEnglishLabel(location);
  if (replaced) return replaced;
  const direct = sanitizeTourContentIdEnglishFallback(
    location?.name_en || location?.curation_data?.locationEn,
  );
  if (direct && hasLatin(direct) && !hasHangul(direct)) return direct;
  const fromSlug = sanitizeTourContentIdEnglishFallback(
    latinFromVisitedSlug({
      slug: location?.slug || location?.place_id,
      place_id: location?.place_id,
    }),
  );
  if (fromSlug) return fromSlug;
  return englishFromToolkitSynonymRegistry(location);
}

/**
 * 카드 헤더용 주·부 지명.
 * 보조줄은 다른 문자권(한글↔영문)일 때만 — 한글끼리 행정명 중복은 숨김.
 */
function primaryAfterHomonym(location, primaryName) {
  const plan = resolveTourPlaceQuery(location);
  if (!plan?.replaceDisplay || !plan.displayEn) return primaryName;
  const badEn = normalizeText(location?.name_en || location?.curation_data?.locationEn);
  if (!badEn || primaryName.toLowerCase() !== badEn.toLowerCase()) return primaryName;
  if (primaryName.toLowerCase() === plan.displayEn.toLowerCase()) return primaryName;
  const koreanName = normalizeText(location?.name_ko);
  if (hasHangul(koreanName) && koreanName.toLowerCase() !== badEn.toLowerCase()) return koreanName;
  return plan.displayEn;
}

export const getPlaceTitleLines = (location) => {
  const primaryName = primaryAfterHomonym(location, normalizeText(location?.name));
  const englishName = resolveEnglishPlaceLabel(location);
  const koreanName = normalizeText(location?.name_ko || location?.curation_data?.location);

  if (!primaryName) {
    return { primaryName: '', secondaryName: '' };
  }

  const pickSecondary = (candidate) => {
    if (!candidate || candidate.toLowerCase() === primaryName.toLowerCase()) return '';
    if (isRedundantSecondary(primaryName, candidate)) return '';
    return candidate;
  };

  if (hasHangul(primaryName)) {
    // 본명이 한글이면 보조는 라틴/영문만 (「구시로시」같은 한글 변형 제외)
    if (englishName && hasLatin(englishName) && !hasHangul(englishName)) {
      return { primaryName, secondaryName: pickSecondary(englishName) };
    }
    return { primaryName, secondaryName: '' };
  }

  if (koreanName && hasHangul(koreanName)) {
    const secondary = pickSecondary(koreanName);
    if (secondary) return { primaryName, secondaryName: secondary };
  }

  if (englishName) {
    const secondary = pickSecondary(englishName);
    if (secondary) return { primaryName, secondaryName: secondary };
  }

  return { primaryName, secondaryName: '' };
};

/** locale별 표시명 — en일 때 name_en·country_en 우선 */
export function getLocalizedPlaceName(location, locale = 'ko') {
  const replaced = homonymEnglishLabel(location);
  if (locale === 'en' && replaced) return replaced;
  if (locale === 'en') {
    const english = sanitizeTourContentIdEnglishFallback(
      location?.name_en || location?.curation_data?.locationEn,
    );
    if (english) return english;
  }
  return normalizeText(location?.name) || '';
}

const KO_KOREA_RE = /^(한국|대한민국|korea|south\s*korea|republic of korea|kr)$/i;

function isKoreaCountryLabel(value) {
  return KO_KOREA_RE.test(normalizeText(value));
}

/** 검색 제안·리스트의 상위 지역(parentCity) — ko UI에서 Pyeongchang → 평창 */
export function getLocalizedParentCityLabel(parentCity, locale = 'ko') {
  const raw = normalizeText(parentCity);
  if (!raw) return '';
  if (locale === 'en') {
    if (hasLatin(raw) && !hasHangul(raw)) return raw;
    const hub = resolveCityAttractionHub(raw);
    if (hub?.name_en) return hub.name_en;
    const city = (citiesData || []).find(
      (c) => c.name === raw || String(c.name_en || '').toLowerCase() === raw.toLowerCase(),
    );
    return city?.name_en || raw;
  }
  if (hasHangul(raw)) return raw;
  let hub = resolveCityAttractionHub(raw);
  if (!hub?.name) {
    const key = raw.toLowerCase().replace(/\s+/g, '');
    hub =
      listCityAttractionHubs().find(
        (h) =>
          String(h.name_en || '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, '') === key,
      ) || null;
  }
  if (hub?.name) return hub.name;
  const city = (citiesData || []).find(
    (c) =>
      String(c.name_en || '').toLowerCase() === raw.toLowerCase() ||
      String(c.slug || '').toLowerCase() === raw.toLowerCase(),
  );
  if (city?.name) return city.name;
  return raw;
}

export function getLocalizedCountryName(location, locale = 'ko') {
  const korean = normalizeText(location?.country);
  const english = normalizeText(location?.country_en);
  if (locale === 'en') {
    if (english) return english;
    return korean;
  }
  if (isKoreaCountryLabel(korean) || isKoreaCountryLabel(english)) return '대한민국';
  return korean || '';
}

function exploreLocationParts(item, locale) {
  const name = getLocalizedPlaceName(item, locale) || String(item?.name || '').trim();
  const hubId = String(item?.hubId || '').trim();
  const hub = hubId ? resolveCityAttractionHub(hubId) : null;
  let parentCity = String(item?.parentCity || '').trim();
  if (hub?.name) {
    const parentHub = resolveCityAttractionHub(parentCity);
    if (!parentCity || (parentHub && parentHub.hubId !== hub.hubId)) {
      parentCity = hub.name;
    }
  }
  const parent = getLocalizedParentCityLabel(parentCity, locale);
  const country = getLocalizedCountryName(item, locale) || String(item?.country || '').trim();
  const parts = [];
  if (parent && parent !== name && !name.includes(parent)) {
    parts.push(parent);
  }
  if (country && country !== name && country !== parent && !isPlaceholderCountry(country)) {
    parts.push(country);
  }
  return parts.join(' · ');
}

/**
 * Explore 검색 제안 위치 줄 — hubId·GATEO 명승 권역 우선, 잘못된 parentCity(예: 서울) 보정.
 */
export function buildExploreSearchLocationLine(item, locale = 'ko') {
  if (!item) return '';
  const hubId = String(item?.hubId || '').trim();
  const name = String(item?.name || '').trim();
  if (hubId && name && (item.kind === 'attraction' || item.uiPlace)) {
    const hub = resolveCityAttractionHub(hubId);
    const curated = lookupCuratedScenicSpot(hubId, name);
    const scenicLine = formatScenicSpotPlaceLabel(
      {
        hubId,
        region: curated?.region,
        hubName: hub?.name,
        addr1: curated?.addr1,
      },
      locale,
    );
    if (scenicLine) return scenicLine;
  }
  return exploreLocationParts(item, locale);
}

export function formatPlaceHeaderSecondaryLabel(secondaryName) {
  const s = normalizeText(secondaryName);
  if (!s) return '';
  if (s.includes('(') && s.includes(')')) return s;
  return `(${s})`;
}

export function getPlaceTitleLinesForLocale(location, locale = 'ko') {
  if (locale === 'en') {
    const englishName = resolveEnglishPlaceLabel(location);
    const koreanName = normalizeText(
      location?.name_ko || location?.curation_data?.location || location?.name,
    );
    const primaryName = englishName || normalizeText(location?.name) || '';
    if (!primaryName) return { primaryName: '', secondaryName: '' };
    if (
      koreanName &&
      hasHangul(koreanName) &&
      !isRedundantSecondary(primaryName, koreanName)
    ) {
      return { primaryName, secondaryName: koreanName };
    }
    return { primaryName, secondaryName: '' };
  }
  return getPlaceTitleLines(location);
}
