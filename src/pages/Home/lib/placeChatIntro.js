import { supabase } from '../../../shared/api/supabase.js';
import {
  isPlaceChatIntroKeyAccepted,
  isPlaceChatIntroSummaryAccepted,
} from './placeChatIntroLimits.js';
import { apiClient } from './apiClient.js';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve';
import { MOONI_TOPIC_HINT } from './mooniQuickReplies.js';
import { i18n } from '../../../i18n/config';
import { normalizeAppLocale } from '../../../i18n/constants';
import { getMooniPromptBundle } from '../../../i18n/mooniPromptBundles';
import {
  getLocalizedCountryName,
  getLocalizedPlaceName,
} from '../../../components/PlaceCard/common/locationDisplay';
import {
  isSyntheticOrEmptyPlaceDesc,
  needsPlaceChatIntroHydration,
  shouldEnsurePlaceChatIntroForLocation,
} from './placeDescText.js';
import {
  buildMooniBoundSpotFromLocation,
  formatPlaceChatLabel,
  localizeMooniPlaceLabel,
  normalizeDestinationKey,
} from './mooniPlaceChatLabel.js';
import {
  sanitizeGeminiUserText,
} from '../../../../supabase/functions/_shared/gemini/answerSanitize.mjs';
import {
  buildPlaceChatIntroBareFallbackKeys,
  destinationKeyMatchesBareName,
  introLocaleStorageKeys,
  pickBareFallbackIntroFromRows,
} from './placeChatIntroBareFallback.js';
import { notifyPlaceChatIntroSaved } from './hydratePlaceGalleryOverview.js';
import { settlementIntroUsesParentCityKeyOnly } from './settlementIntroParentOnly.js';
import { shouldAutoGeneratePlaceChatIntro } from '../../../shared/place/placeChatIntroEligibility.js';
import { resolveCanonicalPlaceName } from '../../../data/placeNameAliases.js';
import { gatePlaceChatIntroWriteKey } from '../../../shared/place/placeWriteGate.js';
import {
  PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS,
  assessPlaceChatIntroSummary,
} from './placeChatIntroGuard.js';

export {
  isSyntheticOrEmptyPlaceDesc,
  needsPlaceChatIntroHydration,
  shouldEnsurePlaceChatIntroForLocation,
};

const LS_PREFIX = 'days_place_chat_intro:';
const INTRO_LOCALE_SUFFIX = { en: '@en' };
/** DB에 남은 불합격 행. 교체 RPC 전에는 그 키로 다시 만들지 않는다. */
const rejectedStoredIntroKeys = new Set();

function introLocaleKey(lng = i18n.language) {
  const locale = normalizeAppLocale(lng?.slice?.(0, 2) ?? lng);
  return INTRO_LOCALE_SUFFIX[locale] ?? '';
}

/** DB·localStorage용 destination_key (locale 분리 — #19) */
export function withPlaceChatIntroLocale(destinationKey, lng = i18n.language) {
  const base = normalizeDestinationKey(destinationKey);
  const suffix = introLocaleKey(lng);
  return suffix && base ? `${base}${suffix}` : base;
}

function localStorageKey(destinationKey, lng = i18n.language) {
  return `${LS_PREFIX}${encodeURIComponent(withPlaceChatIntroLocale(destinationKey, lng))}`;
}

// buildMooniBoundSpotFromLocation — displayLabel override when loc.festivalContext is present
export {
  buildMooniBoundSpotFromLocation,
  formatPlaceChatLabel,
  localizeMooniPlaceLabel,
  normalizeDestinationKey,
} from './mooniPlaceChatLabel.js';

function resolveIntroLocale(lng = i18n.language) {
  return normalizeAppLocale(lng?.slice?.(0, 2) ?? lng);
}

const INVALID_DESTINATIONS = new Set(['', 'new session', 'scanning...', 'mooni']);

function isValidIntroDestination(key) {
  const lower = key.trim().toLowerCase();
  return key.length > 0 && !INVALID_DESTINATIONS.has(lower);
}

function rejectedStoredIntroId(destinationKey, lng = i18n.language) {
  return withPlaceChatIntroLocale(destinationKey, lng);
}

function noteRejectedStoredIntro(destinationKey, lng = i18n.language) {
  const id = rejectedStoredIntroId(destinationKey, lng);
  if (id) rejectedStoredIntroKeys.add(id);
}

