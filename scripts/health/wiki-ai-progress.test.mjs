import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { ensureI18n } from '../../src/i18n/config.js';
import { LocaleProvider } from '../../src/i18n/LocaleProvider.jsx';
import { FunctionsClient } from '@supabase/functions-js';
import PlaceWikiDetailsView from '../../src/components/PlaceCard/views/PlaceWikiDetailsView.jsx';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://www.gateo.kr/place/wiki-progress-fixture/wiki',
});

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
  });
}

setGlobal('window', dom.window);
setGlobal('document', dom.window.document);
setGlobal('navigator', dom.window.navigator);
setGlobal('HTMLElement', dom.window.HTMLElement);
setGlobal('Element', dom.window.Element);
setGlobal('Node', dom.window.Node);
setGlobal('Event', dom.window.Event);
setGlobal('CustomEvent', dom.window.CustomEvent);
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);
setGlobal('requestAnimationFrame', (cb) => setTimeout(cb, 0));
setGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
setGlobal('matchMedia', () => ({ matches: false, addListener: () => {}, removeListener: () => {} }));
setGlobal('__GATEO_FORCE_HUMAN_SESSION__', true);

const i18n = ensureI18n('ko');

const FIXTURE_LOCATION = {
  name: '위키진행률픽스처',
  slug: 'wiki-progress-fixture',
  country: '대한민국',
};

const FIXTURE_WIKI = {
  title: '위키진행률픽스처',
  place_id: 'wiki-progress-fixture',
  summary: '픽스처 요약입니다. 나머지 본문.',
  sections: [{ title: '소개', content: '픽스처 본문' }],
};

let root;
let container;
let invokeCalls;
let originalInvoke;
let originalFetch;
let resolveInvoke;

function readWikiAiPercent() {
  const label = [...container.querySelectorAll('span')].find((el) =>
    (el.textContent || '').includes(i18n.t('place.wiki.aiGenerating')),
  );
  assert.ok(label, 'wiki AI generating label');
  const shell = label.closest('div.w-full') || label.parentElement?.parentElement;
  assert.ok(shell, 'wiki AI generating shell');
  const match = String(shell.textContent || '').match(/(\d+)%/u);
  assert.ok(match, `progress percent missing: ${shell.textContent}`);
  return Number(match[1]);
}

function WikiProgressHarness() {
  const [parentTick, setParentTick] = useState(0);
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'button',
      {
        type: 'button',
        'data-parent-rerender': '',
        onClick: () => setParentTick((n) => n + 1),
      },
      `tick-${parentTick}`,
    ),
    React.createElement(PlaceWikiDetailsView, {
      wikiData: FIXTURE_WIKI,
      isWikiLoading: false,
      placeName: FIXTURE_LOCATION.name,
      countryName: FIXTURE_LOCATION.country,
      location: FIXTURE_LOCATION,
      galleryData: { images: [] },
      isActive: true,
    }),
  );
}

async function mountWiki() {
  container = globalThis.document.createElement('div');
  globalThis.document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/place/wiki-progress-fixture/wiki'] },
        React.createElement(
          LocaleProvider,
          null,
          React.createElement(
            I18nextProvider,
            { i18n },
            React.createElement(WikiProgressHarness),
          ),
        ),
      ),
    );
    await Promise.resolve();
  });
}

afterEach(async () => {
  mock.timers.reset();
  if (typeof resolveInvoke === 'function') {
    resolveInvoke({ data: { success: false }, error: null });
    resolveInvoke = null;
  }
  if (originalInvoke) {
    FunctionsClient.prototype.invoke = originalInvoke;
    originalInvoke = null;
  }
  if (originalFetch) {
    globalThis.fetch = originalFetch;
    originalFetch = null;
  }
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
});

test('위키 AI 로딩 중 부모 재렌더 후에도 진행률이 0%로 돌아가지 않고 4초마다 오른다', async () => {
  invokeCalls = [];
  originalInvoke = FunctionsClient.prototype.invoke;
  FunctionsClient.prototype.invoke = function mockWikiInvoke(name, opts) {
    invokeCalls.push({ name, opts });
    return new Promise((resolve) => {
      resolveInvoke = resolve;
    });
  };
  originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input?.url || input || '');
    throw new Error(`blocked network in wiki progress test: ${url}`);
  };

  await mountWiki();

  const askButton = [...container.querySelectorAll('button')].find((btn) =>
    (btn.textContent || '').includes(i18n.t('place.wiki.mobileAiAsk')),
  );
  assert.ok(askButton, 'ask gemini button');

  mock.timers.enable({ apis: ['setInterval'] });

  await act(async () => {
    askButton.click();
    await Promise.resolve();
  });

  assert.equal(invokeCalls.length, 1);
  assert.equal(invokeCalls[0].name, 'update-place-wiki');
  assert.equal(readWikiAiPercent(), 0);
  assert.ok(
    (container.textContent || '').includes(i18n.t('place.wiki.loading.new', { returnObjects: true })[0]),
  );

  await act(async () => {
    mock.timers.tick(4000);
  });
  const afterFirstTick = readWikiAiPercent();
  assert.ok(afterFirstTick > 0, `expected progress after 4s, got ${afterFirstTick}%`);

  const rerenderButton = container.querySelector('[data-parent-rerender]');
  assert.ok(rerenderButton);
  await act(async () => {
    rerenderButton.click();
    await Promise.resolve();
  });
  assert.equal(
    readWikiAiPercent(),
    afterFirstTick,
    'parent re-render must not reset loading progress to 0%',
  );

  await act(async () => {
    mock.timers.tick(4000);
  });
  const afterSecondTick = readWikiAiPercent();
  assert.ok(
    afterSecondTick > afterFirstTick,
    `expected progress to keep rising, ${afterFirstTick}% -> ${afterSecondTick}%`,
  );
});
