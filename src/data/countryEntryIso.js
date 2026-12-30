/**
 * 장소 slug·국가 표기 → 외교부 country_entry_info.country_iso2
 * 우선순위: slug 규칙 → 국가명 표 → (없으면 공식 블록 숨김)
 */

/** @typedef {{ iso2: string, hideAlarm?: boolean } | null} CountryEntryIsoResolution */

const DOMESTIC_KO = new Set([
  '한국',
  '대한민국',
  'korea',
  'south korea',
  'republic of korea',
]);

const NORTH_KOREA_KO = new Set([
  '북한',
  'north korea',
  "democratic people's republic of korea",
  'dprk',
]);

/** slug → ISO 또는 null(공식 블록 숨김) / hideAlarm(미국 경보 제외 지역) */
/** @type {Record<string, CountryEntryIsoResolution>} */
export const SLUG_COUNTRY_ENTRY_ISO = {
  'hong-kong': { iso2: 'HK' },
  macau: { iso2: 'MO' },
  guam: { iso2: 'GU' },
  hawaii: { iso2: 'US', hideAlarm: true },
  honolulu: { iso2: 'US', hideAlarm: true },
  maui: { iso2: 'US', hideAlarm: true },
  oahu: { iso2: 'US', hideAlarm: true },
  edinburgh: { iso2: 'GB' },
  saipan: null,
  tinian: null,
  'san-jose-tinian': null,
  vatican: null,
  'bora-bora': null,
  tahiti: null,
  greenland: null,
  'new-caledonia': null,
  bermuda: null,
  'midway-atoll': null,
  'pitcairn-islands': null,
  'falkland-islands': null,
  'st-helena': { iso2: 'SH' },
  ascension: { iso2: 'SH' },
  'ascension-island': { iso2: 'SH' },
  'koh-lipe': { iso2: 'TH' },
  'diego-garcia': null,
  'la-reunion': null,
  'kerguelen-islands': null,
  antarctica: null,
  'sahara-desert': null,
  pyongyang: null,
};

/**
 * @param {string | null | undefined} value
 */
