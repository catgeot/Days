import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS,
  resolveExploreMonthlyPickLayoutBGridClass,
  resolveExploreMonthlyPickLayoutBVariant,
} from '../../src/pages/Home/components/SearchDiscovery/exploreMonthlyGridLayout.js';
import { MONTHLY_PICKS } from '../../src/pages/Home/data/spotTraits.js';
import {
  buildVisibleMonthlyPickCards,
  partitionExploreMonthlyPickCardsByHero,
} from '../../src/pages/Home/lib/exploreMonthlyPicks.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const EXPECTED_ORDER = partitionExploreMonthlyPickCardsByHero(
  buildVisibleMonthlyPickCards('2026-11'),
).withHero.map((card) => card.entry.slug);

test('(a) md+ uniform grid: 2 columns, 3 from lg, no wide/tall mosaic', () => {
  const layout = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPicksLayoutB.jsx'),
    'utf8',
  );
  const gridLayout = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/exploreMonthlyGridLayout.js'),
    'utf8',
  );
  const item = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPickItem.jsx'),
    'utf8',
  );
  const hook = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/useExploreMonthlyPickDesktopLayout.js'),
    'utf8',
  );
  assert.match(gridLayout, /grid-cols-2/);
  assert.match(gridLayout, /lg:grid-cols-3/);
  assert.match(gridLayout, /items-start/);
  assert.doesNotMatch(gridLayout, /col-span-4/);
  assert.doesNotMatch(gridLayout, /grid-cols-6/);
  assert.match(EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS, /lg:grid-cols-3/);
  assert.match(layout, /EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS/);
  assert.match(layout, /useExploreMonthlyPickDesktopLayout/);
  assert.match(hook, /min-width: 768px/);
  assert.doesNotMatch(layout, /col-span-4|col-span-2|data-row-kind/);
  assert.match(item, /line-clamp-2/);
  assert.doesNotMatch(item, /h-full/);
});

test('(b) sub-xl layout B: hero full, half tiles, index 3 or jeju full width', () => {
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(0, 'kyoto'), 'col-span-12');
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(1, 'chiang-mai'), 'col-span-6');
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(3, 'jeju'), 'col-span-12');
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(4, 'dubai'), 'col-span-6');
  assert.equal(resolveExploreMonthlyPickLayoutBVariant(0, 'kyoto'), 'hero');
  assert.equal(resolveExploreMonthlyPickLayoutBVariant(3, 'jeju'), 'wide');
});

test('(c–d) desktop cards share one photo frame, not tall/wide crops', () => {
  const gridLayout = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/exploreMonthlyGridLayout.js'),
    'utf8',
  );
  const item = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPickItem.jsx'),
    'utf8',
  );
  assert.match(gridLayout, /items-start/);
  assert.doesNotMatch(gridLayout, /variant: 'tall'|variant: 'wide'/);
  assert.match(item, /variant === 'tall'/);
  assert.match(item, /variant === 'mid'/);
  assert.match(item, /MonthlyPhotoFrame/);
  const frame = readFileSync(
    join(root, 'src/pages/Home/components/MonthlyPhotoFrame.jsx'),
    'utf8',
  );
  const home = readFileSync(
    join(root, 'src/pages/Home/components/HomeWatchCard.jsx'),
    'utf8',
  );
  assert.match(frame, /aspect-video/);
  assert.match(frame, /data-monthly-photo-frame/);
  assert.match(home, /MonthlyPhotoFrame/);
  assert.doesNotMatch(item, /min-h-\[16rem\]/);
  assert.doesNotMatch(item, /h-\[208px\]/);
  assert.doesNotMatch(item, /h-\[132px\]/);
});

test('(e) xl title and summary use two-line clamp', () => {
  const item = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPickItem.jsx'),
    'utf8',
  );
  assert.match(item, /const clampClass = desktop \? 'line-clamp-2'/);
  assert.match(item, /\$\{clampClass\}/);
});

test('(f) preview row reuses same layout component', () => {
  const section = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPicksSection.jsx'),
    'utf8',
  );
  assert.match(section, /ExploreMonthlyPicksLayoutB/);
  assert.match(section, /explore-v2-monthly-preview-section/);
});

test('(g) uniform desktop grid keeps source order and has no jeju column exception', () => {
  const layout = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPicksLayoutB.jsx'),
    'utf8',
  );
  assert.match(layout, /pickIndex=\{index\}/);
  assert.doesNotMatch(layout, /slug === 'jeju'|colClass/);
  assert.deepEqual(
    EXPECTED_ORDER,
    MONTHLY_PICKS['2026-11'].map((entry) => entry.slug),
  );
  assert.ok(EXPECTED_ORDER.length >= 6);
  assert.equal(new Set(EXPECTED_ORDER).size, EXPECTED_ORDER.length);
});
