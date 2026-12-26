import { resolveCityAttractionHub } from './cityAttractionHubs.js';
import { extractTourAttractionSigungu } from './koreaTourAttractionLocality.js';
import { SIDO_ADDR_HINTS, detectSidoFromAddr } from '../../Korea/koreaAreaFilter.js';
import {
  localizedSidoShort,
  localizedSubregionLabel,
} from '../../../i18n/koreaRegionLabels.js';
import {
  getLocalizedCountryName,
  getLocalizedPlaceName,
} from '../../../components/PlaceCard/common/locationDisplay.js';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve.js';

/** 시도 약칭 — hub alias·주소에 실제로 있는 값만 쓴다. */
const SIDO_SHORT = new Set([
  '서울',
  '부산',
  '대구',
  '인천',
  '광주',
  '대전',
  '울산',
  '세종',
  '경기',
  '강원',
  '충북',
  '충남',
  '전북',
  '전남',
  '경북',
  '경남',
  '제주',
]);

const SIGUNGU_TAIL_RE = /(?:시|군|구)$/u;

function clean(value) {
  return String(value || '').trim();
}

function shortSidoFromCode(code) {
  const hints = SIDO_ADDR_HINTS[String(code || '')] || [];
  for (const hint of hints) {
    if (SIDO_SHORT.has(hint)) return hint;
  }
  return '';
}

/**
 * hub alias 중 「부산 사하구」처럼 시도+시군구가 데이터에 있을 때만.
 * @param {object | null | undefined} hub
 * @returns {string}
 */
function localityFromHubAliases(hub) {
  if (!hub) return '';
  const aliases = (hub.aliases || []).map(clean).filter(Boolean);
  const name = clean(hub.name);
  const official =
    aliases.find((alias) => alias === `${name}구` || alias === `${name}시` || alias === `${name}군`) ||
    aliases.find((alias) => !alias.includes(' ') && SIGUNGU_TAIL_RE.test(alias) && alias.startsWith(name)) ||
    '';
  const withSido = aliases.filter((alias) => {
    const parts = alias.split(/\s+/);
    return parts.length === 2 && SIDO_SHORT.has(parts[0]) && SIGUNGU_TAIL_RE.test(parts[1]);
  });
  if (official) {
    const matched = withSido.find((alias) => alias.endsWith(official));
    if (matched) return matched;
  }
  if (withSido.length === 1) return withSido[0];
  return official;
}

function localityFromAddress(addr1, addr2) {
  const sigungu = extractTourAttractionSigungu(addr1, addr2);
  if (!sigungu || !SIGUNGU_TAIL_RE.test(sigungu)) return '';
  const sido = shortSidoFromCode(detectSidoFromAddr(addr1));
  if (sido && sido !== sigungu) return `${sido} ${sigungu}`;
  return sigungu;
}

function localizeLocality(label, locale) {
  const ko = clean(label);
  if (!ko) return '';
  if (!String(locale || '').startsWith('en')) return ko;
  const parts = ko.split(/\s+/);
  if (parts.length === 2) {
    const sido = localizedSidoShort(locale, parts[0]);
    const city = localizedSubregionLabel(locale, parts[1]);
    return [sido, city].filter(Boolean).join(' ');
  }
  return localizedSubregionLabel(locale, ko);
}

/**
 * 장소 헤더 지역 줄. 주소·허브 alias에 있는 값만. 없으면 빈 문자열.
 * @param {object | null | undefined} location
 * @param {string} [locale]
 * @returns {string}
 */
export function resolvePlaceHeaderLocality(location, locale = 'ko') {
  if (!location) return '';
  const fromAddr = localityFromAddress(location.addr1, location.addr2);
  const hub = location.hubId ? resolveCityAttractionHub(location.hubId) : null;
  const fromHub = fromAddr ? '' : localityFromHubAliases(hub);
  const ko = fromAddr || fromHub;
  if (!ko) return '';
  const placeName = clean(location.name || location.name_ko);
  if (placeName && placeName === ko) return '';
  return localizeLocality(ko, locale);
}

