import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { LocaleProvider } from '../../src/i18n/LocaleProvider.jsx';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://www.gateo.kr/',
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
setGlobal('HTMLElement', window.HTMLElement);
setGlobal('Element', window.Element);
setGlobal('Node', window.Node);
setGlobal('MouseEvent', window.MouseEvent);
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);

for (const key of [
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'getComputedStyle',
]) {
  if (typeof window[key] !== 'undefined' && typeof globalThis[key] === 'undefined') {
    setGlobal(key, window[key]);
  }
}
if (typeof globalThis.MutationObserver !== 'function') {
  setGlobal('MutationObserver', class {
    observe() {}
    disconnect() {}
    takeRecords() { return []; }
  });
}
if (typeof globalThis.ResizeObserver !== 'function') {
  setGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
    unobserve() {}
  });
}

if (typeof window.matchMedia !== 'function') {
  window.matchMedia = () => ({
    matches: false,
    media: '',
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  });
}

window.localStorage.setItem('gateo.locale', 'ko');

const { i18n } = await import('../../src/i18n/config.js');
const { default: HomeUI } = await import('../../src/pages/Home/components/HomeUI.jsx');

let root;
let container;

beforeEach(() => {
  globalThis.__VITE_ENV__ = {
    ...(globalThis.__VITE_ENV__ || {}),
    VITE_GATEO_SOCIAL_LINKS: '1',
    VITE_GATEO_SOCIAL_REELS: '1',
    VITE_GATEO_SOCIAL_LIKES: '',
  };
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
  await i18n.changeLanguage('ko');
});

async function mountHome() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        React.createElement(
          LocaleProvider,
          null,
          React.createElement(HomeUI, {
            onLogoClick() {},
            onOpenChat() {},
            onCategorySelect() {},
            onClearScouts() {},
            onTogglePinVisibility() {},
            onThemeToggle() {},
            onToggleZenMode() {},
          }),
        ),
      ),
    );
  });
}

test('mobile shortcut column stays content-sized so it cannot cover the globe pen', async () => {
  await i18n.changeLanguage('ko');
  await mountHome();

  const column = document.querySelector('[data-testid="home-mobile-shortcut-column"]');
  assert.ok(column);
  assert.match(column.className, /\bself-start\b/);
  assert.match(column.className, /\bw-max\b/);
  assert.match(column.className, /\bpointer-events-auto\b/);
  assert.equal(column.className.split(/\s+/).includes('w-full'), false);
  assert.equal(column.className.split(/\s+/).includes('pointer-events-none'), false);

  const chip = column.querySelector('[data-testid="home-social-entry-link"]');
  assert.ok(chip);
  assert.equal(chip.getAttribute('href'), '/social');
  assert.equal(chip.textContent.trim(), '릴스에 나온 곳');
  assert.equal(column.contains(chip), true);
});

test('globe pen link still opens the logbook and is not a reels toggle', () => {
  const globe = readFileSync(
    join(rootDir, 'src/pages/Home/components/HomeGlobeMapbox.jsx'),
    'utf8',
  );
  const marker = 'data-testid="home-globe-logbook"';
  const at = globe.indexOf(marker);
  assert.ok(at > 0);
  const slice = globe.slice(Math.max(0, at - 180), at + 220);
  assert.match(slice, /to="\/blog"/);
  assert.doesNotMatch(slice, /tab=mine/);
  assert.match(slice, /aria-label="로그북"/);
  assert.doesNotMatch(slice, /onClick/);
  assert.doesNotMatch(slice, /social/i);
  assert.doesNotMatch(slice, /릴스/);
});
