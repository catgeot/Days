import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import crawlerHubPlaceMeta from '../../src/edge/crawlerHubPlaceMeta.generated.js';
import crawlerPlaceMeta from '../../src/edge/crawlerPlaceMeta.generated.js';
import { buildSitemapBlogXml } from '../../src/edge/sitemapBlogXml.js';
import { buildSitemapFestivalsXml } from '../../src/edge/sitemapFestivalsXml.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sitemapCore = readFileSync(join(root, 'public/sitemap-core.xml'), 'utf8');
const sitemapIndex = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
const generateSrc = readFileSync(join(root, 'scripts/generate-sitemap.cjs'), 'utf8');
const festivalsSrc = readFileSync(join(root, 'src/edge/sitemapFestivalsXml.js'), 'utf8');
const excludedPath = join(root, 'docs/seo/sitemap-excluded-place-urls-2026-12-26.txt');
const editorialList = JSON.parse(
  readFileSync(join(root, 'src/data/logbookEditorialPublished.json'), 'utf8'),
);
const PLACE_TABS = ['', '/gallery', '/planner', '/wiki'];
const TODAY = new Date().toISOString().split('T')[0];

function locCount(slug, tab = '') {
  const loc = `<loc>https://www.gateo.kr/place/${slug}${tab}</loc>`;
  return sitemapCore.split(loc).length - 1;
}

function sitemapPlaceSlugs() {
  return [
    ...new Set(
      [...sitemapCore.matchAll(/<loc>https:\/\/www\.gateo\.kr\/place\/([^/<]+)/g)].map(
        (match) => match[1],
      ),
    ),
  ];
}

test('sitemap-core keeps crawler-meta place tabs and drops slugs without meta', () => {
  const metaSlugs = Object.keys(crawlerPlaceMeta);
  assert.equal(metaSlugs.length, 276);

  for (const slug of metaSlugs) {
    for (const tab of PLACE_TABS) {
      assert.equal(locCount(slug, tab), 1, `${slug}${tab}`);
    }
  }

  for (const slug of sitemapPlaceSlugs()) {
    assert.ok(
      crawlerPlaceMeta[slug] || crawlerHubPlaceMeta[slug],
      `${slug} is in sitemap-core without crawler meta`,
    );
  }

  for (const slug of Object.keys(crawlerHubPlaceMeta)) {
    for (const tab of PLACE_TABS) {
      assert.equal(locCount(slug, tab), 1, `${slug}${tab}`);
    }
  }

  assert.equal(locCount('sokcho'), 1);
  assert.equal(locCount('busan'), 1);
  assert.equal(Boolean(crawlerHubPlaceMeta.chuncheon), true);
  assert.equal(locCount('chuncheon'), 1);
  assert.equal(locCount('krakow'), 0);
  assert.equal(locCount('boeun'), 0);
  assert.equal(locCount('jeonju'), 0);
  assert.equal(sitemapCore.includes('/blog/e/'), false);
  assert.equal(
    sitemapCore.includes('<loc>https://www.gateo.kr/blog/how-reviews-are-made</loc>'),
    true,
  );
  assert.equal(sitemapCore.includes('<loc>https://www.gateo.kr/blog</loc>'), true);
  assert.equal(sitemapIndex.includes('/sitemap-blog.xml'), true);
  assert.equal(sitemapIndex.includes('/sitemap-festivals.xml'), true);
});

test('excluded place URL list matches sitemap-core omissions', () => {
  const excluded = readFileSync(excludedPath, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const hubMetaCount = Object.keys(crawlerHubPlaceMeta).length;
  assert.equal(excluded.length, (485 - hubMetaCount) * 4);
  assert.equal(new Set(excluded).size, excluded.length);

  for (const loc of excluded) {
    assert.match(loc, /^https:\/\/www\.gateo\.kr\/place\/[a-z0-9-]+(?:\/(?:gallery|planner|wiki))?$/);
    assert.equal(sitemapCore.includes(`<loc>${loc}</loc>`), false, loc);
    const slug = loc.replace('https://www.gateo.kr/place/', '').split('/')[0];
    assert.equal(Boolean(crawlerPlaceMeta[slug] || crawlerHubPlaceMeta[slug]), false, slug);
  }
});

function gitHistoryAvailable() {
  try {
    return (
      execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
        cwd: root,
        encoding: 'utf8',
      }).trim() === 'false'
    );
  } catch {
    return false;
  }
}

function gitDay(relPath) {
  return execFileSync('git', ['log', '-1', '--format=%cI', '--', relPath], {
    cwd: root,
    encoding: 'utf8',
  })
    .trim()
    .slice(0, 10);
}

function placeLastmods(xml) {
  const map = new Map();
  for (const block of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block[1].match(/<loc>(https:\/\/www\.gateo\.kr\/place\/[^<]+)<\/loc>/)?.[1];
    const lastmod = block[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] || '';
    if (loc) map.set(loc, lastmod);
  }
  return map;
}

function hubMetaLastmod() {
  const source = readFileSync(join(root, 'src/edge/crawlerHubPlaceMeta.generated.js'), 'utf8');
  return source.match(/^\/\/ lastmod: (\d{4}-\d{2}-\d{2})$/m)?.[1] || '';
}

