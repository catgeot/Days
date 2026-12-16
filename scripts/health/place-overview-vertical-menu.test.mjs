import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX,
  OVERVIEW_MENU_SLOT_MIN_PX,
  intersectionAreaPx,
} from '../../src/components/PlaceCard/common/placeFloatingToolbarScroll.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('intersectionAreaPx counts overlapping pixels and treats a shared edge as 0', () => {
  const text = { left: 16, top: 120, right: 300, bottom: 200 };
  const menu = { left: 312, top: 120, right: 356, bottom: 360 };
  assert.equal(intersectionAreaPx(text, menu), 0);
  assert.equal(
    intersectionAreaPx(text, { left: 290, top: 150, right: 330, bottom: 170 }),
    10 * 20,
  );
  assert.equal(intersectionAreaPx(text, { left: 300, top: 120, right: 344, bottom: 164 }), 0);
});

test('overview paragraph keeps the vertical menu; body gutter and tab-row ••• stay off', () => {
  const mobile = read('src/components/PlaceCard/views/PlaceGalleryMobileOverviewCard.jsx');
  const desktop = read('src/components/PlaceCard/views/GalleryInfoOverviewScrollContent.jsx');
  const chrome = read('src/components/PlaceCard/common/placeGalleryRowChrome.js');
  const nav = read('src/components/PlaceCard/common/PlaceMobileSecondaryNav.jsx');
  const panel = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  const expanded = read('src/components/PlaceCard/modes/PlaceCardExpanded.jsx');
  const toolbar = read('src/components/PlaceCard/common/PlaceFloatingToolbar.jsx');
  const slot = read('src/components/PlaceCard/common/PlaceOverviewMenuSlot.jsx');

  assert.match(mobile, /data-place-overview-prose-block/);
  assert.match(desktop, /data-place-overview-prose-block/);
  assert.match(mobile, /PlaceOverviewMenuSlot/);
  assert.match(desktop, /PlaceOverviewMenuSlot/);
  assert.doesNotMatch(mobile, /line-clamp-3/);
  assert.doesNotMatch(mobile, /PlaceGalleryOverviewClamp/);
  assert.doesNotMatch(desktop, /line-clamp-3/);

  assert.match(chrome, /return '';/);
  assert.doesNotMatch(chrome, /max-lg:pr-14/);
  assert.match(slot, /data-place-overview-menu-slot/);
  assert.match(slot, /w-11/);
  assert.ok(OVERVIEW_MENU_SLOT_MIN_PX >= 44 * 5);

  assert.equal(FLOATING_TOOLBAR_SCROLL_COLLAPSE_PX, 48);
  assert.match(toolbar, /findGalleryMenuScrollRoot/);
  assert.match(toolbar, /data-floating-dock=\{inOverviewSlot \? 'overview' : galleryAnchor \? 'fab' : 'top'\}/);
  assert.match(toolbar, /place-floating-more/);
  assert.match(toolbar, /FLOATING_MORE_BTN_CLASS/);
  assert.match(toolbar, /aria-label=\{t\('place\.floatingToolbar\.sharePlace'\)\}/);
  assert.match(toolbar, /aria-label=\{t\('place\.floatingToolbar\.more'\)\}/);
  assert.match(toolbar, /h-11 w-11/);
  assert.doesNotMatch(toolbar, /header-tabs/);
  assert.match(toolbar, /bg-black\/55 backdrop-blur-sm/);
  assert.match(toolbar, /floatingOverContent \? FLOATING_OPAQUE_BTN_BASE : GLOBE_MAP_BTN_BASE/);
  assert.match(toolbar, /bg-\[#05070a\]/);
  assert.match(toolbar, /shadow-\[0_2px_6px_rgba\(0,0,0,0\.45\)\]/);
  const locale = read('src/i18n/LocaleToggle.jsx');
  assert.match(locale, /floatingOpaque/);
  assert.match(locale, /bg-\[#05070a\]/);
  assert.match(locale, /bg-black\/55 backdrop-blur-sm/);

  assert.match(nav, /whitespace-nowrap/);
  assert.doesNotMatch(nav, /headerFloatingToolbar/);
  assert.doesNotMatch(nav, /min-w-0 truncate/);
  assert.doesNotMatch(nav, /max-w-\[32%\]/);
  assert.doesNotMatch(panel, /header-tabs/);
  assert.doesNotMatch(panel, /PlaceFloatingToolbar/);
  assert.doesNotMatch(expanded, /mediaMode === 'PLANNER'\)/);
  assert.match(expanded, /<PlaceFloatingToolbar/);
});
