import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { GATEO_SOCIAL_ACCOUNTS, gateoSocialAccountHref } from '../../src/pages/Social/socialAccounts.js';
import { HOME_SITEMAP_MENU_GROUPS } from '../../src/pages/Home/lib/homeSitemapMenu.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const FORBIDDEN_FACEBOOK_SLUG = /facebook\.com\/gateo(?:\/|$)/i;

const SCANNED_DIRS = [
  join(root, 'src'),
  join(root, 'scripts'),
  join(root, 'e2e'),
];

function walkFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      if (name === 'node_modules' || name === 'dist') continue;
      walkFiles(path, out);
      continue;
    }
    if (/\.(js|jsx|mjs|cjs|json|ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

test('verified social account URLs', () => {
  assert.equal(gateoSocialAccountHref('instagram'), 'https://www.instagram.com/gateo_travel/');
  assert.equal(
    gateoSocialAccountHref('facebook'),
    'https://www.facebook.com/profile.php?id=61594317396907',
  );
  assert.equal(GATEO_SOCIAL_ACCOUNTS.length, 2);
});

test('reels menu order: places → instagram → facebook', () => {
  const reels = HOME_SITEMAP_MENU_GROUPS.find((g) => g.groupKey === 'reels');
  assert.ok(reels);
  assert.deepEqual(
    reels.items.map((i) => i.itemKey),
    ['social_places', 'social_instagram', 'social_facebook'],
  );
});

test('code and data must not reference facebook.com/gateo slug profile', () => {
  const hits = [];
  for (const file of SCANNED_DIRS.flatMap((dir) => walkFiles(dir))) {
    const text = readFileSync(file, 'utf8');
    if (FORBIDDEN_FACEBOOK_SLUG.test(text)) hits.push(file);
  }
  assert.deepEqual(hits, []);
});