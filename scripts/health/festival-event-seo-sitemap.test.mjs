import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { buildFestivalCrawlerMeta } from '../../src/edge/festivalCrawlerMeta.js';
import { injectCrawlerMetaIntoHtml } from '../../src/edge/injectCrawlerMeta.js';
import {
  buildSitemapFestivalsXml,
  escapeSitemapXml,
  festivalSitemapRowsFromDetailKeys,
  festivalSitemapRowsFromListPayload,
} from '../../src/edge/sitemapFestivalsXml.js';
import {
  buildFestivalClientSeo,
  buildFestivalEventJsonLd,
} from '../../src/shared/seo/festivalEventJsonLd.js';

const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const detail = JSON.parse(
  readFileSync(new URL('../../e2e/fixtures/festival-2989642-detail.json', import.meta.url), 'utf8'),
);

const FESTIVAL_ID = '2989642';
const FESTIVAL_NAME = '제76주년 K-밀리터리 페스티벌：춘천대첩';
const FESTIVAL_URL = `https://www.gateo.kr/korea?festival=${FESTIVAL_ID}`;

function parseEventJsonLd(html) {
  const raw = html.match(
    /<script type="application\/ld\+json" data-schema-type="Event">([\s\S]*?)<\/script>/,
  )?.[1];
  assert.ok(raw, 'Event JSON-LD present');
  return { raw, schema: JSON.parse(raw) };
}

