import { sanitizeAuthPostLoginPath } from './authPostLoginPath.js';

/**
 * @param {{ state?: { from?: unknown }, search?: string } | null | undefined} location
 * @param {string} [fallback]
 */
export function readAuthReturnPath(location, fallback = '/') {
  const params = new URLSearchParams(location?.search || '');
  const raw = location?.state?.from || params.get('from');
  if (raw === '/auth/update-password') return fallback;
  return sanitizeAuthPostLoginPath(raw, fallback);
}

/**
 * @param {string} returnTo
 */
export function buildAuthLoginPath(returnTo) {
  const from = sanitizeAuthPostLoginPath(returnTo, '/');
  if (!from || from === '/') return '/auth/login';
  return `/auth/login?from=${encodeURIComponent(from)}`;
}
