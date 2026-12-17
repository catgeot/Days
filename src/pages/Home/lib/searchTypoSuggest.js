/**
 * Explore typo line. One search_intent call when the gazetteer and Mapbox
 * left no confident name match. Session cap and the in-flight lock sit here
 * so typing (500ms) and Enter share a single Gemini call.
 * Edge limits stay unchanged. A dictionary write failure still shows the line.
 */
import { isSearchTypoSuggestEnabled } from '../../../shared/gateoFeatureFlags.js';
import { isExploreChoseongQuery } from './exploreChoseongMatch.js';
import { isGeminiFeatureLimitError } from './geminiProxyError.js';
import { isLikelyMoodQuery } from './moodSearchIntent.js';
import { normalizeSearchName, placeNameMatchesSearchQuery } from './searchEnterMatch.js';

export const SEARCH_TYPO_SESSION_MAX = 8;
export const SEARCH_TYPO_DEBOUNCE_MS = 500;
export const SEARCH_TYPO_STORAGE_KEY = 'gateo:search-typo:v1';
const SEARCH_TYPO_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SEARCH_TYPO_AI_TIMEOUT_MS = 5500;

let sessionCalls = 0;
/** @type {{ key: string, promise: Promise<object> } | null} */
let active = null;
/** 같은 검색어의 실패는 세션 안에서 다시 부르지 않는다. 성공 캐시와는 따로 둔다. */
const failedByKey = new Map();

export function resetSearchTypoSuggestForTests() {
  sessionCalls = 0;
  active = null;
  failedByKey.clear();
}

/**
 * name·name_en이 입력과 같으면 «○○로 찾으셨나요?»가 아니다.
 * 공백을 빼고 대소문자를 맞춘 뒤 비교한다.
 * @param {string} query
 * @param {object | null | undefined} place
 */
export function typoPlaceMatchesQuery(query, place) {
  const q = normalizeSearchName(query);
  if (!q || !place) return false;
  return [place.name, place.name_en].some((name) => normalizeSearchName(name) === q);
}

function tagPlaceResult(query, result) {
  if (result?.status !== 'place') return result;
  const places = Array.isArray(result.places) && result.places.length
    ? result.places
    : result.place
      ? [result.place]
      : [];
  const place = places[0] || null;
  if (!place) return { status: 'error', code: 'invalid' };
  return {
    ...result,
    place,
    places,
    sameAsQuery: places.length === 1 && typoPlaceMatchesQuery(query, place),
  };
}

/**
 * 무니 오타를 확정할지, 고르게 둘지.
 * 하나로 확정(action open): status가 place이고, 이름·좌표가 있는 곳이 정확히 하나이며, 그 이름이 입력과 같지 않을 때.
 * 카드는 Enter·제안 클릭에서만 연다. 입력 디바운스는 그 교정명을 목록 맨 위에 둔다.
 * 둘 이상이면 고르는 줄. 오류·건너뜀·0곳은 기존 결과 없음.
 * @param {object | null | undefined} hint
 * @returns {{ action: 'open' | 'choose' | 'same' | 'keep', place?: object, places?: object[] }}
 */
export function classifySearchTypoOpening(hint) {
  if (!hint || hint.status !== 'place') return { action: 'keep' };
  const places = (Array.isArray(hint.places) && hint.places.length ? hint.places : hint.place ? [hint.place] : [])
    .filter((place) => {
      const lat = Number(place?.lat);
      const lng = Number(place?.lng);
      return Boolean(place?.name) && Number.isFinite(lat) && Number.isFinite(lng);
    });
  if (places.length >= 2) return { action: 'choose', places };
  if (places.length === 1 && hint.sameAsQuery === true) return { action: 'same', place: places[0] };
  if (places.length === 1) return { action: 'open', place: places[0] };
  return { action: 'keep' };
}

/**
 * 입력과 교정 지명이 다를 때만 카드 위 안내.
 * @param {string} query
 * @param {object | null | undefined} place
 */
export function buildSearchTypoNotice(query, place) {
  const originalQuery = String(query || '').trim();
  const correctedName = String(place?.name || '').trim();
  const correctedNameEn = String(place?.name_en || '').trim();
  if (!originalQuery || !correctedName) return null;
  if (typoPlaceMatchesQuery(originalQuery, place)) return null;
  return { originalQuery, correctedName, correctedNameEn };
}

/**
 * @param {string} query
 * @param {object | null | undefined} place
 */
export function placeWithSearchTypoNotice(query, place) {
  if (!place) return place;
  const searchTypoNotice = buildSearchTypoNotice(query, place);
  if (!searchTypoNotice) return place;
  return { ...place, searchTypoNotice, originalQuery: place.originalQuery || String(query || '').trim() };
}

const SKIP_TYPO_ORIGINAL_KEY = 'gateo:search-typo-original';

/** «원래 검색어로 찾기» — 다음 검색 한 번은 교정 없이. */
export function armSearchTypoOriginal(query) {
  const q = String(query || '').trim();
  try {
    sessionStorage.setItem(SKIP_TYPO_ORIGINAL_KEY, q);
  } catch {
    /* private mode */
  }
  return q;
}

