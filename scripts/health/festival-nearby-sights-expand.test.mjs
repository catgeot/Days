import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE,
  FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP,
} from '../../src/pages/Korea/lib/festivalDetailBottomSectionOrder.js';
import { hiddenOrdinaryNearbySightKeys } from '../../src/pages/Korea/lib/festivalNearbySightsCollapse.js';
import {
  nearbySightsMoreButtonRevealCount,
  nearbySightsRemainingOrdinary,
  shouldShowFestivalNearbySightsMoreButton,
} from '../../src/pages/Korea/lib/festivalNearbySightsExpand.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('nearby sights reveal step is 10 after initial 5', () => {
  assert.equal(FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE, 5);
  assert.equal(FESTIVAL_NEARBY_SIGHTS_VISIBLE_STEP, 10);
  assert.equal(nearbySightsRemainingOrdinary(5, 25), 10);
  assert.equal(nearbySightsRemainingOrdinary(15, 25), 10);
  assert.equal(nearbySightsRemainingOrdinary(20, 25), 5);
  assert.equal(nearbySightsRemainingOrdinary(25, 25), 0);
});

test('hide 더보기 when nothing left and radius already expanded', () => {
  assert.equal(
    shouldShowFestivalNearbySightsMoreButton({
      visibleCount: 25,
      totalOrdinary: 25,
      nearbySightsExpanded: true,
      hasFestivalCoords: true,
    }),
    false,
  );
  assert.equal(
    shouldShowFestivalNearbySightsMoreButton({
      visibleCount: 4,
      totalOrdinary: 4,
      nearbySightsExpanded: true,
      hasFestivalCoords: true,
    }),
    false,
  );
});

test('donghae-style short list: no button when all ordinary rows are visible', () => {
  const rest = Array.from({ length: 4 }, (_, i) => ({ contentId: String(i + 1), name: `u${i}` }));
  assert.equal(hiddenOrdinaryNearbySightKeys(rest, FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE).size, 0);
  assert.equal(
    shouldShowFestivalNearbySightsMoreButton({
      visibleCount: FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE,
      totalOrdinary: rest.length,
      nearbySightsExpanded: false,
      hasFestivalCoords: true,
    }),
    false,
  );
  assert.equal(
    shouldShowFestivalNearbySightsMoreButton({
      visibleCount: 5,
      totalOrdinary: 8,
      nearbySightsExpanded: false,
      hasFestivalCoords: true,
    }),
    true,
  );
  assert.equal(
    shouldShowFestivalNearbySightsMoreButton({
      visibleCount: 8,
      totalOrdinary: 8,
      nearbySightsExpanded: false,
      hasFestivalCoords: true,
    }),
    false,
  );
});

test('more button label uses remaining slice count', () => {
  assert.equal(nearbySightsMoreButtonRevealCount(5, 12, false), 7);
  assert.equal(nearbySightsMoreButtonRevealCount(5, 7, false), 2);
  assert.equal(nearbySightsMoreButtonRevealCount(7, 7, false), 0);
  assert.equal(nearbySightsMoreButtonRevealCount(7, 7, true), 0);
});

test('festival sheet wires stepped remain-more control', () => {
  const sheet = readFileSync(join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'), 'utf8');
  assert.match(sheet, /showNearbySightsMoreButton/);
  assert.match(sheet, /nearbySightsRemainMore/);
  assert.doesNotMatch(sheet, /nearbySightsUiExpanded/);
});