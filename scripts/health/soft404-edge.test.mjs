import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import crawlerEditorialMeta from '../../src/edge/crawlerEditorialMeta.generated.js';
import { listPermanentRedirectRules, resolvePermanentRedirectPath } from '../../src/edge/permanentRedirects.js';
import { isConfirmedMissingPlaceSlug, isPublishedPlaceSlug } from '../../src/edge/publishedPlaceSlugs.js';
import { PUBLISHED_PLACE_SLUG_LIST } from '../../src/edge/publishedPlaceSlugs.generated.js';
import { resolveCrawlerMeta } from '../../src/edge/resolveCrawlerMeta.js';
import { EXPLORE_SEO_CONTINENTS } from '../../src/pages/Home/lib/exploreCategorySeo.js';
import { collectPublishedPlaceSlugs } from '../generate-published-place-slugs.mjs';

const root = join(import.meta.dirname, '../..');
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const sitemapCore = readFileSync(join(root, 'public/sitemap-core.xml'), 'utf8');
const vercelJson = readFileSync(join(root, 'vercel.json'), 'utf8');
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const RETIRED_CATEGORIES = ['adventure', 'culture', 'nature', 'urban'];
const LIVE_ONLY_SLUG = 'only-in-supabase-not-build-soft404';

const liveOnlyRow = {
  slug: LIVE_ONLY_SLUG,
  title: '번들 밖 발행 기행',
  dek: '빌드 번들에 없고 라이브 목록에만 있는 기행문',
  content: '본문',
  images: null,
  published_at: '2026-12-09T00:00:00.000Z',
  place_slug: 'new-york',
};

let editorialMode = 'missing';

const prevFetch = globalThis.fetch;
const prevSupabaseUrl = process.env.VITE_SUPABASE_URL;
const prevSupabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

function restoreSoft404TestEnv() {
  globalThis.fetch = prevFetch;
  if (prevSupabaseUrl === undefined) delete process.env.VITE_SUPABASE_URL;
  else process.env.VITE_SUPABASE_URL = prevSupabaseUrl;
  if (prevSupabaseKey === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
  else process.env.VITE_SUPABASE_ANON_KEY = prevSupabaseKey;
}

function activateSoft404TestEnv() {
  process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
  process.env.VITE_SUPABASE_ANON_KEY = 'eyJ-test-key';
  globalThis.fetch = createEditorialReportsFetchImpl();
}

/** Same mock contract as middleware live lookup (see smoke-middleware-crawler-regression). */
function createEditorialReportsFetchImpl() {
  return async (input, init) => {
    const url = String(input);
    if (url.includes('/index.html') && init?.headers?.['x-middleware-subrequest'] === '1') {
      return new Response(indexHtml, { status: 200 });
    }
    if (url.includes('/rest/v1/place_alias') || url.includes('/rest/v1/place_stats')) {
      return new Response('[]', { status: 200 });
    }
    if (!url.includes('/rest/v1/reports')) {
      if (prevFetch) return prevFetch(input, init);
      throw new Error(`unexpected fetch ${url}`);
    }
    if (editorialMode === 'throw') throw new Error('supabase down');
    if (editorialMode === 'found' && url.includes(LIVE_ONLY_SLUG)) {
      return new Response(JSON.stringify([liveOnlyRow]), { status: 200 });
    }
    return new Response('[]', { status: 200 });
  };
}

activateSoft404TestEnv();

test.after(restoreSoft404TestEnv);
test.before(activateSoft404TestEnv);

const { default: middleware } = await import(join(root, 'middleware.js'));

function unescapeTitle(value) {
  return String(value).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<');
}

function request(path, ua = GOOGLEBOT) {
  return new Request(`https://www.gateo.kr${path}`, { headers: { 'user-agent': ua } });
}

async function run(path, ua = GOOGLEBOT) {
  const res = await middleware(request(path, ua));
  if (!res) return { passThrough: true };
  const html = await res.text();
  return {
    passThrough: false,
    status: res.status,
    location: res.headers.get('location'),
    xRobots: res.headers.get('x-robots-tag'),
    xCrawler: res.headers.get('x-crawler-meta'),
    robots: html.match(/<meta name="robots" content="([^"]+)"/i)?.[1] || null,
    canonical: html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1] || null,
    title: html.match(/<title>([^<]*)<\/title>/i)?.[1] || '',
    html,
  };
}