function generateSitemapToTemp() {
  const dir = mkdtempSync(join(tmpdir(), 'gateo-sitemap-lastmod-'));
  execFileSync(process.execPath, [join(root, 'scripts/generate-sitemap.cjs')], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      SITEMAP_PUBLIC_DIR: dir,
      SITEMAP_EXCLUDED_PATH: join(dir, 'excluded.txt'),
    },
  });
  return {
    dir,
    xml: readFileSync(join(dir, 'sitemap-core.xml'), 'utf8'),
  };
}

test('generated lastmod keeps 276 dates, follows hub meta date, and is not a build-day stamp', () => {
  const committed = placeLastmods(sitemapCore);
  const hubDay = hubMetaLastmod();
  const hubSlugs = Object.keys(crawlerHubPlaceMeta);
  const spotSlugs = Object.keys(crawlerPlaceMeta);
  assert.equal(spotSlugs.length, 276);
  assert.equal(hubSlugs.length, 67);
  assert.equal(committed.get('https://www.gateo.kr/place/paris'), '2026-12-17');
  assert.match(hubDay, /^\d{4}-\d{2}-\d{2}$/);

  const generated = generateSitemapToTemp();
  try {
    const next = placeLastmods(generated.xml);
    for (const slug of spotSlugs) {
      for (const tab of PLACE_TABS) {
        const loc = `https://www.gateo.kr/place/${slug}${tab}`;
        assert.equal(next.get(loc), committed.get(loc), loc);
      }
    }
    assert.equal(next.get('https://www.gateo.kr/place/paris'), '2026-12-17');

    for (const slug of hubSlugs) {
      for (const tab of PLACE_TABS) {
        const loc = `https://www.gateo.kr/place/${slug}${tab}`;
        assert.equal(next.get(loc), hubDay, loc);
      }
    }

    const lastmods = [...generated.xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(
      (match) => match[1],
    );
    assert.ok(lastmods.length > 0, 'generated sitemap keeps lastmod');
    assert.equal(
      lastmods.every((day) => day === TODAY),
      false,
      'generated lastmod must not be a bulk build-day value',
    );

    if (gitHistoryAvailable()) {
      assert.equal(hubDay, gitDay('src/edge/crawlerHubPlaceMeta.generated.js'));
      assert.equal(
        next.get('https://www.gateo.kr/place/paris'),
        gitDay('src/edge/crawlerPlaceMeta.generated.js'),
      );
    }
  } finally {
    rmSync(generated.dir, { recursive: true, force: true });
  }
});

test('core and festivals lastmod are not a bulk build-day stamp', () => {
  assert.equal(generateSrc.includes('lastmod: today'), false);
  assert.equal(generateSrc.includes('const today ='), false);
  assert.equal(festivalsSrc.includes('new Date().toISOString()'), false);

  const lastmods = [...sitemapCore.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((match) => match[1]);
  assert.ok(lastmods.length > 0, 'core sitemap keeps lastmod where a source exists');
  assert.equal(
    lastmods.every((day) => day === TODAY),
    false,
    'core lastmod must not be a bulk build-day value',
  );
  assert.ok(new Set(lastmods).size >= 2, 'core lastmod should vary by source');

  const blogBlock = sitemapCore.match(
    /<url>\s*<loc>https:\/\/www\.gateo\.kr\/blog<\/loc>[\s\S]*?<\/url>/,
  )?.[0];
  assert.ok(blogBlock, 'blog hub url block');
  assert.equal(blogBlock.includes('<lastmod>'), false);

  const blogIndexBlock = sitemapIndex.match(
    /<sitemap>\s*<loc>https:\/\/www\.gateo\.kr\/sitemap-blog\.xml<\/loc>[\s\S]*?<\/sitemap>/,
  )?.[0];
  assert.ok(blogIndexBlock, 'sitemap index blog entry');
  assert.equal(blogIndexBlock.includes('<lastmod>'), false);

  const blogSitemap = buildSitemapBlogXml(editorialList);
  for (const row of editorialList) {
    if (!row.published_at) continue;
    const lastmod = String(row.published_at).split('T')[0];
    const loc = `https://www.gateo.kr/blog/e/${row.slug}`;
    const block = blogSitemap.slice(blogSitemap.indexOf(loc), blogSitemap.indexOf(loc) + 200);
    assert.ok(block.includes(`<lastmod>${lastmod}</lastmod>`), row.slug);
  }

  const festivalXml = buildSitemapFestivalsXml([
    { contentId: '507599', lastmod: '20261016' },
    { contentId: '1882134', modifiedtime: '20260922100031' },
  ]);
  assert.match(festivalXml, /festival=507599<\/loc>\n    <lastmod>2026-10-16<\/lastmod>/);
  assert.match(festivalXml, /festival=1882134<\/loc>\n    <lastmod>2026-09-22<\/lastmod>/);
  assert.equal(festivalXml.includes(`<lastmod>${TODAY}</lastmod>`), false);
  assert.equal(festivalXml.includes('/korea?festival=507599'), true);
  assert.equal(festivalXml.includes('/korea?festival=1882134'), true);
});
