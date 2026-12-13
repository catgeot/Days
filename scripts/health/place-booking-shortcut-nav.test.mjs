import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('PlaceChatPanel uses runPlaceBookingShortcut (gallery switch + scroll)', () => {
  const panel = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  assert.match(panel, /runPlaceBookingShortcut/);
  assert.match(panel, /mediaMode === 'GALLERY' && bookingCoreInView/);
});

test('placeBookingShortcutNav exports scroll helper', () => {
  const mod = read('src/components/PlaceCard/common/placeBookingShortcutNav.js');
  assert.match(mod, /scrollPlaceBookingCoreIntoView/);
  assert.match(mod, /runPlaceBookingShortcut/);
  assert.match(mod, /setMediaMode\('GALLERY'\)/);
  assert.match(mod, /armPlaceBookingShortcutGalleryScroll/);
  assert.match(mod, /data-place-overview-scroll/);
  assert.match(mod, /isPlaceBookingShortcutScrollerVisible/);
});

test('placeScrollMemory arms booking shortcut before gallery reset', () => {
  const mem = read('src/components/PlaceCard/common/placeScrollMemory.js');
  assert.match(mem, /armPlaceBookingShortcutGalleryScroll/);
  assert.match(mem, /isPlaceBookingShortcutGalleryScrollArmed/);
  assert.match(mem, /shouldSuppressPlaceGalleryScrollReset/);
  const gallery = read('src/components/PlaceCard/views/PlaceGalleryView.jsx');
  assert.match(gallery, /shouldSuppressPlaceGalleryScrollReset/);
});