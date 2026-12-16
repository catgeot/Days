import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  floatingToolbarScrollSelector,
  measureFloatingToolbarGalleryFabAnchor,
  measureFloatingToolbarMobileTop,
  shouldCollapseFloatingToolbar,
} from '../../src/components/PlaceCard/common/placeFloatingToolbarScroll.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('shouldCollapseFloatingToolbar — place tabs expand at top; planner and scroll collapse', () => {
  assert.equal(shouldCollapseFloatingToolbar(0, 'GALLERY'), false);
  assert.equal(shouldCollapseFloatingToolbar(47, 'GALLERY'), false);
  assert.equal(shouldCollapseFloatingToolbar(48, 'GALLERY'), true);
  assert.equal(shouldCollapseFloatingToolbar(0, 'REVIEWS'), false);
  assert.equal(shouldCollapseFloatingToolbar(0, 'WIKI'), false);
  assert.equal(shouldCollapseFloatingToolbar(120, 'VIDEO'), true);
  assert.equal(shouldCollapseFloatingToolbar(0, 'GALLERY', 'planner'), true);
});

test('floatingToolbarScrollSelector maps tabs to scroll roots', () => {
  assert.equal(floatingToolbarScrollSelector('place', 'GALLERY'), '[data-place-gallery-scroll]');
  assert.equal(floatingToolbarScrollSelector('place', 'REVIEWS'), '[data-place-reviews-scroll-root]');
  assert.equal(floatingToolbarScrollSelector('place', 'WIKI'), '[data-place-wiki-scroll-root]');
  assert.equal(floatingToolbarScrollSelector('planner', 'GALLERY'), '[data-planner-scroll-root]');
});

test('measureFloatingToolbarMobileTop returns a number without DOM', () => {
  assert.equal(typeof measureFloatingToolbarMobileTop(), 'number');
});

test('measureFloatingToolbarGalleryFabAnchor returns fallback without DOM', () => {
  const anchor = measureFloatingToolbarGalleryFabAnchor();
  assert.equal(typeof anchor.top, 'number');
  assert.equal(typeof anchor.left, 'number');
});

test('PlaceFloatingToolbar docks in the overview slot, then a FAB, and keeps top dock off gallery', () => {
  const toolbar = read('src/components/PlaceCard/common/PlaceFloatingToolbar.jsx');
  assert.match(toolbar, /data-floating-dock=\{inOverviewSlot \? 'overview' : galleryAnchor \? 'fab' : 'top'\}/);
  assert.doesNotMatch(toolbar, /header-tabs/);
  assert.doesNotMatch(toolbar, /shouldDockFloatingToolbarMobile/);
  assert.match(toolbar, /max-md:transition-none/);
  assert.match(toolbar, /measureFloatingToolbarMobileTop\(mediaMode/);
  assert.doesNotMatch(toolbar, /useState\(64\)/);
  assert.match(toolbar, /findVisibleOverviewMenuSlot/);
  assert.match(toolbar, /measureFloatingToolbarGalleryFabAnchor/);
  assert.match(toolbar, /h-11 w-11/);
});

test('PlaceCardExpanded shows toolbar on all tabs; PlaceFloatingToolbar takes mediaMode', () => {
  const expanded = read('src/components/PlaceCard/modes/PlaceCardExpanded.jsx');
  assert.doesNotMatch(expanded, /isPlaceFloatingToolbarVisibleForMediaMode/);
  assert.match(expanded, /mediaMode=\{mediaMode\}/);
  const toolbar = read('src/components/PlaceCard/common/PlaceFloatingToolbar.jsx');
  assert.match(toolbar, /shouldCollapseFloatingToolbar/);
  assert.match(toolbar, /floatingToolbarScrollSelector/);
});