test('festival detail meta and Event JSON-LD include name, dates, and place', () => {
  const meta = buildFestivalCrawlerMeta(detail, FESTIVAL_ID, 'ko');
  assert.equal(meta.title, FESTIVAL_NAME);
  assert.match(meta.description, /제76주년 K-밀리터리 페스티벌/);
  assert.match(meta.description, /2026년 10월 9일/);
  assert.match(meta.description, /춘천/);
  assert.equal(meta.canonicalUrl, FESTIVAL_URL);

  const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
  assert.match(html, new RegExp(`<title>${FESTIVAL_NAME} \\| GATEO</title>`));
  assert.match(html, /property="og:title" content="제76주년 K-밀리터리 페스티벌：춘천대첩"/);
  assert.match(html, /id="crawler-festival-body"/);
  const { schema } = parseEventJsonLd(html);
  assert.equal(schema['@context'], 'https://schema.org');
  assert.equal(schema['@type'], 'Event');
  assert.equal(schema.name, FESTIVAL_NAME);
  assert.equal(schema.startDate, '2026-10-09');
  assert.equal(schema.endDate, '2026-10-11');
  assert.equal(schema.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(schema.eventAttendanceMode, 'https://schema.org/OfflineEventAttendanceMode');
  assert.equal(schema.location['@type'], 'Place');
  assert.equal(schema.location.name, '춘천수변공원 일원');
  assert.equal(schema.location.address, '강원특별자치도 춘천시 삼천동 200-9');
  assert.equal(schema.url, FESTIVAL_URL);
  assert.match(schema.image, /^https:\/\//);
  assert.equal(schema.location.geo.latitude, 37.8726);
  assert.equal(schema.location.geo.longitude, 127.7003);

  const reinjected = injectCrawlerMetaIntoHtml(html, meta);
  assert.equal((reinjected.match(/data-schema-type="Event"/g) || []).length, 1);
});

test('festival Event JSON-LD and crawler HTML escape XSS payloads', () => {
  const xssDetail = {
    ok: true,
    intro: {
      eventStartDate: '20261009',
      eventEndDate: '20261011',
      eventplace: '광장 <script',
    },
    common: {
      title: '축제 <img src=x',
      addr1: '서울 & 부산',
      firstimage: 'https://tong.visitkorea.or.kr/cms/a.jpg',
    },
  };
  const meta = buildFestivalCrawlerMeta(xssDetail, '42', 'ko');
  const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
  assert.equal(html.includes('축제 <img src=x'), false);
  assert.equal(html.includes('광장 <script'), false);
  assert.match(html, /축제 &lt;img src=x/);
  const { raw, schema } = parseEventJsonLd(html);
  assert.equal(raw.includes('<'), false);
  assert.match(raw, /\\u003c/);
  assert.equal(schema.name, '축제 <img src=x');
  assert.equal(schema.location.name, '광장 <script');
});

test('client festival SEO matches crawler canonical and Event schema', () => {
  const seo = buildFestivalClientSeo(
    {
      contentId: FESTIVAL_ID,
      title: FESTIVAL_NAME,
      eventStartDate: '20261009',
      eventEndDate: '20261011',
      addr1: '강원특별자치도 춘천시 삼천동 200-9',
      firstimage: 'https://tong.visitkorea.or.kr/cms/resource/13/4113213_image2_1.png',
    },
    { locale: 'ko', detail },
  );
  assert.equal(seo.canonicalUrl, FESTIVAL_URL);
  assert.equal(seo.jsonLd['@type'], 'Event');
  assert.equal(seo.jsonLd.url, FESTIVAL_URL);
  assert.equal(
    seo.hreflangAlternates.find((row) => row.hreflang === 'en')?.href,
    `${FESTIVAL_URL}&lang=en`,
  );
  assert.equal(
    buildFestivalEventJsonLd({
      contentId: FESTIVAL_ID,
      name: FESTIVAL_NAME,
      startDate: '20261009',
      address: '춘천',
    })['@type'],
    'Event',
  );
});

test('festival sitemap XML escapes, dedupes, and keeps canonical detail URLs', () => {
  const listRows = festivalSitemapRowsFromListPayload(
    {
      items: [
        { contentId: '2989642' },
        { contentid: '2989642' },
        { contentId: '42' },
        { contentId: 'abc' },
        { contentId: '11&12' },
      ],
    },
    '2026-12-23T00:00:00.000Z',
  );
  const xml = buildSitemapFestivalsXml(listRows, { fallbackLastmod: '2026-12-24' });
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.equal((xml.match(/<url>/g) || []).length, 2);
  assert.equal((xml.match(/korea\?festival=2989642/g) || []).length, 1);
  assert.match(xml, /<loc>https:\/\/www\.gateo\.kr\/korea\?festival=2989642<\/loc>/);
  assert.match(xml, /<loc>https:\/\/www\.gateo\.kr\/korea\?festival=42<\/loc>/);
  assert.equal(xml.includes('festival=abc'), false);
  assert.equal(xml.includes('11&12'), false);
  assert.equal(xml.includes('&amp;'), false);
  assert.equal(escapeSitemapXml('a&b<c>"d"'), 'a&amp;b&lt;c&gt;&quot;d&quot;');
  assert.match(xml, /<lastmod>2026-12-23<\/lastmod>/);

  const modifiedRows = festivalSitemapRowsFromListPayload(
    {
      items: [
        { contentId: '2989642', modifiedtime: '20261016094628' },
        { contentId: '42', modifiedtime: '20260922100031' },
      ],
    },
    '2026-12-23T00:00:00.000Z',
  );
  const modifiedXml = buildSitemapFestivalsXml(modifiedRows);
  assert.match(modifiedXml, /festival=2989642<\/loc>\n    <lastmod>2026-10-16<\/lastmod>/);
  assert.match(modifiedXml, /festival=42<\/loc>\n    <lastmod>2026-09-22<\/lastmod>/);
  assert.equal(modifiedXml.includes(new Date().toISOString().split('T')[0]), false);

  const escaped = buildSitemapFestivalsXml(
    [{ contentId: '99', lastmod: '2026-12-23&x' }],
    { fallbackLastmod: '2026-12-24' },
  );
  assert.match(escaped, /<lastmod>2026-12-24<\/lastmod>/);

  const noDateXml = buildSitemapFestivalsXml([{ contentId: '77' }]);
  assert.match(noDateXml, /festival=77<\/loc>/);
  assert.equal(noDateXml.includes('<lastmod>'), false);

  const detailRows = festivalSitemapRowsFromDetailKeys([
    { cache_key: 'detail:ko:2989642', fetched_at: '2026-12-20T01:00:00.000Z' },
    { cache_key: 'detail:ko:2989642', fetched_at: '2026-12-21T01:00:00.000Z' },
    { cache_key: 'detail:en:2989642', fetched_at: '2026-12-21T01:00:00.000Z' },
    { cache_key: 'list:ko:rolling12:20260101:20261231', fetched_at: '2026-12-21T01:00:00.000Z' },
  ]);
  const detailXml = buildSitemapFestivalsXml(detailRows);
  assert.equal((detailXml.match(/<url>/g) || []).length, 1);
  assert.match(detailXml, /<lastmod>2026-12-20<\/lastmod>/);
});
