import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('off-home menu trigger lazy-loads sitemap layer', () => {
  const menu = read('src/shared/navigation/GateoOffHomeSitemapMenu.jsx');
  assert.match(menu, /import\('\.\/GateoOffHomeSitemapMenuLayer\.jsx'\)/);
  assert.doesNotMatch(menu, /HomeSitemapQuickLinks/);
  const place = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  assert.match(place, /GateoOffHomeSitemapMenu/);
  assert.doesNotMatch(place, /HomeSitemapQuickLinks/);
});

test('off-home sitemap layer uses overlay history', () => {
  const layer = read('src/shared/navigation/GateoOffHomeSitemapMenuLayer.jsx');
  assert.match(layer, /useHomeSitemapMenuHistory/);
  assert.match(layer, /HomeSitemapQuickLinks/);
});

test('mooni handoff from off-home menu', () => {
  const handoff = read('src/pages/Home/lib/homeSitemapMenuAuthHandoff.js');
  assert.match(handoff, /stashSitemapMenuMooniOpen/);
  assert.match(handoff, /consumeSitemapMenuMooniOpen/);
  const home = read('src/pages/Home/index.jsx');
  assert.match(home, /consumeSitemapMenuMooniOpen/);
});