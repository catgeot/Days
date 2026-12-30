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
  assert.match(css, /html\s*\{[^}]*scrollbar-color:\s*var\(--gateo-scroll-thumb\)\s*transparent/s);
  assert.match(css, /html::-webkit-scrollbar-track\s*\{[^}]*background:\s*transparent/s);
  assert.match(css, /\.gateo-scrollbar\s*\{/);
  assert.match(
    css,
    /\.gateo-scrollbar\s*\{[^}]*scrollbar-color:\s*var\(--gateo-scroll-thumb\)\s*var\(--gateo-scroll-track\)/s,
  );
  assert.match(
    css,
    /\.gateo-scrollbar::-webkit-scrollbar-track\s*\{[^}]*background:\s*var\(--gateo-scroll-track\)/s,
  );
  assert.match(css, /\.gateo-scrollbar--light,/);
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

const IB09_FILES = [
  'src/components/PlaceCard/panels/PlaceChatPanel.jsx',
  'src/components/PlaceCard/views/GalleryInfoView.jsx',
  'src/components/PlaceCard/views/PlaceChatView.jsx',
  'src/components/PlaceCard/views/PlaceWikiDetailsView.jsx',
  'src/pages/Home/components/SearchDiscoveryModal.jsx',
  'src/pages/Home/components/GlobeFaceRegionRail.jsx',
  'src/pages/Home/components/GlobeStayStrip.jsx',
  'src/pages/Home/components/GlobeTourStrip.jsx',
  'src/components/PlaceCard/RelatedTravelSpots.jsx',
];

test('IB-09 custom-scrollbar and document scroll in index.css', () => {
  const css = readFileSync(join(root, 'src/index.css'), 'utf8');
  assert.match(css, /html::-webkit-scrollbar/);
  assert.match(css, /html\s*\{[^}]*scrollbar-color:\s*var\(--gateo-scroll-thumb\)\s*transparent/s);
  assert.match(css, /html::-webkit-scrollbar-track\s*\{[^}]*background:\s*transparent/s);
  assert.doesNotMatch(
    css,
    /html\s*\{[^}]*scrollbar-color:[^}]*var\(--gateo-scroll-track\)/s,
  );
  assert.match(css, /\.custom-scrollbar,/);
  assert.match(css, /\.custom-scrollbar--md-up-only/);
  assert.match(css, /\.globe-face-custom-scroll/);
});

test('IB-09 no per-component custom-scrollbar webkit overrides', () => {
  for (const rel of IB09_FILES) {
    const text = readFileSync(join(root, rel), 'utf8');
    assert.doesNotMatch(
      text,
      /\.custom-scrollbar::-webkit-scrollbar/,
      `${rel} should not redefine .custom-scrollbar`,
    );
  }
});

test('IB-09 SearchDiscoveryModal keeps mobile-only chip scrollbar hide', () => {
  const modal = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscoveryModal.jsx'),
    'utf8',
  );
  assert.match(modal, /custom-scrollbar--md-up-only/);
  assert.match(modal, /modal-scroll-area[\s\S]*gateo-scrollbar/);
});

test('IB-09 GlobeFace hidden chip scroll class preserved', () => {
  const rail = readFileSync(
    join(root, 'src/pages/Home/components/GlobeFaceRegionRail.jsx'),
    'utf8',
  );
  assert.match(rail, /globe-face-custom-scroll/);
  assert.doesNotMatch(rail, /GLASS_SCROLL_CLASS/);
});