function normLabel(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** @param {string} key */
function normMapKey(key) {
  return normLabel(key);
}

/** @type {Record<string, string>} */
export const COUNTRY_LABEL_TO_ISO2 = {
  과테말라: 'GT',
  guatemala: 'GT',
  괌: 'GU',
  guam: 'GU',
  그리스: 'GR',
  greece: 'GR',
  그린란드: 'GL',
  greenland: 'GL',
  나우루: 'NR',
  nauru: 'NR',
  남극: 'AQ',
  antarctica: 'AQ',
  남아프리카공화국: 'ZA',
  'south africa': 'ZA',
  네덜란드: 'NL',
  netherlands: 'NL',
  네팔: 'NP',
  nepal: 'NP',
  노르웨이: 'NO',
  norway: 'NO',
  뉴질랜드: 'NZ',
  'new zealand': 'NZ',
  뉴칼레도니아: 'NC',
  'new caledonia': 'NC',
  대만: 'TW',
  taiwan: 'TW',
  덴마크: 'DK',
  denmark: 'DK',
  독일: 'DE',
  germany: 'DE',
  라오스: 'LA',
  laos: 'LA',
  라트비아: 'LV',
  latvia: 'LV',
  러시아: 'RU',
  russia: 'RU',
  루마니아: 'RO',
  romania: 'RO',
  룩셈부르크: 'LU',
  luxembourg: 'LU',
  리투아니아: 'LT',
  lithuania: 'LT',
  마다가스카르: 'MG',
  madagascar: 'MG',
  마카오: 'MO',
  macau: 'MO',
  macao: 'MO',
  말레이시아: 'MY',
  malaysia: 'MY',
  말리: 'ML',
  mali: 'ML',
  멕시코: 'MX',
  mexico: 'MX',
  모로코: 'MA',
  morocco: 'MA',
  모리셔스: 'MU',
  mauritius: 'MU',
  몬테네그로: 'ME',
  montenegro: 'ME',
  몰디브: 'MV',
  maldives: 'MV',
  몰타: 'MT',
  malta: 'MT',
  몽골: 'MN',
  mongolia: 'MN',
  미국: 'US',
  usa: 'US',
  'united states': 'US',
  'united states of america': 'US',
  '미드웨이 환초': 'UM',
  'midway atoll': 'UM',
  미얀마: 'MM',
  myanmar: 'MM',
  '미크로네시아 연방': 'FM',
  'federated states of micronesia': 'FM',
  micronesia: 'FM',
  바누아투: 'VU',
  vanuatu: 'VU',
  바티칸: 'VA',
  'vatican city': 'VA',
  vatican: 'VA',
  바하마: 'BS',
  bahamas: 'BS',
  방글라데시: 'BD',
  bangladesh: 'BD',
  버뮤다: 'BM',
  bermuda: 'BM',
  베네수엘라: 'VE',
  venezuela: 'VE',
  베트남: 'VN',
  vietnam: 'VN',
  벨기에: 'BE',
  belgium: 'BE',
  '보스니아 헤르체고비나': 'BA',
  'bosnia and herzegovina': 'BA',
  볼리비아: 'BO',
  bolivia: 'BO',
  부탄: 'BT',
  bhutan: 'BT',
  '북마리아나 제도': 'MP',
  'northern mariana islands': 'MP',
  북마케도니아: 'MK',
  'north macedonia': 'MK',
  불가리아: 'BG',
  bulgaria: 'BG',
  브라질: 'BR',
  brazil: 'BR',
  브루나이: 'BN',
  brunei: 'BN',
  사모아: 'WS',
  samoa: 'WS',
  사우디아라비아: 'SA',
  'saudi arabia': 'SA',
  사하라: 'EH',
  sahara: 'EH',
  세르비아: 'RS',
  serbia: 'RS',
  세이셸: 'SC',
  seychelles: 'SC',
  '솔로몬 제도': 'SB',
  'solomon islands': 'SB',
  스리랑카: 'LK',
  'sri lanka': 'LK',
  스웨덴: 'SE',
  sweden: 'SE',
  스위스: 'CH',
  switzerland: 'CH',
  스코틀랜드: 'GB',
  scotland: 'GB',
  스페인: 'ES',
  spain: 'ES',
  슬로바키아: 'SK',
  slovakia: 'SK',
  슬로베니아: 'SI',
  slovenia: 'SI',
  싱가포르: 'SG',
  singapore: 'SG',
  아랍에미리트: 'AE',
  uae: 'AE',
  'united arab emirates': 'AE',
  아르메니아: 'AM',
  armenia: 'AM',
  아르헨티나: 'AR',
  argentina: 'AR',
  아이슬란드: 'IS',
  iceland: 'IS',
  아일랜드: 'IE',
  ireland: 'IE',
  아제르바이잔: 'AZ',
  azerbaijan: 'AZ',
  알바니아: 'AL',
  albania: 'AL',
  에스토니아: 'EE',
  estonia: 'EE',
  에콰도르: 'EC',
  ecuador: 'EC',
  에티오피아: 'ET',
  ethiopia: 'ET',
  영국: 'GB',
  uk: 'GB',
  'united kingdom': 'GB',
  'great britain': 'GB',
  '영국령 세인트 헬레나': 'SH',
  'st. helena': 'SH',
  'saint helena': 'SH',
  '영국령 인도양 지역': 'IO',
  'british indian ocean territory': 'IO',
  'indian ocean': 'IO',
  오만: 'OM',
  oman: 'OM',
  오스트리아: 'AT',
  austria: 'AT',
  요르단: 'JO',
  jordan: 'JO',
  우간다: 'UG',
  uganda: 'UG',
  우루과이: 'UY',
  uruguay: 'UY',
  우즈베키스탄: 'UZ',
  uzbekistan: 'UZ',
  이란: 'IR',
  iran: 'IR',
  이스라엘: 'IL',
  israel: 'IL',
  이집트: 'EG',
  egypt: 'EG',
  이탈리아: 'IT',
  italy: 'IT',
  인도: 'IN',
  india: 'IN',
  인도네시아: 'ID',
  indonesia: 'ID',
  일본: 'JP',
  japan: 'JP',
  잠비아: 'ZM',
  zambia: 'ZM',
  조지아: 'GE',
  georgia: 'GE',
  중국: 'CN',
  china: 'CN',
  체코: 'CZ',
  'czech republic': 'CZ',
  czechia: 'CZ',
  칠레: 'CL',
  chile: 'CL',
  카보베르데: 'CV',
  'cape verde': 'CV',
  카자흐스탄: 'KZ',
  kazakhstan: 'KZ',
  카타르: 'QA',
  qatar: 'QA',
  캄보디아: 'KH',
  cambodia: 'KH',
  캐나다: 'CA',
  canada: 'CA',
  케냐: 'KE',
  kenya: 'KE',
  코스타리카: 'CR',
  'costa rica': 'CR',
  콜롬비아: 'CO',
  colombia: 'CO',
  쿠바: 'CU',
  cuba: 'CU',
  '쿡 제도': 'CK',
  'cook islands': 'CK',
  크로아티아: 'HR',
  croatia: 'HR',
  키리바시: 'KI',
  kiribati: 'KI',
  키프로스: 'CY',
  cyprus: 'CY',
  탄자니아: 'TZ',
  tanzania: 'TZ',
  태국: 'TH',
  thailand: 'TH',
  터키: 'TR',
  turkey: 'TR',
  튀르키예: 'TR',
  türkiye: 'TR',
  turkiye: 'TR',
  통가: 'TO',
  tonga: 'TO',
  튀니지: 'TN',
  tunisia: 'TN',
  파나마: 'PA',
  panama: 'PA',
  파키스탄: 'PK',
  pakistan: 'PK',
  팔라우: 'PW',
  palau: 'PW',
  페루: 'PE',
  peru: 'PE',
  포르투갈: 'PT',
  portugal: 'PT',
  폴란드: 'PL',
  poland: 'PL',
  '프랑스 남부 연방 영토': 'TF',
  'french southern and antarctic lands': 'TF',
  프랑스: 'FR',
  france: 'FR',
  '프랑스령 레위니옹': 'RE',
  'la reunion': 'RE',
  réunion: 'RE',
  '프랑스령 폴리네시아': 'PF',
  'french polynesia': 'PF',
  피지: 'FJ',
  fiji: 'FJ',
  핀란드: 'FI',
  finland: 'FI',
  필리핀: 'PH',
  philippines: 'PH',
  '핏케언 제도': 'PN',
  'pitcairn islands': 'PN',
  하와이: 'US',
  hawaii: 'US',
  헝가리: 'HU',
  hungary: 'HU',
  호주: 'AU',
  australia: 'AU',
  홍콩: 'HK',
  'hong kong': 'HK',
};

/** @param {string | null | undefined} country @param {string | null | undefined} countryEn */
export function isDomesticKoreaCountry(country, countryEn) {
  return DOMESTIC_KO.has(normLabel(country)) || DOMESTIC_KO.has(normLabel(countryEn));
}

/** @param {string | null | undefined} country @param {string | null | undefined} countryEn */
export function isNorthKoreaCountry(country, countryEn) {
  return NORTH_KOREA_KO.has(normLabel(country)) || NORTH_KOREA_KO.has(normLabel(countryEn));
}

/**
 * @param {string | null | undefined} label
 * @returns {string | null}
 */
export function iso2FromCountryLabel(label) {
  const key = normMapKey(label);
  if (!key) return null;
  return COUNTRY_LABEL_TO_ISO2[key] || null;
}

/**
 * @param {{ slug?: string | null, country?: string | null, countryEn?: string | null }} input
 * @returns {CountryEntryIsoResolution}
 */
export function resolveCountryEntryIso({ slug, country, countryEn } = {}) {
  const slugKey = normLabel(slug);
  if (slugKey && Object.prototype.hasOwnProperty.call(SLUG_COUNTRY_ENTRY_ISO, slugKey)) {
    return SLUG_COUNTRY_ENTRY_ISO[slugKey];
  }

  if (isDomesticKoreaCountry(country, countryEn) || isNorthKoreaCountry(country, countryEn)) {
    return null;
  }

  if (normLabel(country) === '하와이' || normLabel(countryEn) === 'hawaii') {
    return { iso2: 'US', hideAlarm: true };
  }

  const iso =
    iso2FromCountryLabel(country)
    || iso2FromCountryLabel(countryEn);
  if (!iso) return null;
  return { iso2: iso, hideAlarm: false };
}