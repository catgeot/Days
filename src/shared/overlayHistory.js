/** @param {unknown} state @param {string} historyKey */
export function isOverlayHistoryState(state, historyKey) {
  return Boolean(state && typeof state === 'object' && state[historyKey] === true);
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
const pendingOverlayBack = new WeakMap();

function scheduleOverlayBack(win, fn) {
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(fn);
    return;
  }
  scheduleTimeout(win, fn, 0);
}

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
 * Same-URL history entry for overlays (lightbox, home sitemap menu, …).
 * popstate closes the overlay; stopImmediatePropagation keeps React Router on the route.
 */
export function createOverlayHistorySession(win, {
  historyKey,
  enabled,
  onCloseFromPop,
  shouldSkipHistoryBack,
  swallowTimeoutMs = 500,
} = {}) {
  if (!historyKey) throw new Error('createOverlayHistorySession: historyKey required');
  const isOurState = (state) => isOverlayHistoryState(state, historyKey);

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
      const pending = pendingOverlayBack.get(win);
      if (enabled && pending?.historyKey === historyKey && !pending.cancelled) {
        pending.cancelled = true;
        pendingOverlayBack.delete(win);
        if (isOurState(win.history.state)) {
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
        win.history.pushState({ ...base, [historyKey]: true }, '');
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
      if (typeof shouldSkipHistoryBack === 'function' && shouldSkipHistoryBack()) {
        pushed = false;
        releaseScroll();
        releaseScroll = () => {};
        return;
      }
      const stillOnEntry = isOurState(win.history.state);
      pushed = false;
      if (stillOnEntry) {
        const job = { cancelled: false, releaseScroll, historyKey };
        pendingOverlayBack.set(win, job);
        scheduleOverlayBack(win, () => {
          if (job.cancelled) return;
          if (pendingOverlayBack.get(win) === job) pendingOverlayBack.delete(win);
          if (!isOurState(win.history.state)) {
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
        if (!isOurState(win.history.state)) return;
        try {
          if (restoreUrl) win.history.replaceState(restoreState, '', restoreUrl);
          else win.history.replaceState(restoreState, '');
        } catch {
          /* the pop already removed the later entry; leave the overlay slot */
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