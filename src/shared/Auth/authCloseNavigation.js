import { sanitizeAuthPostLoginPath } from './authPostLoginPath.js';
import { getAppHistoryPath } from '../navigation/appHistoryPathIndex.js';

export function isAuthRoutePath(path) {
  const pathname = String(path || '').split('?')[0].split('#')[0];
  return pathname === '/auth' || pathname.startsWith('/auth/');
}

export function isLoginGatePath(path) {
  const pathname = String(path || '').split('?')[0].split('#')[0];
  return pathname === '/blog/write' || pathname.startsWith('/blog/write/');
}

function safeClosePath(candidate) {
  if (typeof candidate !== 'string' || !candidate.trim()) return null;
  const path = sanitizeAuthPostLoginPath(candidate, '');
  if (!path || path === '/') {
    const trimmed = candidate.trim();
    if (trimmed === '/' || trimmed.startsWith('/?')) return '/';
    if (!path) return null;
  }
  if (!path.startsWith('/') || path.startsWith('//')) return null;
  if (isAuthRoutePath(path) || isLoginGatePath(path)) return null;
  return path;
}

/**
 * @param {{ closeTo?: unknown, previousPath?: unknown, historyIdx?: unknown }} input
 * @returns {{ type: 'back' } | { type: 'path', path: string }}
 */
export function resolveAuthCloseAction(input = {}) {
  const closeTo = safeClosePath(input.closeTo);
  if (closeTo) return { type: 'path', path: closeTo };

  const historyIdx = typeof input.historyIdx === 'number' ? input.historyIdx : null;
  const previousPath = typeof input.previousPath === 'string' ? input.previousPath : '';
  if (historyIdx != null && historyIdx > 0) {
    if (!previousPath) return { type: 'back' };
    if (!isAuthRoutePath(previousPath) && !isLoginGatePath(previousPath)) {
      return { type: 'back' };
    }
  }
  return { type: 'path', path: '/' };
}

export function readAuthHistoryCloseContext() {
  if (typeof window === 'undefined') {
    return { historyIdx: null, previousPath: null };
  }
  const historyIdx = window.history.state?.idx;
  if (typeof historyIdx !== 'number') {
    return { historyIdx: null, previousPath: null };
  }
  return {
    historyIdx,
    previousPath: getAppHistoryPath(historyIdx - 1),
  };
}

/**
 * @param {import('react-router-dom').NavigateFunction} navigate
 * @param {{ closeTo?: unknown }} [state]
 */
export function closeAuthScreen(navigate, state = {}) {
  const history = readAuthHistoryCloseContext();
  const action = resolveAuthCloseAction({
    closeTo: state.closeTo,
    previousPath: history.previousPath,
    historyIdx: history.historyIdx,
  });
  if (action.type === 'back') {
    navigate(-1);
    return;
  }
  navigate(action.path, { replace: true });
}

/**
 * Page to leave behind when a login gate replaces itself.
 * @param {string} [fallback]
 */
export function resolveGateCloseTo(fallback = '/blog') {
  const history = readAuthHistoryCloseContext();
  const previous = safeClosePath(history.previousPath);
  if (previous) return previous;
  return sanitizeAuthPostLoginPath(fallback, '/blog');
}
