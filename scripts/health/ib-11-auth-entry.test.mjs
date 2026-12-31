import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  HOME_SITEMAP_MENU_GROUPS,
  HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS,
} from '../../src/pages/Home/lib/homeSitemapMenu.js';
import { homeSitemapMenuHrefForItemKey } from '../../src/pages/Home/lib/homeSitemapMenuArrivals.js';
import { HOME_SITEMAP_FEATURE_INVENTORY } from '../../src/pages/Home/lib/homeSitemapMenuInventory.js';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('IB-11 — guest auth destinations stay /auth/login and /auth/signup', () => {
  assert.equal(homeSitemapMenuHrefForItemKey('sign_in'), '/auth/login');
  assert.equal(homeSitemapMenuHrefForItemKey('sign_up'), '/auth/signup');
  const my = HOME_SITEMAP_MENU_GROUPS.find((g) => g.groupKey === 'my');
  assert.ok(my);
  assert.equal(my.items.some((item) => item.itemKey === 'sign_in'), false);
  assert.equal(HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS.every((item) => item.guestOnly), true);
  const signUpRow = HOME_SITEMAP_FEATURE_INVENTORY.find((row) => row.featureId === 'auth_sign_up');
  assert.equal(signUpRow?.menuItemKey, 'sign_up');
  assert.equal(signUpRow?.omitReason, null);
});

test('IB-11 — menu, logo card, home bottom, and auth tabs wire guest entry points', () => {
  const sitemap = read('src/pages/Home/components/HomeSitemapQuickLinks.jsx');
  assert.match(sitemap, /home-sitemap-menu-auth/);
  assert.match(sitemap, /HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS/);
  assert.match(sitemap, /!loggedIn/);

  const homeUi = read('src/pages/Home/components/HomeUI.jsx');
  assert.match(homeUi, /home-bottom-signup/);
  assert.match(homeUi, /to="\/auth\/signup"/);
  assert.match(homeUi, /hidden md:flex/);

  const guestCard = read('src/pages/Home/components/LogoPanelGuestSignInCard.jsx');
  assert.match(guestCard, /logo-panel-guest-sign-up/);
  assert.match(guestCard, /onSignUp/);
  assert.match(read('src/pages/Home/components/LogoPanel.jsx'), /\/auth\/signup/);

  const tabs = read('src/shared/Auth/AuthModeTabs.jsx');
  assert.match(tabs, /replace/);
  assert.match(tabs, /auth-mode-tabs/);
  assert.match(read('src/shared/Auth/Login.jsx'), /AuthModeTabs/);
  assert.match(read('src/shared/Auth/SignUp.jsx'), /AuthModeTabs/);
  assert.doesNotMatch(read('src/shared/Auth/Login.jsx'), /authPage\.login\.signUpLink/);
  assert.doesNotMatch(read('src/shared/Auth/SignUp.jsx'), /authPage\.signup\.loginLink/);
});

test('IB-11 — ko and en copy for new guest entry labels', () => {
  assert.equal(ko.home.sitemapMenu.items.signUp.label, '회원가입');
  assert.equal(en.home.sitemapMenu.items.signUp.label, 'Sign up');
  assert.equal(ko.home.logoPanel.signUpPrompt, '처음이신가요?');
  assert.equal(en.home.logoPanel.signUpPrompt, 'New here?');
  assert.equal(ko.authPage.tabs.label, '로그인 또는 회원가입');
  assert.equal(en.authPage.tabs.label, 'Sign in or sign up');
  assert.equal(ko.authPage.consent.age, 'GATEO 회원 가입은 만 14세 이상만 할 수 있어요.');
});
