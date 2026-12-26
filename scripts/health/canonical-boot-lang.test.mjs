import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';

import SEO from '../../src/components/SEO/index.jsx';
import { ensureI18n } from '../../src/i18n/config.js';
import { LocaleProvider, useLocale } from '../../src/i18n/LocaleProvider.jsx';
import { resetCanonicalLocaleForTests } from '../../src/i18n/canonicalLocale.js';
import { buildFestivalClientSeo } from '../../src/shared/seo/festivalEventJsonLd.js';
import { stripHeadSeoBeforeHelmet } from '../../src/shared/seo/stripHeadSeoBeforeHelmet.js';

const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

function mountDom(pathname, { languages = ['en-US'], storedLocale = null } = {}) {
  resetCanonicalLocaleForTests();
  const url = `https://www.gateo.kr${pathname}`;
  const dom = new JSDOM(indexHtml, { url });
  if (storedLocale) {
    dom.window.localStorage.setItem('gateo.locale', storedLocale);
  } else {
    dom.window.localStorage.removeItem('gateo.locale');
  }
  Object.defineProperty(dom.window.navigator, 'languages', {
    configurable: true,
    get: () => languages,
  });
  Object.defineProperty(dom.window.navigator, 'language', {
    configurable: true,
    get: () => languages[0] || 'en-US',
  });
  Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'HTMLElement', { value: dom.window.HTMLElement, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    value: (cb) => setTimeout(cb, 0),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'matchMedia', {
    value: () => ({ matches: false, addListener: () => {}, removeListener: () => {} }),
    configurable: true,
    writable: true,
  });
  stripHeadSeoBeforeHelmet();
  return dom;
}

const i18n = ensureI18n('ko');
let root;
let container;
let localeApi = null;

function LocaleProbe() {
  localeApi = useLocale();
  return null;
}

afterEach(async () => {
  if (root) {
    await act(async () => {
      root.unmount();
    });
    root = null;
  }
  if (container?.parentNode) {
    container.parentNode.removeChild(container);
    container = null;
  }
  localeApi = null;
  resetCanonicalLocaleForTests();
});

async function renderSeo(props, initialEntry) {
  container = globalThis.document.createElement('div');
  globalThis.document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      React.createElement(
        MemoryRouter,
        { key: initialEntry, initialEntries: [initialEntry] },
        React.createElement(
          HelmetProvider,
          { key: initialEntry },
          React.createElement(
            LocaleProvider,
            null,
            React.createElement(I18nextProvider, { i18n }, [
              React.createElement(LocaleProbe, { key: 'probe' }),
              React.createElement(SEO, { key: 'seo', ...props }),
            ]),
          ),
        ),
      ),
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function readCanonical() {
  const nodes = [...globalThis.document.querySelectorAll('link[rel="canonical"]')];
  const helmet = nodes.find((node) => node.getAttribute('data-rh') === 'true') || nodes.at(-1);
  return helmet?.getAttribute('href') ?? '';
}

function readOgUrl() {
  const nodes = [...globalThis.document.querySelectorAll('meta[property="og:url"]')];
  const helmet = nodes.find((node) => node.getAttribute('data-rh') === 'true') || nodes.at(-1);
  return helmet?.getAttribute('content') ?? '';
}

test('en-US boot without lang keeps Korean canonical on home', async () => {
  mountDom('/', { languages: ['en-US'] });
  await renderSeo({ url: '/' }, '/');
  assert.equal(localeApi.locale, 'en');
  assert.equal(localeApi.canonicalLocale, 'ko');
  assert.equal(readCanonical(), 'https://www.gateo.kr/');
  assert.equal(readOgUrl(), 'https://www.gateo.kr/');
});

test('en-US boot without lang keeps Korean canonical on /place/rome', async () => {
  mountDom('/place/rome', { languages: ['en-US'] });
  await renderSeo({ url: '/place/rome', title: '로마' }, '/place/rome');
  assert.equal(localeApi.locale, 'en');
  assert.equal(localeApi.canonicalLocale, 'ko');
  assert.equal(readCanonical(), 'https://www.gateo.kr/place/rome');
  assert.equal(readOgUrl(), 'https://www.gateo.kr/place/rome');
});

test('direct ?lang=en keeps English canonical on home', async () => {
  mountDom('/?lang=en', { languages: ['en-US'] });
  await renderSeo({ url: '/' }, '/?lang=en');
  assert.equal(localeApi.canonicalLocale, 'en');
  assert.equal(readCanonical(), 'https://www.gateo.kr/?lang=en');
  assert.equal(readOgUrl(), 'https://www.gateo.kr/?lang=en');
});

test('direct ?lang=en keeps English canonical on /place/rome', async () => {
  mountDom('/place/rome?lang=en', { languages: ['ko-KR'] });
  await renderSeo({ url: '/place/rome', title: '로마' }, '/place/rome?lang=en');
  assert.equal(localeApi.canonicalLocale, 'en');
  assert.equal(readCanonical(), 'https://www.gateo.kr/place/rome?lang=en');
  assert.equal(readOgUrl(), 'https://www.gateo.kr/place/rome?lang=en');
});

test('language toggle still moves canonical with the chosen locale', async () => {
  mountDom('/place/rome', { languages: ['en-US'] });
  await renderSeo({ url: '/place/rome', title: '로마' }, '/place/rome');
  assert.equal(readCanonical(), 'https://www.gateo.kr/place/rome');

  await act(async () => {
    localeApi.setLocale('en');
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  assert.equal(localeApi.locale, 'en');
  assert.equal(localeApi.canonicalLocale, 'en');
  assert.equal(readCanonical(), 'https://www.gateo.kr/place/rome?lang=en');
});

test('festival canonical follows boot URL lang, not inferred UI locale', async () => {
  mountDom('/korea?festival=507599', { languages: ['en-US'] });
  await renderSeo({ url: '/korea' }, '/korea?festival=507599');
  assert.equal(localeApi.locale, 'en');
  assert.equal(localeApi.canonicalLocale, 'ko');
  const seo = buildFestivalClientSeo(
    {
      contentId: '507599',
      title: '화천산천어축제',
      eventStartDate: '20260110',
      eventEndDate: '20260201',
      addr1: '강원특별자치도 화천군',
    },
    { locale: localeApi.canonicalLocale },
  );
  assert.equal(seo.canonicalUrl, 'https://www.gateo.kr/korea?festival=507599');
  assert.equal(seo.jsonLd.url, 'https://www.gateo.kr/korea?festival=507599');
});
