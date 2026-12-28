import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import crawlerHubPlaceMeta from '../../src/edge/crawlerHubPlaceMeta.generated.js';
import crawlerPlaceMeta from '../../src/edge/crawlerPlaceMeta.generated.js';
import { injectCrawlerMetaIntoHtml } from '../../src/edge/injectCrawlerMeta.js';
import { resolveCrawlerMeta } from '../../src/edge/resolveCrawlerMeta.js';
import {
  applyHubMetaBundleBudget,
  buildHubCrawlerPlaceMeta,
  indexPlaceStatsRows,
  isHubCrawlerMetaEligible,
  lookupHubPlaceStats,
  normalizePlaceStatsCrawlerRow,
  photoFromStatsRow,
  resolveHubOverview,
  shouldFetchProdHubCrawlerSources,
} from '../lib/hubCrawlerPlaceMeta.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const sitemapCore = readFileSync(join(root, 'public/sitemap-core.xml'), 'utf8');
const sitemapBlog = readFileSync(join(root, 'src/edge/sitemapBlogXml.js'), 'utf8');
const sitemapFestivals = readFileSync(join(root, 'src/edge/sitemapFestivalsXml.js'), 'utf8');
const PLACE_TABS = ['', '/gallery', '/planner', '/wiki'];
const TRAVEL_SPOT_META_SHA256 =
  '084aa9a198ce0682fca3fa9dbe3f6537a247e7956f414b45deb3e0d5e3e80aeb';

function locCount(slug, tab = '') {
  const loc = `<loc>https://www.gateo.kr/place/${slug}${tab}</loc>`;
  return sitemapCore.split(loc).length - 1;
}

function sitemapHasFour(slug) {
  return PLACE_TABS.every((tab) => locCount(slug, tab) === 1);
}

test('CI and Vercel preview skip prod hub crawler scan unless forced', () => {
  assert.equal(shouldFetchProdHubCrawlerSources({ VERCEL_ENV: 'production' }), true);
  assert.equal(shouldFetchProdHubCrawlerSources({ CI: 'true' }), false);
  assert.equal(shouldFetchProdHubCrawlerSources({ GITHUB_ACTIONS: 'true' }), false);
  assert.equal(shouldFetchProdHubCrawlerSources({ VERCEL_ENV: 'preview' }), false);
  assert.equal(
    shouldFetchProdHubCrawlerSources({ CI: 'true', GATEO_HUB_CRAWLER_PROD_READ: '1' }),
    true,
  );
  assert.equal(shouldFetchProdHubCrawlerSources({}), true);
});

test('lightweight place_stats row uses gallery_first as single-element gallery_urls', () => {
  const url = 'https://images.example/a.jpg';
  assert.equal(
    photoFromStatsRow(
      normalizePlaceStatsCrawlerRow({
        place_id: 'x',
        image_url: '',
        gallery_first: { urls: { regular: url } },
      }),
    ),
    url,
  );
  assert.equal(
    photoFromStatsRow(
      normalizePlaceStatsCrawlerRow({
        place_id: 'y',
        image_url: 'https://cover.example/c.jpg',
        gallery_first: { urls: { regular: url } },
      }),
    ),
    'https://cover.example/c.jpg',
  );
  const fullPhoto = photoFromStatsRow({
    place_id: 'z',
    image_url: '',
    gallery_urls: ['', { urls: { regular: 'https://images.example/fallback.jpg' } }],
  });
  const lightPhoto = photoFromStatsRow(
    normalizePlaceStatsCrawlerRow({
      place_id: 'z',
      image_url: '',
      gallery_first: '',
    }),
  );
  assert.notEqual(fullPhoto, lightPhoto);
  assert.equal(lightPhoto, '');
});

test('existing 276 travel-spot crawler meta file is unchanged', () => {
  const bytes = readFileSync(join(root, 'src/edge/crawlerPlaceMeta.generated.js'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), TRAVEL_SPOT_META_SHA256);
  assert.equal(Object.keys(crawlerPlaceMeta).length, 276);
});

test('eligible hub places get compact meta and four sitemap-core URLs', () => {
  const slugs = Object.keys(crawlerHubPlaceMeta);
  assert.ok(slugs.length > 0, 'hub crawler meta is generated from data');
  for (const slug of slugs) {
    assert.equal(Boolean(crawlerPlaceMeta[slug]), false, `${slug} must stay out of the 276 map`);
    const row = crawlerHubPlaceMeta[slug];
    assert.ok(row.n && row.ne && row.c, slug);
    assert.ok(row.img, `${slug} photo`);
    assert.ok(row.ko, `${slug} Korean overview`);
    assert.ok(row.ko.length <= 160, `${slug} overview clip`);
    assert.equal(Boolean(row.ae), false, `${slug} stores one attraction list`);
    assert.ok((row.a || []).length <= 6, `${slug} attraction cap`);
    assert.equal(sitemapHasFour(slug), true, slug);
    for (const locale of ['ko', 'en']) {
      const meta = resolveCrawlerMeta(`/place/${slug}`, locale);
      assert.ok(meta, `${slug} ${locale}`);
      assert.equal(meta.hubCompact, true);
      assert.match(meta.canonicalUrl, new RegExp(`/place/${slug}`));
      const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
      assert.match(html, /<title>[^<]+<\/title>/);
      assert.match(html, /<link rel="canonical"/);
      assert.match(html, /id="crawler-place-body"/);
      if (locale === 'ko') {
        assert.match(html, /주요 명소/);
      }
    }
    for (const tab of ['gallery', 'planner', 'wiki']) {
      assert.ok(resolveCrawlerMeta(`/place/${slug}/${tab}`, 'ko'), `${slug}/${tab}`);
    }
  }
  assert.ok(crawlerHubPlaceMeta.sokcho);
  assert.ok(crawlerHubPlaceMeta.busan);
  assert.ok(crawlerHubPlaceMeta.valencia);
  assert.equal(Boolean(crawlerHubPlaceMeta.jeonju), false);
});

