import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { nextLocalInfoOpenId } from '../../src/components/PlaceCard/common/placeLocalInfoOpen.js';
import { PlaceLocalInfoTopicButton } from '../../src/components/PlaceCard/common/PlaceLocalInfoTopicButton.jsx';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://www.gateo.kr/place/helsinki',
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
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);
setGlobal('requestAnimationFrame', (cb) => setTimeout(cb, 0));
setGlobal('cancelAnimationFrame', (id) => clearTimeout(id));

let root;
let container;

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
});

function mount(node) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  return act(async () => {
    root.render(node);
  });
}

function TopicHarness() {
  const [openId, setOpenId] = useState(null);
  const topics = [
    { id: 'entry', label: '입국' },
    { id: 'airport', label: '공항→시내' },
  ];
  return createElement(
    'div',
    null,
    topics.map((topic) => {
      const open = openId === topic.id;
      return createElement(
        'div',
        {
          key: topic.id,
          'data-local-info-row': topic.id,
          'data-local-info-open': open ? 'true' : 'false',
        },
        createElement(PlaceLocalInfoTopicButton, {
          label: topic.label,
          open,
          controls: `panel-${topic.id}`,
          onClick: () => setOpenId((current) => nextLocalInfoOpenId(current, topic.id)),
        }),
        open
          ? createElement('div', { id: `panel-${topic.id}`, 'data-fact-value': '' }, `body-${topic.id}`)
          : null,
      );
    }),
  );
}

function row(id) {
  return document.querySelector(`[data-local-info-row="${id}"]`);
}

function button(id) {
  return row(id).querySelector('button');
}

test('nextLocalInfoOpenId opens only the pressed topic', () => {
  assert.equal(nextLocalInfoOpenId(null, 'entry'), 'entry');
  assert.equal(nextLocalInfoOpenId('entry', 'airport'), 'airport');
  assert.equal(nextLocalInfoOpenId('airport', 'airport'), null);
});

test('topic buttons start collapsed and one press opens only that topic', async () => {
  await mount(createElement(TopicHarness));

  assert.equal(button('entry').getAttribute('aria-expanded'), 'false');
  assert.equal(button('airport').getAttribute('aria-expanded'), 'false');
  assert.equal(row('entry').getAttribute('data-local-info-open'), 'false');
  assert.equal(row('airport').getAttribute('data-local-info-open'), 'false');
  assert.equal(button('entry').className.includes('min-h-11'), true);
  assert.equal(button('entry').textContent.includes('입국'), true);
  assert.equal(button('entry').textContent.includes('›'), true);
  assert.equal(button('entry').querySelector('svg'), null);
  assert.equal(button('entry').querySelector('[data-local-info-summary]'), null);
  assert.equal(document.querySelector('[data-fact-value]'), null);

  await act(async () => {
    button('entry').click();
  });
  assert.equal(button('entry').getAttribute('aria-expanded'), 'true');
  assert.equal(button('entry').textContent.includes('⌄'), true);
  assert.equal(button('entry').textContent.includes('›'), false);
  assert.equal(button('airport').getAttribute('aria-expanded'), 'false');
  assert.equal(button('airport').textContent.includes('›'), true);
  assert.equal(row('entry').getAttribute('data-local-info-open'), 'true');
  assert.equal(row('airport').getAttribute('data-local-info-open'), 'false');
  assert.equal(document.querySelector('#panel-entry')?.textContent, 'body-entry');
  assert.equal(document.querySelector('#panel-airport'), null);

  await act(async () => {
    button('airport').click();
  });
  assert.equal(button('entry').getAttribute('aria-expanded'), 'false');
  assert.equal(button('airport').getAttribute('aria-expanded'), 'true');
  assert.equal(document.querySelector('#panel-entry'), null);
  assert.equal(document.querySelector('#panel-airport')?.textContent, 'body-airport');
});
