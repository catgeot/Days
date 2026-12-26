import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import crawlerHubPlaceMeta from '../../src/edge/crawlerHubPlaceMeta.generated.js';
import crawlerPlaceMeta from '../../src/edge/crawlerPlaceMeta.generated.js';
import { formatPlaceSlug } from '../../src/shared/place/formatPlaceSlug.js';
import { resolveCanonicalPlace } from '../../src/shared/place/resolveCanonicalPlace.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sitemapCore = readFileSync(join(root, 'public/sitemap-core.xml'), 'utf8');
const hubs = JSON.parse(readFileSync(join(root, 'src/pages/Home/data/cityAttractionHubs.json'), 'utf8'));
const URL_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PLACE_TABS = ['', '/gallery', '/planner', '/wiki'];
const ALIAS_SLUGS = [
  'chuncheon-si',
  'gangwon-do',
  'jeju-do',
  'jeju-si',
  'gwangju_gi',
];

function locCount(slug, tab = '') {
  const loc = `<loc>https://www.gateo.kr/place/${slug}${tab}</loc>`;
  return sitemapCore.split(loc).length - 1;
}

function hubCanonicalSitemapSlug(hub) {
  const ctx = {
    country: hub?.country,
    country_en: hub?.country_en,
    lat: hub?.lat,
    lng: hub?.lng,
  };
  const candidates = [];
  const hubId = String(hub?.hubId || '').trim().toLowerCase();
  if (URL_SLUG_RE.test(hubId)) candidates.push(hubId);
  const fromEn = formatPlaceSlug(hub?.name_en || '');
  if (fromEn) candidates.push(fromEn);
  for (const raw of candidates) {
    const canon = String(resolveCanonicalPlace(raw, ctx)?.slug || raw).trim().toLowerCase();
    if (URL_SLUG_RE.test(canon)) return canon;
  }
  return '';
}

test('sitemap-core includes cityAttractionHubs canonical slugs once per tab', () => {
  const seen = new Set();
  for (const hub of hubs) {
    const slug = hubCanonicalSitemapSlug(hub);
    assert.ok(slug, `hub ${hub.hubId} needs a canonical sitemap slug`);
    if (seen.has(slug)) continue;
    seen.add(slug);
    const expected = crawlerPlaceMeta[slug] || crawlerHubPlaceMeta[slug] ? 1 : 0;
    for (const tab of PLACE_TABS) {
      assert.equal(locCount(slug, tab), expected, `${slug}${tab}`);
    }
  }
  assert.equal(Boolean(crawlerPlaceMeta.chuncheon), false);
  assert.equal(Boolean(crawlerPlaceMeta.oulu), false);
  assert.equal(Boolean(crawlerHubPlaceMeta.chuncheon), true);
  assert.equal(Boolean(crawlerHubPlaceMeta.oulu), true);
  assert.ok(crawlerPlaceMeta.jeju);
  assert.ok(crawlerPlaceMeta.seogwipo);
  assert.equal(Boolean(crawlerPlaceMeta['gwangju-gyeonggi']), false);
  assert.equal(Boolean(crawlerHubPlaceMeta['gwangju-gyeonggi']), false);
  assert.equal(locCount('chuncheon'), 1);
  assert.equal(locCount('oulu'), 1);
  assert.equal(locCount('jeju'), 1);
  assert.equal(locCount('seogwipo'), 1);
  assert.equal(locCount('gwangju-gyeonggi'), 0);
  assert.equal(Boolean(crawlerHubPlaceMeta.jeonju), false);
  assert.equal(locCount('jeonju'), 0);
});

test('sitemap-core omits legacy aliases and non-slug hub keys', () => {
  for (const slug of ALIAS_SLUGS) {
    for (const tab of PLACE_TABS) {
      assert.equal(locCount(slug, tab), 0, `${slug}${tab}`);
    }
  }
  assert.equal(sitemapCore.includes('/place/gwangju_gi'), false);
  assert.equal(sitemapCore.includes('/place/chuncheon-si'), false);
  assert.equal(sitemapCore.includes('/place/gangwon-do'), false);
});