test('24 explore themes and /korea/theme redirect 308 to the doc targets', async () => {
  const rules = listPermanentRedirectRules();
  assert.equal(rules.length, 25);
  assert.equal(rules.filter((rule) => rule.from.startsWith('/explore/')).length, 24);
  assert.deepEqual(rules.at(-1), { from: '/korea/theme', to: '/korea/theme/scenic' });

  for (const rule of rules) {
    assert.equal(resolvePermanentRedirectPath(rule.from), rule.to, rule.from);
    assert.equal(resolvePermanentRedirectPath(`${rule.from}/`), rule.to, `${rule.from} trailing slash`);
    for (const ua of [GOOGLEBOT, CHROME]) {
      const out = await run(rule.from, ua);
      assert.equal(out.status, 308, `${rule.from} ${ua}`);
      assert.equal(out.location, `https://www.gateo.kr${rule.to}`, rule.from);
    }
    const withLang = await run(`${rule.from}?lang=en`);
    assert.equal(withLang.status, 308, `${rule.from} lang`);
    assert.equal(withLang.location, `https://www.gateo.kr${rule.to}?lang=en`);
    assert.equal(sitemapCore.includes(`<loc>https://www.gateo.kr${rule.from}</loc>`), false, rule.from);
    assert.equal(vercelJson.includes(`"source": "${rule.from}"`), false, `${rule.from} stays out of vercel.json`);
  }

  for (const continent of EXPLORE_SEO_CONTINENTS) {
    assert.equal(resolvePermanentRedirectPath(`/explore/${continent}/paradise`), null);
    assert.ok(sitemapCore.includes(`<loc>https://www.gateo.kr/explore/${continent}/paradise</loc>`));
  }
  assert.equal(resolvePermanentRedirectPath('/korea/theme/scenic'), null);
  assert.equal(resolvePermanentRedirectPath('/korea/theme/courses'), null);
  assert.equal(resolvePermanentRedirectPath('/explore/americas/culture'), null);
  assert.ok(sitemapCore.includes('<loc>https://www.gateo.kr/korea/theme/scenic</loc>'));
  assert.ok(sitemapCore.includes('<loc>https://www.gateo.kr/korea/theme/courses</loc>'));
  assert.equal(sitemapCore.includes('<loc>https://www.gateo.kr/korea/theme</loc>'), false);
});

test('retired explore categories are exactly the four sitemap themes', () => {
  const froms = listPermanentRedirectRules()
    .filter((rule) => rule.from.startsWith('/explore/'))
    .map((rule) => rule.from.split('/').at(-1));
  assert.deepEqual([...new Set(froms)].sort(), [...RETIRED_CATEGORIES].sort());
});

test('/korea/theme/courses crawler meta is injected and is not a redirect', async () => {
  const meta = resolveCrawlerMeta('/korea/theme/courses', 'ko');
  const out = await run('/korea/theme/courses');
  assert.equal(out.status, 200);
  assert.equal(out.canonical, meta.canonicalUrl);
  assert.equal(out.title, `${meta.title} | GATEO`);
  assert.equal(out.xCrawler, 'courses');
  assert.equal(out.robots, null);
  const browser = await run('/korea/theme/courses', CHROME);
  assert.equal(browser.passThrough, true);
});

