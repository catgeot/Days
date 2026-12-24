import { TRAVEL_SPOTS } from '../pages/Home/data/travelSpots.js';
import { KEYWORD_SYNONYMS } from '../pages/Home/data/keywordData.js';
import {
  resolveTravelSpotFromSearchQuery,
  resolveTravelSpotFromLocation,
} from './travelSpotResolve.js';
import { isCebuGenericDetailUsage } from './cebuKoreanPlaceGuard.js';
import { extractStatedDomesticRegionFromUserText } from '../pages/Home/lib/mooniKoreaFestivalTurn.js';
export { resolveDepartureLabelFromChat } from './resolveDepartureIataFromChat.js';

const MOONI_PLACEHOLDERS = new Set(['', 'mooni', 'new session', 'scanning...']);

const VIBE_TERMS = ['조용', '한적', '고요', 'quiet', 'peaceful', '힐링', '느긋', '한가'];
const ISLAND_TERMS = ['섬', 'island', '아일랜드', '제도'];

/** 출발지·경로 질문 — 「서울에서 어떻게 가?」 등은 목적지 재해석하지 않음 */
const ACCESS_ROUTE_QUERY =
  /어떻게\s*가|가는\s*(?:길|방법|법)|교통편|이동\s*(?:방법|수단)|how\s*to\s*get/i;

/** 출발 허브 — access_route·ferry·출발 직접입력 시 목적지 재바인딩에서 제외 */
const DEPARTURE_HUB_SLUGS = new Set([
  'seoul',
  'incheon',
  'busan',
  'jeju',
  'kimpo',
  'lombok',
  'bali',
  'manila',
  'singapore',
  'bangkok',
  'london',
  'tokyo',
  'osaka',
  'hong-kong',
  'taipei',
  'kuala-lumpur',
  'jakarta',
  'sydney',
  'melbourne',
  'auckland',
  'dubai',
  'paris',
  'frankfurt',
  'los-angeles',
  'new-york',
]);

