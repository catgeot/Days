import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { sitemapMenuBuildFlag } from '../lib/gateo-vercel-build-env.mjs';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoSitemapMenuEnabled,
} from '../../src/shared/gateoFeatureFlags.js';
import {
  HOME_SITEMAP_MENU_GROUPS,
  HOME_SITEMAP_MENU_DEFAULT_EXPANDED_GROUP,
  HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS,
  filterHomeSitemapMenuGroups,
} from '../../src/pages/Home/lib/homeSitemapMenu.js';
import {
  homeSitemapMenuDestinationKey,
  homeSitemapMenuHrefForItemKey,
} from '../../src/pages/Home/lib/homeSitemapMenuArrivals.js';
import {
  HOME_SITEMAP_FEATURE_INVENTORY,
  collectMenuItemKeysFromGroups,
} from '../../src/pages/Home/lib/homeSitemapMenuInventory.js';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('sitemap menu flag defaults on in production and preview', () => {
  assert.equal(sitemapMenuBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(sitemapMenuBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_SITEMAP_MENU: '1' }), '1');
  assert.equal(sitemapMenuBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(sitemapMenuBuildFlag({ VITE_GATEO_SITEMAP_MENU: '1' }), '1');
  assert.equal(sitemapMenuBuildFlag({ VITE_GATEO_SITEMAP_MENU: '0', VERCEL_ENV: 'production' }), '');
  assert.equal(sitemapMenuBuildFlag({ VITE_GATEO_SITEMAP_MENU: '0', VERCEL_ENV: 'preview' }), '');
});

test('runtime sitemap flag follows baked env', () => {
  const key = GATEO_ENV_FLAG_NAMES.SITEMAP_MENU;
  const prev = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '';
  assert.equal(isGateoSitemapMenuEnabled(), false);
  globalThis.__VITE_ENV__[key] = '1';
  assert.equal(isGateoSitemapMenuEnabled(), true);
  globalThis.__VITE_ENV__[key] = prev ?? '';
});

test('sitemap menu rows map to unique destination keys', () => {
  const groups = filterHomeSitemapMenuGroups({ loggedIn: true, socialLinksEnabled: true });
  const keys = [];
  for (const group of groups) {
    for (const item of group.items) {
      keys.push(homeSitemapMenuDestinationKey(item));
    }
  }
  assert.equal(new Set(keys).size, keys.length, `duplicate keys: ${keys.filter((k, i) => keys.indexOf(k) !== i).join(', ')}`);
});

test('sitemap menu SSOT includes how-reviews-made and review hub href', () => {
  const record = HOME_SITEMAP_MENU_GROUPS.find((g) => g.groupKey === 'record');
  assert.ok(record);
  const keys = record.items.map((i) => i.itemKey);
  assert.ok(keys.includes('how_reviews_made'));
  assert.ok(keys.includes('review_hub'));
  const how = record.items.find((i) => i.itemKey === 'how_reviews_made');
  assert.equal(how.to, '/blog/how-reviews-are-made');
});

test('calendar menu row is public in festival group and points at /calendar', () => {
  const festival = HOME_SITEMAP_MENU_GROUPS.find((g) => g.groupKey === 'festival');
  assert.ok(festival);
  const calendar = festival.items.find((i) => i.itemKey === 'calendar');
  assert.ok(calendar);
  assert.equal(calendar.loginOnly, undefined);
  assert.equal(homeSitemapMenuHrefForItemKey('calendar'), '/calendar');
  assert.equal(calendar.to, '/calendar');
  const record = HOME_SITEMAP_MENU_GROUPS.find((g) => g.groupKey === 'record');
  assert.ok(record);
  assert.equal(
    record.items.some((i) => i.itemKey === 'calendar'),
    false,
    'logbook record group must not list public calendar menu row',
  );
  const worldIdx = festival.items.findIndex((i) => i.itemKey === 'world_events');
  const calIdx = festival.items.findIndex((i) => i.itemKey === 'calendar');
  assert.ok(worldIdx >= 0 && calIdx > worldIdx, 'calendar sits after world events in festival group');
});

test('logged-in menu keeps calendar in festival group', () => {
  const groups = filterHomeSitemapMenuGroups({ loggedIn: true, socialLinksEnabled: true });
  const festival = groups.find((g) => g.groupKey === 'festival');
  assert.ok(festival);
  assert.ok(festival.items.some((i) => i.itemKey === 'calendar'));
  const record = groups.find((g) => g.groupKey === 'record');
  assert.ok(record);
  assert.equal(record.items.some((i) => i.itemKey === 'calendar'), false);
});

