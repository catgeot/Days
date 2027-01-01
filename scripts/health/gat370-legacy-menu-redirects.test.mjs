import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { homeSitemapMenuHrefForItemKey } from '../../src/pages/Home/lib/homeSitemapMenuArrivals.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('sitemap menu href SSOT uses canonical destinations', () => {
  assert.equal(homeSitemapMenuHrefForItemKey('korea_scenic'), '/korea/theme/scenic#korea-scenic-curated-heading');
  assert.equal(homeSitemapMenuHrefForItemKey('travel_courses'), '/korea/theme/courses#korea-courses-heading');
  assert.match(homeSitemapMenuHrefForItemKey('travelogues'), /^\/blog\?type=travelogue/);
  assert.equal(homeSitemapMenuHrefForItemKey('sign_up'), '/auth/signup');
  assert.equal(homeSitemapMenuHrefForItemKey('calendar'), '/calendar');
});

test('App and vercel wire legacy menu URLs to canonical paths', () => {
  const app = readFileSync(join(root, 'src/App.jsx'), 'utf8');
  const vercel = readFileSync(join(root, 'vercel.json'), 'utf8');
  assert.match(app, /tab === 'scenic'/);
  assert.match(app, /tab === 'courses'/);
  assert.match(app, /params\.get\('mode'\) === 'signup'/);
  assert.match(app, /path="\/reviews"/);
  assert.match(vercel, /"value": "scenic"/);
  assert.match(vercel, /"value": "courses"/);
  assert.match(vercel, /"value": "signup"/);
  assert.match(vercel, /"source": "\/reviews"/);
});