/** MOONi 「가는 방법」직접입력 — 출발지만 적은 짧은 발화 */
const DEPARTURE_ONLY_FRAGMENT =
  /^[\p{L}\p{N}\s.'-]{1,40}$/u;

const EN_DEST_QUERY_PATTERNS = [
  /(?:want to|wanna|plan(?:ning)? to|going to|travel(?:ing)? to|trip to|visit(?:ing)?)\s+(.+)/i,
  /(?:destination(?: is|:)?|where(?: should I| to)? go(?: for a trip)?)\s+(.+)/i,
];

const ALREADY_ACCESS_SHAPED_KO =
  /(?:에서\s*어떻게|어떻게\s*가|가는\s*(?:길|방법))/iu;

const ALREADY_ACCESS_SHAPED_EN =
  /(?:how\s*to\s*get|getting\s*to|from\s+[\p{L}])/iu;

const SCORE_GAP_FOR_SINGLE_WINNER = 8;

const DESTINATION_SWITCH_INTENT =
  /(?:바꿔|바꿈|바꿀|갈게|가려고|가고\s*싶|이번(?:엔|에는)|대신|말고)|(?:으로|로)\s*(?:바꿔|갈게|갈\b)|(?:여행|일정).*(?:짜|추천|정리)/iu;

const DESTINATION_TOPIC_INTENT =
  /가볼|맛집|일정|여행|관광|숙소|코스|추천|페리|휴양|스노클|체험|카페|해변|박\s*\d|nights?|itinerary|things\s+to\s+do|where\s+to\s+eat/i;

const KOREAN_PLACE_TRAILING_PARTICLE =
  /(?:으로|로|에|은|는|이|가|와|과|랑|하고|에서|까지|부터|을|를|의|도|만)$/u;

/** spot.keywords 부분일치 금지 — 「역사나 문화적으로…」→ 로마·베를린·델리 오탐 */
const GENERIC_KEYWORD_MATCH_BLOCKLIST = new Set(
  [
    '역사',
    '문화',
    '자연',
    '휴양',
    '액티비티',
    '낭만',
    '도시',
    '모험',
    '섬',
    '여행',
    '관광',
    '겨울여행',
    '가족여행',
    '신혼여행',
    '효도여행',
    '배낭여행',
    '미식',
    '설경',
    '벚꽃',
    '단풍',
  ].map((k) => k.replace(/\s+/g, '').toLowerCase())
);

/** Theme/season keywords are not destinations — 「겨울 여행」 must not bind 삿포로. */
const THEME_KEYWORD_SUFFIX_RE = /(?:여행|미식|설경|벚꽃|단풍)$/u;

/**
 * @param {unknown} keyword
 */
export function isGenericMooniDestinationKeyword(keyword) {
  const compact = String(keyword ?? '')
    .replace(/\s+/g, '')
    .toLowerCase();
  if (!compact || compact.length < 2) return true;
  // 「국내여행」은 제주·서귀포 키워드라서 막으면 「한옥마을」이 친퀘테레로 단독 확정된다.
  if (compact === '국내여행') return false;
  if (GENERIC_KEYWORD_MATCH_BLOCKLIST.has(compact)) return true;
  return THEME_KEYWORD_SUFFIX_RE.test(compact);
}

function removeSpaces(str) {
  return String(str ?? '').replace(/\s+/g, '').toLowerCase();
}

function isMooniPlaceholder(destination) {
  return MOONI_PLACEHOLDERS.has(String(destination ?? '').trim().toLowerCase());
}

/**
 * Catalog slug 없는 세션 목적지(강원 등). 이전 확정 slug로 되돌리지 않는다.
 * @param {{ slug?: string | null, name?: string | null, lat?: number | null, lng?: number | null, country?: string | null }} confirmed
 */
function nameOnlySessionBound(confirmed) {
  const name = String(confirmed?.name ?? '').trim();
  if (!name || isMooniPlaceholder(name)) return null;
  return {
    slug: null,
    name,
    lat: confirmed?.lat ?? null,
    lng: confirmed?.lng ?? null,
    country: confirmed?.country ?? null,
  };
}

function spotToCandidate(spot, score = 1, reason = 'lookup') {
  return {
    slug: spot.slug,
    name: spot.name,
    lat: spot.lat,
    lng: spot.lng,
    score,
    reason,
  };
}

function normalizeQueryFragment(fragment) {
  const trimmed = String(fragment ?? '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  return KEYWORD_SYNONYMS[lower] || KEYWORD_SYNONYMS[removeSpaces(lower)] || trimmed;
}

function looksLikeThemeQuery(text) {
  const lower = String(text ?? '').toLowerCase();
  const hasVibe = VIBE_TERMS.some((t) => lower.includes(t));
  const hasIsland = ISLAND_TERMS.some((t) => lower.includes(t));
  return hasVibe || hasIsland;
}

function buildHighResult(spot, score, source) {
  return {
    slug: spot.slug,
    name: spot.name,
    lat: spot.lat ?? null,
    lng: spot.lng ?? null,
    confidence: 'high',
    candidates: [spotToCandidate(spot, score, source)],
    source,
  };
}

/**
 * Catalog slug 없는 국내 권역(강원 등) — 이전 도시 slug로 덮지 않음.
 * @param {string} name
 */
function buildHighNameResult(name) {
  const label = String(name || '').trim();
  return {
    slug: null,
    name: label,
    lat: null,
    lng: null,
    confidence: 'high',
    candidates: [
      {
        slug: null,
        name: label,
        lat: null,
        lng: null,
        score: label.length + 20,
        reason: 'region',
      },
    ],
    source: 'lookup',
  };
}

/**
 * @param {object | null | undefined} spot
 * @param {string} region
 */
function sessionBoundMatchesDomesticRegion(spot, region) {
  const needle = String(region || '').trim();
  if (!spot || !needle) return false;
  const hay = [spot.name, spot.name_en, spot.country, spot.region]
    .map((v) => String(v || ''))
    .join(' ');
  return hay.includes(needle);
}

/**
 * @param {ReturnType<typeof resolveDestinationFromChat>} catalog
 * @param {string} userText
 * @param {object | null} sessionBound
 */
function applyDomesticRegionDestination(catalog, userText, sessionBound) {
  const region = extractStatedDomesticRegionFromUserText(userText);
  if (!region) return catalog;

  const reason = catalog?.candidates?.[0]?.reason;
  const catalogNameHit =
    catalog?.confidence === 'high' &&
    catalog?.slug &&
    (reason === 'name' || reason === 'query');
  if (catalogNameHit) return catalog;

  if (sessionBoundMatchesDomesticRegion(sessionBound, region) && catalog?.slug) {
    return catalog;
  }

  return buildHighNameResult(region);
}

function buildLowResult(candidates, source) {
  return {
    slug: null,
    name: null,
    lat: null,
    lng: null,
    confidence: 'low',
    candidates: candidates.slice(0, 3),
    source,
  };
}

function stripPlaceQueryParticles(fragment) {
  let s = String(fragment ?? '').trim();
  for (let i = 0; i < 3 && s; i += 1) {
    const next = s.replace(KOREAN_PLACE_TRAILING_PARTICLE, '').trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

function stripPlaceQueryForLookup(query) {
  const normalized = normalizeQueryFragment(query);
  const stripped = stripPlaceQueryParticles(normalized);
  return stripped || normalized;
}

function sortHitsByTextOrder(text, hits) {
  const hay = String(text ?? '');
  const order = (hit) => {
    const labels = [hit.spot?.name, hit.spot?.name_en].filter(Boolean);
    let best = hay.length + 1;
    for (const label of labels) {
      const idx = hay.indexOf(String(label).trim());
      if (idx >= 0 && idx < best) best = idx;
    }
    return best;
  };
  return [...hits].sort((a, b) => order(a) - order(b) || b.score - a.score);
}

function emptyResult() {
  return {
    slug: null,
    name: null,
    lat: null,
    lng: null,
    confidence: 'none',
    candidates: [],
    source: null,
  };
}

/** MOONi 등 slug 미바인딩 세션에서 목적지 해석이 필요한지 */
export function shouldResolveDestination(destination) {
  return true;
}

export function isAccessRouteQuery(text) {
  return ACCESS_ROUTE_QUERY.test(String(text ?? '').trim());
}

/**
 * bound + 「가는 방법」출발 직접입력: 「마닐라」→「마닐라에서 어떻게 가?」 (목적지 오인 방지)
 *
 * @param {string} text
 * @param {{ accessDockActive?: boolean, locale?: string }} [options]
 */
export function normalizeAccessDepartureUserText(
  text,
  { accessDockActive = false, locale = 'ko' } = {},
) {
  const trimmed = String(text ?? '').trim();
  if (!accessDockActive || !trimmed) return trimmed;
  if (isAccessRouteQuery(trimmed) || isFerryRouteQuery(trimmed)) return trimmed;
  const isEn = String(locale).slice(0, 2).toLowerCase() === 'en';
  if (isEn ? ALREADY_ACCESS_SHAPED_EN.test(trimmed) : ALREADY_ACCESS_SHAPED_KO.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.length > 48 || trimmed.includes('?')) return trimmed;
  if (!DEPARTURE_ONLY_FRAGMENT.test(trimmed)) return trimmed;
  return isEn ? `how to get from ${trimmed}?` : `${trimmed}에서 어떻게 가?`;
}

/** 페리·배 출발지 질문 — 「롬복에서 배」 등은 bound slug 유지 */
const FERRY_ROUTE_QUERY =
  /(?:페리|ferry|쾌속선|보트|speedboat|배\s*티켓|(?:에서|→)\s*배(?:\s|$|[?!.]))/i;

export function isFerryRouteQuery(text) {
  return FERRY_ROUTE_QUERY.test(String(text ?? '').trim());
}

/**
 * trip destination + confirmedDestination 메시지에서 세션 바인딩 slug를 복원한다.
 */
export function resolveSessionBoundSpot(currentDestination = '', chatHistory = []) {
  if (!isMooniPlaceholder(currentDestination)) {
    const fromTrip = resolveTravelSpotFromLocation(currentDestination)?.spot;
    if (fromTrip) return fromTrip;
    const region = extractStatedDomesticRegionFromUserText(currentDestination);
    if (region) {
      return nameOnlySessionBound({ name: String(currentDestination).trim() || region });
    }
  }

  for (let i = chatHistory.length - 1; i >= 0; i -= 1) {
    const confirmed = chatHistory[i]?.confirmedDestination;
    if (!confirmed) continue;
    const slug = String(confirmed.slug ?? '').trim();
    if (slug) {
      const fromSlug = TRAVEL_SPOTS.find((s) => s.slug === slug);
      if (fromSlug) return fromSlug;
    }
    const fromName = resolveTravelSpotFromLocation(confirmed.name)?.spot;
    if (fromName) return fromName;
    const nameOnly = nameOnlySessionBound(confirmed);
    if (nameOnly) return nameOnly;
  }

  return null;
}

function isDepartureHubSpot(spot) {
  if (!spot?.slug) return false;
  return DEPARTURE_HUB_SLUGS.has(String(spot.slug).toLowerCase());
}

function filterDepartureHubs(resolved, excludeDeparture) {
  if (!excludeDeparture) return resolved;
  return {
    ...resolved,
    hits: resolved.hits.filter(({ spot }) => !isDepartureHubSpot(spot)),
  };
}

/** bound 목적지와 다른 이름·쿼리 적중이 있으면 출발 허브 필터를 우회해 재바인딩 */
function tryRebindSessionDestination(text, sessionBound) {
  if (!sessionBound) return null;
  const { hits, overflow } = resolveDirectHits(text);
  if (overflow) return null;
  const distinct = hits.filter((h) => h.spot.slug !== sessionBound.slug);
  if (!distinct.length) return null;

  const trimmed = String(text ?? '').trim();
  const switchIntent = DESTINATION_SWITCH_INTENT.test(trimmed);
  const topicIntent = DESTINATION_TOPIC_INTENT.test(trimmed);
  const strong = distinct.filter((h) => h.reason === 'name' || h.reason === 'query');

  if (strong.length === 1) {
    const hit = strong[0];
    if (switchIntent || topicIntent) {
      return { kind: 'high', spot: hit.spot, score: hit.score };
    }
    if (!isDepartureHubSpot(hit.spot) && !DEPARTURE_ONLY_FRAGMENT.test(trimmed)) {
      return { kind: 'high', spot: hit.spot, score: hit.score };
    }
    return null;
  }

  if (strong.length > 1 && (switchIntent || topicIntent)) {
    return {
      kind: 'low',
      candidates: strong.map(({ spot, score, reason }) =>
        spotToCandidate(spot, score, reason || 'lookup'),
      ),
    };
  }
  return null;
}

/**
 * 발화·히스토리에서 여행지 slug 후보를 해석한다 (홈 검색 SSOT 재사용).
 */
export function resolveDestinationFromChat(userText, chatHistory = [], currentDestination = '') {
  const sessionBound = resolveSessionBoundSpot(currentDestination, chatHistory);

  const currentText = String(userText ?? '').trim();
  const accessRoute = isAccessRouteQuery(currentText);
  const ferryRoute = isFerryRouteQuery(currentText);
  const departureFromCtx = /(?:에서\s*출발|출발해서|from\s+)/i.test(currentText);
  const allowHubFilterBypass =
    !departureFromCtx &&
    (DESTINATION_SWITCH_INTENT.test(currentText) ||
      DESTINATION_TOPIC_INTENT.test(currentText));
  const excludeDepartureHub =
    accessRoute ||
    (sessionBound && ferryRoute) ||
    (sessionBound &&
      DEPARTURE_ONLY_FRAGMENT.test(currentText) &&
      !looksLikeThemeQuery(currentText) &&
      !allowHubFilterBypass);

  if (!currentText) {
    return sessionBound ? buildHighResult(sessionBound, 10, 'bound') : emptyResult();
  }

  if (sessionBound && (accessRoute || ferryRoute)) {
    return buildHighResult(sessionBound, 10, 'bound');
  }

  const currentResolved = filterDepartureHubs(
    resolveDirectHits(currentText),
    excludeDepartureHub,
  );
  if (currentResolved.overflow) {
    return applyDomesticRegionDestination(buildLowResult([], 'lookup'), currentText, sessionBound);
  }
  if (currentResolved.hits.length === 1) {
    return applyDomesticRegionDestination(
      {
        ...buildHighResult(
          currentResolved.hits[0].spot,
          currentResolved.hits[0].score,
          'lookup',
        ),
        candidates: [
          spotToCandidate(
            currentResolved.hits[0].spot,
            currentResolved.hits[0].score,
            currentResolved.hits[0].reason || 'lookup',
          ),
        ],
      },
      currentText,
      sessionBound,
    );
  }
  if (currentResolved.hits.length > 1) {
    return applyDomesticRegionDestination(
      buildLowResult(
        currentResolved.hits.map(({ spot, score, reason }) =>
          spotToCandidate(spot, score, reason || 'lookup'),
        ),
        'lookup',
      ),
      currentText,
      sessionBound,
    );
  }

  if (accessRoute && sessionBound) {
    return buildHighResult(sessionBound, 10, 'bound');
  }
  if (accessRoute) {
    return emptyResult();
  }

  if (looksLikeThemeQuery(currentText)) {
    return applyDomesticRegionDestination(emptyResult(), currentText, sessionBound);
  }

  const rebind = tryRebindSessionDestination(currentText, sessionBound);
  if (rebind?.kind === 'high') {
    return applyDomesticRegionDestination(
      buildHighResult(rebind.spot, rebind.score, 'lookup'),
      currentText,
      sessionBound,
    );
  }
  if (rebind?.kind === 'low') {
    return applyDomesticRegionDestination(
      buildLowResult(rebind.candidates, 'lookup'),
      currentText,
      sessionBound,
    );
  }

  // bound 세션 — 이번 턴 질문에 새 목적지가 없을 때만 유지 (출발지·가는법은 위에서 처리)
  if (sessionBound) {
    return applyDomesticRegionDestination(
      buildHighResult(sessionBound, 10, 'bound'),
      currentText,
      sessionBound,
    );
  }

  return applyDomesticRegionDestination(emptyResult(), currentText, sessionBound);
}

function resolveDirectHits(text) {
  const raw = collectDirectLookupHits(text);
  const nameHits = raw.filter((h) => h.reason === 'name' || h.reason === 'query');

  if (nameHits.length > 3) {
    return { hits: [], overflow: true };
  }

  const pool =
    nameHits.length > 0 ? sortHitsByTextOrder(text, nameHits) : [...raw].sort((a, b) => b.score - a.score);

  if (pool.length <= 1) {
    return { hits: pool, overflow: false };
  }

  if (nameHits.length > 0) {
    return { hits: pool.slice(0, 3), overflow: false };
  }

  if (pool[0].score >= pool[1].score + SCORE_GAP_FOR_SINGLE_WINNER) {
    return { hits: [pool[0]], overflow: false };
  }
  return { hits: pool.slice(0, 3), overflow: false };
}

function collectDirectLookupHits(text) {
  const queries = extractLookupQueries(text);
  const bySlug = new Map();

  for (const query of queries) {
    const lookupQuery = stripPlaceQueryForLookup(query);
    const spot = resolveTravelSpotFromSearchQuery(lookupQuery);
    if (!spot) continue;
    const score = lookupQuery.length + 20;
    const prev = bySlug.get(spot.slug);
    if (!prev || score > prev.score) {
      bySlug.set(spot.slug, { spot, score, reason: 'query' });
    }
  }

  for (const spot of TRAVEL_SPOTS) {
    const names = [spot.name, spot.name_en].filter((n) => n && String(n).trim().length >= 1);
    for (const name of names) {
      if (!textIncludesPlaceName(text, name)) continue;
      const score = Math.max(String(name).length, 1) + 15;
      const prev = bySlug.get(spot.slug);
      if (!prev || score > prev.score || prev.reason === 'keyword') {
        bySlug.set(spot.slug, { spot, score, reason: 'name' });
      }
    }
    const hasNameHit = bySlug.get(spot.slug)?.reason === 'name';
    if (hasNameHit) continue;
    if (looksLikeThemeQuery(text)) continue;
    for (const kw of spot.keywords || []) {
      const compact = String(kw ?? '').replace(/\s+/g, '').toLowerCase();
      if (!compact || compact.length < 2) continue;
      if (isGenericMooniDestinationKeyword(kw)) continue;
      if (!textIncludesPlaceName(text, kw)) continue;
      const score = String(kw).length + 12;
      const prev = bySlug.get(spot.slug);
      if (!prev || score > prev.score) {
        bySlug.set(spot.slug, { spot, score, reason: 'keyword' });
      }
    }
  }

  return [...bySlug.values()];
}

function extractLookupQueries(text) {
  const trimmed = String(text ?? '').trim();
  const out = new Set();
  if (!trimmed) return [];

  out.add(normalizeQueryFragment(trimmed));
  out.add(stripPlaceQueryForLookup(trimmed));

  const patterns = [
    /(.+?)\s*(?:가고\s*싶|여행|가(?:려|고)|갈\s*거|추천|어때)/,
    /(.+?)가고?\s*싶/,
    /(?:가고\s*싶은\s*(?:곳|여행지)(?:은|가)?|목적지(?:는)?|어디(?:로|가)?)\s*(.+)/,
    ...EN_DEST_QUERY_PATTERNS,
  ];
  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match?.[1]?.trim()) {
      const frag = match[1].trim();
      out.add(normalizeQueryFragment(frag));
      out.add(stripPlaceQueryForLookup(frag));
    }
  }

  const compact = removeSpaces(trimmed);
  if (KEYWORD_SYNONYMS[compact]) {
    out.add(KEYWORD_SYNONYMS[compact]);
  }

  return [...out].filter(Boolean);
}

function textIncludesSingleCharPlaceName(haystack, char) {
  const ch = String(char ?? '').trim();
  if (!ch || ch.length !== 1) return false;
  const esc = escapeRegExp(ch);
  if (new RegExp(`(?:^|[·])${esc}(?:[·]|$)`, 'u').test(haystack)) return true;
  if (
    new RegExp(
      `(?:^|[\\s·,，、.!?])${esc}(?:으로|로|에|은|는|이|가|와|과|랑|이랑|하고|에서)(?=$|[\\s·,，、.!?])`,
      'u',
    ).test(haystack)
  ) {
    return true;
  }
  if (new RegExp(`(?:^|[\\s·,，、.!?])${esc}$`, 'u').test(haystack.trim())) return true;
  if (
    new RegExp(
      `(?:^|[\\s·,，、.!?])${esc}\\s+(?:여행|trip|travel|vacation|holiday)`,
      'iu',
    ).test(haystack)
  ) {
    return true;
  }
  return false;
}

function textIncludesCebuPlaceName(haystack) {
  const h = String(haystack ?? '');
  if (isCebuGenericDetailUsage(h)) return false;
  if (/(?:^|[\s·,，、.!?])세부(?:으로|로|에|에서|와|과|랑|이랑)(?=$|[\s·,，、.!?])/u.test(h)) {
    return true;
  }
  if (/(?:^|[\s·,，、.!?])세부\s+(?:여행|관광|자유여행|휴양|배낭)/u.test(h)) {
    return true;
  }
  if (/(?:^|[·])세부(?:[·]|$)/u.test(h)) return true;
  if (/(?:^|[\s·,，、.!?])세부(?=$|[\s·,，、.!?])/u.test(h.trim())) return true;
  return false;
}

function textIncludesPlaceName(haystack, needle) {
  const h = haystack.toLowerCase();
  const n = String(needle).trim().toLowerCase();
  if (!n) return false;
  if (removeSpaces(n) === '세부') {
    return textIncludesCebuPlaceName(haystack);
  }
  if (n.length === 1 && /[\uac00-\ud7a3]/u.test(n)) {
    return textIncludesSingleCharPlaceName(haystack, needle.trim());
  }
  if (n.length < 2) return false;

  if (/^[a-z0-9\s-]+$/i.test(n)) {
    const compact = n.replace(/[\s-]+/g, '');
    if (compact.length <= 3) {
      return new RegExp(`\\b${escapeRegExp(n)}\\b`, 'i').test(haystack);
    }
    const re = new RegExp(`(?:^|[\\s,.!?])${escapeRegExp(n)}(?:$|[\\s,.!?])`, 'i');
    return re.test(haystack) || h.includes(n);
  }

  if (n.includes(' ')) {
    return h.includes(n);
  }

  const compactHay = removeSpaces(haystack);
  const compactNeedle = removeSpaces(n);
  if (compactNeedle.length >= 3 && compactHay.includes(compactNeedle)) {
    return true;
  }

  return h.includes(n);
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectThemeCandidates(text) {
  const lower = text.toLowerCase();
  const hasVibe = VIBE_TERMS.some((t) => lower.includes(t));
  const hasIsland = ISLAND_TERMS.some((t) => lower.includes(t));
  if (!hasVibe && !hasIsland) return [];

  const scored = [];
  for (const spot of TRAVEL_SPOTS) {
    const blob = [
      spot.name,
      spot.name_en,
      spot.desc,
      ...(spot.keywords || []),
      spot.primaryCategory,
      spot.category,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    let score = 0;
    if (hasVibe && VIBE_TERMS.some((t) => blob.includes(t))) score += 3;
    if (hasIsland && (ISLAND_TERMS.some((t) => blob.includes(t)) || blob.includes('섬'))) score += 2;
    if (hasVibe && hasIsland && score >= 4) score += 1;

    if (score >= 3) {
      scored.push(spotToCandidate(spot, score, 'theme'));
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored;
}
