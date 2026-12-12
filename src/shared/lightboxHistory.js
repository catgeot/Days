/** History key for an open photo lightbox. Same URL as the page underneath. */
export const LIGHTBOX_HISTORY_KEY = 'gateoLightbox';

/** If history.back() never delivers popstate, drop the swallow listener. */
export const LIGHTBOX_HISTORY_SWALLOW_MS = 500;

export function isLightboxHistoryState(state) {
  return Boolean(state && typeof state === 'object' && state[LIGHTBOX_HISTORY_KEY] === true);
}

function scheduleTimeout(win, fn, ms) {
  const set = typeof win.setTimeout === 'function' ? win.setTimeout.bind(win) : setTimeout;
  return set(fn, ms);
}

function cancelTimeout(win, id) {
  if (id == null) return;
  const clear = typeof win.clearTimeout === 'function' ? win.clearTimeout.bind(win) : clearTimeout;
  clear(id);
}

function readHref(win) {
  try {
    const href = win.location?.href;
    return typeof href === 'string' ? href : '';
  } catch {
    return '';
  }
}

/** One deferred back per window. StrictMode reopens before this microtask runs. */
const pendingLightboxBack = new WeakMap();

function scheduleLightboxBack(win, fn) {
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(fn);
    return;
  }
  scheduleTimeout(win, fn, 0);
}

/**
 * Browser back restores the scroll snapshot from before pushState.
 * The gallery scroller is not that snapshot, so keep restoration manual
 * until the lightbox entry is gone.
 */
function holdDocumentScroll(win) {
  const history = win?.history;
  if (!history || typeof history.scrollRestoration !== 'string') return () => {};
  const previous = history.scrollRestoration;
  try {
    history.scrollRestoration = 'manual';
  } catch {
    return () => {};
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    try {
      history.scrollRestoration = previous || 'auto';
    } catch {
      /* ignore */
    }
  };
}

/**
 * One same-URL history entry per open lightbox.
 * Photo changes must not call open() again.
 * iOS edge-swipe pops this entry; capture-phase popstate closes the lightbox
 * and stopImmediatePropagation keeps React Router on the current route.
 * Explicit close / unmount calls history.back() once so the stack stays balanced.
 * A route push while open leaves this entry underneath; dispose steps back once
 * and replaceState restores the new route over that slot.
 */
export function createLightboxHistorySession(win, {
  enabled,
  onCloseFromPop,
  swallowTimeoutMs = LIGHTBOX_HISTORY_SWALLOW_MS,
} = {}) {
  let pushed = false;
  let lengthAtPush = 0;
  let releaseScroll = () => {};

  const onPop = (event) => {
    if (!pushed) return;
    event.stopImmediatePropagation();
    pushed = false;
    releaseScroll();
    releaseScroll = () => {};
    onCloseFromPop?.();
  };

  const armSwallow = (afterPop) => {
    let settled = false;
    let timer = null;
    const finish = () => {
      if (settled) return;
      settled = true;
      win.removeEventListener('popstate', swallow, true);
      cancelTimeout(win, timer);
      timer = null;
    };
    const swallow = (event) => {
      event.stopImmediatePropagation();
      finish();
      afterPop?.();
    };
    win.addEventListener('popstate', swallow, true);
    timer = scheduleTimeout(win, finish, swallowTimeoutMs);
  };

  return {
    open() {
      const pending = pendingLightboxBack.get(win);
      if (enabled && pending && !pending.cancelled) {
        pending.cancelled = true;
        pendingLightboxBack.delete(win);
        if (isLightboxHistoryState(win.history.state)) {
          pushed = true;
          lengthAtPush = win.history.length;
          releaseScroll = pending.releaseScroll;
          win.addEventListener('popstate', onPop, true);
          return;
        }
        pending.releaseScroll();
      }
      if (!enabled || pushed) return;
      try {
        releaseScroll = holdDocumentScroll(win);
        const prev = win.history.state;
        const base = prev && typeof prev === 'object' ? { ...prev } : {};
        win.history.pushState({ ...base, [LIGHTBOX_HISTORY_KEY]: true }, '');
        pushed = true;
        lengthAtPush = win.history.length;
        win.addEventListener('popstate', onPop, true);
      } catch {
        pushed = false;
        releaseScroll();
        releaseScroll = () => {};
      }
    },
    dispose() {
      win.removeEventListener('popstate', onPop, true);
      if (!pushed) return;
      const stillOnEntry = isLightboxHistoryState(win.history.state);
      pushed = false;
      if (stillOnEntry) {
        const job = { cancelled: false, releaseScroll };
        pendingLightboxBack.set(win, job);
        scheduleLightboxBack(win, () => {
          if (job.cancelled) return;
          if (pendingLightboxBack.get(win) === job) pendingLightboxBack.delete(win);
          if (!isLightboxHistoryState(win.history.state)) {
            job.releaseScroll();
            return;
          }
          armSwallow(() => job.releaseScroll());
          try {
            win.history.back();
          } catch {
            /* swallow listener drops itself on the timeout */
          }
        });
        return;
      }
      const lengthNow = win.history.length;
      if (typeof lengthNow !== 'number' || lengthNow <= lengthAtPush) {
        releaseScroll();
        return;
      }
      const restoreState = win.history.state;
      const restoreUrl = readHref(win);
      armSwallow(() => {
        releaseScroll();
        if (!isLightboxHistoryState(win.history.state)) return;
        try {
          if (restoreUrl) win.history.replaceState(restoreState, '', restoreUrl);
          else win.history.replaceState(restoreState, '');
        } catch {
          /* the pop already removed the later entry; leave the lightbox slot */
        }
      });
      try {
        win.history.back();
      } catch {
        /* swallow listener drops itself on the timeout */
      }
    },
  };
}