test('known place and blog pages keep 200 and the same crawler meta', async () => {
  const paths = [
    '/place/paris',
    '/place/paris/gallery',
    '/place/new-york',
    '/place/bora-bora',
    '/place/kyoto/wiki',
    '/blog/e/paris-travelogue',
    '/blog/e/jeju-travelogue',
    '/blog/e/kyoto-travelogue',
    '/blog/e/rome-travelogue',
    '/explore/asia/paradise',
    '/korea/theme/scenic',
  ];
  for (const path of paths) {
    const meta = resolveCrawlerMeta(path, 'ko');
    assert.ok(meta, path);
    const out = await run(path);
    assert.equal(out.status, 200, path);
    assert.equal(out.canonical, meta.canonicalUrl, path);
    assert.equal(unescapeTitle(out.title), `${meta.title} | GATEO`, path);
    assert.ok(!out.robots?.includes('noindex'), path);
    assert.ok(!out.xRobots, path);
    const en = await run(`${path}?lang=en`);
    const enMeta = resolveCrawlerMeta(path, 'en');
    assert.equal(en.status, 200, `${path} en`);
    assert.equal(en.canonical, enMeta.canonicalUrl, `${path} en canonical`);
    assert.equal(unescapeTitle(en.title), `${enMeta.title} | GATEO`, `${path} en title`);
  }
});

test('published places outside the crawler bundle stay 200 pass-through', async () => {
  for (const path of ['/place/sokcho-beach', '/place/moorea', '/place/hwaseong-fortress', '/place/tour-127635', '/place/tour-127635/gallery', '/place/krakow']) {
    const slug = path.split('/')[2];
    assert.equal(isPublishedPlaceSlug(slug), true, slug);
    assert.equal(isConfirmedMissingPlaceSlug(slug), false, slug);
    for (const ua of [GOOGLEBOT, CHROME]) {
      const out = await run(path, ua);
      assert.equal(out.passThrough, true, `${path} ${ua}`);
    }
  }
});

test('eligible hub places inject crawler meta for Googlebot and stay pass-through for browsers', async () => {
  for (const path of ['/place/busan', '/place/busan/gallery', '/place/sokcho', '/place/valencia']) {
    const bot = await run(path, GOOGLEBOT);
    assert.equal(bot.passThrough, false, `${path} googlebot`);
    assert.equal(bot.status, 200, path);
    assert.equal(bot.canonical, `https://www.gateo.kr${path}`);
    const browser = await run(path, CHROME);
    assert.equal(browser.passThrough, true, `${path} browser`);
  }
});

test('hangul catalog names 308 to the latin canonical slug', async () => {
  for (const path of [`/place/${encodeURIComponent('부산')}`, '/place/부산']) {
    const out = await run(path);
    assert.equal(out.status, 308, path);
    assert.equal(out.location, 'https://www.gateo.kr/place/busan', path);
  }
});

test('canonical place aliases 308 and keep tab plus query', async () => {
  const cases = [
    ['/place/chuncheon-si', '/place/chuncheon'],
    ['/place/chuncheon-si/planner', '/place/chuncheon/planner'],
    ['/place/gangwon-do', '/place/gangwon'],
    ['/place/jeju-si', '/place/jeju'],
    ['/place/춘천시', '/place/chuncheon'],
  ];
  for (const [from, to] of cases) {
    const out = await run(`${from}?lang=en`);
    assert.equal(out.status, 308, from);
    assert.equal(out.location, `https://www.gateo.kr${to}?lang=en`, from);
  }
});

test('unknown place slugs are 404 with noindex', async () => {
  for (const path of ['/place/zzz-no-such-place', '/place/not-a-real-slug', '/place/not-a-real-slug/gallery', '/place/this-slug-does-not-exist-zz/reviews']) {
    for (const ua of [GOOGLEBOT, CHROME]) {
      const out = await run(path, ua);
      assert.equal(out.status, 404, `${path} ${ua}`);
      assert.ok(out.robots?.includes('noindex'), `${path} meta`);
      assert.ok(out.xRobots?.includes('noindex'), `${path} header`);
      assert.equal(out.xCrawler, 'not-found');
    }
  }
});

