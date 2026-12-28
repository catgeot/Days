/**
 * 국가(·지역) 단위 입국 보조 SSOT.
 * 전자여행허가 요금·공식 비자/입국카드 링크·속령 예외를 ISO2 키로 둔다.
 * 장소→ISO2 연결은 countryEntryIso.js 가 담당한다.
 */

import { resolveCountryEntryIso } from './countryEntryIso.js';

export const ESTA_OLD_FEE = '$21';
export const ESTA_CURRENT_FEE = '$40.62';
export const ESTA_FEE_SOURCE = 'https://esta.cbp.dhs.gov/esta/';
export const ESTA_FEE_CHECKED_AT = '2026-12-28';

export const UK_ETA_OLD_FEE = '£10';
export const UK_ETA_CURRENT_FEE = '£20';
export const UK_ETA_FEE_SOURCE = 'https://www.gov.uk/eta';
export const UK_ETA_FEE_CHECKED_AT = '2026-12-28';

export const ETIAS_STATUS_COST_KO = '현재 미시행';
export const ETIAS_STATUS_COST_EN = 'Not yet in operation';

export const ETIAS_DESTINATION_ISO2 = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT',
  'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH',
];

/**
 * 본국과 다른 입국 키. 부모 국가 링크·요금을 물려받지 않는다.
 * hideOfficialLinks: 일반 관광 공식 버튼 없음.
 * @type {Record<string, { parentIso2?: string, hideOfficialLinks?: boolean, note: string }>}
 */
export const COUNTRY_ENTRY_REGION_EXCEPTIONS = {
  HK: { parentIso2: 'CN', note: '홍콩은 중국 본토 비자 링크를 쓰지 않는다' },
  MO: { parentIso2: 'CN', note: '마카오는 중국 본토 비자 링크를 쓰지 않는다' },
  GU: { parentIso2: 'US', note: '괌은 미국 ESTA 권역' },
  MP: { parentIso2: 'US', note: '북마리아나는 slug 예외로 공식 블록을 숨긴다' },
  SH: { parentIso2: 'GB', hideOfficialLinks: true, note: '세인트헬레나·어센션은 영국 ETA를 쓰지 않는다' },
  IO: { parentIso2: 'GB', hideOfficialLinks: true, note: '영국령 인도양 지역은 일반 관광 공식 링크 없음' },
};

