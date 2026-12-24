import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildFestivalCrawlerMeta } from '../../src/edge/festivalCrawlerMeta.js';
import { isCrawlerRequest } from '../../src/edge/botDetect.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const detail = JSON.parse(readFileSync(join(root, 'e2e/fixtures/festival-2989642-detail.json'), 'utf8'));

const FESTIVAL_ID = '2989642';
const FESTIVAL_NAME = '제76주년 K-밀리터리 페스티벌：춘천대첩';
const FESTIVAL_DATES = '2026년 10월 9일–10월 11일';
const FESTIVAL_PLACE = '춘천수변공원 일원, 강원특별자치도 춘천시 삼천동 200-9';
const FESTIVAL_IMAGE = 'https://tong.visitkorea.or.kr/cms/resource/13/4113213_image2_1.png';
const FESTIVAL_URL = `https://www.gateo.kr/korea?festival=${FESTIVAL_ID}`;
const HUB_TITLE = '한국의 축제 | GATEO';
const HUB_URL = 'https://www.gateo.kr/korea';
const PLACE_TITLE = '파리 여행 — 명소·플래너·AI 도슨트 | GATEO';
const PLACE_URL = 'https://www.gateo.kr/place/paris';

const KAKAO = 'kakaotalk-scrap/1.0';
const FACEBOOK = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 Instagram 359.0.0.0.0';
const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const BOTS = [
  ['kakao', KAKAO],
  ['facebook', FACEBOOK],
  ['instagram', INSTAGRAM],
];

const prevFetch = globalThis.fetch;
const prevUrl = process.env.VITE_SUPABASE_URL;
const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
const evidence = [];

process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';

globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (url.includes('/index.html') && init?.headers?.['x-middleware-subrequest'] === '1') {
    return new Response(indexHtml, { status: 200, headers: { 'content-type': 'text/html' } });
  }
  if (url.includes('/functions/v1/tourapi-proxy')) {
    const body = JSON.parse(String(init?.body || '{}'));
    globalThis.__festivalMetaFetches = (globalThis.__festivalMetaFetches || 0) + 1;
    const contentId = String(body.contentId || '');
    if (contentId === FESTIVAL_ID) {
      return new Response(JSON.stringify(detail), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (contentId === '999999999') {
      return new Response(JSON.stringify({ ok: false, error: 'not_found' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (contentId === '111') {
      throw new Error('upstream down');
    }
    return new Response('bad', { status: 500 });
  }
  throw new Error(`unexpected fetch ${url}`);
};

const { default: middleware } = await import('../../middleware.js');

function field(html, pattern) {
  return html.match(pattern)?.[1] ?? '';
}

function headOf(html, kind) {
  return {
    kind,
    ogTitle: field(html, /<meta property="og:title" content="([^"]*)"/i),
    ogDescription: field(html, /<meta property="og:description" content="([^"]*)"/i),
    ogImage: field(html, /<meta property="og:image" content="([^"]*)"/i),
    ogUrl: field(html, /<meta property="og:url" content="([^"]*)"/i),
    canonical: field(html, /<link rel="canonical" href="([^"]+)"/i),
  };
}

async function crawl(ua, path) {
  const res = await middleware(
    new Request(`https://www.gateo.kr${path}`, { headers: { 'user-agent': ua } }),
  );
  if (!res) return null;
  const html = await res.text();
  return {
    status: res.status,
    kind: res.headers.get('x-crawler-meta'),
    head: headOf(html, res.headers.get('x-crawler-meta')),
    html,
  };
}

function record(ua, path, head) {
  const block = [
    `curl -A ${JSON.stringify(ua)} 'https://www.gateo.kr${path}'`,
    `  x-crawler-meta: ${head.kind}`,
    `  og:title: ${head.ogTitle}`,
    `  og:description: ${head.ogDescription}`,
    `  og:image: ${head.ogImage}`,
    `  og:url: ${head.ogUrl}`,
    `  canonical: ${head.canonical}`,
  ].join('\n');
  evidence.push(block);
  console.log(block);
}

test('festival detail payload becomes Korean share meta', () => {
  const meta = buildFestivalCrawlerMeta(detail, FESTIVAL_ID, 'ko');
  assert.equal(meta.ogTitle, FESTIVAL_NAME);
  assert.equal(meta.title, FESTIVAL_NAME);
  assert.equal(meta.description, `${FESTIVAL_NAME}. ${FESTIVAL_DATES}, ${FESTIVAL_PLACE}`);
  assert.equal(meta.eventJsonLd?.['@type'], 'Event');
  assert.equal(meta.eventJsonLd?.name, FESTIVAL_NAME);
  assert.equal(meta.eventJsonLd?.startDate, '2026-10-09');
  assert.equal(meta.eventJsonLd?.endDate, '2026-10-11');
  assert.equal(meta.ogImage, FESTIVAL_IMAGE);
  assert.equal(meta.canonicalUrl, FESTIVAL_URL);
  assert.equal(meta.festivalContentId, FESTIVAL_ID);

  const httpImage = buildFestivalCrawlerMeta(
    {
      ok: true,
      intro: { eventStartDate: '20260102', eventEndDate: '20260103', eventplace: '시청 광장' },
      common: { title: '빛 축제', firstimage: 'http://tong.visitkorea.or.kr/cms/a.jpg' },
    },
    '42',
    'ko',
  );
  assert.equal(httpImage.ogImage, 'https://tong.visitkorea.or.kr/cms/a.jpg');
  assert.equal(buildFestivalCrawlerMeta({ ok: false }, FESTIVAL_ID, 'ko'), null);
  assert.equal(buildFestivalCrawlerMeta(detail, 'abc', 'ko'), null);
  assert.equal(
    buildFestivalCrawlerMeta({ ok: true, common: { title: '이름만' } }, '42', 'ko'),
    null,
  );
});