function clearRejectedStoredIntro(destinationKey, lng = i18n.language) {
  rejectedStoredIntroKeys.delete(rejectedStoredIntroId(destinationKey, lng));
}

function isStoredPlaceChatIntroReadable(destinationKey, summary, extra = {}) {
  const text = String(summary ?? '').trim();
  const key = normalizeDestinationKey(destinationKey);
  if (!text || !key) return false;
  return assessPlaceChatIntroSummary({
    destinationKey: key,
    summary: text,
    placeNames: extra.placeNames,
    countryNames: extra.countryNames,
  }).ok;
}

function removePlaceChatIntroLocal(destinationKey, lng = i18n.language) {
  try {
    localStorage.removeItem(localStorageKey(destinationKey, lng));
  } catch {
    // private mode
  }
}

export function loadPlaceChatIntroLocal(destinationKey, lng = i18n.language, extra = {}) {
  try {
    const raw = localStorage.getItem(localStorageKey(destinationKey, lng));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const s = sanitizeGeminiUserText(typeof parsed?.summary === 'string' ? parsed.summary.trim() : '');
    if (!s || !isPlaceChatIntroSummaryAccepted(s) || !isStoredPlaceChatIntroReadable(destinationKey, s, extra)) {
      removePlaceChatIntroLocal(destinationKey, lng);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

/** 갤러리·카드가 받은 본문이 이 장소를 설명하는지. */
export function isPlaceChatIntroReadableForLocation(location, summary, lng = i18n.language) {
  const text = String(summary ?? '').trim();
  if (!location || !text) return false;
  const keys = buildPlaceChatIntroKeys(location, lng);
  const destinationKey = keys[0] || '';
  if (!destinationKey) return false;
  const identity = typeof location === 'object' ? identityNamesForIntro(location, lng) : {};
  return isStoredPlaceChatIntroReadable(destinationKey, text, identity);
}

export function discardPlaceChatIntroLocalForLocation(location, lng = i18n.language) {
  for (const key of buildPlaceChatIntroKeys(location, lng)) {
    removePlaceChatIntroLocal(key, lng);
  }
  if (!location || typeof location !== 'object') return;
  for (const key of buildPlaceChatIntroBareFallbackKeys(location, lng)) {
    removePlaceChatIntroLocal(key, lng);
  }
}

function visibleIntroText(raw, placeName, destinationKey, extra) {
  const stripped = stripPlaceChatIntroForSummary(raw, placeName);
  if (stripped && isStoredPlaceChatIntroReadable(destinationKey, stripped, extra)) return stripped;
  if (isStoredPlaceChatIntroReadable(destinationKey, raw, extra)) return raw;
  return '';
}

export function savePlaceChatIntroLocal(destinationKey, summary, lng = i18n.language) {
  try {
    localStorage.setItem(
      localStorageKey(destinationKey, lng),
      JSON.stringify({ summary, savedAt: Date.now() })
    );
  } catch {
    // quota / private mode
  }
}

/**
 * place_chat_intro / 채팅 버블에서 장소 써머리에 쓸 본문만 추출.
 * - MOONI_TOPIC_HINT 푸터 제거
 * - 첫 줄이 지명(또는 국가+지명)만이면 제거
 */
export function stripPlaceChatIntroForSummary(text, placeName = '') {
  let body = String(text ?? '').trim();
  if (!body) return '';

  const hints = [
    i18n.t('mooni.chat.topicHint', { lng: 'ko' }),
    i18n.t('mooni.chat.topicHint', { lng: 'en' }),
    String(MOONI_TOPIC_HINT || '').trim(),
  ].filter((h, i, arr) => h && arr.indexOf(h) === i);

  for (const hint of hints) {
    if (body.endsWith(hint)) {
      body = body.slice(0, -hint.length).trim();
      break;
    }
    const idx = body.lastIndexOf(hint);
    if (idx >= 0 && idx >= body.length - hint.length - 8) {
      body = body.slice(0, idx).trim();
      break;
    }
  }

  const nameKeys = [
    normalizeDestinationKey(placeName),
    normalizeDestinationKey(placeName).replace(/^[^\s]+\s+/, ''), // 국가 접두 제거
  ].filter((k, i, arr) => k && arr.indexOf(k) === i);

  const lines = body.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2 && !/[.!?。]$/.test(lines[0]) && lines[0].length < 48) {
    const first = normalizeDestinationKey(lines[0]);
    // 지명 타이틀만 있는 첫 줄 제거 — 문장(마침표)이면 본문으로 유지
    if (nameKeys.some((k) => first === k)) {
      body = lines.slice(1).join('\n').trim();
    }
  }

  return body;
}

/**
 * 조회·저장에 쓸 destination_key 후보 (순서 = 조회 순서).
 * parentCity 있음: `{parentCity} {name}` → `{country} {name}` (PROD 118건) → bare는 fetchBareFallback(동명 1건일 때만).
 * SETTLEMENT_INTRO_PARENT_ONLY_IDS: `{parentCity} {name}`만 — miss 시 빈 설명.
 * parentCity 없음: label/name → `{country} {name}`.
 */
export function buildPlaceChatIntroKeys(locOrName, lng = i18n.language) {
  if (locOrName == null) return [];
  if (typeof locOrName === 'string') {
    const key = normalizeDestinationKey(locOrName);
    return isValidIntroDestination(key) ? [key] : [];
  }

  const locale = resolveIntroLocale(lng);
  const rawName = normalizeDestinationKey(
    getLocalizedPlaceName(locOrName, locale) || locOrName.displayLabel || locOrName.name || '',
  );
  const country = normalizeDestinationKey(
    getLocalizedCountryName(locOrName, locale) || locOrName.country || '',
  );
  const { canonical: name, original: aliasOriginal, aliased } = resolveCanonicalPlaceName(
    rawName,
    country,
    locale,
  );
  const label = normalizeDestinationKey(
    locOrName.displayLabel || formatPlaceChatLabel(locOrName, lng),
  );
  const canonicalLabel =
    country && name && !isPlaceholderCountry(country) && !name.includes(country)
      ? `${country} ${name}`
      : name;
  const parentCity = normalizeDestinationKey(locOrName.parentCity || '');
  const keys = [];
  const push = (k) => {
    const n = normalizeDestinationKey(k);
    if (!isValidIntroDestination(n)) return;
    if (!keys.includes(n)) keys.push(n);
  };

  if (parentCity && name && !name.includes(parentCity)) {
    push(`${parentCity} ${name}`);
    if (
      !settlementIntroUsesParentCityKeyOnly(locOrName) &&
      country &&
      !isPlaceholderCountry(country) &&
      !name.includes(country)
    ) {
      push(`${country} ${name}`);
    }
    if (aliased && aliasOriginal !== name && !aliasOriginal.includes(parentCity)) {
      push(`${parentCity} ${aliasOriginal}`);
      if (
        !settlementIntroUsesParentCityKeyOnly(locOrName) &&
        country &&
        !isPlaceholderCountry(country) &&
        !aliasOriginal.includes(country)
      ) {
        push(`${country} ${aliasOriginal}`);
      }
    }
    return keys;
  }

  if (aliased) {
    push(canonicalLabel);
    push(name);
    if (canonicalLabel !== label) push(label);
    if (aliasOriginal !== name) push(aliasOriginal);
    if (
      country &&
      aliasOriginal &&
      !isPlaceholderCountry(country) &&
      !aliasOriginal.includes(country)
    ) {
      push(`${country} ${aliasOriginal}`);
    }
    return keys;
  }

  push(label);
  push(name);
  if (country && name && !isPlaceholderCountry(country) && !name.includes(country)) {
    push(`${country} ${name}`);
  }
  return keys;
}

/** Session cache — primary keys already missed; bare exact lookup empty */
const bareIntroExactMissCache = new Set();

async function fetchIntroRowsMatchingBareName(bareName) {
  const b = normalizeDestinationKey(bareName);
  if (!isValidIntroDestination(b)) return [];
  if (bareIntroExactMissCache.has(b)) return [];

  const exactKeys = introLocaleStorageKeys(b);
  if (!exactKeys.length) return [];

  const { data } = await supabase
    .from('place_chat_intro')
    .select('destination_key, summary')
    .in('destination_key', exactKeys);

  const rows = (data ?? []).filter((row) =>
    destinationKeyMatchesBareName(row.destination_key, b),
  );
  if (!rows.length) bareIntroExactMissCache.add(b);
  return rows;
}

async function fetchBareFallbackIntroSummary(locOrName, lng, placeName, extra = {}) {
  const bareKeys = buildPlaceChatIntroBareFallbackKeys(locOrName, lng);
  for (const bareKey of bareKeys) {
    const rows = await fetchIntroRowsMatchingBareName(bareKey);
    const picked = pickBareFallbackIntroFromRows(rows, bareKey, lng);
    if (!picked) continue;

    const text = sanitizeGeminiUserText(picked.summary);
    if (!text || !isPlaceChatIntroSummaryAccepted(text)) continue;
    if (!isStoredPlaceChatIntroReadable(picked.logicalKey, text, extra)) {
      removePlaceChatIntroLocal(picked.logicalKey, picked.lngUsed);
      noteRejectedStoredIntro(picked.logicalKey, picked.lngUsed);
      continue;
    }

    clearRejectedStoredIntro(picked.logicalKey, picked.lngUsed);
    savePlaceChatIntroLocal(picked.logicalKey, text, picked.lngUsed);
    const visible = visibleIntroText(text, placeName, picked.logicalKey, extra);
    if (visible) return visible;
  }
  return null;
}

async function fetchIntroByExactKey(destinationKey, lng = i18n.language, extra = {}) {
  const storageKey = withPlaceChatIntroLocale(destinationKey, lng);
  if (!isValidIntroDestination(destinationKey)) return null;

  const { data, error } = await supabase
    .from('place_chat_intro')
    .select('summary')
    .eq('destination_key', storageKey)
    .maybeSingle();

  if (!error && data?.summary) {
    const text = sanitizeGeminiUserText(String(data.summary).trim());
    if (text && isPlaceChatIntroSummaryAccepted(text)) {
      if (!isStoredPlaceChatIntroReadable(destinationKey, text, extra)) {
        removePlaceChatIntroLocal(destinationKey, lng);
        noteRejectedStoredIntro(destinationKey, lng);
        return null;
      }
      clearRejectedStoredIntro(destinationKey, lng);
      savePlaceChatIntroLocal(destinationKey, text, lng);
      return text;
    }
  }

  return loadPlaceChatIntroLocal(destinationKey, lng, extra);
}

export async function fetchPlaceChatIntroSummary(destinationDisplayName, lng = i18n.language) {
  const destinationKey = normalizeDestinationKey(destinationDisplayName);
  if (!isValidIntroDestination(destinationKey)) return null;
  return fetchIntroByExactKey(destinationKey, lng);
}

/** 여러 키 후보로 조회 후 써머리용 본문 반환 */
export async function fetchPlaceChatIntroSummaryForLocation(locOrName, lng = i18n.language) {
  const keys = buildPlaceChatIntroKeys(locOrName, lng);
  const locale = resolveIntroLocale(lng);
  const placeName =
    typeof locOrName === 'string'
      ? locOrName
      : getLocalizedPlaceName(locOrName, locale) ||
        locOrName?.displayLabel ||
        locOrName?.name ||
        keys[0] ||
        '';

  const identity = typeof locOrName === 'object' && locOrName ? identityNamesForIntro(locOrName, lng) : {};

  for (const key of keys) {
    const raw = await fetchIntroByExactKey(key, lng, identity);
    if (!raw) continue;
    const visible = visibleIntroText(raw, placeName, key, identity);
    if (visible) return visible;
  }

  if (typeof locOrName === 'object' && locOrName?.parentCity) {
    return fetchBareFallbackIntroSummary(locOrName, lng, placeName, identity);
  }
  return null;
}

async function fetchPlaceChatIntroRowsWithSummary(summary) {
  const text = String(summary ?? '').trim();
  if (!text) return [];
  const { data, error } = await supabase
    .from('place_chat_intro')
    .select('destination_key, summary')
    .eq('summary', text)
    .limit(20);
  if (error || !Array.isArray(data)) return [];
  return data;
}

function identityNamesForIntro(locOrName, lng) {
  const placeNames = [];
  const countryNames = [];
  const push = (bucket, value) => {
    const name = normalizeDestinationKey(value);
    if (!name || bucket.includes(name)) return;
    bucket.push(name);
  };
  if (!locOrName || typeof locOrName !== 'object') {
    return { placeNames, countryNames };
  }
  push(placeNames, getLocalizedPlaceName(locOrName, 'ko'));
  push(placeNames, getLocalizedPlaceName(locOrName, 'en'));
  push(placeNames, locOrName.name);
  push(placeNames, locOrName.name_en);
  push(countryNames, getLocalizedCountryName(locOrName, 'ko'));
  push(countryNames, getLocalizedCountryName(locOrName, 'en'));
  push(countryNames, locOrName.country);
  push(countryNames, locOrName.country_en);
  const locale = resolveIntroLocale(lng);
  const country = getLocalizedCountryName(locOrName, locale) || locOrName.country || '';
  const rawName = getLocalizedPlaceName(locOrName, locale) || locOrName.name || '';
  const { canonical, original } = resolveCanonicalPlaceName(rawName, country, locale);
  push(placeNames, canonical);
  push(placeNames, original);
  return { placeNames, countryNames };
}

export async function persistPlaceChatIntroSummary(destinationDisplayName, summary, lng = i18n.language) {
  const destinationKey = normalizeDestinationKey(destinationDisplayName);
  const storageKey = withPlaceChatIntroLocale(destinationKey, lng);
  const text = sanitizeGeminiUserText(String(summary ?? '').trim());
  if (!isValidIntroDestination(destinationKey) || !text) return;
  if (!isPlaceChatIntroKeyAccepted(storageKey) || !isPlaceChatIntroSummaryAccepted(text)) return;
  if (!gatePlaceChatIntroWriteKey(storageKey).ok) return;

  const { data, error } = await supabase.rpc('save_place_chat_intro', {
    p_destination_key: storageKey,
    p_summary: text,
  });
  if (error) {
    console.warn('[place_chat_intro] save_place_chat_intro failed:', error);
    return;
  }
  if (data === false) return;

  savePlaceChatIntroLocal(destinationKey, text, lng);
}

export async function generatePlaceChatIntroWithAi(destinationDisplayName, lng = i18n.language) {
  const name = normalizeDestinationKey(destinationDisplayName);
  const bundle = getMooniPromptBundle(lng);
  if (!isValidIntroDestination(name)) {
    throw new Error(bundle.introInvalidDestination);
  }
  try {
    const raw = await apiClient.invokeGeminiTask('place_intro', {
      locale: lng,
      placeName: name,
    });
    const text = sanitizeGeminiUserText(String(raw?.text ?? '').trim());
    if (!isPlaceChatIntroSummaryAccepted(text)) return '';
    return text;
  } catch (err) {
    console.warn('[place_chat_intro] place_intro generate failed:', err);
    return '';
  }
}

/**
 * AI 생성·persist에 쓸 destination_key (항상 primary lookup key — fallback 키로 저장하지 않음).
 * parentCity 있으면 `{parentCity} {name}`만; country+name·bare는 조회 전용.
 */
export function resolvePlaceChatIntroPersistKey(locOrName, lng = i18n.language) {
  const keys = buildPlaceChatIntroKeys(locOrName, lng);
  if (!keys.length) return null;
  const primaryKey = keys[0];
  const parentCity =
    typeof locOrName === 'object' ? normalizeDestinationKey(locOrName?.parentCity || '') : '';
  if (typeof locOrName === 'string') {
    return normalizeDestinationKey(locOrName);
  }
  if (parentCity && primaryKey) return primaryKey;
  if (primaryKey) return primaryKey;
  return formatPlaceChatLabel(locOrName, lng) || primaryKey;
}

/** @returns {string[]} lookup-only keys (country+name, bare) — never used for AI persist */
export function placeChatIntroFallbackOnlyKeys(locOrName, lng = i18n.language) {
  if (!locOrName || typeof locOrName !== 'object' || !locOrName.parentCity) return [];
  const keys = buildPlaceChatIntroKeys(locOrName, lng);
  const bare = buildPlaceChatIntroBareFallbackKeys(locOrName, lng);
  return [...new Set([...keys.slice(1), ...bare].filter(Boolean))];
}

/** 동시 방문·탭 전환 시 동일 키 AI 재호출 방지 */
const introEnsureInflight = new Map();
/** 생성 실패 키 — 세션 내 재시도 폭주 방지 (캐시 hit는 계속 조회) */
const introEnsureFailed = new Set();
/** @type {Map<string, 'saved' | 'failed' | 'skipped'>} */
const introEnsureSettlement = new Map();
/** @type {Map<string, Array<(status: string) => void>>} */
const introEnsureSettlementWaiters = new Map();

export function resolvePlaceChatIntroEnsureSettlementForTests(locOrName, status, lng = i18n.language) {
  resolveIntroEnsureSettlement(placeChatIntroEnsureInflightKey(locOrName, lng), status);
}

export function resetPlaceChatIntroEnsureStateForTests() {
  introEnsureInflight.clear();
  introEnsureFailed.clear();
  introEnsureSettlement.clear();
  introEnsureSettlementWaiters.clear();
  bareIntroExactMissCache.clear();
  rejectedStoredIntroKeys.clear();
}

export function placeChatIntroEnsurePlaceLockId(locOrName) {
  if (!locOrName || typeof locOrName !== 'object') return '';
  const slug = String(locOrName.slug ?? '').trim();
  if (slug) return slug;
  const placeId = String(locOrName.place_id ?? locOrName.placeId ?? '').trim();
  if (placeId) return placeId;
  const id = String(locOrName.id ?? '').trim();
  return id;
}

export function placeChatIntroEnsureInflightKey(locOrName, lng = i18n.language) {
  const locale = introLocaleKey(lng) || 'ko';
  const placeId = placeChatIntroEnsurePlaceLockId(locOrName);
  if (placeId) return `${locale}:place:${placeId}`;
  const keys = buildPlaceChatIntroKeys(locOrName, lng);
  if (!keys.length) return '';
  return `${locale}:${keys[0]}`;
}

export function placeChatIntroNeedsCountryHeal(location) {
  if (!location || typeof location !== 'object') return false;
  const countryMissing =
    isPlaceholderCountry(location.country) || isPlaceholderCountry(location.country_en);
  return (
    countryMissing &&
    Number.isFinite(Number(location.lat)) &&
    Number.isFinite(Number(location.lng))
  );
}

/** 나라 보강이 끝난 뒤(또는 실패 시 원래 핀) ensure에 넘길 장소. */
export async function resolvePlaceChatIntroLocationAfterCountryHeal(location, heal) {
  if (!placeChatIntroNeedsCountryHeal(location) || typeof heal !== 'function') {
    return location;
  }
  try {
    const healed = await heal(location);
    return healed && typeof healed === 'object' ? healed : location;
  } catch {
    return location;
  }
}

export function didPlaceChatIntroEnsureFail(locOrName, lng = i18n.language) {
  const key = placeChatIntroEnsureInflightKey(locOrName, lng);
  return Boolean(key && introEnsureFailed.has(key));
}

function resolveIntroEnsureSettlement(inflightKey, status) {
  if (!inflightKey) return;
  introEnsureSettlement.set(inflightKey, status);
  const waiters = introEnsureSettlementWaiters.get(inflightKey);
  if (!waiters?.length) return;
  introEnsureSettlementWaiters.delete(inflightKey);
  for (const resolve of waiters) resolve(status);
}

/**
 * 갤러리 hydrate가 Tour 대체 글을 보여 주기 전에 생성이 끝났는지 기다린다.
 * @returns {Promise<'saved' | 'failed' | 'skipped' | 'pending'>}
 */
export function waitForPlaceChatIntroEnsureSettlement(locOrName, lng = i18n.language) {
  const key = placeChatIntroEnsureInflightKey(locOrName, lng);
  if (!key) return Promise.resolve('skipped');
  if (introEnsureFailed.has(key)) return Promise.resolve('failed');
  const settled = introEnsureSettlement.get(key);
  if (settled) return Promise.resolve(settled);
  const inflight = introEnsureInflight.get(key);
  if (inflight) {
    return inflight.then((summary) => (summary ? 'saved' : 'failed'));
  }
  return new Promise((resolve) => {
    const list = introEnsureSettlementWaiters.get(key) || [];
    list.push(resolve);
    introEnsureSettlementWaiters.set(key, list);
  });
}

/**
 * place_chat_intro 조회 → 없으면 AI 생성·저장 → 써머리용 본문.
 * @param {object|string} locOrName
 * @param {{ generateIfMissing?: boolean }} [options]
 * @returns {Promise<string|null>}
 */
export async function ensurePlaceChatIntroForLocation(locOrName, options = {}) {
  const { generateIfMissing = true, lng = i18n.language } = options;
  const keys = buildPlaceChatIntroKeys(locOrName, lng);
  if (!keys.length) return null;

  const primaryKey = keys[0];
  const inflightKey = placeChatIntroEnsureInflightKey(locOrName, lng);

  const cached = await fetchPlaceChatIntroSummaryForLocation(locOrName, lng);
  if (cached) {
    resolveIntroEnsureSettlement(inflightKey, 'saved');
    return cached;
  }
  if (!generateIfMissing) {
    resolveIntroEnsureSettlement(inflightKey, 'skipped');
    return null;
  }

  const locObj = typeof locOrName === 'object' && locOrName ? locOrName : { name: String(locOrName || '') };
  if (!shouldAutoGeneratePlaceChatIntro(locObj)) {
    resolveIntroEnsureSettlement(inflightKey, 'skipped');
    return null;
  }

  if (introEnsureFailed.has(inflightKey)) {
    resolveIntroEnsureSettlement(inflightKey, 'failed');
    return null;
  }

  const existing = introEnsureInflight.get(inflightKey);
  if (existing) return existing;

  const locale = resolveIntroLocale(lng);
  const placeName =
    typeof locOrName === 'string'
      ? locOrName
      : getLocalizedPlaceName(locOrName, locale) ||
        locOrName?.displayLabel ||
        locOrName?.name ||
        primaryKey;
  const generateLabel = resolvePlaceChatIntroPersistKey(locOrName, lng);
  if (!generateLabel) {
    resolveIntroEnsureSettlement(inflightKey, 'skipped');
    return null;
  }
  if (rejectedStoredIntroKeys.has(rejectedStoredIntroId(generateLabel, lng))) {
    resolveIntroEnsureSettlement(inflightKey, 'skipped');
    return null;
  }

  const identity = identityNamesForIntro(locOrName, lng);

  introEnsureSettlement.delete(inflightKey);

  const promise = (async () => {
    try {
      let raw = '';
      for (let attempt = 0; attempt < PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS; attempt += 1) {
        const next = await generatePlaceChatIntroWithAi(generateLabel, lng);
        if (!next) break;
        const knownRows = await fetchPlaceChatIntroRowsWithSummary(next);
        const verdict = assessPlaceChatIntroSummary({
          destinationKey: generateLabel,
          summary: next,
          placeNames: identity.placeNames,
          countryNames: identity.countryNames,
          knownRows,
        });
        if (!verdict.ok) continue;
        raw = next;
        break;
      }
      if (!raw) {
        introEnsureFailed.add(inflightKey);
        return null;
      }
      await persistPlaceChatIntroSummary(generateLabel, raw, lng);
      if (typeof locOrName === 'object' && locOrName) {
        notifyPlaceChatIntroSaved(locOrName, lng);
      }
      const stripped = stripPlaceChatIntroForSummary(raw, placeName);
      return stripped || null;
    } catch (err) {
      introEnsureFailed.add(inflightKey);
      console.warn('[place_chat_intro] ensure generate failed:', err);
      return null;
    } finally {
      introEnsureInflight.delete(inflightKey);
      if (!introEnsureSettlement.has(inflightKey)) {
        resolveIntroEnsureSettlement(
          inflightKey,
          introEnsureFailed.has(inflightKey) ? 'failed' : 'saved',
        );
      }
    }
  })();

  introEnsureInflight.set(inflightKey, promise);
  return promise;
}

/** DB·AI 호출 없이 캐시된 @en intro만 (표시용) */
export function peekCachedPlaceChatIntroEn(location) {
  if (!location || typeof location !== 'object') return '';
  const stored = String(location.placeChatIntroEn || '').trim();
  if (stored) return stored;

  const keys = buildPlaceChatIntroKeys(location, 'en');
  const placeName = getLocalizedPlaceName(location, 'en') || location.name || '';
  for (const key of keys) {
    const raw = loadPlaceChatIntroLocal(key, 'en');
    if (!raw) continue;
    const stripped = stripPlaceChatIntroForSummary(raw, placeName);
    if (stripped) return stripped;
  }
  return '';
}

/** place_chat_intro hydrate 후 selectedLocation에 넣을 필드 묶음 */
export function buildPlaceChatIntroAppliedPatch(location, summary) {
  if (!summary) return {};
  const placeChatIntroEn = peekCachedPlaceChatIntroEn(location);
  return {
    desc: summary,
    placeChatIntroApplied: true,
    ...(placeChatIntroEn ? { placeChatIntroEn } : {}),
  };
}
