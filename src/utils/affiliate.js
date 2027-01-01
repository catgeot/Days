// src/utils/affiliate.js

import { i18n } from '../i18n/config.js';
import {
  MRT_HOME_MYLINK_ID,
  MRT_PACKAGE_SHORT_URLS,
} from '../pages/Home/data/mrtPackageThemeLinks.js';
import { buildMrtStayListUrl } from './fetchMrtStays.js';
import { isKoreaDomesticDestIata } from './koreaAirportIatas.js';
import { areMetroCoterminalAirports } from '../pages/Home/lib/flightOriginMetroGateways.js';
import { resolveDefaultFlightOriginIataForLocation } from '../pages/Home/lib/flightOriginPreference.js';
import {
  resolveKlookRentalBannerSearchLabel,
  resolvePlannerFlightArrivalIata,
  resolveRentalPickupBannerInfo,
} from './rentalAirportMatch.js';
import { shouldShowTripcomPackageFlightHotelLink } from '../components/PlaceCard/common/partnerNavigation.js';
import { isDomesticKoreaLocationForTourApi } from './tourApiMatch.js';
import {
  KLOOK_AID,
  KLOOK_DEFAULT_AD_ID,
  buildKlookAffiliateUrl,
} from './klookAffiliateUrl.js';

export {
  buildMrtPkcHomeUrl,
  buildMrtPkcSearchUrl,
  buildMrtPkcPromotionGroupUrl,
  buildMrtPkcUrlForLocation,
  resolveMrtPackageThemeHref,
  resolveMrtPackageThemeForLocation,
} from './mrtPackageLinks.js';
import { resolveTripcomPartnerLocale, resolveTripcomSiteOrigin, resolveTripcomCurrency } from './tripcomPartnerLocale.js';
import { TRIPCOM_KR_PARTNER } from './tripcomKrPartner.js';
import { applyMrtMylinkParams } from './mrtMylinkUrl.js';
import {
  buildTripcomFlightTicketsHref,
  resolveTripcomFlightTicketsDates,
} from './tripcomFlightResultsUrl.js';
import { resolveGygLocale, resolveGygCurrency } from './gygPartnerLocale.js';
import {
  GYG_PARTNER_ID,
  GYG_DEFAULT_CMP,
  GYG_CURRENCY,
  GYG_ACTIVITIES_ITEM_COUNT,
  GYG_PLANNER_ACTIVITIES_ITEM_COUNT,
  getGygHomeUrl as buildGygHomeUrlRaw,
  buildGygSearchUrl as buildGygSearchUrlRaw,
} from './gygAffiliateLinks.js';

export { resolveTripcomPartnerLocale, resolveTripcomSiteOrigin, resolveTripcomCurrency, resolveGygLocale, resolveGygCurrency };
export { TRIPCOM_KR_PARTNER };
export {
  GYG_PARTNER_ID,
  GYG_DEFAULT_CMP,
  GYG_CURRENCY,
  GYG_ACTIVITIES_ITEM_COUNT,
  GYG_PLANNER_ACTIVITIES_ITEM_COUNT,
};

/** app locale 기본 — Node smoke는 {@link ./gygAffiliateLinks.js} 직접 */
export function getGygHomeUrl(options = {}) {
  return buildGygHomeUrlRaw({
    ...options,
    locale: options.locale ?? i18n.language,
  });
}

export function buildGygSearchUrl(query, options = {}) {
  return buildGygSearchUrlRaw(query, {
    ...options,
    locale: options.locale ?? i18n.language,
  });
}

/** @returns {'ko-KR' | 'en-US'} */
export function getTripcomPartnerLocale() {
  return resolveTripcomPartnerLocale(i18n.language);
}

export { KLOOK_AID, KLOOK_DEFAULT_AD_ID };
/** 렌터카 랜딩 홈(`/ko/car-rentals/`) 전용 aff_adid. 투어·렌터카 검색어 등 일반 검색은 {@link KLOOK_DEFAULT_AD_ID}. */
export const KLOOK_RENTAL_HOME_AD_ID = '1277252';
// true면 /ko/car-rentals 경로, false면 /car-rentals 경로 사용
export const USE_KLOOK_LOCALE_PATH = true;
export const KLOOK_HK_RENTAL_AD_ID = '1265776';
export const KLOOK_MACAU_RENTAL_AD_ID = '1265778';
export const KLOOK_TAIPEI_RENTAL_AD_ID = '1265784';
export const KLOOK_IRAN_RENTAL_AD_ID = '1265785';
export const KLOOK_TOKYO_RENTAL_AD_ID = '1256101';
export const KLOOK_OSAKA_RENTAL_AD_ID = '1265791';
export const KLOOK_KYOTO_RENTAL_AD_ID = '1265792';
export const KLOOK_HOKKAIDO_RENTAL_AD_ID = '1265795';
export const KLOOK_KYUSHU_RENTAL_AD_ID = '1265796';
/** Klook 페리 통합 페이지 전용 aff_adid */
export const KLOOK_FERRY_AD_ID = '1281898';
export const KLOOK_FERRY_TARGET =
  'https://www.klook.com/ko/transport/?target_slug=/ko/transport/ttd/ferries/';
/** Klook 공항 픽업·셔틀 홈 — PreTravelChecklist·airport_transfer 카드 SSOT */
export const KLOOK_AIRPORT_TRANSFER_TARGET =
  'https://www.klook.com/ko/airport-transfers/';

/** 12Go 직접 제휴 파트너 ID */
export const TWELVE_GO_PARTNER_ID = '15927471';

/**
 * 12Go 제휴 딥링크 — `z`·`sub_id` 파라미터 부착.
 *
 * @param {string} targetUrl
 * @param {{ subId?: string }} [options]
 * @returns {string}
 */
export function get12GoAffiliateUrl(targetUrl, options = {}) {
  if (!targetUrl) return '';
  try {
    const url = new URL(targetUrl);
    url.pathname = url.pathname.replace(/^\/en(\/|$)/, '/ko$1');
    url.searchParams.set('z', TWELVE_GO_PARTNER_ID);
    if (options.subId) {
      url.searchParams.set('sub_id', options.subId);
    }
    return url.toString();
  } catch {
    return targetUrl;
  }
}

/** 12Go 한국어 홈 (노선 SSOT 없을 때 폴백) */
export function get12GoHomeUrl(options = {}) {
  return get12GoAffiliateUrl('https://12go.asia/ko/', options);
}

/** Bounce 짐 보관 — 플래너 배너·스마트 링크 홈 SSOT */
export const BOUNCE_AFFILIATE_HOME_URL =
  'https://go.bounce.com/GATEO951904439302671';

/** BikesBooking 오토바이/스쿠터 — 플래너·스마트 링크 홈 SSOT */
export const BIKESBOOKING_AFFILIATE_HOME_URL =
  'https://bikesbooking.tp.st/HymHjnL8';

/** 마이리얼트립 사이트 홈 (검색 없이 진입할 때) */
export const MRT_HOME_URL = 'https://www.myrealtrip.com';

/** Klook 한국어 사이트 홈 (스마트 링크·일반 랜딩) */
export const KLOOK_SITE_HOME_TARGET = 'https://www.klook.com/ko/';

/** @deprecated {@link resolveGygLocale} / {@link getGygLocale} — ko fallback only */
export const GYG_LOCALE = 'ko-KR';

/** @returns {'ko-KR' | 'en-US'} */
export function getGygLocale() {
  return resolveGygLocale(i18n.language);
}

/**
 * 플래너 GYG cmp — gateo_planer_{slug} (포털 캠페인 규칙).
 * @param {{ slug?: string }|null|undefined} location
 * @returns {string}
 */
