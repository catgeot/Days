/**
 * Place YouTube search anchoring + title/snippet relevance (no API calls).
 */

const GENERIC_QUERY_TOKENS = new Set([
  'travel',
  'vlog',
  'tour',
  'trip',
  'guide',
  'hiking',
  'climb',
  'trek',
  '여행',
  '브이로그',
  '관광',
  '등반',
  '트레킹',
]);

const COUNTRY_TOKENS = new Set([
  'korea',
  'south',
  'north',
  'republic',
  'kingdom',
  'states',
  'united',
  'democratic',
  'peoples',
  'arab',
  'emirates',
  '대한민국',
  '한국',
  '일본',
  'japan',
  'china',
  '중국',
  'usa',
  'america',
  '미국',
  'france',
  '프랑스',
  'italy',
  '이탈리아',
  'spain',
  '스페인',
  'germany',
  '독일',
  'uk',
  'britain',
  'england',
  '영국',
  'argentina',
  '아르헨티나',
  'brazil',
  '브라질',
  'chile',
  '칠레',
  'peru',
  '페루',
  'mexico',
  '멕시코',
  'canada',
  '캐나다',
  'australia',
  '호주',
  'new',
  'zealand',
  '뉴질랜드',
  'india',
  '인도',
  'indonesia',
  '인도네시아',
  'thailand',
  '태국',
  'vietnam',
  '베트남',
  'philippines',
  '필리핀',
  'malaysia',
  '말레이시아',
  'singapore',
  '싱가포르',
  'taiwan',
  '대만',
  'egypt',
  '이집트',
  'morocco',
  '모로코',
  'turkey',
  '튀르키예',
  'turkiye',
  'greece',
  '그리스',
  'portugal',
  '포르투갈',
  'netherlands',
  '네덜란드',
  'belgium',
  '벨기에',
  'switzerland',
  '스위스',
  'austria',
  '오스트리아',
  'norway',
  '노르웨이',
  'sweden',
  '스웨덴',
  'finland',
  '핀란드',
  'iceland',
  '아이슬란드',
  'ireland',
  '아일랜드',
  'denmark',
  '덴마크',
  'poland',
  '폴란드',
  'czech',
  '체코',
  'hungary',
  '헝가리',
  'croatia',
  '크로아티아',
  'south africa',
  '남아프리카',
  'kenya',
  '케냐',
  'tanzania',
  '탄자니아',
  'nepal',
  '네팔',
  'sri',
  'lanka',
  '콜롬비아',
  'colombia',
  'ecuador',
  '에콰도르',
  'bolivia',
  '볼리비아',
  'uruguay',
  '우루과이',
  'paraguay',
  '파라과이',
  'venezuela',
  '베네수엘라',
]);

/** ISO 3166-1 alpha-2 from trailing catalog country name (Latin). */
const COUNTRY_REGION = {
  argentina: 'AR',
  australia: 'AU',
  austria: 'AT',
  belgium: 'BE',
  bolivia: 'BO',
  brazil: 'BR',
  cambodia: 'KH',
  canada: 'CA',
  chile: 'CL',
  china: 'CN',
  colombia: 'CO',
  'costa rica': 'CR',
  croatia: 'HR',
  'czech republic': 'CZ',
  czechia: 'CZ',
  denmark: 'DK',
  ecuador: 'EC',
  egypt: 'EG',
  finland: 'FI',
  france: 'FR',
  germany: 'DE',
  greece: 'GR',
  hungary: 'HU',
  iceland: 'IS',
  india: 'IN',
  indonesia: 'ID',
  ireland: 'IE',
  israel: 'IL',
  italy: 'IT',
  japan: 'JP',
  jordan: 'JO',
  kenya: 'KE',
  malaysia: 'MY',
  mexico: 'MX',
  morocco: 'MA',
  nepal: 'NP',
  netherlands: 'NL',
  'new zealand': 'NZ',
  norway: 'NO',
  peru: 'PE',
  philippines: 'PH',
  poland: 'PL',
  portugal: 'PT',
  singapore: 'SG',
  'south africa': 'ZA',
  'south korea': 'KR',
  korea: 'KR',
  spain: 'ES',
  'sri lanka': 'LK',
  sweden: 'SE',
  switzerland: 'CH',
  taiwan: 'TW',
  tanzania: 'TZ',
  thailand: 'TH',
  turkey: 'TR',
  turkiye: 'TR',
  'united kingdom': 'GB',
  'united states': 'US',
  usa: 'US',
  uruguay: 'UY',
  vietnam: 'VN',
};

const LATIN_QUERY_RE = /[A-Za-z\u00C0-\u024F]/;

