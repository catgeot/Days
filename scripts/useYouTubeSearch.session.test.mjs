import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { resetYouTubeMock, setYouTubeMock, calls, mk } from './youtube-session-supabase-mock.mjs';
import { useYouTubeSearch, resetYouTubeSessionCacheForTests } from '../src/pages/Home/hooks/useYouTubeSearch.js';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></html>', {
  url: 'https://localhost/',
});
const { window } = dom;

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
  });
}

setGlobal('window', window);
setGlobal('document', window.document);
setGlobal('navigator', window.navigator);
setGlobal('HTMLElement', window.HTMLElement);
setGlobal('Element', window.Element);
setGlobal('Node', window.Node);
setGlobal('DocumentFragment', window.DocumentFragment);
setGlobal('localStorage', window.localStorage);
setGlobal('sessionStorage', window.sessionStorage);
setGlobal('MutationObserver', window.MutationObserver);
setGlobal('getComputedStyle', window.getComputedStyle.bind(window));
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);
setGlobal('requestAnimationFrame', (cb) => setTimeout(cb, 0));
setGlobal('cancelAnimationFrame', (id) => clearTimeout(id));

const sapa = { id: 'sapa', slug: 'sapa', name: '사파', country: '베트남', name_en: 'Sapa' };
const hanoi = { id: 'hanoi', slug: 'hanoi', name: '하노이', country: '베트남', name_en: 'Hanoi' };
const aconcagua = {
  id: 'aconcagua',
  slug: 'aconcagua',
  name: '아콩카과',
  country: '아르헨티나',
  country_en: 'Argentina',
  name_en: 'Aconcagua',
};

function place(i) {
  return {
    id: `p${i}`,
    slug: `place-${i}`,
    name: `장소${i}`,
    country: '테스트',
    name_en: `Place${i}`,
  };
}

let root;
let hook;

function Probe({ loc, mode }) {
  hook = useYouTubeSearch(loc, mode);
  return null;
}

function probeEl(loc, mode) {
  return React.createElement(Probe, { loc, mode });
}

function mount() {
  const el = globalThis.document.createElement('div');
  globalThis.document.body.appendChild(el);
  root = createRoot(el);
}

async function render(loc, mode) {
  await act(async () => {
    root.render(probeEl(loc, mode));
    await new Promise((r) => setTimeout(r, 0));
  });
}

function ids() {
  return hook.videos.map((v) => v.id);
}

afterEach(async () => {
  if (root) {
    await act(async () => {
      root.unmount();
    });
    root = null;
  }
  hook = null;
  resetYouTubeMock();
  resetYouTubeSessionCacheForTests();
});

test('load more survives tab switch and re-entry', async () => {
  mount();
  await render(sapa, 'VIDEO');
  assert.deepEqual(ids(), ['c0', 'c1', 'c2', 'c3', 'c4']);
  assert.equal(hook.isLoading, false);
  assert.equal(hook.canLoadMore, true);

  await act(async () => {
    await hook.loadMore();
  });
  assert.equal(hook.videos.length, 15);
  assert.equal(calls.edge.length, 1);
  assert.equal(calls.edge[0].skipUpsert, true);
  assert.equal(calls.edge[0].maxResults, 20);

  await render(sapa, 'WIKI');
  assert.equal(hook.videos.length, 15);
  assert.equal(hook.isLoading, false);

  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 15);
  assert.equal(hook.isLoading, false);
  assert.equal(hook.isEmpty, false);
  assert.equal(calls.db.length, 1);
  assert.equal(calls.edge.length, 1);

  await act(async () => {
    root.unmount();
  });
  mount();
  const dbBefore = calls.db.length;
  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 15);
  assert.equal(calls.db.length, dbBefore);
  assert.equal(calls.edge.length, 1);
  assert.equal(hook.canLoadMore, true);
});

test('tab return without load more keeps the DB list', async () => {
  mount();
  await render(sapa, 'GALLERY');
  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 5);
  await render(sapa, 'WIKI');
  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 5);
  assert.equal(hook.isLoading, false);
  assert.equal(hook.isEmpty, false);
  assert.equal(calls.edge.length, 0);
  assert.equal(calls.db.length, 1);
});