test('kakao, facebook, and instagram receive festival meta and keep the festival query', async () => {
  for (const [label, ua] of BOTS) {
    assert.equal(isCrawlerRequest(new Request('https://www.gateo.kr/korea', { headers: { 'user-agent': ua } })), true, label);
    const out = await crawl(ua, `/korea?festival=${FESTIVAL_ID}`);
    assert.equal(out.status, 200, label);
    assert.equal(out.kind, 'korea-festival', label);
    assert.equal(out.head.ogTitle, FESTIVAL_NAME, label);
    assert.equal(out.head.ogDescription, `${FESTIVAL_NAME}. ${FESTIVAL_DATES}, ${FESTIVAL_PLACE}`, label);
    assert.match(out.html, /data-schema-type="Event"/, label);
    assert.match(out.html, /"@type":"Event"/, label);
    assert.equal(out.head.ogImage, FESTIVAL_IMAGE, label);
    assert.equal(out.head.ogUrl, FESTIVAL_URL, label);
    assert.equal(out.head.canonical, FESTIVAL_URL, label);
    assert.match(out.head.ogImage, /^https:\/\//, label);
    assert.equal(out.html.includes(process.env.VITE_SUPABASE_ANON_KEY), false);
    record(ua, `/korea?festival=${FESTIVAL_ID}`, out.head);
  }

  const withUtm = await crawl(
    INSTAGRAM,
    `/korea?utm_source=share&festival=${FESTIVAL_ID}&utm_medium=webshare`,
  );
  assert.equal(withUtm.head.canonical, FESTIVAL_URL);
  assert.equal(withUtm.head.ogUrl, FESTIVAL_URL);
  assert.match(withUtm.head.canonical, /festival=2989642/);
  record(INSTAGRAM, `/korea?utm_source=share&festival=${FESTIVAL_ID}&utm_medium=webshare`, withUtm.head);
});

test('unknown and invalid festival ids fall back to the korea hub', async () => {
  const before = globalThis.__festivalMetaFetches || 0;
  for (const [label, ua] of BOTS) {
    const hub = await crawl(ua, '/korea');
    assert.equal(hub.kind, 'korea', label);
    assert.equal(hub.head.ogTitle, HUB_TITLE, label);
    assert.equal(hub.head.canonical, HUB_URL, label);
    assert.equal(hub.head.ogUrl, HUB_URL, label);
    assert.equal(hub.head.canonical.includes('festival='), false, label);
    record(ua, '/korea', hub.head);

    const unknown = await crawl(ua, '/korea?festival=999999999');
    assert.equal(unknown.status, 200, label);
    assert.equal(unknown.kind, 'korea', label);
    assert.equal(unknown.head.ogTitle, HUB_TITLE, label);
    assert.equal(unknown.head.canonical, HUB_URL, label);
    assert.equal(unknown.head.ogUrl, HUB_URL, label);
    record(ua, '/korea?festival=999999999', unknown.head);

    const invalid = await crawl(ua, '/korea?festival=abc');
    assert.equal(invalid.head.ogTitle, HUB_TITLE, label);
    assert.equal(invalid.head.canonical, HUB_URL, label);
    record(ua, '/korea?festival=abc', invalid.head);
  }
  const thrown = await crawl(INSTAGRAM, '/korea?festival=111');
  assert.equal(thrown.head.ogTitle, HUB_TITLE);
  assert.equal(thrown.head.canonical, HUB_URL);
  record(INSTAGRAM, '/korea?festival=111', thrown.head);
  assert.ok((globalThis.__festivalMetaFetches || 0) > before);
});

test('instagram place meta matches kakao and facebook', async () => {
  const pages = {};
  for (const [label, ua] of BOTS) {
    const out = await crawl(ua, '/place/paris');
    assert.equal(out.kind, 'tier1-place-base', label);
    assert.equal(out.head.ogTitle, PLACE_TITLE, label);
    assert.equal(out.head.ogUrl, PLACE_URL, label);
    assert.equal(out.head.canonical, PLACE_URL, label);
    assert.match(out.head.ogImage, /^https:\/\//, label);
    pages[label] = out.head;
    record(ua, '/place/paris', out.head);
  }
  assert.deepEqual(pages.instagram, pages.kakao);
  assert.deepEqual(pages.instagram, pages.facebook);
});

test('a normal browser is unchanged on festival, hub, and place URLs', async () => {
  const fetchesBefore = globalThis.__festivalMetaFetches || 0;
  for (const path of [`/korea?festival=${FESTIVAL_ID}`, '/korea', '/place/paris', '/korea?festival=abc']) {
    const res = await middleware(
      new Request(`https://www.gateo.kr${path}`, { headers: { 'user-agent': CHROME } }),
    );
    assert.equal(res, undefined, path);
  }
  assert.equal(globalThis.__festivalMetaFetches || 0, fetchesBefore);
  assert.equal(isCrawlerRequest(new Request('https://www.gateo.kr/korea', { headers: { 'user-agent': CHROME } })), false);
});

test.after(() => {
  globalThis.fetch = prevFetch;
  if (prevUrl === undefined) delete process.env.VITE_SUPABASE_URL;
  else process.env.VITE_SUPABASE_URL = prevUrl;
  if (prevKey === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
  else process.env.VITE_SUPABASE_ANON_KEY = prevKey;
  try {
    const dir = '/opt/cursor/artifacts';
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'share-festival-meta.txt'), `${evidence.join('\n\n')}\n`, 'utf8');
  } catch {
    /* artifact dir is optional outside the cloud VM */
  }
});
