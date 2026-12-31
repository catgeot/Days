import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('logo home i18n labels', () => {
  assert.equal(ko.layout.nav.logoHome, 'GATEO 홈');
  assert.equal(en.layout.nav.logoHome, 'GATEO home');
});

test('LogoHomeLink uses shared aria-label key', () => {
  const link = read('src/shared/layout/LogoHomeLink.jsx');
  assert.match(link, /layout\.nav\.logoHome/);
  assert.match(link, /to="\/"/);
});

test('auth and panel surfaces wire LogoHomeLink', () => {
  for (const file of [
    'src/shared/Auth/Login.jsx',
    'src/shared/Auth/ForgotPassWord.jsx',
    'src/shared/Auth/UpdatePassword.jsx',
    'src/shared/Auth/AccountProfile.jsx',
    'src/pages/Home/components/LogoPanel.jsx',
    'src/pages/Social/SocialLinksPage.jsx',
  ]) {
    const src = read(file);
    assert.match(src, /LogoHomeLink/, `${file} should use LogoHomeLink`);
  }
});

test('HomeUI keeps menu open only on globe home path', () => {
  const homeUi = read('src/pages/Home/components/HomeUI.jsx');
  assert.match(homeUi, /pathname === '\/'/);
  assert.match(homeUi, /handleLogoClick/);
});

test('HomeUI chrome logo aria switches logoOpen vs logoHome by path', () => {
  const homeUi = read('src/pages/Home/components/HomeUI.jsx');
  assert.match(
    homeUi,
    /isGlobeHomePath\s*\?\s*t\('layout\.nav\.logoOpen'\)\s*:\s*t\('layout\.nav\.logoHome'\)/,
  );
  assert.match(homeUi, /aria-label=\{homeLogoAriaLabel\}/);
  const openOnly = (homeUi.match(/aria-label=\{t\('layout\.nav\.logoOpen'\)\}/g) || []).length;
  assert.equal(openOnly, 0, 'chrome logo should not hard-code logoOpen aria-label');
});