function normalizeFold(input) {
  return String(input ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function queryTokens(query) {
  return normalizeFold(query)
    .split(' ')
    .filter((t) => t.length >= 2 && !GENERIC_QUERY_TOKENS.has(t));
}

export function isLatinAnchoredCatalogQuery(query) {
  const q = String(query ?? '').trim();
  if (!q || !LATIN_QUERY_RE.test(q)) return false;
  const tokens = queryTokens(q);
  return tokens.some((t) => !COUNTRY_TOKENS.has(t) && /[a-z]/.test(t));
}

export function placeVideoSearchLocale(catalogQuery, viewerLang) {
  const lang = viewerLang === 'en' ? 'en' : 'ko';
  if (!isLatinAnchoredCatalogQuery(catalogQuery)) {
    return { relevanceLanguage: lang, regionCode: lang === 'en' ? 'US' : 'KR' };
  }
  const norm = normalizeFold(catalogQuery);
  let regionCode = 'US';
  for (const [country, code] of Object.entries(COUNTRY_REGION)) {
    if (norm.includes(country)) {
      regionCode = code;
      break;
    }
  }
  return { relevanceLanguage: 'en', regionCode };
}

export function buildAnchoredPrimaryQuery(catalogQuery, viewerLang) {
  const q = String(catalogQuery ?? '').trim();
  if (!q) return '';
  if (isLatinAnchoredCatalogQuery(q)) {
    return `${q} hiking climb travel vlog`.replace(/\s+/g, ' ').trim();
  }
  const lang = viewerLang === 'en' ? 'en' : 'ko';
  if (lang === 'en') return `${q} travel vlog`.replace(/\s+/g, ' ').trim();
  return `${q} 여행 브이로그`.replace(/\s+/g, ' ').trim();
}

/**
 * Local/native script aliases when spot rows have no `name_local` (catalog query is Latin or KO only).
 * Slug keys align with travelSpots-list / placeVideoCatalog.
 */
const PLACE_VIDEO_NATIVE_ALIASES = {
  kyoto: ['京都', 'きょうと'],
  tokyo: ['東京', 'とうきょう'],
  osaka: ['大阪', 'おおさか'],
  nara: ['奈良', 'なら'],
  hiroshima: ['広島', 'ひろしま'],
  fukuoka: ['福岡', 'ふくおか'],
  sapporo: ['札幌', 'さっぽろ'],
  nagoya: ['名古屋', 'なごや'],
  yokohama: ['横浜', 'よこはま'],
  kanazawa: ['金沢', 'かなざわ'],
  okinawa: ['沖縄', 'おきなわ'],
  beijing: ['北京', '北京市'],
  shanghai: ['上海', '上海市'],
  taipei: ['台北', '臺北'],
  hongkong: ['香港'],
  seoul: ['서울', '한양'],
};

function aliasTokenFromLabel(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(s)) return s;
  const folded = normalizeFold(s);
  return folded.length >= 2 ? folded : '';
}

/**
 * @param {{ extraAliases?: string[], slug?: string, searchKeys?: string[] }} opts
 */
export function placeVideoRelevanceAliasExtras(opts = {}) {
  const seen = new Set();
  const out = [];
  const push = (raw) => {
    const tok = aliasTokenFromLabel(raw);
    if (!tok || seen.has(tok)) return;
    seen.add(tok);
    out.push(tok);
  };
  for (const raw of opts.extraAliases ?? []) push(raw);
  const slug = String(opts.slug || '').trim().toLowerCase();
  if (slug && PLACE_VIDEO_NATIVE_ALIASES[slug]) {
    for (const raw of PLACE_VIDEO_NATIVE_ALIASES[slug]) push(raw);
  }
  if (Array.isArray(opts.searchKeys)) {
    for (const raw of opts.searchKeys) push(raw);
  }
  return out;
}

export function buildAnchoredFallbackQuery(catalogQuery) {
  const q = String(catalogQuery ?? '').trim();
  if (!q) return '';
  if (isLatinAnchoredCatalogQuery(q)) {
    return `${q} documentary travel`.replace(/\s+/g, ' ').trim();
  }
  return `${q} travel vlog`.replace(/\s+/g, ' ').trim();
}

/**
 * @param {string} catalogQuery — e.g. "Aconcagua Argentina"
 * @param {{ extraAliases?: string[], slug?: string, searchKeys?: string[] }} [opts]
 */
export function buildPlaceVideoRelevanceAnchor(catalogQuery, opts = {}) {
  const tokens = queryTokens(catalogQuery);
  const required = tokens.filter((t) => !COUNTRY_TOKENS.has(t));
  const fallbacks = required.length ? required : tokens;
  const aliases = new Set(fallbacks);
  for (const a of placeVideoRelevanceAliasExtras(opts)) {
    aliases.add(a);
  }
  return {
    requiredTokens: [...new Set(fallbacks)],
    aliasTokens: [...aliases],
  };
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenInText(text, token) {
  if (!token || token.length < 2) return false;
  if (text.includes(token)) return true;
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/.test(token)) {
    return text.includes(token);
  }
  const re = new RegExp(`(?:^|[\\s#\\[\\(/_,·])${escapeRe(token)}(?:$|[\\s\\]\\)/_,·#])`, 'i');
  return re.test(text);
}

/**
 * @param {{ title?: string, channelTitle?: string, ai_context?: { summary?: string } }} video
 * @param {ReturnType<typeof buildPlaceVideoRelevanceAnchor>} anchor
 */
export function placeVideoMentionsAnchor(video, anchor) {
  if (!anchor?.requiredTokens?.length) return true;
  const summary =
    video?.ai_context && typeof video.ai_context === 'object'
      ? String(video.ai_context.summary ?? '')
      : '';
  const text = normalizeFold(
    `${video?.title ?? ''} ${video?.channelTitle ?? ''} ${summary}`,
  ).trim();
  if (!text) return false;
  const pool = anchor.aliasTokens?.length ? anchor.aliasTokens : anchor.requiredTokens;
  return pool.some((token) => tokenInText(text, token));
}

/**
 * @param {Array<Record<string, unknown>>} videos
 * @param {ReturnType<typeof buildPlaceVideoRelevanceAnchor>} anchor
 */
export function filterRelevantPlaceVideos(videos, anchor) {
  if (!Array.isArray(videos) || !anchor?.requiredTokens?.length) return videos ?? [];
  return videos.filter((v) => placeVideoMentionsAnchor(v, anchor));
}