export function buildGygPlannerCmp(location) {
  const raw = String(location?.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return raw ? `${GYG_DEFAULT_CMP}_${raw}` : GYG_DEFAULT_CMP;
}

const DIRECT_FERRIES_AFFILIATE_BASE =
  'https://www.directferries.co.kr/?dfpid=7263&affid=1001';

/**
 * Direct Ferries 제휴 URL — 노선 페이지는 rurl로 래핑, 홈은 기본 제휴 링크.
 *
 * @param {string} [targetUrl] - 예: https://www.directferries.co.kr/dubrovnik_split_ferry.htm
 * @returns {string}
 */
export function getDirectFerriesAffiliateUrl(targetUrl) {
  if (!targetUrl?.trim()) {
    return `${DIRECT_FERRIES_AFFILIATE_BASE}`;
  }
  try {
    const url = new URL(targetUrl);
    if (url.searchParams.has('dfpid')) return targetUrl;
    if (url.hostname.includes('directferries.co.kr') && url.pathname && url.pathname !== '/') {
      return `${DIRECT_FERRIES_AFFILIATE_BASE}&rurl=${encodeURIComponent(targetUrl)}`;
    }
    return targetUrl;
  } catch {
    return `${DIRECT_FERRIES_AFFILIATE_BASE}&rurl=${encodeURIComponent(targetUrl)}`;
  }
}

/** 12Go 제휴 검색 폼 위젯 (Form code) */
export const TWELVE_GO_FORM = {
  partnerId: TWELVE_GO_PARTNER_ID,
  scriptSrc: `https://cdn0.trainbusferry.com/tools/form/ko/?id=${TWELVE_GO_PARTNER_ID}&domain=12go.asia`,
  domain: '12go.asia',
  language: 'ko',
  currency: 'KRW',
};

/**
 * Travelpayouts 제휴 링크 생성기 (Short Link 방식)
 * 대시보드에서 직접 생성한 단축 링크(`tp.st`)를 기반으로,
 * 클릭 발생 위치 등을 추적하기 위한 파라미터(`sub1`, `sub2`)만 덧붙여 반환합니다.
 *
 * @param {string} originalUrl - 원래 이동하고자 하는 URL (미승인 제휴사 대비 폴백 용도)
 * @param {string} provider - 제휴사 식별자 (예: 'agoda', 'airalo')
 * @param {object} options - 추가 추적 파라미터 { campaign, locationName }
 * @returns {string} - 제휴 코드가 포함된 최종 단축 URL 또는 원본 URL
 */
export const getAffiliateLink = (originalUrl, provider, options = {}) => {
  // Travelpayouts 대시보드에서 각 제휴 프로그램의 [Link Generator]를 통해 발급받은 'Short Link'
  // 현재 승인된 제휴사만 단축 링크를 입력합니다. (미승인된 곳은 빈 문자열로 두면 원본 URL로 연결됨)
  const shortLinks = {
    agoda: '',
    booking: '',
    tripcom: '',
    '12go': '',
    getyourguide: '',
    tiqets: 'https://tiqets.tp.st/U8nE2ydu',
    skyscanner: '',
    airalo: 'https://airalo.tp.st/kx3SEbJQ',
    holafly: 'https://holafly.sjv.io/KBq1zv'
  };

  const shortUrl = shortLinks[provider];

  // 등록된 제휴사의 단축 링크가 있다면 파라미터를 붙여 반환
  if (shortUrl) {
    let tpUrl = shortUrl;
    let hasQuery = shortUrl.includes('?');

    // 파라미터 추가 헬퍼 함수
    const addParam = (key, value) => {
      tpUrl += (hasQuery ? '&' : '?') + `${key}=${encodeURIComponent(value)}`;
      hasQuery = true;
    };

    // sub1: 어떤 도시/장소 카드에서 클릭이 일어났는지 추적
    if (options.locationName) {
      addParam('sub1', options.locationName);
    }

    // sub2: 어디서 클릭했는지 출처 (예: toolkit)
    if (options.campaign) {
      addParam('sub2', options.campaign);
    }

    return tpUrl;
  }

  // 승인되지 않은 제휴사이거나 링크가 없으면 원본 URL을 그대로 반환 (사용자 불편 방지)
  return originalUrl;
};

/**
 * Airalo eSIM 제휴 홈.
 * 목적지 검색바 딥링크 불가 → 홈(단축 링크)만 사용.
 * @param {{ locationName?: string, campaign?: string }} [options]
 * @returns {string}
 */
export function getAiraloHomeUrl(options = {}) {
  return getAffiliateLink('https://www.airalo.com/ko/', 'airalo', options);
}

/**
 * Holafly eSIM 제휴 홈.
 * 목적지 검색바 딥링크 불가 → 홈(단축 링크)만 사용.
 * @param {{ locationName?: string, campaign?: string }} [options]
 * @returns {string}
 */
export function getHolaflyHomeUrl(options = {}) {
  return getAffiliateLink('https://esim.holafly.com/ko/', 'holafly', options);
}

/**
 * Klook 직접 제휴 딥링크. klook.com 은 웹 직행({@link buildKlookAffiliateUrl}).
 *
 * @param {string} targetUrl - 클룩 내 최종 이동 URL
 * @param {string} adId - 클룩 광고 ID (기본값: KLOOK_DEFAULT_AD_ID)
 * @returns {string}
 */
export const getKlookAffiliateUrl = (targetUrl, adId = KLOOK_DEFAULT_AD_ID) =>
  buildKlookAffiliateUrl(targetUrl, adId);

/**
 * @param {string} query
 * @param {string} [locale]
 * @returns {string}
 */
export const getKlookSearchUrl = (query, locale = 'ko') => {
  const q = String(query || '').trim();
  if (!q) return '';
  const lang = locale === 'en' ? 'en' : 'ko';
  return getKlookAffiliateUrl(
    `https://www.klook.com/${lang}/search/result/?query=${encodeURIComponent(q)}`,
    KLOOK_DEFAULT_AD_ID,
  );
};

/** Klook 페리 통합 페이지 제휴 URL */
export const getKlookFerryUrl = () =>
  getKlookAffiliateUrl(KLOOK_FERRY_TARGET, KLOOK_FERRY_AD_ID);

/**
 * Trip.com 크루즈 제휴 URL (페리 아님 — 여정 플래너 크루즈 키워드용)
 * @param {{ campaign?: string, locationName?: string }} [options]
 */
export const getTripcomCruiseUrl = (options = {}) => {
  const params = new URLSearchParams({
    locale: 'ko-KR',
    curr: 'KRW',
    Allianceid: '8182427',
    SID: '309563143',
    trip_sub3: 'D17217482',
  });
  if (options.campaign) params.set('trip_sub1', options.campaign);
  else params.set('trip_sub1', '플래너 크루즈');
  if (options.locationName) params.set('trip_sub2', options.locationName);
  return `https://kr.trip.com/cruises?${params.toString()}`;
};

function normalizeRentalLocationInput(locationOrName) {
  if (locationOrName == null) return { name: '' };
  if (typeof locationOrName === 'string') return { name: locationOrName };
  if (typeof locationOrName === 'object') return locationOrName;
  return { name: String(locationOrName) };
}

/**
 * 도시별 클룩 렌터카 딥링크 생성기
 * - 홍콩/마카오 등은 기존처럼 city_id 딥링크
 * - 배너·검색 URL 검색어는 여행지명 우선 (`resolveKlookRentalBannerSearchLabel`)
 * - 미매칭 시 "여행지명 + 렌터카" 검색. 예외는 `travelSpotAirports`의 `klookRentalSearchLabel` / `klookRentalSearchMode`
 *
 * @param {string | { name?: string, name_en?: string, slug?: string, lat?: number, lng?: number, rental_airport_official_ko?: string, rental_airport_iata?: string }} locationOrName
 * @param {{ essentialGuide?: Record<string, unknown> | null }} [options] 플래너 툴킷이 있으면 도착 공항을 AI 여정과 맞춤
 * @returns {string}
 */
export const getKlookRentalUrlByLocation = (locationOrName, options = {}) => {
  const loc = normalizeRentalLocationInput(locationOrName);
  const normalized = [loc.rental_airport_official_ko, loc.name, loc.name_en]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const rentalPath = USE_KLOOK_LOCALE_PATH ? 'ko/car-rentals' : 'car-rentals';

  const cityRentalConfigs = [
    {
      keywords: ['홍콩', 'hong kong'],
      cityId: '2',
      adId: KLOOK_HK_RENTAL_AD_ID
    },
    {
      keywords: ['마카오', 'macau'],
      cityId: '3',
      adId: KLOOK_MACAU_RENTAL_AD_ID
    },
    {
      keywords: ['타이베이', 'taipei'],
      cityId: '19',
      adId: KLOOK_TAIPEI_RENTAL_AD_ID
    },
    {
      keywords: ['이란', 'yilan'],
      cityId: '42',
      adId: KLOOK_IRAN_RENTAL_AD_ID
    },
    {
      keywords: ['도쿄', 'tokyo'],
      cityId: '28',
      adId: KLOOK_TOKYO_RENTAL_AD_ID
    },
    {
      keywords: ['오사카', 'osaka'],
      cityId: '29',
      adId: KLOOK_OSAKA_RENTAL_AD_ID
    },
    {
      keywords: ['교토', 'kyoto'],
      cityId: '30',
      adId: KLOOK_KYOTO_RENTAL_AD_ID
    },
    {
      keywords: ['홋카이도', '훗카이도', '북해도', 'hokkaido'],
      cityId: '32',
      adId: KLOOK_HOKKAIDO_RENTAL_AD_ID
    },
    {
      keywords: ['규슈', '후쿠오카', '구마모토', 'kyushu', 'fukuoka', 'kumamoto'],
      cityId: '10000006',
      adId: KLOOK_KYUSHU_RENTAL_AD_ID
    }
  ];

  const matched = cityRentalConfigs.find((config) =>
    config.keywords.some((keyword) => normalized.includes(keyword))
  );

  if (matched) {
    return getKlookAffiliateUrl(
      `https://www.klook.com/${rentalPath}/?city_id=${matched.cityId}`,
      matched.adId
    );
  }

  const searchLabel = resolveKlookRentalBannerSearchLabel(loc, options);
  const query = encodeURIComponent(`${searchLabel} 렌터카`.trim());
  return getKlookAffiliateUrl(`https://www.klook.com/ko/search/result/?query=${query}`, KLOOK_DEFAULT_AD_ID);
};

/**
 * 클룩 렌터카 섹션 홈(검색어 없음). 위젯·자동 검색어가 목적지와 맞지 않을 때 직접 검색용.
 *
 * @returns {string}
 */
export const getKlookRentalHomeUrl = () => {
  const rentalPath = USE_KLOOK_LOCALE_PATH ? 'ko/car-rentals' : 'car-rentals';
  return getKlookAffiliateUrl(`https://www.klook.com/${rentalPath}/`, KLOOK_RENTAL_HOME_AD_ID);
};

/**
 * Klook 공항 픽업·셔틀 홈. 렌터카 홈({@link getKlookRentalHomeUrl})과 URL·aff_adid가 다름.
 *
 * @returns {string}
 */
export const getKlookAirportTransferUrl = () =>
  getKlookAffiliateUrl(KLOOK_AIRPORT_TRANSFER_TARGET, KLOOK_DEFAULT_AD_ID);

/**
 * MRT 비항공 URL에 공식 마이링크 트래킹 파라미터를 붙입니다.
 * API 호출 없음 — docs: mylink_id 필수 · utm_source=mktpartner(랜딩 관례).
 *
 * @param {string} targetUrl
 * @param {{ mylinkId?: string, utmContent?: string }} [options]
 * @returns {string}
 */
export function buildMrtMylinkUrl(targetUrl, options = {}) {
  if (!targetUrl) return getMrtHomeAffiliateUrl();
  try {
    return applyMrtMylinkParams(targetUrl, options);
  } catch {
    return targetUrl;
  }
}

/** 마이리얼트립 제휴 홈 — 파트너 단축 URL SSOT */
export function getMrtHomeAffiliateUrl() {
  return MRT_PACKAGE_SHORT_URLS.home || buildMrtMylinkUrl(MRT_HOME_URL);
}

/**
 * 마이리얼트립 검색 결과 제휴 URL (동기 · Edge 불필요).
 * 사이트 통합 검색(`/search`) — PreTravelChecklist「숙소 실시간 검색」등.
 *
 * @param {string} query - 검색어 (예: '로마 한인민박', '파리 숙소')
 * @returns {string}
 */
export function getMrtSearchUrl(query) {
  const q = String(query ?? '').trim();
  if (!q) return getMrtHomeAffiliateUrl();
  return buildMrtMylinkUrl(`${MRT_HOME_URL}/search?q=${encodeURIComponent(q)}`);
}

/** 마이리얼트립 국내 렌터카 검색 홈 — 픽업 도시는 사이트에서 선택 */
export const MRT_DOMESTIC_RENTAL_URL = `${MRT_HOME_URL}/rentalcars?category=domestic`;

/**
 * 국내 렌터카 제휴 URL.
 * 클룩 `{지명} 렌터카` 검색은 국내 매칭이 거의 없어, 명승·축제 본문은 이 랜딩을 쓴다.
 *
 * @returns {string}
 */
export function getMrtDomesticRentalUrl() {
  return buildMrtMylinkUrl(MRT_DOMESTIC_RENTAL_URL);
}

/**
 * 숙소 도메인 키워드 검색 제휴 URL (`accommodation…/union/products`).
 * 플래너 숙소 툴킷(지역별·한인민박) — 장소카드「숙소 찾기」목록과 동일 패턴.
 *
 * @param {string} query
 * @param {{
 *   isDomestic?: boolean,
 *   checkIn?: string,
 *   checkOut?: string,
 *   adultCount?: number,
 *   childCount?: number,
 * }} [options]
 * @returns {string}
 */
export function getMrtAccommodationSearchUrl(query, options = {}) {
  const keyword = String(query ?? '').trim();
  if (!keyword) return getMrtHomeAffiliateUrl();
  const url = buildMrtStayListUrl({
    keyword,
    isDomestic: Boolean(options.isDomestic),
    checkIn: options.checkIn,
    checkOut: options.checkOut,
    adultCount: options.adultCount,
    childCount: options.childCount,
    mylinkId: MRT_HOME_MYLINK_ID,
  });
  return url || getMrtHomeAffiliateUrl();
}

/**
 * @deprecated {@link getMrtSearchUrl} 사용 — 동기 마이링크.
 * @param {string} query
 * @returns {string}
 */
export const generateMrtLink = (query) => getMrtSearchUrl(query);

/**
 * 플래너 호텔 버튼 기본값은 마이리얼트립(`getMrtAccommodationSearchUrl` / `getMrtSearchUrl`).
 * MRT 미취급·빈약 지역만 Trip.com `city` ID를 등록한다 (목록 API 아님).
 * 전체 URL이 필요하면 {@link PLANNER_TRIPCOM_HOTEL_OVERRIDES}에 http URL을 둔다.
 *
 * 키: `travelSpots`의 `slug`(소문자) 또는 한글 `name`과 정확히 일치.
 */
export const PLANNER_TRIPCOM_HOTEL_CITY_IDS = {
  'hong-kong': '58',
  macau: '206',
  /** 바티칸 — Trip 허브는 로마 */
  vatican: '725',
  istanbul: '301',
  /** 베네수엘라 — 카라카스 (606=중국 난핑, 오류) */
  venezuela: '811',
  /** 스발바르 — 롱이어비엔 */
  svalbard: '7398',
  /** 페로 제도 — 토르스하운 */
  'faroe-islands': '38171',
  /** 포클랜드 — Stanley */
  'falkland-islands': '76974',
  /** 사모아 — 아피아 (국가명 Samoa만으로는 city 미확정·세션 잔존) */
  samoa: '4371',
  /** 폰페이 — 콜로니아(Pohnpei) · Yap 콜로니아(75099)와 별개 */
  pohnpei: '321825',
  /** 코스라에 — 토폴 */
  kosrae: '321824',
  /**
   * 야프 — 콜로니아(Yap). 목록 실재고 0(오늘·+14·+60) · city 유지(세션 잔존 방지) · sparse
   */
  yap: '75099',
  /**
   * 키리바시 — 타라와. 목록 실재고 0(오늘·+14·+60) · city 유지(세션 잔존 방지) · sparse
   */
  kiribati: '6121',
  /**
   * 나우루 — 로나베. 목록 실재고 0(오늘·+14·+60) · city 유지(세션 잔존 방지) · sparse
   */
  nauru: '681951',
  /** 통가 — 누쿠알로파 */
  tonga: '36478',
  /** 바누아투 — 포트빌라 */
  vanuatu: '4115',
  /** 라로통가 — 아바루아 */
  rarotonga: '36473',
  /** 아이투타키 */
  aitutaki: '6707',
  /** 피지 — 난디(관문) */
  fiji: '791',
  /** 팔라우 — 코로르 */
  palau: '5780',
  /**
   * 코코스(킬링) — 웨스트 아일랜드.
   * city 없으면 직전 세션(통가 등) 잔존 · sparse 유지(재고 극소·예약 어려움)
   */
  'cocos-islands': '77705',
  /** 그린란드 — 누크 (시드 stay-agency · city 없으면 세션 잔존) */
  greenland: '6838',
  /** 솔로몬 제도 — 호니아라 */
  'solomon-islands': '6909',
  /** 버뮤다 — 해밀턴(Bermuda) */
  bermuda: '59607',
  /**
   * 밀포드 사운드 — 티아나우(관문). 당일 크루즈 거점 ≠ 사운드 자체 숙소
   */
  'milford-sound': '3716',
  /**
   * 티칼 — 플로레스(과테말라·관문). 유적지 당일 투어 거점
   */
  tikal: '6760',
  /** 야쿠츠크 */
  yakutsk: '4224',
  /** 아이슬란드 — 레이캬비크 (city 없으면 직전 세션 잔존) */
  iceland: '831',
  /**
   * CTA 후보 gap 배치 (2026-07-23 LIVE size50 · bookable≤5/total≤5)
   * — kr.trip.com/hotels/list?city= 제목·hreflang 검증
   */
  /** 대마도 — 쓰시마 시 */
  tsushima: '95255',
  /** 몰타 — 섬 허브(발레타 1214 아님) */
  malta: '1264',
  /** 롬복 — 섬 허브(마타람 단독 아님) */
  lombok: '1392',
  /** 발리 — 섬 허브(DPS 관문 · packages/list htlProvinceId) */
  bali: '723',
  /** 보라보라 */
  'bora-bora': '61019',
  /** 요세미티 — 요세미티 밸리(숙소 거점) */
  yosemite: '346626',
  /** 아바나 */
  havana: '690',
  /** 모스크바 (RU · moscow-2; 미국 Moscow 28751 아님) */
  moscow: '366',
  /** 블레드 */
  bled: '4102',
  /** 코르시카 — 아작시오(관문) */
  corsica: '1712',
  /** 토레스 델 파이네 — 푸에르토 나타레스(관문) */
  'torres-del-paine': '10149',
  /** 보르네오 — 코타키나발루(관문). MRT 골프장 POI 오탐과 분리 */
  borneo: '1393',
  /** 치첸이트사 — 바야돌리드(유카탄·관문) */
  'chichen-itza': '36428',
  /** 에베레스트 BC — 루클라(관문) */
  'everest-base-camp': '7380',
  /** 울루루 — 율라라(관문) */
  uluru: '61767',
  /** 발데스 반도 — 푸에르토 마드린(관문) */
  'peninsula-valdes': '5624',
  /** 블라디보스토크 */
  vladivostok: '628',
  /** 이르쿠츠크 */
  irkutsk: '672',
  /** 캄차카 — 페트로파블로프스크 캄차츠키(관문) */
  kamchatka: '56415',
  /** 캄차카 반도 — 동일 관문 */
  'kamchatka-peninsula': '56415',
  /**
   * 성수기 선제 배치 (2026-07-23) — MRT total>5이나 bookable 급감 워치
   * — kr.trip.com/hotels/list?city= 제목·hreflang 검증
   */
  /** 아조레스 — 폰타 델가다(관문·상미겔) */
  azores: '3737',
  /** 타히티 — 섬 허브(파페에테 포함 · 보라보라 61019 아님) */
  tahiti: '61672',
  /**
   * 하와이 — 호놀룰루(HNL·와이키키). city 없으면 직전 세션(사모아 아피아 등)이 검색창에 남음.
   * 주 province 10279는 destinationInputValue가 비어 자동완성되지 않음.
   * city 10279는 이탈리아 아풀리아 오매핑.
   */
  hawaii: '757',
  /**
   * 배치 1 제도·섬 (2026-11-05). 목록 destinationInputValue가 비지 않은 IntlCity만.
   * 주 province ID는 검색창이 비므로 넣지 않음. 호놀룰루 slug는 757로 묶지 않음.
   */
  /** 괌 */
  guam: '753',
  /** 몰디브 — 말레 */
  maldives: '1207',
  /** 세이셸 — 빅토리아 (캐나다 빅토리아 62407 아님) */
  seychelles: '20672',
  /** 팔라완 — 푸에르토프린세사 (엘니도 아님) */
  palawan: '7515',
  /** 카나리아 제도 — 라스팔마스 (province 10127 아님) */
  'canary-islands': '3174',
  /** 갈라파고스 — 푸에르토 아요라 (province 10485 아님) */
  galapagos: '59342',
  /** 모리셔스 — 포트루이스 */
  mauritius: '76783',
  /** 잔지바르 — 잔지바르시티 (스톤타운 76927 아님) */
  zanzibar: '316972',
  /** 뉴칼레도니아 — 누메아 */
  'new-caledonia': '4086',
  /** 사이판 — 북마리아나 */
  saipan: '4081',
  /** 오키나와 — 나하 (province 11059·볼리비아 오키나와 아님) */
  okinawa: '92573',
  /** 홋카이도 — 삿포로 (province 11055 아님) */
  hokkaido: '641',
  /** 푸켓 */
  phuket: '725',
  /** 보라카이 섬 */
  boracay: '1391',
  /** 세부 — 세부 시티 (도미니카 세부 258236 아님) */
  cebu: '35831',
  /** 크레타 — 헤라크리온 (province만 쓰지 않음) */
  crete: '6890',
  /** 시칠리아 — 팔레르모 */
  sicily: '3640',
  /** 마데이라 — 푼샬 */
  madeira: '3298',
  /** 바하마 — 나소 */
  bahamas: '3330',
  /** 카보베르데 — 프라이아 */
  'cape-verde': '5720',
  /** 레위니옹 — 생드니 (프랑스 본토 생드니 아님) */
  'la-reunion': '5797',
  /** 우유니 소금사막 — 우유니 */
  'uyuni-salt-flat': '71478',
  /** 코모도 — 라부한바조 */
  'komodo-island': '7291',
  /**
   * R03 대도시 (2026-11-05). 목록 destinationInputValue가 그 도시인 IntlCity만.
   * 파리·뉴욕·시드니는 같은 영문 다른 나라 후보를 거절. 제주 737은 제주시.
   */
  /** 도쿄 */
  tokyo: '228',
  /** 오사카 */
  osaka: '219',
  /** 싱가포르 */
  singapore: '73',
  /** 방콕 */
  bangkok: '359',
  /** 파리 (텍사스 파리 아님) */
  paris: '192',
  /** 뉴욕 (영국 York 아님) */
  'new-york': '633',
  /** 시드니 (캐나다 시드니 아님) */
  sydney: '501',
  /** 서울 */
  seoul: '274',
  /** 제주 — 제주시 (서귀포 35796 아님) */
  jeju: '737',
  /** 서귀포 */
  seogwipo: '35796',
  /**
   * R04 (2026-11-05). 목록에 잡힌 IntlCity만. 관문은 그 나라·권역 안일 때만.
   */
  /** 아부 심벨 */
  'abu-simbel': '6605',
  /** 아콩카과 — 멘도사(관문). 칠레·다른 나라 멘도사 아님 */
  aconcagua: '3397',
  /** 알래스카 — 앵커리지(관문). 주 ID는 검색창이 비어 넣지 않음 */
  alaska: '752',
  /** 앨리스스프링스 */
  'alice-springs': '3404',
  /** 아마존 열대우림 — 마나우스(아마조나스). 페루 이키토스 아님 */
  'amazon-rainforest': '1256',
  /** 암스테르담 (미국 암스테르담 아님) */
  amsterdam: '176',
  /** 안다만 제도 — 포트 블레어. 주 ID는 검색창이 비어 넣지 않음 */
  'andaman-islands': '7050',
  /** 앙코르 톰 */
  'angkor-thom': '309747',
  /** 앙코르 와트 — 시엠립(관문) */
  'angkor-wat': '1369',
  /** 안나푸르나 서킷 — 포카라(관문). 인도 포카라 아님 */
  'annapurna-circuit': '3332',
  /** 아레키파 */
  arequipa: '3718',
  /** 아테네 (미국 아테네 아님) */
  athens: '710',
  /**
   * R05 (2026-11-06). 목록 destinationInputValue가 그 여행지인 IntlCity만.
   * 동명 다른 나라는 거절. 밴프는 앨버타 관문. 브루나이는 반다르세리베가완.
   */
  /** 오클랜드 (남아프리카 오클랜드 아님) */
  auckland: '678',
  /** 아유타야 — 프라나콘 시 아유타야 */
  ayutthaya: '36030',
  /** 바간 (미얀마 만달레이) */
  bagan: '3687',
  /** 밴프 국립공원 — 밴프(앨버타·관문). 영국 밴프 아님 */
  'banff-national-park': '7725',
  /** 바르셀로나 (베네수엘라 바르셀로나 아님) */
  barcelona: '40795',
  /** 베를린 (미국 베를린 아님) */
  berlin: '193',
  /** 보드룸 (튀르키예 물라) */
  bodrum: '1761',
  /** 보홀 — 보홀 섬 */
  bohol: '4257',
  /** 보로부두르 (중앙자바) */
  borobudur: '36204',
  /** 보스턴 (매사추세츠. 영국·버지니아 아님) */
  boston: '26848',
  /** 브리즈번 (퀸즐랜드. 캘리포니아 아님) */
  brisbane: '680',
  /** 브루나이 — 반다르세리베가완(관문) */
  brunei: '4048',
  /**
   * R06 (2026-11-06). 목록에 잡힌 IntlCity만. 관문은 그 나라·권역 안.
   * 카파도키아는 괴레메, 카르스텐츠는 티미카(파푸아), 친퀘테레는 몬테로소알마레.
   */
  /** 브뤼셀 (미국 브뤼셀 아님) */
  brussels: '196',
  /** 부다페스트 */
  budapest: '637',
  /** 부에노스아이레스 (다른 나라 동명 아님) */
  'buenos-aires': '807',
  /** 카이로 (미국·이탈리아 카이로 아님) */
  cairo: '332',
  /** 칸쿤 */
  cancun: '812',
  /** 케이프타운 */
  'cape-town': '683',
  /** 카파도키아 — 괴레메(네브셰히르·관문). 이탈리아 카파도키아 아님 */
  cappadocia: '9660',
  /** 카르스텐츠 피라미드 — 티미카(파푸아·관문) */
  'carstensz-pyramid': '93486',
  /** 치앙마이 */
  'chiang-mai': '623',
  /** 시카고 (일리노이. 네브래스카·과테말라 아님) */
  chicago: '549',
  /** 친퀘테레 — 몬테로소알마레(리구리아). 라스페치아 아님 */
  'cinque-terre': '9968',
  /** 코펜하겐 (미국 코펜하겐 아님) */
  copenhagen: '260',
  /**
   * R07 (2026-11-06). 목록 destinationInputValue가 그 여행지인 도시만.
   * 둔황 키워드 type은 City(중국 국내 MAINLAND). 목록이 둔황·간쑤·중국이라 넣음.
   */
  /** 코스타리카 — 산호세(관문). 미국·브라질·콜롬비아·멕시코 산호세 아님 */
  'costa-rica': '1250',
  /** 쿠스코 (페루) */
  cusco: '813',
  /** 다낭 (베트남) */
  'da-nang': '1356',
  /** 델리 — 뉴델리(인도). 미국·캐나다 델리 아님 */
  delhi: '495',
  /** 데날리 — 드날리(알래스카). 앵커리지 752 아님 */
  denali: '9547',
  /** 돌로미티 — 볼차노(트렌티노 알토 아디제·관문). 로마·밀란 아님 */
  dolomites: '9390',
  /** 두바이 (아랍에미리트. 인도 동명 아님) */
  dubai: '220',
  /** 더블린 (아일랜드. 미국 더블린 아님) */
  dublin: '803',
  /** 두브로브니크 (크로아티아. 벨라루스 동명 아님) */
  dubrovnik: '3901',
  /** 둔황 (간쑤). 호텔명 행은 쓰지 않음 */
  dunhuang: '11',
  /** 이스터 섬 (발파라이소. 산티아고 아님) */
  'easter-island': '7013',
  /** 에딘버러 (영국. 미국 인디애나 아님) */
  edinburgh: '706',
  /**
   * R08 (2026-11-06). 목록 destinationInputValue가 그 여행지인 도시만.
   * 피오르드랜드는 밀포드 사운드와 같이 티아나우. 자금성은 베이징(type City).
   */
  /** 엘칼라파테 (아르헨티나 산타크루즈) */
  'el-calafate': '6767',
  /** 엘니도 (필리핀 미마로파). 팔라완 푸에르토프린세사 7515 아님 */
  'el-nido': '4027',
  /** 에페소스 — 셀주크(이즈미르·관문). 미국 조지아 아님 */
  ephesus: '40534',
  /** 페르난두 데 노로냐 (브라질 섬). 레시페·나탈 아님 */
  'fernando-de-noronha': '59006',
  /** 페즈 — 페스(모로코) */
  fez: '3683',
  /** 피오르드랜드 — 티아나우(사우스랜드·관문). milford-sound와 같은 3716 */
  fiordland: '3716',
  /** 피렌체 (토스카나. 미국 플로렌스 아님) */
  florence: '687',
  /** 자금성 — 베이징(관문). type City·목록 베이징·중국. 호텔명 아님 */
  'forbidden-city': '1',
  /** 후쿠오카 (후쿠오카현. 주 ID 아님) */
  fukuoka: '248',
  /** 제네바 (스위스. 미국 제네바 아님) */
  geneva: '666',
  /** 길리 메노 (서부 누사텡가라). 롬복 허브 1392 아님 */
  'gili-meno': '60251',
  /** 기자 피라미드 — 기자 시(알 지자). 카이로 332 아님 */
  'giza-pyramids': '10275',
  /**
   * R09 (2026-11-06). 목록 destinationInputValue가 그 여행지인 도시만.
   * 배리어리프는 케언스. 만리장성은 베이징(type City, 자금성과 1). 호이안은 Zone이나 목록이 호이안.
   */
  /** 골드코스트 — 퀸즐랜드. 홍콩·시카고 아님 */
  'gold-coast': '1210',
  /** 그랜드캐니언 — 그랜드캐니언 빌리지(애리조나). 라스베이거스·피닉스 아님 */
  'grand-canyon': '3782',
  /** 그레이트배리어리프 — 케언스(퀸즐랜드·관문). 시드니·브리즈번 아님 */
  'great-barrier-reef': '728',
  /** 만리장성 — 베이징(중국). type City. 자금성과 같은 1 */
  'great-wall': '1',
  /** 하롱베이 — 할롱(꽝닌). 하노이 아님 */
  'halong-bay': '1390',
  /** 함부르크 — 독일. 미국 함부르크 아님 */
  hamburg: '763',
  /** 함피 — 카르나타카. 목록 도시명 헴피 */
  hampi: '96307',
  /** 하노이 (베트남) */
  hanoi: '286',
  /** 헬싱키 — 우시마(핀란드). 미국 헬싱키 아님 */
  helsinki: '277',
  /** 호이안 — 광남. type Zone. 목록이 호이안·베트남. 다낭 아님 */
  'hoi-an': '1775',
  /** 후에 (베트남). 프랑스 후에 아님 */
  hue: '1776',
  /** 흐바르 — 흐바르 타운(스플리트달마티아). 목록 도시명 흐바르 */
  hvar: '9736',
  /**
   * R10 (2026-11-06). 목록 destinationInputValue가 그 여행지인 도시만.
   * 잉카 트레일은 올란타이탐보. 칼라파타르는 남체. 킬리만자로는 모시.
   */
  /** 이비자 — 발레아레스(스페인) */
  ibiza: '1768',
  /** 이구아수 폭포 — 푸에르토 이구아수(미시오네스·아르헨티나). 목록 표기 뿌에르또 이과수 */
  'iguazu-falls': '36549',
  /** 잉카 트레일 — 올란타이탐보(쿠스코). 리마·쿠스코 813 아님 */
  'inca-trail': '36628',
  /** 이시가키 — 오키나와 */
  ishigaki: '1174',
  /** 자이푸르 — 라자스탄 */
  jaipur: '3288',
  /** 자카르타 (특별수도지역) */
  jakarta: '524',
  /** 예루살렘 — 이스라엘. 미국 예루살렘 아님 */
  jerusalem: '1215',
  /** 칼라파타르 — 남체(사가르마타·관문). 카트만두 아님 */
  'kala-patthar': '76817',
  /** 가나자와 — 이시카와현 */
  kanazawa: '3663',
  /** 킬리만자로 — 모시(킬리만자로주·관문). 다르에스살람 아님 */
  kilimanjaro: '76918',
  /** 고베 — 효고현. 다른 나라 동명 아님 */
  kobe: '423',
  /** 코사무이 — 수랏타니. 방콕·푸켓 아님 */
  'koh-samui': '1229',
  /**
   * R11 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 코타키나발루는 보르네오와 1393. 라싸는 type City·목록 라싸·티베트.
   */
  /** 코타키나발루 — 사바(말레이시아). 보르네오와 같은 1393. 사바 주 id 아님 */
  'kota-kinabalu': '1393',
  /** 코토르 — 몬테네그로 */
  kotor: '9808',
  /** 크라비 — 끄라비 타운(끄라비·태국). 방콕·푸켓 아님 */
  krabi: '1405',
  /** 쿠알라룸푸르 — 말레이시아. 인도네시아 동명 아님 */
  'kuala-lumpur': '315',
  /** 구마모토 — 구마모토 현. 현 id 아님 */
  kumamoto: '4009',
  /** 교토 — 교토 부. 다른 나라 교토·부 id 아님 */
  kyoto: '734',
  /** 라스페치아 — 리구리아. 친퀘테레 몬테로소 9968 아님 */
  'la-spezia': '9823',
  /** 랄리벨라 — 암하라(에티오피아). 아디스아바바 아님 */
  lalibela: '80386',
  /** 랑카위 — 케다(말레이시아). 쿠알라룸푸르·페낭 아님 */
  langkawi: '1225',
  /** 라스베가스 — 네바다. 뉴멕시코 43964 아님 */
  'las-vegas': '26282',
  /** 라싸 — 티베트(중국). type City·목록 라싸. 호텔명 아님 */
  lhasa: '41',
  /** 리스본 — 포르투갈. 미국 동명 아님 */
  lisbon: '1231',
  /**
   * R12 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 로포텐은 스볼바르. 마추픽추는 타운 3720(쿠스코 813 아님). 마다가스카르는 안타나나리보.
   */
  /** 로포텐 — 스볼바르(노르들란드·관문). 주 id·오슬로 아님 */
  lofoten: '39233',
  /** 런던 — 그레이터 런던. 온타리오·켄터키 아님 */
  london: '338',
  /** 로스앤젤레스 — 캘리포니아. 다른 나라 동명 아님 */
  'los-angeles': '347',
  /** 루앙프라방 — 라오스. 비엔티안 아님 */
  'luang-prabang': '3677',
  /** 룩소르 — 이집트. 카이로 아님 */
  luxor: '730',
  /** 마추픽추 — 마추 픽추 타운(쿠스코 지방). 쿠스코 813·올란타이탐보 36628 아님 */
  'machu-picchu': '3720',
  /** 마다가스카르 — 안타나나리보(수도·관문). 주 id·노시베 아님 */
  madagascar: '4002',
  /** 마드리드 — 스페인. 미국·필리핀 동명 아님 */
  madrid: '357',
  /** 마닐라 — 마닐라시(필리핀). 미국 마닐라·주 id 아님 */
  manila: '364',
  /** 마라케시 — 모로코. 카사블랑카 아님 */
  marrakech: '1360',
  /** 멜버른 — 빅토리아. 플로리다·영국 멜버른 아님 */
  melbourne: '358',
  /** 메테오라 — 테살리아. 마크랜드·칼람바카 대입·아테네 아님 */
  meteora: '728591',
  /**
   * R13 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 몽블랑은 샤모니. 브로모는 슈카푸라. 후지산은 후지카와구치코.
   */
  /** 마이애미 — 플로리다. 오클라호마·애리조나·호주·캐나다 마이애미 아님 */
  miami: '25773',
  /** 밀라노 — 롬바르디아. 미국·캐나다·콜롬비아 밀란 아님 */
  milan: '361',
  /** 미니애폴리스 — 미네소타. 캔자스 미니애폴리스 아님 */
  minneapolis: '1238',
  /** 미야코지마 — 오키나와. 나하 92573·오사카 도지마 아님 */
  miyakojima: '50334',
  /** 몽블랑 — 샤모니몽블랑(오베르뉴론알프). 파리·제네바·cityId 0 아님 */
  'mont-blanc': '25382',
  /** 몬트리올 — 퀘벡. 위스콘신·프랑스 동명 아님 */
  montreal: '759',
  /** 브로모 — 슈카푸라(자와티무르). 자카르타·스라바야 아님 */
  'mount-bromo': '711041',
  /** 후지산 — 후지카와구치코(야마나시). 도쿄·후지요시다 대입 아님 */
  'mount-fuji': '50160',
  /** 뮌헨 — 바이에른. 미국 노스다코타 동명 아님 */
  munich: '363',
  /** 나가사키 시 — 나가사키 현. 현 id 아님 */
  nagasaki: '205',
  /** 나이로비 — 케냐. 온두라스 동명 아님 */
  nairobi: '825',
  /** 나라 시 — 나라 현. 말리·러시아 동명과 현 id 아님 */
  nara: '1175',
  /**
   * R14 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 나스카 라인은 나스카. 파타고니아는 바릴로체. 페트라는 와디무사. 플리트비체는 호수 마을.
   */
  /** 나스카 라인 — 나스카(이카). 주 id·쿠스코 813·리마 아님 */
  'nazca-lines': '9997',
  /** 나트랑 — 카인호아. 호치민·다낭 아님 */
  'nha-trang': '1777',
  /** 오슬로 — 오슬로 카운티(노르웨이). 미국 동명 아님 */
  oslo: '827',
  /** 파타고니아(북부) — 산카를로스데바릴로체(리오네그로). 엘칼라파테 6767·현 id 아님 */
  patagonia: '4843',
  /** 퍼스 — 웨스턴오스트레일리아. 스코틀랜드·태즈메이니아 아님 */
  perth: '681',
  /** 페트라 — 와디무사(마안). 호텔명·다른 나라 페트라 아님 */
  petra: '19741',
  /** 피피 섬 — 끄라비. 푸켓 725·끄라비 타운 1405 아님 */
  'phi-phi-islands': '1228',
  /** 필라델피아 — 펜실베이니아. 미시시피·남아공 동명 아님 */
  philadelphia: '26153',
  /** 푸꾸옥 — 푸꾸옥 섬(안장). 호찌민·나트랑 아님 */
  'phu-quoc': '5649',
  /** 플리트비체 호수 — 플리트비체(리카세니). 자그레브·스플리트·cityId 0 아님 */
  'plitvice-lakes': '113090',
  /** 포르투 — 포르투갈. 포르투알레그레·미국 동명 아님 */
  porto: '826',
  /** 프라하 — 체코. 미국 동명 아님 */
  prague: '1288',
  /**
   * R15 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 칭다오는 type City. 레이캬비크는 iceland와 831. 사바는 코타키나발루. 사하라는 메르주가. 로키 산맥은 보류.
   */
  /** 칭다오 — 산둥. type City. 황다오·자오저우 아님 */
  qingdao: '7',
  /** 퀸스타운 — 오타고(뉴질랜드). 호주·남아공·싱가포르 아님 */
  queenstown: '3860',
  /** 레이캬비크 — 수도권. iceland와 같은 831 */
  reykjavik: '831',
  /** 리우데자네이루 시 — 리우데자네이루주. 주 id 아님 */
  'rio-de-janeiro': '769',
  /** 로마 — 라치오. 미국 로마·city 725 아님 */
  rome: '343',
  /** 사바 — 코타키나발루. 주 id 아님. kota-kinabalu·borneo와 1393 */
  sabah: '1393',
  /** 사하라 사막 — 메르주가(드라타필랄레트). 마라케시 1360 아님 */
  'sahara-desert': '36267',
  /** 샌디에이고 — 캘리포니아. 콜롬비아 산디에고 아님 */
  'san-diego': '698',
  /** 샌프란시스코 — 캘리포니아. 멕시코·필리핀·코스타리카 동명 아님 */
  'san-francisco': '313',
  /** Sant Joan de Labritja — 발레아레스. 이비사 1768 아님 */
  'sant-joan': '93134',
  /** 산티아고 데 콤포스텔라 — 갈리시아. 칠레 산티아고 아님 */
  'santiago-de-compostela': '41720',
  /**
   * R16 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 삿포로는 hokkaido와 641. 상하이는 type City. 세렝게티는 마라. 시퀘이아·시미란·세인트헬레나는 보류.
   */
  /** 산토리니 — 남부 에게해. 아테네 아님 */
  santorini: '3576',
  /** 사파 — 라오까이. 하노이·주 id 아님 */
  sapa: '36146',
  /** 삿포로 — 홋카이도. hokkaido와 같은 641. 현 id 아님 */
  sapporo: '641',
  /** 시애틀 — 워싱턴 */
  seattle: '511',
  /** 세렝게티 — 마라(탄자니아). 나이로비 825 아님 */
  serengeti: '7704',
  /** 세비야 — 안달루시아. 미국 세비야·주 id 아님 */
  seville: '1350',
  /** 상하이 — type City. 푸둥·공항 아님 */
  shanghai: '2',
  /** 스리자야와르데네푸라코테 — 서부 주. 콜롬보·주 id 아님 */
  'sri-jayawardenapura': '59888',
  /** 스톡홀름 — 스웨덴. 주 id·알란다 아님 */
  stockholm: '420',
  /**
   * R17 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 타지마할은 아그라. 병마용은 시안. 빅토리아 폭포는 리빙스턴. 우붓은 보류.
   */
  /** 타이베이 — 대만. 신베이 아님 */
  taipei: '617',
  /** 타지마할 — 아그라. 델리·타지 호텔 아님 */
  'taj-mahal': '3318',
  /** 병마용 — 시안. 베이징 아님 */
  'terracotta-army': '10',
  /** 토론토 — 온타리오. 호주 토론토 아님 */
  toronto: '461',
  /** 울란바토르 — 몽골. 내몽골 아님 */
  ulaanbaatar: '483',
  /** 우수아이아 — 티에라 델 푸에고. 부에노스아이레스 아님 */
  ushuaia: '3400',
  /** 밴쿠버 — 브리티시컬럼비아. 미국 워싱턴 밴쿠버 아님 */
  vancouver: '476',
  /** 방비엥 — 비엔티안주. 비엔티안 시 아님 */
  'vang-vieng': '35797',
  /** 바라나시 — 우타르프라데시. 다른 인도 도시 아님 */
  varanasi: '3622',
  /** 베니스 — 베네토. 미국 플로리다·캘리포니아 아님 */
  venice: '688',
  /** 빅토리아 폭포 — 리빙스턴(잠비아 남부). 짐바브웨 빅토리아폴스 아님 */
  'victoria-falls': '7388',
  /**
   * R18 (2026-11-07). 목록 destinationInputValue가 그 여행지인 도시만.
   * 와디 럼은 와디럼. 장가계는 목록 장자제. 빈은 비엔나. 비엔티안은 비엔티엔.
   */
  /** 빈 — 오스트리아. 미국 버지니아 아님 */
  vienna: '651',
  /** 비엔티안 — 라오스. 방비엥·비엔티안주 아님 */
  vientiane: '486',
  /** 와디 럼 — 요르단. 페트라 19741·아카바 아님. 목록 도시는 와디럼 */
  'wadi-rum': '42662',
  /** 바르샤바 — 폴란드. 미국 바르샤바 아님 */
  warsaw: '293',
  /** 워싱턴 DC — 콜롬비아 특별구. 워싱턴주·시애틀 아님 */
  'washington-dc': '26363',
  /** 옐로나이프 — 노스웨스트 준주. 에드먼턴 아님 */
  yellowknife: '6524',
  /** 요코하마 — 가나가와. 도쿄·오사카 아님 */
  yokohama: '271',
  /** 자그레브 — 크로아티아. 스플리트·플리트비체 아님 */
  zagreb: '1418',
  /** 체르마트 — 발레주. 인터라켄·제네바 아님 */
  zermatt: '3157',
  /** 장가계 — 후난(목록 장자제). 창사·공원 아님 */
  zhangjiajie: '27',
  /** 취리히 — 취리히주. 미국 취리히 아님 */
  zurich: '434',
};

/**
 * MRT·Trip 모두 일반 호텔 재고가 사실상 없거나 CTA 오매핑 위험 — empty UX 기대치 하향.
 * (군사·무인·크루즈/연구 · 오매핑 city · 예약 불가 단건 등)
 * QA 2026-07-22: christmas `93327` 오매핑 · chuuk · persepolis(시라즈 포함 Trip 0) · timbuktu
 * · nauru/kiribati/yap/cocos — 허브 city 확정·목록 0~극소 (세션 잔존 방지용 city 유지)
 */
export const TRIPCOM_HOTEL_SPARSE_INVENTORY_SLUGS = new Set([
  'antarctica',
  'diego-garcia',
  'midway-atoll',
  'pitcairn-islands',
  'kerguelen-islands',
  'chuuk',
  'christmas-island',
  'cocos-islands',
  'persepolis',
  'timbuktu',
  'nauru',
  'kiribati',
  'yap',
]);

/**
 * @param {{ slug?: string } | null | undefined} location
 * @returns {string}
 */
function getLocationSlugKey(location) {
  return String(location?.slug || '')
    .trim()
    .toLowerCase();
}

/**
 * @param {{ slug?: string } | null | undefined} location
 * @returns {boolean}
 */
export function isTripcomHotelSparseInventoryLocation(location) {
  const slug = getLocationSlugKey(location);
  return Boolean(slug) && TRIPCOM_HOTEL_SPARSE_INVENTORY_SLUGS.has(slug);
}

/**
 * Summary 숙소 empty 문구 · CTA 라벨 (MRT 결과 0건).
 * API 장애는 {@link getTripcomHotelErrorCopy}.
 *
 * @param {{ slug?: string } | null | undefined} location
 * @returns {{ title: string, subtitle: string, cta: string }}
 */
export function getTripcomHotelEmptyCopy(location) {
  const slug = getLocationSlugKey(location);
  if (slug === 'persepolis') {
    return {
      title: i18n.t('home.tripcomStay.empty.persepolis.title'),
      subtitle: i18n.t('home.tripcomStay.empty.persepolis.subtitle'),
      cta: i18n.t('home.tripcomStay.empty.persepolis.cta'),
    };
  }
  if (isTripcomHotelSparseInventoryLocation(location)) {
    return {
      title: i18n.t('home.tripcomStay.empty.sparse.title'),
      subtitle: i18n.t('home.tripcomStay.empty.sparse.subtitle'),
      cta: i18n.t('home.tripcomStay.empty.sparse.cta'),
    };
  }
  return {
    title: i18n.t('home.tripcomStay.empty.default.title'),
    subtitle: i18n.t('home.tripcomStay.empty.default.subtitle'),
    cta: i18n.t('home.tripcomStay.empty.default.cta'),
  };
}

/**
 * Summary 숙소 error 문구 · CTA 라벨 (Edge/MRT 호출 실패).
 * 지역 특수 empty override는 적용하지 않음 — 장애 ≠ 재고 없음.
 *
 * @returns {{ title: string, subtitle: string, cta: string }}
 */
export function getTripcomHotelErrorCopy() {
  return {
    title: i18n.t('home.tripcomStay.error.title'),
    subtitle: i18n.t('home.tripcomStay.error.subtitle'),
    cta: i18n.t('home.tripcomStay.error.cta'),
  };
}

/**
 * 제휴에서 받은 트립닷컴 호텔 목록 URL 전체 (선택).
 * city ID만으로 충분하면 {@link PLANNER_TRIPCOM_HOTEL_CITY_IDS}를 쓴다.
 *
 * @example
 * PLANNER_TRIPCOM_HOTEL_OVERRIDES.fukuoka = 'https://kr.trip.com/hotels/list?city=248&…';
 */
export const PLANNER_TRIPCOM_HOTEL_OVERRIDES = {
  // fukuoka: 'https://kr.trip.com/hotels/list?...',
};

/**
 * Trip.com KR 사이트 홈 (항공/호텔 딥링크 아님).
 * @param {{ campaign?: string, locationName?: string }} [options]
 * @returns {string}
 */
export function getTripcomHomeUrl(options = {}) {
  const partnerLocale = options.partnerLocale ?? getTripcomPartnerLocale();
  const origin = resolveTripcomSiteOrigin(partnerLocale);
  const params = new URLSearchParams({
    locale: partnerLocale,
    curr: resolveTripcomCurrency(partnerLocale),
    Allianceid: TRIPCOM_KR_PARTNER.allianceId,
    SID: TRIPCOM_KR_PARTNER.sid,
  });
  if (options.campaign) params.set('trip_sub1', options.campaign);
  if (options.locationName) params.set('trip_sub2', options.locationName);
  return `${origin}/?${params.toString()}`;
}

/**
 * Trip.com 기차표(KTX 등) 제휴 URL.
 * 12Go는 동남아·KR Pass(외국인) 중심이라, 국내 명승·축제는 트립닷컴 기차 랜딩을 쓴다.
 *
 * @param {{ campaign?: string, locationName?: string, partnerLocale?: 'ko-KR' | 'en-US' }} [options]
 * @returns {string}
 */
export function getTripcomTrainUrl(options = {}) {
  const partnerLocale = options.partnerLocale ?? getTripcomPartnerLocale();
  const origin = resolveTripcomSiteOrigin(partnerLocale);
  const params = new URLSearchParams({
    locale: partnerLocale,
    curr: resolveTripcomCurrency(partnerLocale),
    Allianceid: TRIPCOM_KR_PARTNER.allianceId,
    SID: TRIPCOM_KR_PARTNER.sid,
  });
  params.set('trip_sub1', options.campaign || '축제·명승 기차표');
  if (options.locationName) params.set('trip_sub2', options.locationName);
  return `${origin}/trains/?${params.toString()}`;
}

/** Klook 사이트 홈 제휴 URL */
export function getKlookSiteHomeUrl() {
  return getKlookAffiliateUrl(KLOOK_SITE_HOME_TARGET);
}

/** 플래너 항공권 추적 (trip_sub1·trip_sub3) */
export const TRIPCOM_FLIGHT_TRACKING = {
  sub1PlannerFlight: '플래너 항공권',
  sub1PlannerFlightMobile: '플래너 항공권 모바일',
  sub1PlannerPreTravelFlight: '플래너 필수준비 항공권 검색 일반',
  sub1ChatFlight: '채팅 항공권',
  sub1GlobeFlightCinema: '홈 항공 시네마',
  sub1StayModalFlight: '홈 숙소 모달',
  sub1EventDetailFlight: '행사상세 항공+숙소',
  sub3StayModalFlightHotel: 'D18887227',
  sub3EventDetailFlightHotel: 'D18887227',
  sub3PlannerFlight: 'D17104488',
  sub3PlannerPreTravelFlight: 'D17159522',
  sub3ChatFlight: 'D17104488',
};

/** 제휴 항공 검색 배너 (iframe) — 데스크톱 900×200 / 모바일 320×480 */
export const TRIPCOM_FLIGHT_AD = {
  adId: 'S17104971',
  mobileAdId: 'S17158794',
  width: 900,
  height: 200,
  mobileWidth: 320,
  mobileHeight: 480,
  // Trip.com 모바일 partners/ad iframe이 3rd-party 인증 오류(Authentication failed)로 빈 박스가 됨 → 네이티브 CTA 전환
  mobileIframeUsable: false,
};

/** 제휴 호텔 검색 배너 (iframe) — 데스크톱 900×200 / 모바일 320×480 */
export const TRIPCOM_HOTEL_AD = {
  adId: 'S18836274',
  mobileAdId: 'S18836330',
  width: 900,
  height: 200,
  mobileWidth: 320,
  mobileHeight: 480,
};

/** 숙소 찾기 Trip.com 추적 (trip_sub1) */
export const TRIPCOM_HOTEL_TRACKING = {
  emptyResult: '숙소찾기 빈결과',
  emptyResultMobile: '숙소찾기 빈결과 모바일',
  lowInventory: '숙소찾기 저재고',
  listFooter: '숙소찾기 목록하단',
  fullScreen: '숙소찾기 전체화면',
  plannerOverride: '플래너 숙소 오버라이드',
};

/** 선택 일정에 요금 있는 MRT 숙소가 이 개수 이하면 목록 하단 Trip.com CTA (≤5) */
export const MRT_STAY_LOW_COUNT = 5;

/** 한국 출발 기본 공항 — Trip `dAirportCode` */
export const TRIPCOM_DEFAULT_DEPARTURE_AIRPORT = 'ICN';

/**
 * 출발 미지정 시 Trip 출발 공항 — 국내선 도착(CJU·PUS 등)이면 김포.
 * @param {string | null | undefined} arrivalIata
 * @returns {string}
 */
export function resolveTripcomDefaultDepartureIata(arrivalIata) {
  return isKoreaDomesticDestIata(arrivalIata) ? 'GMP' : TRIPCOM_DEFAULT_DEPARTURE_AIRPORT;
}

/**
 * 플래너·배너용 도착 IATA (단일 또는 복수 공항의 linkHub).
 *
 * @param {Record<string, unknown> | null | undefined} location
 * @param {{ essentialGuide?: Record<string, unknown> | null }} [options]
 * @returns {string | null}
 */
export function getPlannerFlightArrivalIata(location, options = {}) {
  return resolvePlannerFlightArrivalIata(location, options);
}

/**
 * 플래너 Trip.com 항공 검색 기본 출·도착 — 국내 장소는 ICN→ICN·서울권 동일 대도시권이면 비움.
 *
 * @param {Record<string, unknown> | null | undefined} location
 * @param {{ essentialGuide?: Record<string, unknown> | null, departureIata?: string, arrivalIata?: string }} [options]
 * @returns {{ departureIata: string | null, arrivalIata: string | null, usable: boolean }}
 */
export function resolvePlannerTripcomFlightPrefill(location, options = {}) {
  const arrivalIata = normalizeTripcomIata(
    options.arrivalIata || getPlannerFlightArrivalIata(location, options),
  );
  const domesticKoreaPlace = isDomesticKoreaLocationForTourApi(location);
  const explicitDepart = normalizeTripcomIata(options.departureIata);
  let departureIata = explicitDepart;
  if (!departureIata && !domesticKoreaPlace) {
    departureIata = normalizeTripcomIata(
      resolveDefaultFlightOriginIataForLocation(location, options),
    );
  }

  if (!arrivalIata) {
    return { departureIata: null, arrivalIata: null, usable: false };
  }

  if (departureIata) {
    const sameAirport =
      departureIata === arrivalIata || areMetroCoterminalAirports(departureIata, arrivalIata);
    if (sameAirport) {
      if (domesticKoreaPlace) {
        departureIata = null;
      } else {
        return { departureIata: null, arrivalIata: null, usable: false };
      }
    }
  }

  if (domesticKoreaPlace) {
    return { departureIata: departureIata || null, arrivalIata, usable: true };
  }

  const usable = Boolean(
    departureIata && shouldShowTripcomPackageFlightHotelLink(departureIata, arrivalIata),
  );
  if (!usable) {
    return { departureIata: null, arrivalIata: null, usable: false };
  }
  return { departureIata, arrivalIata, usable: true };
}

function resolveTripcomFlightTracking(options = {}) {
  const { tracking } = options;

  if (tracking === 'chat-flight') {
    return {
      sub1: TRIPCOM_FLIGHT_TRACKING.sub1ChatFlight,
      sub3: TRIPCOM_FLIGHT_TRACKING.sub3ChatFlight,
    };
  }

  if (tracking === 'planner-pre-travel') {
    return {
      sub1: TRIPCOM_FLIGHT_TRACKING.sub1PlannerPreTravelFlight,
      sub3: TRIPCOM_FLIGHT_TRACKING.sub3PlannerPreTravelFlight,
    };
  }

  if (tracking === 'planner-flight-mobile') {
    return {
      sub1: TRIPCOM_FLIGHT_TRACKING.sub1PlannerFlightMobile,
      sub3: TRIPCOM_FLIGHT_TRACKING.sub3PlannerFlight,
    };
  }

  if (tracking === 'globe-flight-cinema') {
    return {
      sub1: TRIPCOM_FLIGHT_TRACKING.sub1GlobeFlightCinema,
      sub3: TRIPCOM_FLIGHT_TRACKING.sub3PlannerFlight,
    };
  }

  if (tracking === 'stay-modal-flight') {
    return {
      sub1: TRIPCOM_FLIGHT_TRACKING.sub1StayModalFlight,
      sub3: TRIPCOM_FLIGHT_TRACKING.sub3StayModalFlightHotel,
    };
  }

  if (tracking === 'event-detail-flight') {
    return {
      sub1: TRIPCOM_FLIGHT_TRACKING.sub1EventDetailFlight,
      sub3: TRIPCOM_FLIGHT_TRACKING.sub3EventDetailFlightHotel,
    };
  }

  return {
    sub1: TRIPCOM_FLIGHT_TRACKING.sub1PlannerFlight,
    sub3: TRIPCOM_FLIGHT_TRACKING.sub3PlannerFlight,
  };
}

/**
 * Trip.com 항공 제휴 URL (항공 홈 또는 제휴 ad iframe).
 *
 * @param {Record<string, unknown> | null | undefined} location
 * @param {{
 *   essentialGuide?: Record<string, unknown> | null,
 *   mode?: 'flights' | 'ad' | 'packages',
 *   adId?: string,
 *   departureIata?: string,
 *   arrivalIata?: string,
 *   tracking?: 'planner-flight-mobile' | 'planner-pre-travel' | 'globe-flight-cinema' | 'chat-flight' | 'stay-modal-flight' | 'event-detail-flight',
 *   departDate?: string,
 *   returnDate?: string,
 *   tripType?: 'RT' | 'OW' | 'rt' | 'ow' | 'roundtrip' | 'oneway',
 *   adultCount?: number,
 *   childCount?: number,
 *   partnerLocale?: string,
 * }} [options]
 * @returns {string}
 */
export function buildTripcomPlannerFlightUrl(location, options = {}) {
  const { mode = 'flights', adId = TRIPCOM_FLIGHT_AD.adId, departureIata } = options;
  const arrivalOverride = normalizeTripcomIata(options.arrivalIata);
  const { sub1, sub3 } = resolveTripcomFlightTracking(options);
  const partnerLocale =
    options.partnerLocale ?? getTripcomPartnerLocale();
  const origin = resolveTripcomSiteOrigin(partnerLocale);

  const params = new URLSearchParams({
    Allianceid: TRIPCOM_KR_PARTNER.allianceId,
    SID: TRIPCOM_KR_PARTNER.sid,
    trip_sub1: sub1,
    locale: partnerLocale,
    curr: resolveTripcomCurrency(partnerLocale),
    trip_sub3: sub3,
  });

  const prefill = resolvePlannerTripcomFlightPrefill(location, {
    ...options,
    arrivalIata: arrivalOverride || undefined,
    departureIata,
  });
  const arriveCode = prefill.usable
    ? prefill.arrivalIata
    : arrivalOverride
      ? normalizeTripcomIata(arrivalOverride)
      : null;
  let depart = prefill.usable
    ? prefill.departureIata
    : normalizeTripcomIata(departureIata) || null;
  if (arriveCode && depart && areMetroCoterminalAirports(depart, arriveCode)) {
    depart = null;
  }
  if (depart) {
    params.set('dAirportCode', depart);
    params.set('dcity', depart.toLowerCase());
  }
  if (arriveCode) {
    params.set('aAirportCode', arriveCode);
    params.set('acity', arriveCode.toLowerCase());
  }

  const departDate = normalizeTripcomFlightYmd(options.departDate);
  const returnDate = normalizeTripcomFlightYmd(options.returnDate);
  const tripType = resolveTripcomFlightTripType(options, departDate, returnDate);
  const isRoundTrip = tripType === 'RT';
  if (departDate) {
    params.set('ddate', departDate);
  }
  if (isRoundTrip && returnDate && (!departDate || returnDate > departDate)) {
    params.set('rdate', returnDate);
  }
  if (departDate) {
    params.set('tripType', isRoundTrip ? 'RT' : 'OW');
    params.set('triptype', isRoundTrip ? 'rt' : 'ow');
  }

  const adults = Number(options.adultCount);
  const adultQty = Number.isFinite(adults) && adults > 0
    ? Math.min(8, Math.max(1, Math.floor(adults)))
    : 1;
  if (Number.isFinite(adults) && adults > 0) {
    params.set('adult', String(adultQty));
    params.set('quantity', String(adultQty));
  } else if (departDate) {
    params.set('adult', '1');
    params.set('quantity', '1');
  }
  const children = Number(options.childCount);
  if (Number.isFinite(children) && children >= 0) {
    const childQty = Math.min(8, Math.floor(children));
    params.set('child', String(childQty));
    params.set('childqty', String(childQty));
  }

  if (mode === 'ad') {
    // Trip.com 제휴 ad iframe은 allianceId/SID/trip_sub1 등 공식 발급 파라미터만 전달
    const adParams = new URLSearchParams({
      Allianceid: TRIPCOM_KR_PARTNER.allianceId,
      SID: TRIPCOM_KR_PARTNER.sid,
      trip_sub1: sub1,
    });
    return `${origin}/partners/ad/${adId}?${adParams.toString()}`;
  }

  if (mode === 'packages') {
    const hotelCheckIn = normalizeTripcomFlightYmd(options.checkIn ?? options.departDate);
    const hotelCheckOut = normalizeTripcomFlightYmd(options.checkOut ?? options.returnDate);
    if (departDate) {
      params.set('dDate', departDate);
    } else if (hotelCheckIn) {
      params.set('dDate', hotelCheckIn);
    }
    if (returnDate && (!departDate || returnDate > departDate)) {
      params.set('rDate', returnDate);
      params.set('tripWay', 'round-trip');
    } else if (hotelCheckOut) {
      params.set('rDate', hotelCheckOut);
      params.set('tripWay', hotelCheckIn && hotelCheckOut > hotelCheckIn ? 'round-trip' : 'one-way');
    } else {
      params.set('tripWay', 'one-way');
    }
    if (hotelCheckIn) params.set('iDate', hotelCheckIn);
    if (hotelCheckOut) params.set('oDate', hotelCheckOut);
    if (depart) params.set('dportCode', depart);
    if (arriveCode) params.set('aportCode', arriveCode);
    params.set('room', '1');
    params.set('infants', '0');
    params.set('showPassenger', '1');
    params.set('classType', 'Y');
    params.set('needdirect', 'false');
    params.set('isOversea', '1');
    params.set('sourceFrom', 'IBUFlt_tickbox');

    const hotelCityId = getTripcomHotelCityIdForLocation(location);
    if (hotelCityId) params.set('htlProvinceId', hotelCityId);

    const destinationName = String(
      location?.name_en || location?.name || location?.name_ko || '',
    ).trim();
    if (destinationName) params.set('destinationName', destinationName);

    const packagesOrigin = resolveTripcomSiteOrigin(partnerLocale, { surface: 'packages' });
    return `${packagesOrigin}/packages/list?${params.toString()}`;
  }

  // /flights/ 홈은 항공+호텔 검색박스라 출도착이 비거나 이전 검색이 남음.
  if (depart && arriveCode) {
    const ticketsDates = resolveTripcomFlightTicketsDates({
      tripType: options.tripType ?? options.tripWay,
      departDate,
      returnDate,
    });
    params.set('ddate', ticketsDates.ddate);
    params.set('tripType', ticketsDates.tripType);
    params.set('triptype', ticketsDates.tripType.toLowerCase());
    if (ticketsDates.rdate) {
      params.set('rdate', ticketsDates.rdate);
    } else {
      params.delete('rdate');
    }
    if (!params.get('quantity')) {
      params.set('adult', '1');
      params.set('quantity', '1');
    }
    params.set('class', 'y');
    return buildTripcomFlightTicketsHref(origin, depart, arriveCode, params);
  }

  return `${origin}/flights/?${params.toString()}`;
}

/** @param {unknown} value @returns {string | null} */
function normalizeTripcomIata(value) {
  const code = String(value || '').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

/**
 * @param {{ tripType?: unknown, tripWay?: unknown }} options
 * @param {string | null} departDate
 * @param {string | null} returnDate
 * @returns {'RT' | 'OW'}
 */
function resolveTripcomFlightTripType(options, departDate, returnDate) {
  const raw = String(options?.tripType ?? options?.tripWay ?? '')
    .trim()
    .toLowerCase();
  if (['ow', 'oneway', 'one-way', 'oway'].includes(raw)) return 'OW';
  if (['rt', 'roundtrip', 'round-trip', 'round'].includes(raw)) return 'RT';
  if (returnDate && departDate && returnDate > departDate) return 'RT';
  return 'OW';
}

/** @param {unknown} value @returns {string | null} YYYY-MM-DD */
function normalizeTripcomFlightYmd(value) {
  const s = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return s;
}

/** 도착 공항 미지정 시 기본 항공권 URL (하위 호환) */
export const PLANNER_TRIPCOM_FLIGHTS_URL = buildTripcomPlannerFlightUrl(null);

/**
 * @param {{ slug?: string, name?: string } | null | undefined} location
 * @returns {string | null} Trip.com city ID
 */
export function getTripcomHotelCityIdForLocation(location) {
  if (!location) return null;
  const slug = (location.slug || '').toLowerCase();
  if (slug && Object.prototype.hasOwnProperty.call(PLANNER_TRIPCOM_HOTEL_CITY_IDS, slug)) {
    const id = PLANNER_TRIPCOM_HOTEL_CITY_IDS[slug];
    return id != null && String(id).trim() ? String(id).trim() : null;
  }
  const name = (location.name || '').trim();
  if (name && Object.prototype.hasOwnProperty.call(PLANNER_TRIPCOM_HOTEL_CITY_IDS, name)) {
    const id = PLANNER_TRIPCOM_HOTEL_CITY_IDS[name];
    return id != null && String(id).trim() ? String(id).trim() : null;
  }
  return null;
}

/**
 * @param {{ slug?: string, name?: string } | null | undefined} location
 * @returns {string | null} 등록된 전체 http URL
 */
function getTripcomHotelFullOverrideUrl(location) {
  if (!location) return null;
  const slug = (location.slug || '').toLowerCase();
  if (slug && Object.prototype.hasOwnProperty.call(PLANNER_TRIPCOM_HOTEL_OVERRIDES, slug)) {
    const u = PLANNER_TRIPCOM_HOTEL_OVERRIDES[slug];
    return typeof u === 'string' && u.startsWith('http') ? u : null;
  }
  const name = (location.name || '').trim();
  if (name && Object.prototype.hasOwnProperty.call(PLANNER_TRIPCOM_HOTEL_OVERRIDES, name)) {
    const u = PLANNER_TRIPCOM_HOTEL_OVERRIDES[name];
    return typeof u === 'string' && u.startsWith('http') ? u : null;
  }
  return null;
}

/**
 * 기존 호텔 URL에 날짜·인원·제휴 파라미터를 병합 (오버라이드 전체 URL용).
 * @param {string} baseUrl
 * @param {{ checkIn?: string, checkOut?: string, campaign?: string, adultCount?: number, childCount?: number }} options
 */
function mergeTripcomHotelStayParams(baseUrl, options = {}) {
  const partnerLocale = options.partnerLocale ?? getTripcomPartnerLocale();
  try {
    const url = new URL(baseUrl);
    url.hostname = new URL(
      resolveTripcomSiteOrigin(partnerLocale, { surface: 'hotels' }),
    ).hostname;
    if (!url.searchParams.has('Allianceid')) {
      url.searchParams.set('Allianceid', TRIPCOM_KR_PARTNER.allianceId);
    }
    if (!url.searchParams.has('SID')) {
      url.searchParams.set('SID', TRIPCOM_KR_PARTNER.sid);
    }
    url.searchParams.set('locale', partnerLocale);
    if (!url.searchParams.has('curr')) {
      url.searchParams.set('curr', resolveTripcomCurrency(partnerLocale));
    }
    if (options.campaign) url.searchParams.set('trip_sub1', options.campaign);
    if (options.checkIn) url.searchParams.set('checkIn', String(options.checkIn));
    if (options.checkOut) url.searchParams.set('checkOut', String(options.checkOut));
    const adults = Number(options.adultCount);
    if (Number.isFinite(adults) && adults > 0) {
      url.searchParams.set('adult', String(Math.min(8, adults)));
    }
    const children = Number(options.childCount);
    if (Number.isFinite(children) && children >= 0) {
      url.searchParams.set('children', String(Math.min(8, children)));
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}

/**
 * MRT 숙소 빈 결과·미취급·저재고 시 Trip.com 호텔 검색 (목록 API 아님).
 * `mode: 'list'` → `/hotels/list` 딥링크 · `mode: 'ad'` → partners/ad iframe.
 * city ID({@link PLANNER_TRIPCOM_HOTEL_CITY_IDS}) · `cityName` · 날짜·인원 주입.
 *
 * @param {{ slug?: string, name?: string, name_en?: string, name_ko?: string } | null | undefined} location
 * @param {{
 *   mode?: 'list' | 'ad',
 *   adId?: string,
 *   checkIn?: string,
 *   checkOut?: string,
 *   campaign?: string,
 *   adultCount?: number,
 *   childCount?: number,
 * }} [options]
 * @returns {string}
 */
export function buildTripcomHotelSearchUrl(location, options = {}) {
  const {
    mode = 'list',
    adId = TRIPCOM_HOTEL_AD.adId,
    campaign = TRIPCOM_HOTEL_TRACKING.emptyResult,
  } = options;

  if (mode !== 'ad') {
    const fullOverride = getTripcomHotelFullOverrideUrl(location);
    if (fullOverride) {
      return mergeTripcomHotelStayParams(fullOverride, { ...options, campaign });
    }
  }

  const displayName = String(
    location?.name || location?.name_ko || location?.name_en || '',
  ).trim();
  /** Trip 검색은 영문명·짧은 지명이 더 잘 맞는 경우가 많음 */
  const searchName = String(
    location?.name_en || location?.name || location?.name_ko || '',
  ).trim();
  const cityId = getTripcomHotelCityIdForLocation(location);
  const partnerLocale = options.partnerLocale ?? getTripcomPartnerLocale();
  const origin = resolveTripcomSiteOrigin(partnerLocale, { surface: 'hotels' });
  const params = new URLSearchParams({
    locale: partnerLocale,
    curr: resolveTripcomCurrency(partnerLocale),
    Allianceid: TRIPCOM_KR_PARTNER.allianceId,
    SID: TRIPCOM_KR_PARTNER.sid,
    trip_sub1: campaign,
  });
  if (cityId) params.set('city', cityId);
  if (searchName) {
    params.set('cityName', searchName);
    params.set('searchWord', searchName);
  }
  if (displayName) params.set('trip_sub2', displayName);
  if (options.checkIn) params.set('checkIn', String(options.checkIn));
  if (options.checkOut) params.set('checkOut', String(options.checkOut));
  const adults = Number(options.adultCount);
  if (Number.isFinite(adults) && adults > 0) params.set('adult', String(Math.min(8, adults)));
  const children = Number(options.childCount);
  if (Number.isFinite(children) && children >= 0) {
    params.set('children', String(Math.min(8, children)));
  }
  // Trip 호텔 목록 관례 — 객실 1
  if (mode === 'list') params.set('crn', '1');

  if (mode === 'ad') {
    return `${origin}/partners/ad/${adId}?${params.toString()}`;
  }
  return `${origin}/hotels/list?${params.toString()}`;
}

/**
 * 등록된 여행지만 트립닷컴 호텔 목록으로 연결. 없으면 null → 마이리얼트립 사용.
 * city ID 또는 전체 URL 오버라이드가 있을 때 list URL을 반환한다.
 *
 * @param {{ slug?: string, name?: string } | null | undefined} location
 * @returns {string | null}
 */
export function getTripcomHotelOverrideUrlForLocation(location) {
  if (!location) return null;
  if (getTripcomHotelFullOverrideUrl(location) || getTripcomHotelCityIdForLocation(location)) {
    return buildTripcomHotelSearchUrl(location, {
      mode: 'list',
      campaign: TRIPCOM_HOTEL_TRACKING.plannerOverride,
    });
  }
  return null;
}

