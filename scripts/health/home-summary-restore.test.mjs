import assert from 'node:assert/strict';
import test from 'node:test';

import {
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
