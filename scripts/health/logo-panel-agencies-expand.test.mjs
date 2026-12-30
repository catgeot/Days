import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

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

const { i18n } = await import('../../src/i18n/config.js');
const { default: TravelAgencyDirectory } = await import(
  '../../src/components/travelAgencies/TravelAgencyDirectory.jsx'
);

setGlobal('window', window);
setGlobal('document', window.document);
setGlobal('navigator', window.navigator);
setGlobal('localStorage', window.localStorage);
setGlobal('HTMLElement', window.HTMLElement);
setGlobal('Element', window.Element);
setGlobal('Node', window.Node);
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);
setGlobal('requestAnimationFrame', (cb) => setTimeout(cb, 0));
setGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
window.localStorage.setItem('gateo.locale', 'ko');
await i18n.changeLanguage('ko');

let root;
let container;

afterEach(async () => {
  if (root) {
    await act(async () => {
      root.unmount();
    });
    root = null;
  }
  container?.remove();
  container = null;
});

function sectionToggle() {
  return document.querySelector('[data-testid="logo-panel-agencies-toggle"]');
}

function connectedToggle() {
  return document.querySelector('[data-testid="logo-panel-connected-agencies-toggle"]');
}

function mountLoggedInPanel(props) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  return act(async () => {
    root.render(
      React.createElement(TravelAgencyDirectory, {
        variant: 'panel',
        ...props,
      }, ({ summary, body, open }) =>
        React.createElement('div', { 'data-testid': 'panel-wrap' }, summary, open ? body : null),
      ),
    );
  });
}

function mountGuestPanel(props) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  return act(async () => {
    root.render(React.createElement(TravelAgencyDirectory, { variant: 'panel', ...props }));
  });
}

async function rerender(props) {
  await act(async () => {
    const childFn = ({ summary, body, open }) =>
      React.createElement('div', { 'data-testid': 'panel-wrap' }, summary, open ? body : null);
    root.render(
      React.createElement(TravelAgencyDirectory, {
        variant: 'panel',
        ...props,
      }, childFn),
    );
  });
}

test('logo panel: menu connectedAgencies opens agency area with visited first, connected collapsed', async () => {
  await mountLoggedInPanel({ panelOpen: true, expandAgenciesOnOpen: true });
  const toggle = sectionToggle();
  assert.ok(toggle);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.ok(document.querySelector('[data-testid="logo-panel-agencies-expand"]'));
  assert.ok(document.querySelector('[data-testid="logo-panel-visited-empty"]'));
  assert.equal(connectedToggle().getAttribute('aria-expanded'), 'false');
  assert.equal(document.querySelector('[data-testid="logo-panel-connected-agencies-list"]'), null);

  await act(async () => {
    connectedToggle().click();
  });
  assert.equal(connectedToggle().getAttribute('aria-expanded'), 'true');
  assert.ok(document.querySelector('[data-testid="logo-panel-connected-agencies-list"]'));
  assert.match(document.body.textContent, /마이리얼트립|Klook|klook/i);

  await act(async () => {
    toggle.click();
  });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');

  await rerender({ panelOpen: false, expandAgenciesOnOpen: true });
  await rerender({ panelOpen: true, expandAgenciesOnOpen: true });
  const toggleAgain = sectionToggle();
  assert.equal(toggleAgain.getAttribute('aria-expanded'), 'true');
  assert.equal(connectedToggle().getAttribute('aria-expanded'), 'false');
});

test('logo panel: logo open keeps agencies collapsed by default', async () => {
  await mountLoggedInPanel({ panelOpen: true, expandAgenciesOnOpen: false });
  const toggle = sectionToggle();
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(document.querySelector('[data-testid="logo-panel-agencies-expand"]'), null);

  await act(async () => {
    toggle.click();
  });
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(connectedToggle().getAttribute('aria-expanded'), 'false');

  await rerender({ panelOpen: false, expandAgenciesOnOpen: false });
  await rerender({ panelOpen: true, expandAgenciesOnOpen: false });
  assert.equal(sectionToggle().getAttribute('aria-expanded'), 'false');
});

test('logo panel guest: visited empty copy and menu focus re-opens agency area', async () => {
  await mountGuestPanel({ panelOpen: true, expandAgenciesOnOpen: true });
  const toggle = sectionToggle();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  const empty = document.querySelector('[data-testid="logo-panel-visited-empty"]');
  assert.ok(empty);
  assert.match(empty.textContent, /여행사 사이트에 다녀오면/);
  assert.equal(connectedToggle().getAttribute('aria-expanded'), 'false');

  await act(async () => {
    toggle.click();
  });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');

  await act(async () => {
    root.render(
      React.createElement(TravelAgencyDirectory, {
        variant: 'panel',
        panelOpen: false,
        expandAgenciesOnOpen: true,
      }),
    );
  });
  await act(async () => {
    root.render(
      React.createElement(TravelAgencyDirectory, {
        variant: 'panel',
        panelOpen: true,
        expandAgenciesOnOpen: true,
      }),
    );
  });
  assert.equal(sectionToggle().getAttribute('aria-expanded'), 'true');
  assert.equal(connectedToggle().getAttribute('aria-expanded'), 'false');
});