function isKoreaHeaderCountry(location, countryLabel) {
  const country = clean(location?.country);
  const countryEn = clean(location?.country_en);
  if (country === '대한민국' || country === '한국') return true;
  if (/^(south\s*korea|korea|republic of korea)$/i.test(countryEn)) return true;
  return countryLabel === '대한민국' || /^south korea$/i.test(countryLabel);
}

function normalizeHeaderName(value) {
  return clean(value).toLowerCase().replace(/[\s._-]+/g, '');
}

/** 괌·사이판만. 월별 카드 속령 맵은 헤더에 쓰지 않는다. */
function guamSaipanAffiliation(location, locale) {
  const slug = clean(location?.canonical_slug || location?.slug).toLowerCase();
  if (slug !== 'guam' && slug !== 'saipan') return '';
  return String(locale || '').startsWith('en') ? 'U.S. territory' : '미국령';
}

const KEEP_SAME_NAME_EYEBROW = new Set(
  [
    '하와이',
    'hawaii',
    '미드웨이 환초',
    'midway atoll',
    '버뮤다',
    'bermuda',
    '그린란드',
    'greenland',
    '뉴칼레도니아',
    'new caledonia',
    '핏케언 제도',
    'pitcairn islands',
    '영국령 세인트 헬레나',
    '프랑스령 레위니옹',
    '프랑스 남부 연방 영토',
    '마카오',
    'macau',
    '남극',
    'antarctica',
    '사하라',
    'sahara',
    '바다',
    '스코틀랜드',
    'scotland',
    '영국령 어센션 섬',
    '영국령 트리스탄 다 쿠냐',
  ].map(normalizeHeaderName),
);

function sameNormalizedKoEnName(location) {
  const koName = normalizeHeaderName(getLocalizedPlaceName(location, 'ko') || location?.name);
  const koCountry = normalizeHeaderName(getLocalizedCountryName(location, 'ko') || location?.country);
  const enName = normalizeHeaderName(getLocalizedPlaceName(location, 'en') || location?.name_en);
  const enCountry = normalizeHeaderName(
    getLocalizedCountryName(location, 'en') || location?.country_en,
  );
  if (!koName || !koCountry || !enName || !enCountry) return false;
  return koName === koCountry && enName === enCountry;
}

function keepSameNameEyebrow(location, countryLabel) {
  const keys = [
    countryLabel,
    location?.country,
    location?.country_en,
    getLocalizedCountryName(location, 'ko'),
    getLocalizedCountryName(location, 'en'),
  ];
  return keys.some((value) => KEEP_SAME_NAME_EYEBROW.has(normalizeHeaderName(value)));
}

/**
 * 헤더 표시 전용. 숙소·투어·갤러리·소개 키는 resolvePlaceHeaderLocality를 쓰지 않는다.
 * @param {object | null | undefined} location
 * @param {string} [locale]
 * @returns {string}
 */
export function resolvePlaceHeaderEyebrow(location, locale = 'ko') {
  if (!location) return '';
  const affiliation = guamSaipanAffiliation(location, locale);
  if (affiliation) return affiliation;
  const locality = resolvePlaceHeaderLocality(location, locale);
  const rawCountry = getLocalizedCountryName(location, locale);
  const countryLabel = isPlaceholderCountry(rawCountry) ? '' : rawCountry;
  if (isKoreaHeaderCountry(location, countryLabel)) {
    if (locality && countryLabel) return `${countryLabel} · ${locality}`;
    return locality || countryLabel;
  }
  const fromAddr = localityFromAddress(location.addr1, location.addr2);
  if (fromAddr) {
    const placeName = clean(location.name || location.name_ko);
    if (!(placeName && placeName === fromAddr)) return localizeLocality(fromAddr, locale);
  }
  if (
    countryLabel &&
    sameNormalizedKoEnName(location) &&
    !keepSameNameEyebrow(location, countryLabel)
  ) {
    return '';
  }
  return countryLabel;
}
