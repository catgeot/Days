import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('place overview prose blocks omit docked vertical menu slot', () => {
  const mobile = read('src/components/PlaceCard/views/PlaceGalleryMobileOverviewCard.jsx');
  const desktop = read('src/components/PlaceCard/views/GalleryInfoOverviewScrollContent.jsx');
  const expanded = read('src/components/PlaceCard/modes/PlaceCardExpanded.jsx');
  const layer = read('src/shared/navigation/GateoOffHomeSitemapMenuLayer.jsx');
  const quickLinks = read('src/pages/Home/components/HomeSitemapQuickLinks.jsx');

  assert.match(mobile, /data-place-overview-prose-block/);
  assert.match(desktop, /data-place-overview-prose-block/);
  assert.doesNotMatch(mobile, /PlaceOverviewMenuSlot/);
  assert.doesNotMatch(desktop, /PlaceOverviewMenuSlot/);
  assert.doesNotMatch(expanded, /<PlaceFloatingToolbar/);
  assert.match(layer, /placeQuickActions/);
  assert.match(quickLinks, /HomeSitemapMenuPlaceQuickRow/);
});