const SCROLL_KEY = 'gateo:calendar-hub-scroll';

/** @param {unknown} path */
export function isCalendarHubReturnPath(path) {
  if (typeof path !== 'string' || !path.startsWith('/')) return false;
  const pathname = path.split('?')[0].split('#')[0];
  return pathname === '/calendar';
}

export function captureCalendarHubScroll() {
  if (typeof document === 'undefined') return;
  const main = document.querySelector('[data-calendar-hub-scroll]');
  const scrollY = main instanceof HTMLElement ? main.scrollTop : window.scrollY || 0;
  try {
    sessionStorage.setItem(SCROLL_KEY, String(Math.max(0, Math.round(scrollY))));
  } catch {
    /* private mode */
  }
}

/** @returns {number | null} */
export function consumeCalendarHubScroll() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SCROLL_KEY);
    sessionStorage.removeItem(SCROLL_KEY);
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/**
 * @param {import('react-router-dom').NavigateFunction} navigate
 * @param {import('react-router-dom').Location} location
 */
export function navigateBackFromCalendarOpenedDetail(navigate, location) {
  const returnTo =
    location.state &&
    typeof location.state === 'object' &&
    'returnTo' in location.state &&
    typeof location.state.returnTo === 'string'
      ? location.state.returnTo
      : null;
  if (!isCalendarHubReturnPath(returnTo)) return false;
  if (typeof window !== 'undefined' && window.history.length > 1) {
    navigate(-1);
    return true;
  }
  navigate(returnTo, { replace: true });
  return true;
}