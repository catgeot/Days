import { sanitizeAuthPostLoginPath } from '../../../shared/Auth/authPostLoginPath.js';
import {
  isLogbookMineReturnPath,
  stashAuthOAuthPostLoginPath,
} from '../../../shared/Auth/authOAuthPostLoginStorage.js';

export const SITEMAP_MENU_LOGO_FOCUS_KEY = 'gateo:sitemap-menu-logo-focus';
export const SITEMAP_MENU_MOONI_OPEN_KEY = 'gateo:sitemap-menu-mooni-open';

export function stashSitemapMenuMooniOpen() {
  try {
    sessionStorage.setItem(SITEMAP_MENU_MOONI_OPEN_KEY, '1');
  } catch {
    /* quota */
  }
}

export function consumeSitemapMenuMooniOpen() {
  try {
    const raw = sessionStorage.getItem(SITEMAP_MENU_MOONI_OPEN_KEY);
    sessionStorage.removeItem(SITEMAP_MENU_MOONI_OPEN_KEY);
    return raw === '1';
  } catch {
    return false;
  }
}

/** @param {'bucketList' | 'connectedAgencies' | 'profile'} focus */
export function stashSitemapMenuLogoFocus(focus) {
  if (!focus) return;
  try {
    sessionStorage.setItem(SITEMAP_MENU_LOGO_FOCUS_KEY, focus);
  } catch {
    /* quota */
  }
}

/** @returns {'bucketList' | 'connectedAgencies' | 'profile' | null} */
export function consumeSitemapMenuLogoFocus() {
  try {
    const raw = sessionStorage.getItem(SITEMAP_MENU_LOGO_FOCUS_KEY);
    sessionStorage.removeItem(SITEMAP_MENU_LOGO_FOCUS_KEY);
    if (raw === 'bucketList' || raw === 'connectedAgencies' || raw === 'profile') return raw;
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {string} [fallback]
 * @returns {string}
 */
export function resolveSitemapMenuReturnPath(fallback = '/') {
  if (typeof window === 'undefined') return fallback;
  return sanitizeAuthPostLoginPath(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
    fallback,
  );
}

/**
 * Existing Login + OAuth stash only; no auth config changes.
 * @param {import('react-router-dom').NavigateFunction} navigate
 * @param {string} returnTo — sanitized in-app path
 */
export function beginSitemapMenuLoginHandoff(navigate, returnTo) {
  const target = sanitizeAuthPostLoginPath(returnTo, '/');
  if (target.startsWith('/blog/write') || isLogbookMineReturnPath(target)) {
    stashAuthOAuthPostLoginPath(target);
  }
  navigate('/auth/login', { state: { from: target } });
}