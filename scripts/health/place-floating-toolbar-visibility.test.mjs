import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  floatingToolbarScrollSelector,
  measureFloatingToolbarMobileTop,
  shouldCollapseFloatingToolbar,
  shouldDockFloatingToolbarMobile,
} from '../../src/components/PlaceCard/common/placeFloatingToolbarScroll.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('shouldCollapseFloatingToolbar — gallery top expands; sub-tabs and scroll collapse', () => {
  assert.equal(shouldCollapseFloatingToolbar(0, 'GALLERY'), false);
  assert.equal(shouldCollapseFloatingToolbar(47, 'GALLERY'), false);
  assert.equal(shouldCollapseFloatingToolbar(48, 'GALLERY'), true);
  assert.equal(shouldCollapseFloatingToolbar(0, 'REVIEWS'), true);
  assert.equal(shouldCollapseFloatingToolbar(0, 'WIKI'), true);
  assert.equal(shouldCollapseFloatingToolbar(120, 'VIDEO'), true);
});

test('floatingToolbarScrollSelector maps tabs to scroll roots', () => {
  assert.equal(floatingToolbarScrollSelector('place', 'GALLERY'), '[data-place-gallery-scroll]');
  assert.equal(floatingToolbarScrollSelector('place', 'REVIEWS'), '[data-place-reviews-scroll-root]');
  assert.equal(floatingToolbarScrollSelector('place', 'WIKI'), '[data-place-wiki-scroll-root]');
  assert.equal(floatingToolbarScrollSelector('planner', 'GALLERY'), '[data-planner-scroll-root]');
});

test('measureFloatingToolbarMobileTop returns a number without DOM', () => {
  assert.equal(typeof measureFloatingToolbarMobileTop('GALLERY', true), 'number');
});

test('shouldDockFloatingToolbarMobile — sub-tabs and planner dock on mobile', () => {
  assert.equal(shouldDockFloatingToolbarMobile('place', 'GALLERY'), false);
  assert.equal(shouldDockFloatingToolbarMobile('place', 'REVIEWS'), true);
  assert.equal(shouldDockFloatingToolbarMobile('planner', 'PLANNER'), true);
});

test('PlaceCardExpanded shows toolbar on all tabs; PlaceFloatingToolbar takes mediaMode', () => {
  const expanded = read('src/components/PlaceCard/modes/PlaceCardExpanded.jsx');
  assert.doesNotMatch(expanded, /isPlaceFloatingToolbarVisibleForMediaMode/);
  assert.match(expanded, /mediaMode=\{mediaMode\}/);
  const toolbar = read('src/components/PlaceCard/common/PlaceFloatingToolbar.jsx');
  assert.match(toolbar, /shouldCollapseFloatingToolbar/);
  assert.match(toolbar, /floatingToolbarScrollSelector/);
});