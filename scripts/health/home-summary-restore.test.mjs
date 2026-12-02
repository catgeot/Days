import assert from 'node:assert/strict';
import test from 'node:test';

import {
  consumeHomeMonthlyPlaceNavigation,
  markHomeMonthlyPlaceNavigation,
  peekHomeMonthlyPlaceNavigation,
  placeSearchOpenedMonthlyCard,
  shouldRestoreHomeSummaryAfterPlaceBack,
} from '../../src/pages/Home/lib/homeSummaryRestore.js';

test('monthly card place search is the monthly query only', () => {
  assert.equal(placeSearchOpenedMonthlyCard('?monthly=2026-11'), true);
  assert.equal(placeSearchOpenedMonthlyCard('?monthly=2026-11&open=tour'), true);
  assert.equal(placeSearchOpenedMonthlyCard(''), false);
  assert.equal(placeSearchOpenedMonthlyCard('?monthly=november'), false);
  assert.equal(placeSearchOpenedMonthlyCard('?open=stay'), false);
});

test('monthly-card navigation marker survives stripped place search', () => {
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  try {
    assert.equal(peekHomeMonthlyPlaceNavigation(), false);
    markHomeMonthlyPlaceNavigation('2026-12');
    assert.equal(peekHomeMonthlyPlaceNavigation(), true);
    assert.equal(consumeHomeMonthlyPlaceNavigation(), true);
    assert.equal(peekHomeMonthlyPlaceNavigation(), false);
  } finally {
    delete globalThis.sessionStorage;
  }
});

test('browser back restores the summary except monthly-card, search, and in-app close', () => {
  assert.equal(shouldRestoreHomeSummaryAfterPlaceBack({}), true);
  assert.equal(
    shouldRestoreHomeSummaryAfterPlaceBack({ fromMonthlyCard: true }),
    false,
  );
  assert.equal(shouldRestoreHomeSummaryAfterPlaceBack({ fromSearch: true }), false);
  assert.equal(shouldRestoreHomeSummaryAfterPlaceBack({ skipSummary: true }), false);
  assert.equal(
    shouldRestoreHomeSummaryAfterPlaceBack({
      fromMonthlyCard: true,
      fromSearch: true,
    }),
    false,
  );
});
