import assert from 'node:assert/strict';
import test, { afterEach, beforeEach } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';

const HUB_ENTRY = '/blog?tab=public&lang=ko&logbook_review_hub=1&logbook_filter=1';

globalThis.__VITE_ENV__ = {
  ...(globalThis.__VITE_ENV__ || {}),
  DEV: false,
  PROD: true,
  MODE: 'test',
  VITE_GATEO_LOGBOOK_REVIEW_FILTER_E2E: '1',
  VITE_GATEO_LOGBOOK_REVIEW_HUB: '',
  VITE_GATEO_LOGBOOK_REVIEW_FILTER: '',
};

const { default: LogbookOfficialReviewHubCard } = await import(
  '../../src/pages/DailyReport/components/LogbookOfficialReviewHubCard.jsx'
);
const { clearLogbookReviewHubListCache } = await import(
  '../../src/logbookOfficialReviews/logbookReviewHubListCache.js'
);
const { clearLogbookReviewHubSession } = await import(
  '../../src/logbookOfficialReviews/logbookReviewHubSession.js'
);
const { i18n } = await import('../../src/i18n/config.js');

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: `https://www.gateo.kr${HUB_ENTRY}`,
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
setGlobal('localStorage', window.localStorage);
setGlobal('sessionStorage', window.sessionStorage);
setGlobal('HTMLElement', window.HTMLElement);
setGlobal('Element', window.Element);
setGlobal('Node', window.Node);
setGlobal('MouseEvent', window.MouseEvent);
setGlobal('PointerEvent', window.PointerEvent);
class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
setGlobal('IntersectionObserver', IntersectionObserverStub);
window.IntersectionObserver = IntersectionObserverStub;
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);
setGlobal('requestAnimationFrame', (cb) => setTimeout(cb, 0));
setGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
window.localStorage.setItem('gateo.locale', 'ko');
await i18n.changeLanguage('ko');

function Where() {
  const location = useLocation();
  return React.createElement(
    'output',
    { 'data-testid': 'where' },
    `${location.pathname}${location.search}`,
  );
}

let root;
let container;

async function settle() {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function renderHub(entry = HUB_ENTRY) {
  if (root) {
    await act(async () => {
      root.unmount();
    });
    root = null;
  }
  container?.remove();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: [entry] },
        React.createElement(
          React.Fragment,
          null,
          React.createElement(Where),
          React.createElement(LogbookOfficialReviewHubCard),
        ),
      ),
    );
  });
  await settle();
}

async function activate(el) {
  await act(async () => {
    el.dispatchEvent(
      new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
    );
    el.dispatchEvent(
      new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    );
  });
}

beforeEach(() => {
  clearLogbookReviewHubSession();
  clearLogbookReviewHubListCache();
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root.unmount();
    });
    root = null;
  }
  container?.remove();
  container = null;
  clearLogbookReviewHubSession();
  clearLogbookReviewHubListCache();
});

test('T-79 hub making-process link points to the new page and does not toggle filters', async () => {
  await renderHub();
  const toggle = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
  const link = document.querySelector(
    '[data-testid="logbook-official-review-hub-how-reviews-are-made-link"]',
  );
  assert.ok(toggle);
  assert.ok(link);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(link.getAttribute('href'), '/blog/how-reviews-are-made');
  assert.equal(link.textContent, '제작 과정 보기');
  assert.equal(toggle.contains(link), false);

  await activate(link);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(
    document.querySelector('[data-testid="where"]').textContent,
    '/blog/how-reviews-are-made',
  );

  await renderHub();
  const toggleAfter = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
  await activate(toggleAfter);
  assert.equal(toggleAfter.getAttribute('aria-expanded'), 'true');
  const linkOpen = document.querySelector(
    '[data-testid="logbook-official-review-hub-how-reviews-are-made-link"]',
  );
  await activate(linkOpen);
  const toggleStill = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
  assert.equal(toggleStill.getAttribute('aria-expanded'), 'true');
});

test('T-79 hub making-process link hit area is text-sized so empty row click toggles', async () => {
  await renderHub();
  const toggle = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
  const row = document.querySelector(
    '[data-testid="logbook-official-review-hub-how-reviews-are-made-row"]',
  );
  const link = document.querySelector(
    '[data-testid="logbook-official-review-hub-how-reviews-are-made-link"]',
  );
  assert.ok(toggle);
  assert.ok(row);
  assert.ok(link);
  assert.equal(row.contains(link), true);
  assert.match(link.className, /\binline-flex\b/);
  assert.match(link.className, /\bw-fit\b/);
  assert.doesNotMatch(link.className, /\bbasis-full\b/);
  assert.match(row.className, /\bbasis-full\b/);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');

  await activate(row);
  const toggleAfterEmpty = document.querySelector(
    '[data-testid="logbook-official-review-hub-toggle"]',
  );
  assert.equal(toggleAfterEmpty.getAttribute('aria-expanded'), 'true');
  assert.equal(
    document.querySelector('[data-testid="where"]').textContent,
    HUB_ENTRY,
  );

  const linkAfter = document.querySelector(
    '[data-testid="logbook-official-review-hub-how-reviews-are-made-link"]',
  );
  await activate(linkAfter);
  const toggleAfterLink = document.querySelector(
    '[data-testid="logbook-official-review-hub-toggle"]',
  );
  assert.equal(toggleAfterLink.getAttribute('aria-expanded'), 'true');
  assert.equal(
    document.querySelector('[data-testid="where"]').textContent,
    '/blog/how-reviews-are-made',
  );
});

test('T-79 hub filter summary click toggles and making-process link click does not', async () => {
  const filteredEntry = `${HUB_ENTRY}&reviewer=${encodeURIComponent('느린산책')}`;
  await renderHub(filteredEntry);
  const toggle = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
  const summary = document.querySelector('[data-testid="logbook-official-review-hub-filter-summary"]');
  const link = document.querySelector(
    '[data-testid="logbook-official-review-hub-how-reviews-are-made-link"]',
  );
  assert.ok(toggle);
  assert.ok(summary);
  assert.ok(link);
  assert.equal(toggle.contains(link), false);
  assert.equal(toggle.contains(summary), false);
  const expandedBefore = toggle.getAttribute('aria-expanded');
  assert.ok(expandedBefore === 'true' || expandedBefore === 'false');

  await activate(summary);
  const toggleAfterSummary = document.querySelector(
    '[data-testid="logbook-official-review-hub-toggle"]',
  );
  assert.equal(
    toggleAfterSummary.getAttribute('aria-expanded'),
    expandedBefore === 'true' ? 'false' : 'true',
  );

  const expandedAfterSummary = toggleAfterSummary.getAttribute('aria-expanded');
  await activate(link);
  const toggleAfterLink = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
  assert.equal(toggleAfterLink.getAttribute('aria-expanded'), expandedAfterSummary);
  assert.equal(
    document.querySelector('[data-testid="where"]').textContent,
    '/blog/how-reviews-are-made',
  );
});