test('guest menu hides login-only rows and moves sign-in out of my group', () => {
  const groups = filterHomeSitemapMenuGroups({ loggedIn: false, socialLinksEnabled: true });
  const keys = collectMenuItemKeysFromGroups(groups);
  assert.equal(keys.has('sign_in'), false);
  assert.equal(keys.has('sign_up'), false);
  assert.ok(keys.has('connected_agencies'));
  assert.equal(keys.has('sign_out'), false);
  assert.equal(keys.has('edit_profile'), false);
  assert.equal(keys.has('my_bucket_list'), false);
  assert.equal(keys.has('my_travel_log'), false);
  assert.equal(keys.has('write_entry'), false);
  assert.ok(keys.has('calendar'), 'guest menu includes public calendar link');
  assert.deepEqual(
    HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS.map((item) => item.itemKey),
    ['sign_in', 'sign_up'],
  );
  assert.equal(HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS[0].to, '/auth/login');
  assert.equal(HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS[1].to, '/auth/signup');
});

test('social flag off hides social places but keeps outbound SNS links', () => {
  const groups = filterHomeSitemapMenuGroups({ loggedIn: true, socialLinksEnabled: false });
  const reels = groups.find((g) => g.groupKey === 'reels');
  assert.ok(reels, 'reels group remains when SNS links are always listed');
  const keys = reels.items.map((i) => i.itemKey);
  assert.equal(keys.includes('social_places'), false);
  assert.ok(keys.includes('social_instagram'));
  assert.ok(keys.includes('social_facebook'));
});

test('logged-in menu shows profile, travel log, logout; hides sign-in', () => {
  const groups = filterHomeSitemapMenuGroups({ loggedIn: true, socialLinksEnabled: true });
  const keys = collectMenuItemKeysFromGroups(groups);
  assert.ok(keys.has('edit_profile'));
  assert.ok(keys.has('my_travel_log'));
  assert.ok(keys.has('sign_out'));
  assert.ok(keys.has('my_bucket_list'));
  assert.equal(keys.has('sign_in'), false);
  assert.equal(keys.has('sign_up'), false);
});

test('feature inventory covers every menu item or documents omission', () => {
  const menuKeys = new Set([
    ...HOME_SITEMAP_MENU_GROUPS.flatMap((g) => g.items.map((i) => i.itemKey)),
    ...HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS.map((i) => i.itemKey),
  ]);
  const inventoryMenuKeys = new Set();
  for (const row of HOME_SITEMAP_FEATURE_INVENTORY) {
    assert.ok(row.featureId);
    assert.ok(row.location);
    if (row.menuItemKey) {
      assert.ok(!row.omitReason, row.featureId);
      inventoryMenuKeys.add(row.menuItemKey);
    } else {
      assert.ok(row.omitReason, row.featureId);
    }
  }
  for (const key of menuKeys) {
    assert.ok(inventoryMenuKeys.has(key), `missing inventory for menu item ${key}`);
  }
});

test('ko and en sitemap menu copy covers every item key', () => {
  for (const group of HOME_SITEMAP_MENU_GROUPS) {
    assert.ok(ko.home.sitemapMenu.groups[group.titleKey], group.titleKey);
    assert.ok(en.home.sitemapMenu.groups[group.titleKey], group.titleKey);
    for (const item of group.items) {
      assert.ok(ko.home.sitemapMenu.items[item.labelKey]?.label, item.labelKey);
      assert.ok(en.home.sitemapMenu.items[item.labelKey]?.label, item.labelKey);
    }
  }
  for (const item of HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS) {
    assert.ok(ko.home.sitemapMenu.items[item.labelKey]?.label, item.labelKey);
    assert.ok(en.home.sitemapMenu.items[item.labelKey]?.label, item.labelKey);
  }
});