test('hub places missing photo or Korean overview get neither meta nor sitemap URLs', () => {
  for (const slug of ['krakow', 'boeun', 'pohang', 'jeonju']) {
    assert.equal(Boolean(crawlerHubPlaceMeta[slug]), false, slug);
    assert.equal(Boolean(crawlerPlaceMeta[slug]), false, slug);
    assert.equal(resolveCrawlerMeta(`/place/${slug}`, 'ko'), null, slug);
    for (const tab of PLACE_TABS) {
      assert.equal(locCount(slug, tab), 0, `${slug}${tab}`);
    }
  }
});

test('eligibility is data-driven and rejects incomplete hub rows', () => {
  const hub = {
    hubId: 'sample-city',
    name: '샘플시',
    name_en: 'Sample City',
    country: '대한민국',
    country_en: 'South Korea',
    aliases: ['샘플시'],
    attractions: [{ name: '샘플해변', name_en: 'Sample Beach' }],
  };
  const introByKey = new Map([['대한민국 샘플시', '샘플시는 바다와 시장이 함께 있는 도시입니다.']]);
  const statsById = indexPlaceStatsRows([
    { place_id: 'sample-city', image_url: 'https://example.com/sample.jpg', gallery_urls: [] },
  ]);
  const overview = resolveHubOverview(introByKey, hub, 'sample-city');
  assert.equal(
    isHubCrawlerMetaEligible({
      hub,
      slug: 'sample-city',
      statsRow: lookupHubPlaceStats(statsById, hub, 'sample-city'),
      overview,
    }),
    true,
  );
  assert.equal(
    isHubCrawlerMetaEligible({
      hub,
      slug: 'sample-city',
      statsRow: { place_id: 'sample-city', image_url: '', gallery_urls: [] },
      overview,
    }),
    false,
  );
  assert.equal(
    isHubCrawlerMetaEligible({
      hub,
      slug: 'sample-city',
      statsRow: lookupHubPlaceStats(statsById, hub, 'sample-city'),
      overview: { ko: '', en: '', any: false },
    }),
    false,
  );
  assert.equal(
    isHubCrawlerMetaEligible({
      hub,
      slug: 'sample-city',
      statsRow: lookupHubPlaceStats(statsById, hub, 'sample-city'),
      overview: { ko: '', en: 'English only overview', any: true },
    }),
    false,
  );

  const built = buildHubCrawlerPlaceMeta({
    hubs: [hub],
    travelSpotSlugs: new Set(),
    statsById,
    introByKey,
  });
  assert.ok(built['sample-city']);
  assert.equal(
    Object.keys(
      buildHubCrawlerPlaceMeta({
        hubs: [hub],
        travelSpotSlugs: new Set(['sample-city']),
        statsById,
        introByKey,
      }),
    ).length,
    0,
  );
});

test('sitemap blog and festivals modules stay independent of hub compact meta', () => {
  assert.equal(sitemapBlog.includes('crawlerHubPlaceMeta'), false);
  assert.equal(sitemapFestivals.includes('crawlerHubPlaceMeta'), false);
});

test('English hub meta without an English overview keeps the generic description', () => {
  const slug = Object.keys(crawlerHubPlaceMeta).find((key) => !crawlerHubPlaceMeta[key].en);
  assert.ok(slug, 'at least one hub lacks an English overview');
  const meta = resolveCrawlerMeta(`/place/${slug}`, 'en');
  assert.match(meta.description, /Plan .+: sights, a trip planner, and an AI docent on GATEO\./);
  assert.ok(meta.attractionNames.length > 0);
  assert.ok(meta.ogImage);
});

test('bundle budget drops the lowest-exposure hub first', () => {
  const meta = {
    alpha: { n: 'A', ko: '가'.repeat(40), a: ['명소'] },
    beta: { n: 'B', ko: '나'.repeat(40), a: ['명소'] },
  };
  const fitted = applyHubMetaBundleBudget(
    meta,
    new Map([
      ['alpha', 1],
      ['beta', 9],
    ]),
    { safeBytes: 220, baseBytes: 0 },
  );
  assert.deepEqual(fitted.dropped, ['alpha']);
  assert.ok(fitted.meta.beta);
  assert.equal(Boolean(fitted.meta.alpha), false);
});

test('travel-spot crawler HTML still uses the legacy body fields', () => {
  const meta = resolveCrawlerMeta('/place/paris', 'ko');
  const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
  assert.equal(meta.hubCompact, undefined);
  assert.match(html, /<meta name="keywords"/);
  assert.equal(html.includes('주요 명소'), false);
  assert.equal(html.includes('대표 사진'), false);
});