test('another place never shows the previous videos', async () => {
  setYouTubeMock({
    db: async (queryIds) => {
      const joined = (queryIds || []).join('|');
      const prefix = joined.includes('hanoi') || joined.includes('하노이') ? 'h' : 's';
      return { data: { videos: mk(prefix, 5) } };
    },
  });
  mount();
  await render(sapa, 'VIDEO');
  await act(async () => {
    await hook.loadMore();
  });
  assert.equal(hook.videos.length, 15);
  assert.ok(ids().some((id) => id.startsWith('s')));

  await render(hanoi, 'GALLERY');
  assert.equal(hook.videos.length, 0);
  assert.ok(!ids().some((id) => id.startsWith('s') || id.startsWith('m')));

  await render(hanoi, 'VIDEO');
  assert.deepEqual(ids(), ['h0', 'h1', 'h2', 'h3', 'h4']);
  assert.equal(hook.isLoading, false);
});

test('in-flight fetch does not paint the previous place', async () => {
  setYouTubeMock({
    db: (queryIds) => new Promise((resolve) => {
      const joined = (queryIds || []).join('|');
      const hanoiQuery = joined.includes('hanoi') || joined.includes('하노이');
      setTimeout(() => {
        resolve({ data: { videos: mk(hanoiQuery ? 'h' : 's', hanoiQuery ? 2 : 4) } });
      }, hanoiQuery ? 0 : 40);
    }),
  });
  mount();
  await act(async () => {
    root.render(probeEl(sapa, 'VIDEO'));
  });
  await render(hanoi, 'VIDEO');
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  assert.deepEqual(ids(), ['h0', 'h1']);
  assert.equal(hook.isLoading, false);
});

test('fast repeated loadMore taps share one request', async () => {
  let edgeCalls = 0;
  setYouTubeMock({
    edge: () => new Promise((resolve) => {
      edgeCalls += 1;
      setTimeout(() => {
        resolve({
          data: {
            success: true,
            videos: mk('m', 10),
            nextPageToken: 'T1',
            paginationSource: 'primary',
          },
        });
      }, 25);
    }),
  });
  mount();
  await render(sapa, 'VIDEO');
  await act(async () => {
    const first = hook.loadMore();
    const second = hook.loadMore();
    await first;
    await second;
  });
  assert.equal(edgeCalls, 1);
  assert.equal(hook.videos.length, 15);
  assert.equal(hook.canLoadMore, true);
});

test('retry drops the session cache', async () => {
  mount();
  await render(sapa, 'VIDEO');
  await act(async () => {
    await hook.loadMore();
  });
  assert.equal(hook.videos.length, 15);
  await act(async () => {
    await hook.retry();
  });
  assert.deepEqual(ids(), ['c0', 'c1', 'c2', 'c3', 'c4']);

  await act(async () => {
    root.unmount();
  });
  mount();
  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 5);
  assert.ok(calls.db.length >= 2);
});

test('load-more cap stays on re-entry', async () => {
  let n = 0;
  setYouTubeMock({
    edge: async () => {
      n += 1;
      return {
        data: {
          success: true,
          videos: [{ id: `extra${n}`, title: `extra${n}` }],
          nextPageToken: `T${n}`,
          paginationSource: 'primary',
        },
      };
    },
  });
  mount();
  await render(sapa, 'VIDEO');
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      await hook.loadMore();
    });
  }
  assert.equal(hook.videos.length, 8);
  assert.equal(hook.canLoadMore, false);
  assert.equal(n, 3);

  await act(async () => {
    root.unmount();
  });
  mount();
  const dbBefore = calls.db.length;
  const edgeBefore = calls.edge.length;
  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 8);
  assert.equal(hook.canLoadMore, false);
  assert.equal(calls.db.length, dbBefore);
  assert.equal(calls.edge.length, edgeBefore);
});

test('session cache keeps about 30 places', async () => {
  setYouTubeMock({
    db: async (queryIds) => {
      const slug = (queryIds || []).find((id) => String(id).startsWith('place-')) || 'place-x';
      return { data: { videos: [{ id: `${slug}-db`, title: slug }] } };
    },
    edge: async (body) => ({
      data: {
        success: true,
        videos: [{ id: `${body.placeId}-more`, title: 'more' }],
        nextPageToken: 'T',
        paginationSource: 'primary',
      },
    }),
  });

  for (let i = 0; i < 31; i += 1) {
    mount();
    await render(place(i), 'VIDEO');
    await act(async () => {
      await hook.loadMore();
    });
    await act(async () => {
      root.unmount();
    });
    root = null;
  }

  calls.db = [];
  mount();
  await render(place(0), 'VIDEO');
  assert.equal(calls.db.length, 1, 'oldest place is evicted');
  assert.deepEqual(ids(), ['place-0-db']);

  await act(async () => {
    root.unmount();
  });
  calls.db = [];
  mount();
  await render(place(30), 'VIDEO');
  assert.equal(calls.db.length, 0, 'newest place stays cached');
  assert.equal(hook.videos.length, 2);
});

