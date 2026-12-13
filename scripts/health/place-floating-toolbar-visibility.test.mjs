import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPlaceFloatingToolbarVisibleForMediaMode } from '../../src/components/PlaceCard/common/placeFloatingToolbarVisibility.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('isPlaceFloatingToolbarVisibleForMediaMode — gallery home only', () => {
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode('GALLERY'), true);
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode('REVIEWS'), false);
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode('VIDEO'), false);
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode('WIKI'), false);
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode('PLANNER'), false);
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode('WORLD_EVENTS'), false);
  assert.equal(isPlaceFloatingToolbarVisibleForMediaMode(null), false);
});

test('PlaceCardExpanded wires gallery-only visibility guard', () => {
  const expanded = read('src/components/PlaceCard/modes/PlaceCardExpanded.jsx');
  assert.match(expanded, /isPlaceFloatingToolbarVisibleForMediaMode\(mediaMode\)/);
});