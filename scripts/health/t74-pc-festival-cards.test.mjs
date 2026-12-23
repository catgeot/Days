import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { nearbyMasonryColumnCountForWidth } from '../../src/pages/Korea/lib/festivalNearbyDistanceGroups.js';
import { FESTIVAL_VIDEOS_MAX, FESTIVAL_VIDEOS_PAGE } from '../../src/utils/fetchFestivalVideos.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('T-74 PC hub masonry keeps 3-4 columns, height cap, and shortest-column fill', () => {
  const layout = read('src/pages/Korea/festivalHubGridLayout.js');
  const card = read('src/pages/Korea/components/FestivalGridPhotoCard.jsx');
  const hub = read('src/pages/Korea/index.jsx');
  assert.match(layout, /lg:grid-cols-4/);
  assert.match(layout, /md:grid-cols-3/);
  assert.match(layout, /FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS/);
  assert.match(layout, /typeof estimateHeight !== 'function'/);
  assert.match(card, /FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS/);
  assert.match(card, /data-festival-map-split-card/);
  assert.match(hub, /estimateFestivalHubMasonryHeight/);
  assert.match(hub, /compactSplit=\{mapSplitActive\}/);
  assert.match(hub, /lg:flex-row-reverse/);
  assert.match(hub, /data-festival-map-pane/);
});

test('T-74 map resize observes container size', () => {
  const map = read('src/pages/Korea/KoreaFestivalMap.jsx');
  assert.match(map, /ResizeObserver/);
  assert.match(map, /map\.resize/);
  assert.match(map, /data-festival-map-root/);
});

test('T-74 festival detail hero blur, 2x thumbs, action row, food columns, videos, leisure cards', () => {
  const hero = read('src/pages/Korea/festivalHeroPhoto.js');
  const thumbs = read('src/pages/Korea/festivalHeroThumbs.js');
  const summary = read('src/pages/Korea/FestivalDetailFirstSummary.jsx');
  const sheet = read('src/pages/Korea/FestivalDetailSheet.jsx');
  const nearby = read('src/pages/Korea/components/FestivalNearbyCardsSection.jsx');
  assert.match(hero, /data-festival-hero-blur/);
  assert.match(thumbs, /min-\[1280px\]:h-32 min-\[1280px\]:w-32/);
  assert.match(summary, /data-festival-detail-action-row/);
  assert.match(summary, /lodgingCtaClass/);
  assert.doesNotMatch(summary, /data-festival-official-home-http-notice/);
  assert.equal(nearbyMasonryColumnCountForWidth(1280), 3);
  assert.equal(nearbyMasonryColumnCountForWidth(1536), 4);
  assert.match(nearby, /const masonryColumns = viewportColumns;/);
  assert.match(nearby, /variant === 'food'/);
  assert.match(nearby, /sectionId === 'nearLeports'/);
  assert.match(nearby, /sectionId === 'nearCulture'/);
  assert.match(nearby, /min-\[1280px\]:max-h-\[10\.5rem\]/);
  assert.equal(FESTIVAL_VIDEOS_MAX, 10);
  assert.equal(FESTIVAL_VIDEOS_PAGE, 10);
  assert.match(sheet, /data-festival-video-grid/);
  assert.match(sheet, /min-\[1280px\]:grid-cols-2/);
  assert.match(sheet, /data-festival-videos-youtube-more/);
  assert.match(sheet, /sectionId="nearLeports"/);
  assert.match(sheet, /sectionId="nearCulture"/);
});

test('T-74 scenic modal caps hero height and uses high-contrast edge actions', () => {
  const modal = read('src/pages/KoreaTheme/ThemeSpotDetailModal.jsx');
  assert.match(modal, /md:max-h-\[min\(400px,45vh\)\]/);
  assert.match(modal, /bg-amber-500 px-3.5 text-xs font-bold text-white/);
});
