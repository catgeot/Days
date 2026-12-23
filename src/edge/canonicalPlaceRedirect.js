import {
  latinLegacyCanonicalSlug,
  resolveCanonicalPlace,
  stripLatinAdminSuffix,
} from '../shared/place/resolveCanonicalPlace.js';
import { isPublishedPlaceSlug } from './publishedPlaceSlugs.js';
import { CANONICAL_PLACE_HANGUL_REDIRECTS } from './canonicalPlaceHangulRedirects.generated.js';

const PLACE_PATH_RE = /^\/place\/([^/]+)(?:\/([^/]+))?$/;

function decodeSlug(slug) {
  try {
    return decodeURIComponent(String(slug ?? ''));
  } catch {
    return String(slug ?? '');
  }
}

function normalizePath(pathname) {
  const raw = String(pathname || '').trim();
  if (!raw) return '/';
  return raw.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
}

/**
 * Rule/alias 308 for /place/:slug and nested tabs. Query is preserved by the caller.
 * @returns {string | null}
 */
export function resolveCanonicalPlaceRedirectPath(pathname) {
  const path = normalizePath(pathname);
  const match = path.match(PLACE_PATH_RE);
  if (!match) return null;
  const rawSlug = decodeSlug(match[1]).trim();
  if (!rawSlug) return null;
  const tab = match[2] ? `/${match[2]}` : '';

  const hangulCanon = CANONICAL_PLACE_HANGUL_REDIRECTS[rawSlug] || '';
  const latinCanon = latinLegacyCanonicalSlug(rawSlug);
  const resolved = resolveCanonicalPlace(rawSlug);
  let canon = String(hangulCanon || latinCanon || resolved?.slug || '').trim().toLowerCase();
  if (!canon) return null;

  const rawKey = rawSlug.toLowerCase();
  if (canon === rawKey) {
    const stripped = stripLatinAdminSuffix(rawKey);
    if (stripped && stripped !== rawKey && isPublishedCanonicalTarget(stripped)) {
      canon = stripped;
    }
  }
  if (canon === rawKey) return null;
  if (!isPublishedCanonicalTarget(canon)) return null;
  return `/place/${canon}${tab}`;
}

function isPublishedCanonicalTarget(slug) {
  return (
    isPublishedPlaceSlug(slug) ||
    slug === 'gangwon' ||
    slug === 'jeju' ||
    slug === 'seogwipo' ||
    slug === 'junggu'
  );
}
