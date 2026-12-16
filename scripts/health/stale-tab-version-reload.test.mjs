import vm from 'node:vm';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STALE_TAB_RELOAD_GUARD_PREFIX,
  STALE_TAB_RELOAD_LOCK_KEY,
  claimStaleTabReload,
  decideStaleTabVersionReload,
  maybeReloadForNewBuild,
  readDocumentBuildId,
  staleTabReloadGuardKey,
  staleTabVersionReloadBootstrapSource,
  versionJsonUrl,
} from '../../src/shared/lib/staleTabVersionReload.js';
import { installStaleBundleRecovery } from '../../src/shared/lib/staleBundleRecovery.js';

function mockStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

describe('staleTabVersionReload', () => {
  it('reloads only when the remote build id differs and the guard is free', () => {
    const storage = mockStorage();
    assert.equal(decideStaleTabVersionReload(storage, '', 'new'), 'unknown');
    assert.equal(decideStaleTabVersionReload(storage, 'old', ''), 'unknown');
    assert.equal(decideStaleTabVersionReload(storage, 'old', 'old'), 'skip');
    assert.equal(decideStaleTabVersionReload(storage, 'old', 'new'), 'reload');
    assert.equal(claimStaleTabReload(storage, 'old'), true);
    assert.equal(decideStaleTabVersionReload(storage, 'old', 'newer'), 'skip');
    assert.equal(decideStaleTabVersionReload(storage, 'next', 'newer'), 'reload');
  });

  it('reads the document build id from the meta tag', () => {
    const doc = {
      querySelector: (sel) => (
        String(sel).includes('gateo-build-id')
          ? { getAttribute: (name) => (name === 'content' ? 'abc123' : '') }
          : null
      ),
    };
    assert.equal(readDocumentBuildId(doc), 'abc123');
    assert.equal(readDocumentBuildId(null), '');
  });

  it('reloads once for a new build and allows a later document id', async () => {
    const storage = mockStorage();
    let reloads = 0;
    const reload = () => {
      reloads += 1;
    };
    assert.equal(
      await maybeReloadForNewBuild({
        storage,
        documentBuildId: 'old',
        remoteBuildId: 'old',
        reload,
      }),
      'skip',
    );
    assert.equal(reloads, 0);
    assert.equal(
      await maybeReloadForNewBuild({
        storage,
        documentBuildId: 'old',
        remoteBuildId: 'new',
        reload,
      }),
      'reload',
    );
    assert.equal(reloads, 1);
    assert.equal(
      await maybeReloadForNewBuild({
        storage,
        documentBuildId: 'old',
        remoteBuildId: 'newer',
        reload,
      }),
      'skip',
    );
    assert.equal(reloads, 1);
    assert.equal(
      await maybeReloadForNewBuild({
        storage,
        documentBuildId: 'second',
        remoteBuildId: 'third',
        reload,
      }),
      'reload',
    );
    assert.equal(reloads, 2);
    assert.equal(storage.getItem(staleTabReloadGuardKey('old')), '1');
  });

  it('does not stick the guard when version.json cannot be read', async () => {
    const storage = mockStorage();
    let reloads = 0;
    const decision = await maybeReloadForNewBuild({
      storage,
      documentBuildId: 'old',
      fetchImpl: async () => ({ ok: false, json: async () => ({ buildId: 'new' }) }),
      reload: () => {
        reloads += 1;
      },
    });
    assert.equal(decision, 'unknown');
    assert.equal(reloads, 0);
    assert.equal(storage.getItem(staleTabReloadGuardKey('old')), null);
    assert.equal(storage.getItem(STALE_TAB_RELOAD_LOCK_KEY), null);
  });

  it('parallel checks share one reload', async () => {
    const storage = mockStorage();
    let reloads = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const fetchImpl = () => gate.then(() => ({
      ok: true,
      json: async () => ({ buildId: 'new' }),
    }));
    const reload = () => {
      reloads += 1;
    };
    const first = maybeReloadForNewBuild({
      storage,
      documentBuildId: 'old',
      fetchImpl,
      reload,
    });
    const second = maybeReloadForNewBuild({
      storage,
      documentBuildId: 'old',
      fetchImpl,
      reload,
    });
    release();
    const results = await Promise.all([first, second]);
    assert.deepEqual(results.sort(), ['reload', 'skip']);
    assert.equal(reloads, 1);
  });

  it('puts the embedded build id on the version.json url', () => {
    const url = versionJsonUrl('old build', 10);
    const parsed = new URL(url, 'http://localhost');
    assert.equal(parsed.pathname, '/version.json');
    assert.equal(parsed.searchParams.get('ts'), '10');
    assert.equal(parsed.searchParams.get('embedded'), 'old build');
  });

  it('bootstrap source reloads once on pageshow and visibility, then stops', async () => {
    const source = staleTabVersionReloadBootstrapSource();
    assert.equal(source.includes('</script>'), false);
    assert.equal(source.includes(STALE_TAB_RELOAD_GUARD_PREFIX), true);
    assert.equal(source.includes('사이트가 업데이트됐어요'), true);
    assert.equal(source.includes('min-height:44px'), true);

    const listeners = new Map();
    const store = new Map();
    let remote = 'new';
    let reloads = 0;
    let fetches = 0;
    const meta = { content: 'old' };
    const document = {
      visibilityState: 'visible',
      querySelector: () => meta,
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
    };
    const sandbox = {
      document,
      window: {
        addEventListener(type, fn) {
          const list = listeners.get(type) || [];
          list.push(fn);
          listeners.set(type, list);
        },
      },
      sessionStorage: {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
      },
      location: {
        reload: () => {
          reloads += 1;
        },
      },
      fetch: async () => {
        fetches += 1;
        return { ok: true, json: async () => ({ buildId: remote }) };
      },
    };
    vm.runInContext(source, vm.createContext(sandbox));
    await flush();
    assert.equal(reloads, 1);
    assert.equal(fetches, 1);

    for (const fn of listeners.get('pageshow') || []) fn();
    document.visibilityState = 'hidden';
    for (const fn of listeners.get('visibilitychange') || []) fn();
    document.visibilityState = 'visible';
    for (const fn of listeners.get('visibilitychange') || []) fn();
    await flush();
    assert.equal(reloads, 1);
    assert.equal(fetches, 1);

    meta.content = 'second';
    remote = 'third';
    for (const fn of listeners.get('pageshow') || []) fn({ persisted: true });
    await flush();
    assert.equal(reloads, 2);
  });

  it('a matching build fetches version.json once and a dead entry shows the notice', async () => {
    const source = staleTabVersionReloadBootstrapSource();
    const listeners = new Map();
    const store = new Map();
    const nodes = new Map();
    let reloads = 0;
    let fetches = 0;
    const meta = { content: 'same' };
    function listen(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    }
    const document = {
      visibilityState: 'visible',
      body: { appendChild(node) { nodes.set(node.id, node); } },
      querySelector: () => meta,
      getElementById: (id) => nodes.get(id) || null,
      createElement: (tag) => {
        const node = {
          tag,
          id: '',
          style: {},
          children: [],
          setAttribute() {},
          appendChild(child) { this.children.push(child); },
          addEventListener(type, fn) { this[type] = fn; },
        };
        return node;
      },
      addEventListener: listen,
    };
    const sandbox = {
      Promise,
      document,
      window: {
        addEventListener: listen,
        __gateoVersionState: '',
      },
      sessionStorage: {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
      },
      location: { reload: () => { reloads += 1; } },
      fetch: async () => {
        fetches += 1;
        return { ok: true, json: async () => ({ buildId: 'same' }) };
      },
      Promise,
    };
    vm.runInContext(source, vm.createContext(sandbox));
    await flush();
    for (const fn of listeners.get('pageshow') || []) fn({ persisted: false });
    await flush();
    assert.equal(reloads, 0);
    assert.equal(fetches, 1);
    assert.equal(nodes.has('gateo-stale-bundle-fallback'), false);

    for (const fn of listeners.get('error') || []) {
      fn({ target: { tagName: 'SCRIPT', src: 'https://www.gateo.kr/assets/index-new.js' } });
    }
    await flush();
    assert.equal(reloads, 0);
    assert.equal(nodes.has('gateo-stale-bundle-fallback'), true);
    const card = nodes.get('gateo-stale-bundle-fallback').children[0];
    assert.equal(card.children[0].textContent, '사이트가 업데이트됐어요');
    assert.equal(card.children[2].textContent, '새로고침');
  });
});