export function readSearchTypoOriginal() {
  try {
    return String(sessionStorage.getItem(SKIP_TYPO_ORIGINAL_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function isSearchTypoOriginalArmed(query) {
  const q = String(query || '').trim();
  return Boolean(q) && readSearchTypoOriginal() === q;
}

export function clearSearchTypoOriginal(query) {
  try {
    const current = String(sessionStorage.getItem(SKIP_TYPO_ORIGINAL_KEY) || '').trim();
    if (!query || current === String(query).trim()) sessionStorage.removeItem(SKIP_TYPO_ORIGINAL_KEY);
  } catch {
    /* private mode */
  }
}

function normalizeTypoQueryKey(query) {
  return String(query || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function defaultStorage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readCachedPlace(storage, key, now) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SEARCH_TYPO_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const row = map?.[key];
    if (!row?.place?.name || !row.savedAt) return null;
    if (now - Number(row.savedAt) > SEARCH_TYPO_TTL_MS) return null;
    return row.place;
  } catch {
    return null;
  }
}

function writeCachedPlace(storage, key, place, now) {
  if (!storage || !place?.name) return;
  try {
    const raw = storage.getItem(SEARCH_TYPO_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[key] = { place, savedAt: now };
    storage.setItem(SEARCH_TYPO_STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('[search-typo] local cache', err);
  }
}

function finiteCoord(value, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > max) return null;
  return n;
}

/**
 * @param {string} query
 * @param {object | null | undefined} source
 * @param {string} [fallbackName]
 */
export function placeFromTypoSource(query, source, fallbackName = '') {
  if (!source || typeof source !== 'object') return null;
  if (source.intent_type && source.intent_type !== 'typo') return null;
  const name = String(source.name || fallbackName || '').trim();
  const lat = finiteCoord(source.lat, 90);
  const lng = finiteCoord(source.lng, 180);
  if (!name || name.length > 40 || lat == null || lng == null) return null;
  const nameEn = String(source.name_en || '').trim() || name;
  return {
    id: `search-${lat}-${lng}`,
    name,
    name_en: nameEn,
    name_ko: name,
    country: String(source.country || '').trim(),
    country_en: String(source.country_en || '').trim(),
    lat,
    lng,
    slug: `search-${lat}-${lng}`,
    source: 'search-typo',
    uiPlace: true,
    type: 'temp-base',
    isCorrected: true,
    originalQuery: String(query || '').trim(),
    kind: 'attraction',
    badge: '명소',
    reason: String(source.reason || '').trim(),
  };
}

function placesFromTypoPayload(query, parsed) {
  if (!parsed || typeof parsed !== 'object') return [];
  if (Array.isArray(parsed.candidates) && parsed.candidates.length > 0) {
    if (parsed.intent_type && parsed.intent_type !== 'typo') return [];
    return parsed.candidates
      .map((item) => placeFromTypoSource(query, { ...item, intent_type: 'typo' }))
      .filter(Boolean);
  }
  const one = placeFromTypoSource(query, parsed);
  return one ? [one] : [];
}

function parseTypoText(query, text) {
  const clean = String(text || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  if (!clean) return [];
  try {
    return placesFromTypoPayload(query, JSON.parse(clean));
  } catch {
    return [];
  }
}

async function readSearchDictionary(query) {
  const { supabase } = await import('../../../shared/api/supabase.js');
  const key = normalizeTypoQueryKey(query);
  const { data, error } = await supabase
    .from('search_dictionary')
    .select('corrected_query, location_data')
    .eq('original_query', key)
    .maybeSingle();
  if (error || !data) return null;
  return placeFromTypoSource(query, data.location_data, data.corrected_query);
}

async function writeSearchDictionary(query, place) {
  const { supabase } = await import('../../../shared/api/supabase.js');
  const { error } = await supabase.rpc('upsert_search_dictionary', {
    p_original_query: normalizeTypoQueryKey(query),
    p_corrected_query: place.name,
    p_location_data: {
      intent_type: 'typo',
      name: place.name,
      name_en: place.name_en,
      country: place.country,
      country_en: place.country_en,
      lat: place.lat,
      lng: place.lng,
      reason: place.reason || '',
    },
  });
  if (error) throw error;
}

async function invokeSearchIntent(query, timeoutMs) {
  const { apiClient } = await import('./apiClient.js');
  let timer;
  try {
    return await Promise.race([
      apiClient.invokeGeminiTask('search_intent', { mode: 'typo', query }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('explore-search-ai-timeout')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function errorResult(err) {
  if (isGeminiFeatureLimitError(err)) return { status: 'error', code: 'limit' };
  return { status: 'error', code: 'failed' };
}

/**
 * Confident rows already match the typed name (exact or one-character, length ≥ 4).
 * Mood and choseong keep their own paths and do not spend this budget.
 * @param {string} query
 * @param {object[] | null | undefined} suggestions
 */
export function suggestionsNeedTypoSuggest(query, suggestions) {
  const q = String(query || '').trim();
  if (q.length < 2) return false;
  if (isLikelyMoodQuery(q) || isExploreChoseongQuery(q)) return false;
  const list = Array.isArray(suggestions) ? suggestions : [];
  if (list.some((item) => placeNameMatchesSearchQuery(q, item))) return false;
  return true;
}

async function runSearchTypoCall(raw, key, storage, deps, now) {
  const invoke = deps.invoke ?? ((query) => invokeSearchIntent(query, deps.timeoutMs ?? SEARCH_TYPO_AI_TIMEOUT_MS));
  const writeDictionary = deps.writeDictionary ?? writeSearchDictionary;
  try {
    const response = await invoke(raw);
    const places = parseTypoText(raw, response?.text);
    if (!places.length) {
      const invalid = { status: 'error', code: 'invalid' };
      failedByKey.set(key, invalid);
      return invalid;
    }
    failedByKey.delete(key);
    const place = places[0];
    if (places.length === 1) {
      writeCachedPlace(storage, key, place, now);
      Promise.resolve(writeDictionary(raw, place)).catch((err) => {
        console.warn('[search-typo] dictionary write', err);
      });
    }
    return tagPlaceResult(raw, { status: 'place', place, places });
  } catch (err) {
    console.warn('[search-typo] search_intent', err);
    const failed = errorResult(err);
    failedByKey.set(key, failed);
    return failed;
  }
}

/**
 * @param {string} query
 * @param {object} [deps]
 * @returns {Promise<{ status: 'skipped' | 'place' | 'error', place?: object, code?: string, cached?: string }>}
 */
export async function requestSearchTypoSuggest(query, deps = {}) {
  const enabled = deps.enabled ?? isSearchTypoSuggestEnabled();
  if (!enabled) return { status: 'skipped' };
  const raw = String(query || '').trim();
  if (!suggestionsNeedTypoSuggest(raw, deps.suggestions)) return { status: 'skipped' };

  const key = normalizeTypoQueryKey(raw);
  const storage = deps.storage ?? defaultStorage();
  const now = typeof deps.now === 'function' ? deps.now() : Date.now();
  const local = readCachedPlace(storage, key, now);
  if (local) return tagPlaceResult(raw, { status: 'place', place: local, cached: 'local' });

  const readDictionary = deps.readDictionary ?? readSearchDictionary;
  let fromDict = null;
  try {
    fromDict = await readDictionary(raw);
  } catch (err) {
    console.warn('[search-typo] dictionary read', err);
  }
  if (fromDict) {
    writeCachedPlace(storage, key, fromDict, now);
    return tagPlaceResult(raw, { status: 'place', place: fromDict, cached: 'dictionary' });
  }

  if (failedByKey.has(key)) return failedByKey.get(key);

  if (active?.key === key) return active.promise;
  if (active) {
    try {
      await active.promise;
    } catch {
      /* the owner returns the visible error */
    }
    const afterWait = readCachedPlace(storage, key, typeof deps.now === 'function' ? deps.now() : Date.now());
    if (afterWait) return tagPlaceResult(raw, { status: 'place', place: afterWait, cached: 'local' });
    if (active?.key === key) return active.promise;
  }

  if (sessionCalls >= SEARCH_TYPO_SESSION_MAX) {
    return { status: 'error', code: 'limit' };
  }

  sessionCalls += 1;
  const promise = runSearchTypoCall(raw, key, storage, deps, now);
  active = { key, promise };
  promise.finally(() => {
    if (active?.promise === promise) active = null;
  });
  return promise;
}

/**
 * requireChoice가 __noResults로 끝날 때 같은 자리에 교정 결과를 붙인다.
 * 플래그가 꺼져 있으면 payload를 그대로 돌려준다.
 * @param {{ __noResults?: boolean, query?: string }} payload
 * @param {object[] | null | undefined} suggestions
 * @param {object} [deps]
 */
export async function attachSearchTypoNoResults(payload, suggestions, deps = {}) {
  const query = String(payload?.query || '').trim();
  const enabled = deps.enabled ?? isSearchTypoSuggestEnabled();
  if (!payload?.__noResults || !enabled) return payload;
  if (deps.searchIntentInvokedThisEnter === true) return payload;
  if (!suggestionsNeedTypoSuggest(query, suggestions)) return payload;
  const typoSuggest = await requestSearchTypoSuggest(query, { ...deps, suggestions, enabled });
  if (!typoSuggest || typoSuggest.status === 'skipped') return payload;
  return { ...payload, typoSuggest };
}

/**
 * Typing waits 500ms. Enter should call requestSearchTypoSuggest directly.
 * @param {string} query
 * @param {(result: object) => void} onResult
 * @param {object} [deps]
 */
export function scheduleSearchTypoSuggest(query, onResult, deps = {}) {
  const delay = Number.isFinite(deps.debounceMs) ? deps.debounceMs : SEARCH_TYPO_DEBOUNCE_MS;
  let cancelled = false;
  const timer = setTimeout(() => {
    requestSearchTypoSuggest(query, deps).then((result) => {
      if (!cancelled) onResult(result);
    }, (err) => {
      console.warn('[search-typo] schedule', err);
      if (!cancelled) onResult({ status: 'error', code: 'failed' });
    });
  }, delay);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}
