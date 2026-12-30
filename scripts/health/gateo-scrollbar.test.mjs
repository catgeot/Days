import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('IB-02 gateo-scrollbar CSS tokens and classes', () => {
  const css = readFileSync(join(root, 'src/index.css'), 'utf8');
  assert.match(css, /--gateo-scroll-size:\s*6px/);
  assert.match(css, /--gateo-scroll-thumb:\s*#b58b32/);
  assert.match(css, /--gateo-scroll-thumb-hover:\s*#fcd34d/);
  assert.match(css, /--gateo-scroll-track:\s*#111622/);
  assert.match(css, /\.gateo-scrollbar\s*\{/);
  assert.match(css, /\.gateo-scrollbar--light\s*\{/);
  assert.match(css, /scrollbar-color:\s*var\(--gateo-scroll-thumb\)\s*transparent/);
  assert.doesNotMatch(
    css,
    /\[data-testid="home-sitemap-menu-scroll"\][^\{]*\{[^}]*scrollbar-color:\s*#b58b32/,
  );
});

test('IB-02 gateo-scrollbar applied in logbook and logo panel', () => {
  const dailyLayout = readFileSync(
    join(root, 'src/pages/DailyReport/layout/DailyLayout.jsx'),
    'utf8',
  );
  assert.match(dailyLayout, /data-logbook-main-scroll[\s\S]*gateo-scrollbar--light/);

  const publicNav = readFileSync(
    join(root, 'src/pages/DailyReport/layout/PublicNav.jsx'),
    'utf8',
  );
  assert.match(publicNav, /gateo-scrollbar--light/);

  const logoPanel = readFileSync(join(root, 'src/pages/Home/components/LogoPanel.jsx'), 'utf8');
  assert.match(logoPanel, /gateo-scrollbar/);
  assert.doesNotMatch(logoPanel, /\[&::-webkit-scrollbar\]/);

  const menuScroll = readFileSync(
    join(root, 'src/pages/Home/components/HomeSitemapQuickLinks.jsx'),
    'utf8',
  );
  assert.match(menuScroll, /data-testid="home-sitemap-menu-scroll"[\s\S]*gateo-scrollbar/);
});