test('placeholder pin does not read or request the shared name cache', async () => {
  setYouTubeMock({
    db: async () => ({
      data: { videos: mk('shared', 4), next_retry_at: null },
    }),
  });
  mount();
  await render({ id: 'loc-10-20', name: '알 수 없는 지역', lat: 10, lng: 20 }, 'VIDEO');
  assert.equal(calls.db.length, 0);
  assert.equal(calls.edge.length, 0);
  assert.equal(hook.videos.length, 0);
  assert.equal(hook.isEmpty, true);
  assert.equal(hook.suppressVideoRetry, false);
});

test('named free-search pin shows a cached row and does not call the edge', async () => {
  setYouTubeMock({
    db: async () => ({
      data: { videos: mk('hill', 2), next_retry_at: null },
    }),
  });
  mount();
  await render({ id: 'search-37.5-127', name: '화곡리' }, 'VIDEO');
  assert.equal(calls.edge.length, 0);
  assert.deepEqual(calls.db[0], ['free:화곡리']);
  assert.deepEqual(ids(), ['hill0', 'hill1']);
  assert.equal(hook.externalYouTubeUrl, '');
  assert.equal(hook.suppressVideoRetry, false);
});

test('named free-search pin calls the edge on a cache miss', async () => {
  setYouTubeMock({
    db: async () => ({ data: null }),
  });
  mount();
  await render({ id: 'search-37.5-127', name: '화곡리', city: '서울' }, 'VIDEO');
  assert.equal(calls.edge.length, 1);
  assert.equal(calls.edge[0].placeId, 'search-37.5-127');
  assert.equal(calls.edge[0].label, '화곡리');
  assert.equal(calls.edge[0].query, undefined);
  assert.equal(hook.videos.length, 10);
  assert.match(hook.placeYouTubeUrl, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
  assert.match(decodeURIComponent(hook.placeYouTubeUrl), /화곡리/);
});

test('retryUnplayable clears flags without wiping session load-more list', async () => {
  setYouTubeMock({
    db: async () => ({
      data: { videos: mk('sapa', 5), next_retry_at: null },
    }),
    edge: async () => ({
      data: {
        success: true,
        videos: mk('sapa-more', 5),
        nextPageToken: 'T1',
        paginationSource: 'primary',
      },
    }),
  });
  mount();
  await render(sapa, 'VIDEO');
  assert.equal(hook.videos.length, 5);
  await act(async () => {
    await hook.loadMore();
  });
  assert.equal(hook.videos.length, 10);
  const allIds = [...ids()];
  await act(async () => {
    for (const id of allIds) {
      hook.markUnplayable(id);
    }
    await new Promise((r) => setTimeout(r, 0));
  });
  assert.equal(hook.videos.length, 0);

  const edgeBefore = calls.edge.length;
  await act(async () => {
    hook.retryUnplayable();
    await new Promise((r) => setTimeout(r, 0));
  });
  assert.equal(calls.edge.length, edgeBefore, 'retryUnplayable must not refetch edge');
  assert.equal(hook.videos.length, 10, 'restores playable list including load-more');
});

test('L3 edge filters Argentina vlog noise for Aconcagua', async () => {
  const noise = [
    { id: 'QCrzc9WjzxE', title: '미녀경찰 소개팅' },
    { id: 'N6s70JVnFw4', title: '한국남자가 아르헨티나로 여행가서 생긴 일' },
    { id: 'v3', title: '아르헨티나 부에노스아이레스 만원살기' },
    { id: 'v4', title: '라틴아메리카 데이트 브이로그' },
    { id: 'v5', title: '아르헨티나 여행 일상' },
  ];
  setYouTubeMock({
    db: async () => ({ data: null }),
    edge: async () => ({
      data: {
        success: true,
        videos: noise,
        nextPageToken: null,
        paginationSource: 'primary',
      },
    }),
  });
  mount();
  await render(aconcagua, 'VIDEO');
  assert.equal(hook.videos.length, 0);
  assert.equal(hook.isEmpty, true);
  assert.equal(calls.edge.length, 1);
});

test('quota refusal sets fetchLimitCode and does not clear a later retry path', async () => {
  setYouTubeMock({
    db: async () => ({ data: null }),
    edge: async () => ({ data: { success: false, error: 'ip_quota' } }),
  });
  mount();
  await render(sapa, 'VIDEO');
  assert.equal(hook.fetchLimitCode, 'ip_quota');
  assert.equal(hook.error, true);
  assert.equal(hook.videos.length, 0);
  assert.equal(hook.suppressVideoRetry, false);
});
