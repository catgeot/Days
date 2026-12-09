import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import {
  GATEO_GA_PRODUCTION_HOST,
  gateoGaMeasurementId,
  gateoQaStorageKey,
  isGateoGaProductionHost,
  persistGateoQaMarkerFromUrl,
  readGateoTrafficSignals,
  removeLegacyGateoQaLocalStorage,
  shouldSkipGateoGaLoad,
  withGateoQaQuery,
} from '../../src/shared/analytics/gateoGaQa.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('withGateoQaQuery appends qa=1 once', () => {
  assert.equal(withGateoQaQuery('https://www.gateo.kr/korea'), 'https://www.gateo.kr/korea?qa=1');
  assert.equal(
    withGateoQaQuery('https://www.gateo.kr/?qa=1'),
    'https://www.gateo.kr/?qa=1',
  );
});

test('gateoGaMeasurementId is stable', () => {
  assert.match(gateoGaMeasurementId(), /^G-/);
});

test('isGateoGaProductionHost — exact www host only', () => {
  assert.equal(isGateoGaProductionHost('www.gateo.kr'), true);
  assert.equal(isGateoGaProductionHost('gateo.kr'), false);
  assert.equal(isGateoGaProductionHost('localhost'), false);
  assert.equal(isGateoGaProductionHost('127.0.0.1'), false);
  assert.equal(isGateoGaProductionHost('days-abc.vercel.app'), false);
  assert.equal(isGateoGaProductionHost(''), false);
});

test('shouldSkipGateoGaLoad — non-production host skips even without QA signals', () => {
  assert.equal(shouldSkipGateoGaLoad({ hostname: '127.0.0.1', webdriver: false }), true);
  assert.equal(shouldSkipGateoGaLoad({ hostname: 'www.gateo.kr', webdriver: false }), false);
  assert.equal(shouldSkipGateoGaLoad({ hostname: 'www.gateo.kr', webdriver: true }), true);
});

function domWithIndexHtml(url) {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  return new JSDOM(html, {
    url,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
}

function gtmScriptCount(window) {
  return [...window.document.querySelectorAll('script')].filter((el) =>
    String(el.src || '').includes('googletagmanager.com'),
  ).length;
}

test('index.html — localhost: no googletagmanager script, GA stub no-ops', () => {
  const dom = domWithIndexHtml('http://127.0.0.1:5173/');
  const { window } = dom;
  assert.equal(gtmScriptCount(window), 0);
  assert.equal(window.__GATEO_GA_DISABLED__, true);
  assert.equal(typeof window.gtag, 'function');
  assert.doesNotThrow(() => {
    window.gtag('event', 'gateo_test', { ping: 1 });
  });
});

test('index.html — www.gateo.kr: gtag.js injected when not QA/webdriver', () => {
  const dom = domWithIndexHtml('https://www.gateo.kr/');
  const { window } = dom;
  assert.notEqual(window.__GATEO_GA_DISABLED__, true);
  assert.equal(gtmScriptCount(window), 1);
  assert.equal(typeof window.gtag, 'function');
});

test('index.html — ?qa=1 sets sessionStorage and skips gtag network load', () => {
  const dom = domWithIndexHtml('https://www.gateo.kr/?qa=1');
  const { window } = dom;
  assert.equal(window.sessionStorage.getItem(gateoQaStorageKey()), '1');
  assert.equal(window.__GATEO_GA_DISABLED__, true);
  assert.equal(gtmScriptCount(window), 0);
});

test('index.html — legacy localStorage gateo_qa alone loads gtag and removes key', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  let legacyPresent = true;
  const dom = new JSDOM(html, {
    url: 'https://www.gateo.kr/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.localStorage.setItem('gateo_qa', '1');
    },
  });
  const { window } = dom;
  assert.equal(window.localStorage.getItem('gateo_qa'), null);
  assert.notEqual(window.__GATEO_GA_DISABLED__, true);
  assert.equal(gtmScriptCount(window), 1);
  legacyPresent = window.localStorage.getItem('gateo_qa') === null;
  assert.equal(legacyPresent, true);
});

test('persistGateoQaMarkerFromUrl — writes sessionStorage only', () => {
  const sessionStore = new Map();
  const legacyStore = new Map([['gateo_qa', '1']]);
  const session = {
    getItem: (k) => sessionStore.get(k) ?? null,
    setItem: (k, v) => sessionStore.set(k, v),
  };
  const legacy = {
    getItem: (k) => legacyStore.get(k) ?? null,
    removeItem: (k) => legacyStore.delete(k),
  };
  const prev = globalThis.window;
  globalThis.window = {
    location: { search: '?qa=1' },
    sessionStorage: session,
    localStorage: legacy,
  };
  try {
    assert.equal(persistGateoQaMarkerFromUrl('?qa=1'), true);
    assert.equal(sessionStore.get(gateoQaStorageKey()), '1');
    assert.equal(legacyStore.has(gateoQaStorageKey()), false);
  } finally {
    globalThis.window = prev;
  }
});

test('readGateoTrafficSignals — sessionStorage qa, not legacy localStorage', () => {
  const session = { getItem: (k) => (k === 'gateo_qa' ? '1' : null), setItem: () => {} };
  const legacyOnly = { getItem: (k) => (k === 'gateo_qa' ? '1' : null), removeItem: () => {} };
  assert.equal(readGateoTrafficSignals({ sessionStorage: session, userAgent: 'x' }).qa, true);
  assert.equal(
    readGateoTrafficSignals({ localStorage: legacyOnly, sessionStorage: { getItem: () => null }, userAgent: 'x' })
      .qa,
    false,
  );
});

test('removeLegacyGateoQaLocalStorage — drops gateo_qa from localStorage', () => {
  let removed = false;
  const legacy = {
    getItem: (k) => (k === 'gateo_qa' ? '1' : null),
    removeItem: (k) => {
      if (k === 'gateo_qa') removed = true;
    },
  };
  removeLegacyGateoQaLocalStorage({ localStorage: legacy });
  assert.equal(removed, true);
});

test('index.html — QA/webdriver guard before gtag network load', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /navigator\.webdriver/);
  assert.match(html, /gateo_qa/);
  assert.match(html, /__GATEO_GA_DISABLED__/);
  assert.match(html, /__GATEO_GA_EVENTS__/);
  assert.match(html, /location\.hostname\s*!==\s*'www\.gateo\.kr'/);
  assert.ok(html.includes(GATEO_GA_PRODUCTION_HOST));
  const guardIdx = html.indexOf('__GATEO_GA_DISABLED__');
  const gtagNetIdx = html.indexOf('googletagmanager.com/gtag/js');
  assert.ok(guardIdx > -1 && gtagNetIdx > -1);
  assert.ok(guardIdx < gtagNetIdx, 'guard runs before gtag.js fetch');
});

test('e2e fixtures persist gateo_qa via sessionStorage init script', () => {
  const fixtures = readFileSync(join(root, 'e2e/fixtures.js'), 'utf8');
  assert.match(fixtures, /gateo_qa/);
  assert.match(fixtures, /sessionStorage\.setItem\('gateo_qa'/);
});

test('e2e-health workflow uses qa-marked site URL', () => {
  const wf = readFileSync(join(root, '.github/workflows/e2e-health.yml'), 'utf8');
  assert.match(wf, /qa=1/);
});