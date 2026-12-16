/**
 * Place card href after navigation or async hydration.
 * Gallery is a real URL segment when present; an omitted tab is the bare /place/:slug path.
 */

import { isAppLocale, normalizeAppLocale } from '../../../i18n/constants.js';

function normalizeSearch(search) {
  const raw = String(search || '');
  if (!raw) return '';
  return raw.startsWith('?') ? raw : `?${raw}`;
}

function livePlaceTab(pathname) {
  const parts = String(pathname || '').split('?')[0].split('#')[0].split('/').filter(Boolean);
  if (parts[0] !== 'place' || !parts[1]) return '';
  return String(parts[2] || '').trim().toLowerCase();
}

/**
 * @param {{
 *   param: string,
 *   tab?: string,
 *   preserveRoute?: boolean,
 *   pathname?: string,
 *   search?: string,
 * }} input
 */
export function resolvePlaceCardHref({
  param,
  tab,
  preserveRoute = false,
  pathname = '',
  search = '',
}) {
  let tabKey = String(tab || '').trim().toLowerCase();
  let searchSuffix = '';
  if (preserveRoute) {
    if (!tabKey) tabKey = livePlaceTab(pathname);
    searchSuffix = normalizeSearch(search);
  }
  const tabSuffix = tabKey ? `/${tabKey}` : '';
  return `/place/${param}${tabSuffix}${searchSuffix}`;
}

/**
 * @param {string} explorePathname
 * @param {string} exploreSearch
 * @param {string} appLocale
 */
export function resolveExploreUiLocale(explorePathname, exploreSearch, appLocale) {
  if (!String(explorePathname || '').startsWith('/explore')) {
    return normalizeAppLocale(appLocale);
  }
  const params = new URLSearchParams(String(exploreSearch || '').replace(/^\?/, ''));
  const urlLang = params.get('lang');
  if (isAppLocale(urlLang)) return urlLang;
  return normalizeAppLocale(appLocale);
}

/**
 * 현재 UI locale을 place URL에 반영 (explore 월별 카드·탐색 선택과 동일 규칙).
 * @param {string} path `/place/:slug` 또는 쿼리 포함 경로
 * @param {string} locale `ko` | `en`
 * @param {Record<string, string | number | undefined>} [extraQuery]
 */
export function buildPlacePathWithAppLocale(path, locale, extraQuery = {}) {
  const raw = String(path || '').trim();
  if (!raw) return raw;
  const qIdx = raw.indexOf('?');
  const pathname = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
  for (const [key, value] of Object.entries(extraQuery)) {
    const v = value == null ? '' : String(value).trim();
    if (v) params.set(key, v);
  }
  const effective = normalizeAppLocale(locale);
  if (effective === 'en') {
    params.set('lang', 'en');
  } else {
    params.set('lang', 'ko');
  }
  const q = params.toString();
  return q ? `${pathname}?${q}` : pathname;
}
