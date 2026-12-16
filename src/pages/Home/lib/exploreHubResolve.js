/**
 * 탐색창 hub exact — 정착지 공식명(마산·진해 등)은 hub alias보다 정착지 SSOT 우선.
 */
import { listCityAttractionHubs, resolveCityAttractionHub } from './cityAttractionHubs.js';
import { resolveSettlement } from './mapboxSettlementPlaces.js';

const normalizeKey = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');

export function hubQueryIsPrimaryName(query, hub) {
  if (!hub) return false;
  const key = normalizeKey(query);
  if (!key) return false;
  return [hub.name, hub.name_en, hub.hubId].some((k) => normalizeKey(k) === key);
}

/**
 * @param {string} query
 * @returns {object | null}
 */
export function resolveExploreCityHubExact(query) {
  const hub = resolveCityAttractionHub(query);
  if (!hub) return null;
  const settlement = resolveSettlement(query);
  if (
    settlement &&
    normalizeKey(settlement.row.hubId) === normalizeKey(hub.hubId) &&
    !hubQueryIsPrimaryName(query, hub)
  ) {
    return null;
  }
  return hub;
}

const HANGUL_SYLLABLE_BASE = 0xac00;
const HANGUL_SYLLABLE_LAST = 0xac00 + 11172;
const CHO_NIEUN = 2;
const CHO_RIEUL = 5;

function splitHangulSyllable(ch) {
  const code = ch.codePointAt(0);
  if (code < HANGUL_SYLLABLE_BASE || code >= HANGUL_SYLLABLE_LAST) return null;
  const syllable = code - HANGUL_SYLLABLE_BASE;
  return [Math.floor(syllable / 588), Math.floor((syllable % 588) / 28), syllable % 28];
}

function isDomesticKoreaHub(hub) {
  const country = String(hub?.country || '');
  const countryEn = String(hub?.country_en || '').toLowerCase();
  return country === '대한민국' || country.includes('한국') || countryEn.includes('korea');
}

function differsBySingleNieunRieulChoseong(queryChars, nameChars) {
  if (queryChars.length !== nameChars.length) return false;
  let diffs = 0;
  for (let i = 0; i < queryChars.length; i += 1) {
    const querySyllable = splitHangulSyllable(queryChars[i]);
    const nameSyllable = splitHangulSyllable(nameChars[i]);
    if (!querySyllable || !nameSyllable) return false;
    if (querySyllable[1] !== nameSyllable[1] || querySyllable[2] !== nameSyllable[2]) return false;
    if (querySyllable[0] === nameSyllable[0]) continue;
    const choseongs = new Set([querySyllable[0], nameSyllable[0]]);
    if (!choseongs.has(CHO_NIEUN) || !choseongs.has(CHO_RIEUL)) return false;
    diffs += 1;
    if (diffs > 1) return false;
  }
  return diffs === 1;
}

/**
 * 국내 허브와 초성 ㄴ↔ㄹ이 한 글자만 다른 검색어. 강능→강릉.
 * 두 곳 이상이면 고르지 않는다. 공식명 exact는 null (바로 이동·기존 선택 카드 유지).
 * @param {string} query
 * @returns {object | null}
 */
export function matchDomesticHubByLiquidChoseongTypo(query) {
  const key = normalizeKey(query);
  if (!/^[\uac00-\ud7a3]{2,8}$/.test(key)) return null;
  if (resolveCityAttractionHub(key)) return null;
  const queryChars = [...key];
  let match = null;
  for (const hub of listCityAttractionHubs()) {
    if (!isDomesticKoreaHub(hub)) continue;
    const name = normalizeKey(hub.name);
    if (!name || name === key) continue;
    if (!differsBySingleNieunRieulChoseong(queryChars, [...name])) continue;
    if (match) return null;
    match = hub;
  }
  return match;
}