describe('stale tab install', () => {
  function harness(buildId) {
    const listeners = new Map();
    const doc = {
      visibilityState: 'visible',
      querySelector: (sel) => (
        String(sel).includes('gateo-build-id')
          ? { getAttribute: () => buildId }
          : null
      ),
      querySelectorAll: () => [],
    };
    const target = {
      document: doc,
      location: { href: 'http://localhost/about', origin: 'http://localhost' },
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
      removeEventListener() {},
    };
    return {
      target,
      dispatch(type, event = {}) {
        for (const fn of [...(listeners.get(type) || [])]) fn(event);
      },
    };
  }

  it('pageshow persisted reloads once when version.json is newer', async () => {
    const clock = harness('old');
    const storage = mockStorage();
    let reloads = 0;
    let banners = 0;
    const uninstall = installStaleBundleRecovery({
      window: clock.target,
      storage,
      fetchImpl: async () => ({ ok: true, json: async () => ({ buildId: 'new' }) }),
      reload: () => {
        reloads += 1;
      },
      showBanner: () => {
        banners += 1;
      },
    });
    clock.dispatch('pageshow', { persisted: true });
    await flush();
    assert.equal(reloads, 1);
    assert.equal(banners, 0);
    clock.dispatch('pageshow', { persisted: true });
    await flush();
    assert.equal(reloads, 1);
    uninstall();
  });

  it('visibility visible reloads once for a new build', async () => {
    const clock = harness('old');
    const storage = mockStorage();
    let reloads = 0;
    const uninstall = installStaleBundleRecovery({
      window: clock.target,
      storage,
      getVisibilityState: () => 'visible',
      fetchImpl: async () => ({ ok: true, json: async () => ({ buildId: 'new' }) }),
      reload: () => {
        reloads += 1;
      },
    });
    clock.dispatch('visibilitychange');
    await flush();
    assert.equal(reloads, 1);
    clock.dispatch('visibilitychange');
    await flush();
    assert.equal(reloads, 1);
    uninstall();
  });

  it('an open-tab chunk failure reloads once, then shows the banner', async () => {
    const clock = harness('old');
    const storage = mockStorage();
    let reloads = 0;
    let banners = 0;
    const uninstall = installStaleBundleRecovery({
      window: clock.target,
      storage,
      fetchImpl: async () => ({ ok: true, json: async () => ({ buildId: 'new' }) }),
      reload: () => {
        reloads += 1;
      },
      showBanner: () => {
        banners += 1;
      },
    });
    clock.dispatch('vite:preloadError', { preventDefault() {} });
    await flush();
    assert.equal(reloads, 1);
    assert.equal(banners, 0);
    clock.dispatch('unhandledrejection', {
      reason: new Error('Failed to fetch dynamically imported module: /assets/old.js'),
      preventDefault() {},
    });
    await flush();
    assert.equal(reloads, 1);
    assert.equal(banners, 1);
    uninstall();
  });

  it('a navigation target still assigns once when the build id is new', async () => {
    const clock = harness('old');
    const storage = mockStorage();
    const assigned = [];
    let reloads = 0;
    const location = { href: 'http://localhost/about', origin: 'http://localhost' };
    clock.target.location = location;
    clock.target.history = {
      pushState(_state, _title, url) {
        location.href = new URL(url, location.href).href;
      },
      replaceState(_state, _title, url) {
        location.href = new URL(url, location.href).href;
      },
    };
    const uninstall = installStaleBundleRecovery({
      window: clock.target,
      storage,
      fetchImpl: async () => ({ ok: true, json: async () => ({ buildId: 'new' }) }),
      reload: () => {
        reloads += 1;
      },
      assign: (url) => {
        assigned.push(url);
      },
    });
    clock.target.history.pushState({}, '', '/blog');
    clock.dispatch('vite:preloadError', { preventDefault() {} });
    assert.deepEqual(assigned, ['/blog']);
    assert.equal(reloads, 0);
    uninstall();
  });

  it('the same build id keeps the open-tab banner and does not reload', async () => {
    const clock = harness('old');
    const storage = mockStorage();
    let reloads = 0;
    let banners = 0;
    const uninstall = installStaleBundleRecovery({
      window: clock.target,
      storage,
      fetchImpl: async () => ({ ok: true, json: async () => ({ buildId: 'old' }) }),
      reload: () => {
        reloads += 1;
      },
      showBanner: () => {
        banners += 1;
      },
    });
    clock.dispatch('vite:preloadError', { preventDefault() {} });
    await flush();
    assert.equal(reloads, 0);
    assert.equal(banners, 1);
    uninstall();
  });
});
