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

function agenciesToggle() {
  return [...document.querySelectorAll('button')].find((node) =>
    node.textContent.includes('방문한 여행사'),
  );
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

test('logo panel: menu connectedAgencies expands on each panel open', async () => {
  await mountLoggedInPanel({ panelOpen: true, expandAgenciesOnOpen: true });
  const toggle = agenciesToggle();
  assert.ok(toggle);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.match(document.body.textContent, /마이리얼트립|Klook|klook/i);

  await act(async () => {
    toggle.click();
  });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');

  await rerender({ panelOpen: false, expandAgenciesOnOpen: true });
  await rerender({ panelOpen: true, expandAgenciesOnOpen: true });
  const toggleAgain = agenciesToggle();
  assert.equal(toggleAgain.getAttribute('aria-expanded'), 'true');
});

test('logo panel: logo open keeps agencies collapsed by default', async () => {
  await mountLoggedInPanel({ panelOpen: true, expandAgenciesOnOpen: false });
  const toggle = agenciesToggle();
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');

  await act(async () => {
    toggle.click();
  });
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');

  await rerender({ panelOpen: false, expandAgenciesOnOpen: false });
  await rerender({ panelOpen: true, expandAgenciesOnOpen: false });
  assert.equal(agenciesToggle().getAttribute('aria-expanded'), 'false');
});

test('logo panel guest: details expand and re-expand from menu focus', async () => {
  await mountGuestPanel({ panelOpen: true, expandAgenciesOnOpen: true });
  const details = document.querySelector('details');
  assert.ok(details);
  assert.equal(details.open, true);
  const summary = details.querySelector('summary');
  assert.equal(summary.getAttribute('aria-expanded'), 'true');

  await act(async () => {
    summary.click();
  });
  assert.equal(details.open, false);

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
  const detailsAgain = document.querySelector('details');
  assert.equal(detailsAgain.open, true);
});