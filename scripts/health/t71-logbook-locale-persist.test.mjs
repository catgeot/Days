import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('LocaleProvider persists URL lang even when boot locale already matches', () => {
  const src = readFileSync(join(root, 'src/i18n/LocaleProvider.jsx'), 'utf8');
  assert.match(src, /if \(urlLang\) persistLocale\(urlLang\)/);
  assert.match(src, /persistLocale\(urlLocale\)/);
  assert.match(src, /if \(urlLang\) \{\s*persistLocale\(urlLang\);\s*return;/);
});

test('?lang=ko is stored so a later /blog load with navigator en stays Korean', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://www.gateo.kr/place/gyeongbokgung?lang=ko',
  });
  const { window } = dom;
  Object.defineProperty(window.navigator, 'language', { value: 'en-US', configurable: true });
  Object.defineProperty(window.navigator, 'languages', { value: ['en-US'], configurable: true });

  const setGlobal = (name, value) => {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  };
  setGlobal('window', window);
  setGlobal('document', window.document);
  setGlobal('navigator', window.navigator);
  setGlobal('localStorage', window.localStorage);
  setGlobal('HTMLElement', window.HTMLElement);
  setGlobal('IS_REACT_ACT_ENVIRONMENT', true);

  window.localStorage.removeItem('gateo.locale');

  const { LocaleProvider } = await import('../../src/i18n/LocaleProvider.jsx');
  const container = window.document.createElement('div');
  window.document.body.appendChild(container);
  const reactRoot = createRoot(container);
  await act(async () => {
    reactRoot.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/place/gyeongbokgung?lang=ko'] },
        React.createElement(LocaleProvider, null, React.createElement('div', null, 'ok')),
      ),
    );
  });

  assert.equal(window.localStorage.getItem('gateo.locale'), 'ko');

  await act(async () => {
    reactRoot.unmount();
  });
});

afterEach(() => {
  // JSDOM globals stay for this file; later health files install their own.
});