test('only-in-supabase-not-build-soft404 is absent from the build bundle and stays 200 when the live list has it', async () => {
  assert.equal(crawlerEditorialMeta[LIVE_ONLY_SLUG], undefined);
  editorialMode = 'found';
  const out = await run(`/blog/e/${LIVE_ONLY_SLUG}`);
  assert.equal(out.status, 200);
  assert.equal(out.canonical, `https://www.gateo.kr/blog/e/${LIVE_ONLY_SLUG}`);
  assert.ok(out.title.includes(liveOnlyRow.title));
  assert.ok(!out.robots?.includes('noindex'));
  assert.equal(out.xCrawler, 'editorial-logbook');
  const browser = await run(`/blog/e/${LIVE_ONLY_SLUG}`, CHROME);
  assert.equal(browser.status, 200);
  assert.equal(browser.canonical, `https://www.gateo.kr/blog/e/${LIVE_ONLY_SLUG}`);
});

test('unknown blog slugs are 404 with noindex only when the live list confirms absence', async () => {
  editorialMode = 'missing';
  for (const slug of ['zzz-none', 'not-a-real-slug-zz']) {
    for (const ua of [GOOGLEBOT, CHROME]) {
      const out = await run(`/blog/e/${slug}`, ua);
      assert.equal(out.status, 404, slug);
      assert.ok(out.robots?.includes('noindex'), slug);
      assert.ok(out.xRobots?.includes('noindex'), slug);
    }
  }
});

test('a live lookup failure does not 404 a blog slug missing from the build bundle', async () => {
  editorialMode = 'throw';
  const out = await run(`/blog/e/${LIVE_ONLY_SLUG}`);
  assert.equal(out.passThrough, true);
  editorialMode = 'missing';
});

test('published place slug list matches the SPA resolver', () => {
  const fresh = collectPublishedPlaceSlugs();
  assert.deepEqual(PUBLISHED_PLACE_SLUG_LIST, fresh);
});

test('place slug missing-check decodes percent-encoding before hangul and tour rules', () => {
  const encodedHangul = encodeURIComponent('대성동');
  const encodedBusan = encodeURIComponent('부산');
  const encodedTour = encodeURIComponent('tour-127128');
  const encodedCoord = encodeURIComponent('city-seoul-37.5665-126.9780');

  assert.equal(isConfirmedMissingPlaceSlug(encodedHangul), false);
  assert.equal(isConfirmedMissingPlaceSlug('대성동'), false);
  assert.equal(isConfirmedMissingPlaceSlug(encodedBusan), false);
  assert.equal(isConfirmedMissingPlaceSlug('부산'), false);
  assert.equal(isConfirmedMissingPlaceSlug(encodedTour), false);
  assert.equal(isConfirmedMissingPlaceSlug(encodedCoord), false);
  assert.equal(isConfirmedMissingPlaceSlug('bad%ZZslug'), false);
  assert.equal(isConfirmedMissingPlaceSlug(encodeURIComponent('zzqx-not-a-place')), true);
});

test('encoded hangul and runtime slugs pass through; confirmed missing latin slug stays 404', async () => {
  const encodedHangul = encodeURIComponent('대성동');
  const paths = [
    `/place/${encodedHangul}`,
    '/place/대성동',
    `/place/${encodeURIComponent('tour-127128')}`,
    `/place/${encodeURIComponent('city-seoul-37.5665-126.9780')}`,
    '/place/bad%ZZslug',
  ];
  for (const path of paths) {
    for (const ua of [GOOGLEBOT, CHROME]) {
      const out = await run(path, ua);
      assert.equal(out.passThrough, true, `${path} ${ua}`);
    }
  }

  const missingLatin = `/place/${encodeURIComponent('zzqx-not-a-place')}`;
  for (const ua of [GOOGLEBOT, CHROME]) {
    const out = await run(missingLatin, ua);
    assert.equal(out.status, 404, `${missingLatin} ${ua}`);
    assert.ok(out.robots?.includes('noindex'), missingLatin);
    assert.ok(out.xRobots?.includes('noindex'), missingLatin);
    assert.equal(out.xCrawler, 'not-found');
  }
});