/** @type {Array<{ iso2: string[], keywords: string[], url: string, label: string, labelEn: string }>} */
export const OFFICIAL_VISA_LINKS = [
  { iso2: ['US', 'GU', 'MP'], keywords: ['ESTA', '미국', '하와이', '괌', '사이판', '뉴욕', '로스앤젤레스', '샌프란시스코', '라스베가스', '시카고', '시애틀'], url: 'https://esta.cbp.dhs.gov/', label: '미국 ESTA 공식 신청', labelEn: 'US ESTA — official application' },
  { iso2: ['KR'], keywords: ['K-ETA', '한국', '대한민국', '서울', '제주'], url: 'https://www.k-eta.go.kr/', label: '한국 K-ETA 공식 신청', labelEn: 'Korea K-ETA — official application' },
  { iso2: ['NZ', 'CK'], keywords: ['NZeTA', '뉴질랜드', '오클랜드', '쿡 제도', '라로통가', '퀸스타운', '크라이스트처치', '웰링턴'], url: 'https://nzeta.immigration.govt.nz/', label: '뉴질랜드 NZeTA 신청', labelEn: 'New Zealand NZeTA application' },
  { iso2: ['CA'], keywords: ['eTA', '캐나다', '밴쿠버', '토론토', '몬트리올', '캘거리', '퀘벡', '옐로나이프'], url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html', label: '캐나다 eTA 신청', labelEn: 'Canada eTA application' },
  { iso2: ['AU'], keywords: ['ETA', '호주', '시드니', '멜버른', '브리즈번', '퍼스', '골드코스트', '케언즈'], url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601', label: '호주 ETA 신청 앱 안내', labelEn: 'Australia ETA app guide' },
  { iso2: ['SG'], keywords: ['SG Arrival', 'SG카드', '싱가포르', '싱가폴'], url: 'https://eservices.ica.gov.sg/sgarrivalcard/', label: '싱가포르 입국 신고서', labelEn: 'Singapore arrival card' },
  { iso2: ['MY'], keywords: ['MDAC', '말레이시아', '코타키나발루', '쿠알라룸푸르', '페낭', '랑카위'], url: 'https://imigresen-online.imi.gov.my/mdac/main', label: '말레이시아 MDAC 등록', labelEn: 'Malaysia MDAC registration' },
  { iso2: ['JP'], keywords: ['Visit Japan', 'VJW', '일본', '도쿄', '오사카', '후쿠오카', '삿포로', '오키나와', '교토', '나고야', '홋카이도'], url: 'https://vjw-lp.digital.go.jp/ko/', label: 'Visit Japan Web (빠른 입국)', labelEn: 'Visit Japan Web (fast track)' },
  { iso2: ['CN'], keywords: ['비자', '중국', '하얼빈', '상하이', '베이징', '북경', '광저우', '선전', '청두', '시안', '항저우', '난징', '칭다오', '다롄', '쿤밍', '구이린'], url: 'https://kr.china-embassy.gov.cn/kor/lsfw/', label: '중국 비자 공식 안내 (주한중국대사관)', labelEn: 'China visa — embassy in Korea' },
  { iso2: ['CN'], keywords: ['visaforchina', 'L Visa', 'e-Visa', '중국', '하얼빈', '상하이', '베이징', '북경', '광저우', '선전'], url: 'https://www.visaforchina.cn/', label: '중국 온라인 비자 신청 (공식)', labelEn: 'China online visa — official portal' },
  { iso2: ['TH'], keywords: ['TDAC', '디지털 입국카드', '태국', '방콕', '카오락', '푸껫', '푸켓', '치앙마이', '파타야', '크라비', '후아힌', '코사무이'], url: 'https://tdac.immigration.go.th/', label: '태국 디지털 입국카드(TDAC)', labelEn: 'Thailand TDAC — official' },
  { iso2: ['TH'], keywords: ['e-Visa', '태국', '방콕', '카오락', '푸껫', '푸켓', '치앙마이', '파타야', '크라비', '후아힌', '코사무이'], url: 'https://www.thaievisa.go.th/', label: '태국 e-Visa 공식 신청', labelEn: 'Thailand e-Visa — official application' },
  { iso2: ['VN'], keywords: ['e-Visa', '베트남', '다낭', '나트랑', '하노이', '호치민', '호찌민', '푸꾸옥', '사파', '달랏', '무이네'], url: 'https://evisa.xuatnhapcanh.gov.vn/', label: '베트남 e-Visa 공식 신청', labelEn: 'Vietnam e-Visa — official application' },
  { iso2: ['ID'], keywords: ['e-VOA', 'e-Visa', '인도네시아', '발리', '자카르타', '롬복', '길리', '족자카르타'], url: 'https://evisa.imigrasi.go.id/', label: '인도네시아 e-VOA 공식 신청', labelEn: 'Indonesia e-VOA — official application' },
  { iso2: ['PH'], keywords: ['eTravel', '이트래블', '필리핀', '세부', '보라카이', '마닐라', '보홀', '팔라완', '클락'], url: 'https://etravel.gov.ph/', label: '필리핀 eTravel (필수)', labelEn: 'Philippines eTravel (required)' },
  { iso2: ['TW'], keywords: ['대만', '타이완', '타이베이', '가오슝', '온라인 입국신고서', '타이중', '타이난', '화롄'], url: 'https://niaspeedy.immigration.gov.tw/webacard/', label: '대만 온라인 입국신고서', labelEn: 'Taiwan online arrival card' },
  { iso2: ['KH'], keywords: ['e-Arrival', '캄보디아', '씨엠립', '프놈펜'], url: 'https://www.arrival.gov.kh/', label: '캄보디아 e-Arrival (도착비자)', labelEn: 'Cambodia e-Arrival (visa on arrival)' },
  { iso2: ['EG'], keywords: ['이집트', '카이로', '다합', '후르가다', '룩소르', '아스완'], url: 'https://www.visa2egypt.gov.eg/eVisa/', label: '이집트 e-Visa 공식 포털', labelEn: 'Egypt e-Visa official portal' },
  { iso2: ['IN'], keywords: ['인도', '뉴델리', '뭄바이', '바라나시', '자이푸르'], url: 'https://indianvisaonline.gov.in/evisa/', label: '인도 e-Visa 공식 신청', labelEn: 'India e-Visa — official application' },
  { iso2: ['KE'], keywords: ['eTA', '케냐', '나이로비', '마사이마라'], url: 'https://www.etakenya.go.ke/', label: '케냐 eTA 공식 신청', labelEn: 'Kenya eTA — official application' },
  { iso2: ETIAS_DESTINATION_ISO2, keywords: ['ETIAS', '유럽', '프랑스', '이탈리아', '스페인', '독일', '스위스', '파리', '로마', '밀라노', '피렌체', '베네치아', '바르셀로나', '마드리드', '뮌헨', '프랑크푸르트', '취리히', '인터라켄', '체르마트'], url: 'https://travel-europe.europa.eu/etias_en', label: '유럽 ETIAS 공식 안내 (현재 미시행)', labelEn: 'Europe ETIAS — official info (not yet in operation)' },
  { iso2: ['LK'], keywords: ['스리랑카', '콜롬보', 'ETA', '캔디', '갈레'], url: 'https://eta.gov.lk/slvisa/', label: '스리랑카 ETA 공식 신청', labelEn: 'Sri Lanka ETA — official application' },
  { iso2: ['TZ'], keywords: ['탄자니아', '잔지바르', '세렝게티', '다르에스살람', '아루샤', '킬리만자로'], url: 'https://visa.immigration.go.tz/', label: '탄자니아 e-Visa 공식 신청', labelEn: 'Tanzania e-Visa — official application' },
  { iso2: ['RU'], keywords: ['러시아', '블라디보스톡', '모스크바', '상트페테르부르크', '이르쿠츠크', '하바롭스크'], url: 'https://electronic-visa.kdmid.ru/', label: '러시아 e-Visa 공식 신청', labelEn: 'Russia e-Visa — official application' },
  { iso2: ['BO'], keywords: ['볼리비아', '라파스', '우유니', '코파카바나'], url: 'https://visas.cancilleria.gob.bo/', label: '볼리비아 온라인 비자(SIV) 신청', labelEn: 'Bolivia online visa (SIV) application' },
  { iso2: ['ZM', 'ZW'], keywords: ['KAZA', '잠비아', '짐바브웨', '빅토리아 폭포', '리빙스턴', '루사카', '하라레'], url: 'https://eservices.zambiaimmigration.gov.zm/', label: 'KAZA 유니비사 (잠비아 e-Visa)', labelEn: 'KAZA Univisa (Zambia e-Visa)' },
  { iso2: ['JO'], keywords: ['요르단', '암만', '페트라', '와디 럼', '아카바', '사해'], url: 'https://jordanpass.jo/', label: '요르단 패스 (비자 면제) 공식 구매', labelEn: 'Jordan Pass (visa waiver) — official purchase' },
  { iso2: ['SC'], keywords: ['세이셸', '마에', '프랄린', '라디그', 'ETA'], url: 'https://seychelles.govtas.com/', label: '세이셸 공식 ETA 신청', labelEn: 'Seychelles official ETA application' },
  { iso2: ['GB'], keywords: ['영국', '런던', '에든버러', 'ETA', '맨체스터', '코츠월드', '옥스퍼드', '스코틀랜드'], url: 'https://www.gov.uk/eta', label: '영국 UK ETA 공식 신청', labelEn: 'UK ETA — official application' },
  { iso2: ['SA'], keywords: ['사우디', '사우디아라비아', '리야드', '제다', '메카', '메디나'], url: 'https://visa.visitsaudi.com/', label: '사우디아라비아 e-Visa 신청', labelEn: 'Saudi Arabia e-Visa application' },
  { iso2: ['LA'], keywords: ['라오스', '비엔티안', '루앙프라방', '방비엥'], url: 'https://laoevisa.gov.la/', label: '라오스 e-Visa 공식 신청', labelEn: 'Laos e-Visa — official application' },
  { iso2: ['NP'], keywords: ['네팔', '카트만두', '포카라', '안나푸르나', '히말라야', '룸비니', '에베레스트', 'EBC', '베이스캠프'], url: 'https://nepaliport.immigration.gov.np/', label: '네팔 온라인 비자 사전 작성', labelEn: 'Nepal online visa pre-registration' },
  { iso2: ['CU'], keywords: ['쿠바', '아바나', '바라데로', '트리니다드', '산티아고데쿠바'], url: 'https://evisacuba.cu/', label: '쿠바 e-Visa(투어리스트 카드) 신청', labelEn: 'Cuba e-Visa (tourist card) application' },
  { iso2: ['MG'], keywords: ['마다가스카르', '안타나나리보', '노시베', '이파티', '모론다바'], url: 'https://evisamada.gov.mg/', label: '마다가스카르 e-Visa 공식 신청', labelEn: 'Madagascar e-Visa — official application' },
];

/**
 * @typedef {{
 *   kind: string,
 *   iso2: string[],
 *   feeDisplay: string,
 *   feeDisplayEn?: string,
 *   staleFees: string[],
 *   status: 'required' | 'not_in_operation',
 *   sourceUrl: string,
 *   checkedAt: string,
 *   matchUrl?: RegExp,
 *   matchText?: RegExp,
 * }} CountryEntryAuthorization
 */

/** @type {CountryEntryAuthorization[]} */
export const COUNTRY_ENTRY_AUTHORIZATIONS = [
  {
    kind: 'ESTA',
    iso2: ['US', 'GU'],
    feeDisplay: ESTA_CURRENT_FEE,
    staleFees: [ESTA_OLD_FEE],
    status: 'required',
    sourceUrl: ESTA_FEE_SOURCE,
    checkedAt: ESTA_FEE_CHECKED_AT,
    matchUrl: /esta\.cbp\.dhs\.gov/i,
    matchText: /\besta\b/i,
  },
  {
    kind: 'UK_ETA',
    iso2: ['GB'],
    feeDisplay: UK_ETA_CURRENT_FEE,
    staleFees: [UK_ETA_OLD_FEE],
    status: 'required',
    sourceUrl: UK_ETA_FEE_SOURCE,
    checkedAt: UK_ETA_FEE_CHECKED_AT,
    matchUrl: /gov\.uk\/(?:eta|guidance\/apply-for-an-electronic-travel)/i,
    matchText: /(?:영국|UK).{0,12}ETA|ETA.{0,12}(?:영국|UK)/i,
  },
  {
    kind: 'ETIAS',
    iso2: ETIAS_DESTINATION_ISO2,
    feeDisplay: ETIAS_STATUS_COST_KO,
    feeDisplayEn: ETIAS_STATUS_COST_EN,
    staleFees: [],
    status: 'not_in_operation',
    sourceUrl: 'https://travel-europe.europa.eu/etias_en',
    checkedAt: '2026-12-28',
    matchUrl: /travel-europe\.europa\.eu\/etias/i,
    matchText: /ETIAS|유럽\s*(전자)?여행허가/i,
  },
];

/**
 * @param {{ slug?: string | null, country?: string | null, countryEn?: string | null, country_en?: string | null }} [location]
 * @returns {string | null}
 */
export function resolveCountryEntryExtraIso2(location = {}) {
  const resolution = resolveCountryEntryIso({
    slug: location?.slug,
    country: location?.country,
    countryEn: location?.countryEn ?? location?.country_en,
  });
  return resolution?.iso2 || null;
}

/**
 * @param {string | null | undefined} iso2
 */
export function getCountryEntryRegionException(iso2) {
  const key = String(iso2 || '').trim().toUpperCase();
  return key ? COUNTRY_ENTRY_REGION_EXCEPTIONS[key] || null : null;
}

/**
 * @param {string | null | undefined} iso2
 */
export function getOfficialVisaLinksForIso2(iso2) {
  const destination = String(iso2 || '').trim().toUpperCase();
  if (!destination) return [];
  const exception = getCountryEntryRegionException(destination);
  if (exception?.hideOfficialLinks) return [];

  const found = [];
  for (const item of OFFICIAL_VISA_LINKS) {
    const isoList = Array.isArray(item.iso2) ? item.iso2 : [];
    if (!isoList.includes(destination)) continue;
    found.push(item);
  }
  return Array.from(new Map(found.map((entry) => [entry.label, entry])).values());
}

/**
 * @param {string | null | undefined} iso2
 */
export function getCountryEntryAuthorizations(iso2) {
  const destination = String(iso2 || '').trim().toUpperCase();
  if (!destination) return [];
  return COUNTRY_ENTRY_AUTHORIZATIONS.filter((row) => row.iso2.includes(destination));
}

/**
 * @param {{ title?: string, url?: string, cost?: string, advice?: string } | null | undefined} item
 * @param {CountryEntryAuthorization} authorization
 */
export function preTravelItemMatchesAuthorization(item, authorization) {
  if (!item || typeof item !== 'object' || !authorization) return false;
  const blob = `${item.title || ''} ${item.advice || ''} ${item.url || ''} ${item.cost || ''}`;
  if (authorization.matchUrl && authorization.matchUrl.test(String(item.url || ''))) return true;
  if (authorization.matchText && authorization.matchText.test(blob)) return true;
  return false;
}

function overlayCostText(cost, authorization, locale) {
  const current = String(cost || '');
  const fee = locale === 'en' && authorization.feeDisplayEn
    ? authorization.feeDisplayEn
    : authorization.feeDisplay;
  if (!fee) return current;
  if (authorization.status === 'not_in_operation') return fee;
  if (!current.trim()) return fee;
  let next = current;
  for (const stale of authorization.staleFees) {
    if (stale && next.includes(stale) && !next.includes(fee)) {
      next = next.split(stale).join(fee);
    }
  }
  if (next !== current) return next;
  if (current === fee) return current;
  const looksLikeFee = /[$£€¥₩]|달러|파운드|USD|GBP/i.test(current);
  if (looksLikeFee) return fee;
  return current;
}

/**
 * 사전 준비 목록 요금을 목적지 국가 표 값으로 덮어쓴다. 원본 배열은 바꾸지 않는다.
 * @param {unknown} items
 * @param {{ slug?: string | null, country?: string | null, countryEn?: string | null, country_en?: string | null } | null} [location]
 * @param {{ locale?: string }} [options]
 */
export function applyCountryEntryFeesToPreTravelItems(items, location = null, options = {}) {
  if (!Array.isArray(items)) return [];
  const iso2 = resolveCountryEntryExtraIso2(location || {});
  const authorizations = getCountryEntryAuthorizations(iso2);
  if (!authorizations.length) {
    return items.map((item) => (item && typeof item === 'object' ? { ...item } : item));
  }
  const locale = String(options.locale || 'ko').toLowerCase().startsWith('en') ? 'en' : 'ko';
  return items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const matched = authorizations.find((authorization) => preTravelItemMatchesAuthorization(item, authorization));
    if (!matched) return { ...item };
    return {
      ...item,
      cost: overlayCostText(item.cost, matched, locale),
    };
  });
}

/**
 * @param {{ label?: string, labelEn?: string } | null | undefined} item
 * @param {string | null | undefined} locale
 */
export function officialVisaLinkLabel(item, locale) {
  if (!item) return '';
  const lang = String(locale || 'ko').toLowerCase();
  return lang.startsWith('en') && item.labelEn ? item.labelEn : (item.label || '');
}
