const GATEO_HOSTS = new Set(['gateo.kr', 'www.gateo.kr']);

function normalizePathname(pathname) {
  const path = String(pathname || '/').split('?')[0].split('#')[0] || '/';
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path || '/';
}

export function normalizeMooniChatReturnPath(pathWithSearch) {
  const raw = String(pathWithSearch || '/').trim() || '/';
  try {
    const url = new URL(raw, 'https://www.gateo.kr');
    const path = normalizePathname(url.pathname);
    return `${path}${url.search || ''}`;
  } catch {
    return '/';
  }
}

export function mooniChatDetailSurfaceMatches(detailPath, pathname, search = '') {
  if (!detailPath) return true;
  const detail = normalizeMooniChatReturnPath(detailPath);
  const current = normalizeMooniChatReturnPath(`${pathname || '/'}${search || ''}`);
  if (detail === current) return true;
  const detailUrl = new URL(detail, 'https://www.gateo.kr');
  const currentUrl = new URL(current, 'https://www.gateo.kr');
  const detailPathname = normalizePathname(detailUrl.pathname);
  const currentPathname = normalizePathname(currentUrl.pathname);
  if (detailPathname.startsWith('/place/') && currentPathname.startsWith('/place/')) {
    return detailPathname.split('/')[2] === currentPathname.split('/')[2];
  }
  return mooniChatReturnPathMatches(detailPath, pathname, search);
}

export function mooniChatReturnPathMatches(originPath, pathname, search = '') {
  const origin = normalizeMooniChatReturnPath(originPath);
  const current = normalizeMooniChatReturnPath(`${pathname || '/'}${search || ''}`);
  if (origin === current) return true;
  const originUrl = new URL(origin, 'https://www.gateo.kr');
  const currentUrl = new URL(current, 'https://www.gateo.kr');
  if (normalizePathname(originUrl.pathname) !== normalizePathname(currentUrl.pathname)) {
    return false;
  }
  const originFestival = originUrl.searchParams.get('festival');
  const currentFestival = currentUrl.searchParams.get('festival');
  if (originFestival || currentFestival) return originFestival === currentFestival;
  return true;
}

/**
 * In-app MOONi chat links that open a detail surface (place, festival, event).
 * @returns {{ kind: 'place' | 'planner' | 'festival' | 'event', path: string } | null}
 */
export function resolveMooniChatDetailNavigation(href, base = 'https://www.gateo.kr/') {
  const raw = String(href || '').trim();
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw, base);
  } catch {
    return null;
  }
  if (/^https?:\/\//i.test(raw)) {
    const host = String(url.hostname || '').toLowerCase();
    if (!GATEO_HOSTS.has(host) && host !== 'localhost' && host !== '127.0.0.1') {
      return null;
    }
  }
  const path = normalizePathname(url.pathname);
  const search = url.search || '';

  const planner = path.match(/^\/place\/([^/]+)\/planner$/);
  if (planner) {
    return { kind: 'planner', path: `${path}${search}` };
  }
  const place = path.match(/^\/place\/([^/]+)(?:\/([^/]+))?$/);
  if (place) {
    return { kind: 'place', path: `${path}${search}` };
  }
  if (path === '/korea' && url.searchParams.get('festival')) {
    return { kind: 'festival', path: `${path}${search}` };
  }
  if (/^\/world-events\/[^/]+$/.test(path)) {
    return { kind: 'event', path: `${path}${search}` };
  }
  return null;
}
