import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS,
  festivalHubPhotoLayout,
} from '../../src/pages/Korea/festivalHubGridLayout.js';
import { nearbyMasonryColumnCountForWidth } from '../../src/pages/Korea/lib/festivalNearbyDistanceGroups.js';
import { FESTIVAL_VIDEOS_MAX, FESTIVAL_VIDEOS_PAGE } from '../../src/utils/fetchFestivalVideos.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('GAT-301 PC hub masonry uses natural photo ratio, five columns from 1280px, shortest-column fill', () => {
  const layout = read('src/pages/Korea/festivalHubGridLayout.js');
  const card = read('src/pages/Korea/components/FestivalGridPhotoCard.jsx');
  const hub = read('src/pages/Korea/index.jsx');
  assert.match(layout, /lg:grid-cols-4/);
  assert.match(layout, /md:grid-cols-3/);
  assert.match(layout, /min-\[1280px\]:grid-cols-5/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS, /min-\[1280px\]:col-span-3/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS, /min-\[1280px\]:grid-cols-3/);
  assert.match(layout, /companionLimit = cols - 2/);
  assert.doesNotMatch(layout, /FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS/);
  assert.match(layout, /typeof estimateHeight !== 'function'/);
  assert.match(card, /object-contain/);
  assert.doesNotMatch(card, /FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS/);
  assert.doesNotMatch(card, /data-festival-grid-card-landscape-enlarged/);
  assert.doesNotMatch(card, /object-cover/);
  assert.match(card, /data-festival-map-split-card/);
  assert.match(hub, /estimateFestivalHubMasonryHeight/);
  assert.match(hub, /min-width: 1280px/);
  assert.match(hub, /setColumnCount\(5\)/);
  assert.match(hub, /compactSplit=\{mapSplitActive\}/);
  assert.match(hub, /lg:flex-row-reverse/);
  assert.match(hub, /data-festival-map-pane/);

  const inColumnLandscape = festivalHubPhotoLayout(940, 705, {
    inColumn: true,
    slotIndex: 0,
  });
  assert.equal(inColumnLandscape.enlargedLandscape, false);
  assert.equal(inColumnLandscape.aspectRatio, `${940 / 705} / 1`);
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

test('GAT-301 scenic modal caps hero with object-contain and high-contrast edge actions', () => {
  const modal = read('src/pages/KoreaTheme/ThemeSpotDetailModal.jsx');
  assert.match(modal, /max-h-\[min\(38vh,360px\)\]/);
  assert.match(modal, /aspect-\[16\/9\]/);
  assert.match(modal, /object-contain object-center/);
  assert.match(modal, /bg-amber-500 px-3.5 text-xs font-bold text-white/);
});