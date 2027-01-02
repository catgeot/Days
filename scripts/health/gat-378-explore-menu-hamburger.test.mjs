import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('explore sheet header mounts off-home sitemap menu trigger', () => {
  const modal = read('src/pages/Home/components/SearchDiscoveryModal.jsx');
  assert.match(modal, /GateoOffHomeSitemapMenu/);
  assert.match(modal, /exploreSearchRow/);
  assert.match(modal, /explore-header-mobile[\s\S]*GateoOffHomeSitemapMenu variant="dark" exploreSearchRow/);
});

test('off-home menu trigger uses 44px touch target', () => {
  const menu = read('src/shared/navigation/GateoOffHomeSitemapMenu.jsx');
  assert.match(menu, /exploreSearchRow \? 'h-10 w-10' : 'h-11 w-11'/);
  assert.match(menu, /compactInline/);
  assert.match(menu, /inline-flex h-9 w-9/);
  const place = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  assert.match(place, /min-w-0 flex-1 overflow-hidden[\s\S]*primaryName[\s\S]*<GateoOffHomeSitemapMenu[\s\S]*compactInline[\s\S]*placeQuickActions/);
  assert.doesNotMatch(place, /overflow-hidden max-lg:basis-0[\s\S]*<GateoOffHomeSitemapMenu/);
  assert.match(menu, /compactInline/);
  const korea = read('src/pages/Korea/index.jsx');
  assert.match(korea, /<GateoOffHomeSitemapMenu variant="light" compactInline \/>/);
});