test('explore search sitemap arrival focuses the visible input once', () => {
  const scroll = read('src/shared/navigation/gateoSitemapMenuScroll.js');
  const modal = read('src/pages/Home/components/SearchDiscoveryModal.jsx');
  assert.match(scroll, /focusGateoSitemapExploreSearchOnce/);
  assert.match(scroll, /scheduleGateoSitemapExploreSearchArrival/);
  assert.match(scroll, /resolveVisibleExploreSearchInput/);
  assert.match(scroll, /isGateoSitemapMenuOpen/);
  assert.doesNotMatch(scroll, /scheduleGateoSitemapExploreSearchFocus/);
  assert.doesNotMatch(scroll, /data-gateo-sitemap-arrival-focus/);
  assert.match(modal, /scheduleGateoSitemapExploreSearchArrival/);
  assert.match(modal, /data-testid="explore-search-input"/);
  assert.doesNotMatch(modal, /id=\{GATEO_SITEMAP_ANCHOR\.EXPLORE_SEARCH\}/);
  assert.match(modal, /hidden=\{!exploreOpen\}/);
  assert.doesNotMatch(modal, /if \(!isOpen\) return null/);
  assert.match(modal, /hist\.pushState/);
  assert.match(modal, /\[exploreOpen\]/);
});

test('sitemap menu defaults to festival group expanded on open', () => {
  assert.equal(HOME_SITEMAP_MENU_DEFAULT_EXPANDED_GROUP, 'festival');
  const sitemap = read('src/pages/Home/components/HomeSitemapQuickLinks.jsx');
  assert.match(sitemap, /HOME_SITEMAP_MENU_DEFAULT_EXPANDED_GROUP/);
});

test('sitemap group toggles use lucide chevron pair', () => {
  const sitemap = read('src/pages/Home/components/HomeSitemapQuickLinks.jsx');
  assert.match(sitemap, /ChevronDown/);
  assert.match(sitemap, /ChevronRight/);
  assert.doesNotMatch(sitemap, /▾/);
});

test('home sitemap menu uses overlay history for back-to-close', () => {
  const homeUi = read('src/pages/Home/components/HomeUI.jsx');
  assert.match(homeUi, /useHomeSitemapMenuHistory/);
  assert.match(read('src/pages/Home/hooks/useHomeSitemapMenuHistory.js'), /HOME_SITEMAP_MENU_HISTORY_KEY/);
  assert.match(read('src/shared/overlayHistory.js'), /createOverlayHistorySession/);
});

test('home logo panel uses overlay history for back-to-close', () => {
  const home = read('src/pages/Home/index.jsx');
  assert.match(home, /useHomeLogoPanelHistory/);
  assert.match(read('src/pages/Home/hooks/useHomeLogoPanelHistory.js'), /HOME_LOGO_PANEL_HISTORY_KEY/);
});

test('korea scenic sitemap hash opens scenic hub', () => {
  const arrivals = read('src/pages/Home/lib/homeSitemapMenuArrivals.js');
  assert.match(arrivals, /KOREA_SCENIC:\s*'gateo-sitemap-korea-scenic'/);
  assert.match(arrivals, /korea_scenic:.*\/korea\/theme\/scenic#korea-scenic-curated-heading/);
  const app = read('src/App.jsx');
  assert.match(app, /GATEO_SITEMAP_ANCHOR\.KOREA_SCENIC/);
  assert.match(app, /KoreaFestivalHubRoute/);
});

test('Home wires logo panel focus and MOONi from sitemap menu', () => {
  const home = read('src/pages/Home/index.jsx');
  const homeUi = read('src/pages/Home/components/HomeUI.jsx');
  const sitemap = read('src/pages/Home/components/HomeSitemapQuickLinks.jsx');
  assert.match(home, /logoPanelOpenFocus/);
  assert.match(home, /openLogoPanelWithFocus/);
  assert.match(home, /openMooniFromSitemapMenu/);
  assert.match(homeUi, /isGateoSitemapMenuEnabled/);
  assert.match(homeUi, /home-sitemap-collapsed-menu-icon/);
  assert.match(homeUi, /HomeSitemapQuickLinks/);
  assert.match(sitemap, /sitemap_menu_item_click/);
  assert.match(sitemap, /aria-expanded/);
  assert.match(sitemap, /home-sitemap-group-toggle/);
  assert.match(sitemap, /beginSitemapMenuLoginHandoff/);
  assert.match(home, /consumeSitemapMenuLogoFocus/);
  assert.match(homeUi, /sitemap_menu_open/);
  assert.match(read('src/pages/Home/components/LogoPanel.jsx'), /openFocus/);
  assert.match(read('vite.config.js'), /sitemapMenuBuildFlag/);
});