import assert from 'node:assert/strict';
import test from 'node:test';

import { buildExploreEntryTo } from '../../src/pages/Home/lib/exploreEntryTo.js';

test('buildExploreEntryTo keeps lang=ko from home query', () => {
  assert.deepEqual(buildExploreEntryTo('?home_monthly_switch=1&lang=ko', 'ko'), {
    pathname: '/explore',
    search: '?lang=ko',
  });
});

test('buildExploreEntryTo keeps lang=en from home query', () => {
  assert.deepEqual(buildExploreEntryTo('?home_monthly_switch=1&lang=en', 'en'), {
    pathname: '/explore',
    search: '?lang=en',
  });
});

test('buildExploreEntryTo pins ko when locale is ko without url lang', () => {
  assert.deepEqual(buildExploreEntryTo('?home_monthly_switch=1', 'ko'), {
    pathname: '/explore',
    search: '?lang=ko',
  });
});