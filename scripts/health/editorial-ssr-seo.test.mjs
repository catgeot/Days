import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { injectCrawlerMetaIntoHtml } from '../../src/edge/injectCrawlerMeta.js';
import { resolveCrawlerMeta } from '../../src/edge/resolveCrawlerMeta.js';
import { resolveEditorialCrawlerMetaLive } from '../../src/edge/resolveEditorialCrawlerMetaLive.js';
import { editorialBodyParagraphs } from '../../src/shared/seo/editorialArticleBody.js';
import {
  buildEditorialBlogPostingJsonLd,
  buildEditorialSearchDescription,
  buildEditorialSearchKeywords,
  buildEditorialSearchTitle,
} from '../../src/shared/seo/editorialSearchMeta.js';
import { buildEditorialCrawlerMetaLiveBundle } from '../../src/edge/editorialCrawlerMetaLive.js';
import { buildEditorialCrawlerMetaBundle } from '../../src/edge/editorialCrawlerMetaFromRow.js';
import { finalizeEditorialCrawlerMeta } from '../../src/edge/resolveCrawlerMeta.js';
import {
  buildEditorialLogbookJsonLd,
  editorialPlaceNameFromReport,
} from '../../src/pages/DailyReport/lib/logbookEditorialJsonLd.js';
import { editorialBodyPlainText } from '../../src/shared/seo/editorialArticleBody.js';
import { ensurePlaceNameInDescription } from '../../src/shared/seo/ensureSearchPlaceName.js';
import crawlerPlaceMeta from '../../src/edge/crawlerPlaceMeta.generated.js';
import { META_DESCRIPTION_MAX } from '../../src/edge/placeMetaDescription.js';
const editorialPublished = JSON.parse(
  readFileSync(new URL('../../src/data/logbookEditorialPublished.json', import.meta.url), 'utf8'),
);

const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

function editorialMetaWithBody(slug, locale = 'ko') {
  const meta = resolveCrawlerMeta(`/blog/e/${slug}`, locale);
  const row = editorialPublished.find((item) => item.slug === slug);
  return {
    ...meta,
    articleBody: editorialBodyPlainText(row?.content),
  };
}

function metaContent(html, pattern) {
  const raw = html.match(pattern)?.[1] ?? '';
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseJsonLd(html, schemaType) {
  const re = new RegExp(
    `<script type="application/ld\\+json" data-schema-type="${schemaType}">([\\s\\S]*?)</script>`,
  );
  const raw = html.match(re)?.[1];
  assert.ok(raw, `${schemaType} JSON-LD present`);
  return JSON.parse(raw);
}

test('editorial SSR HTML includes title, summary, and body text', () => {
  const meta = editorialMetaWithBody('rome-travelogue', 'ko');
  const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
  assert.match(html, /id="crawler-editorial-body"/);
  assert.match(html, /<h1>석양 전의 콜로세움<\/h1>/);
  assert.match(html, /콜로세움과 포로/);
  assert.match(html, /레오나르도 익스프레스/);
  assert.match(html, /로마 포로/);
  assert.equal(html.includes('<div id="root">'), true);
  assert.match(html, /id="crawler-editorial-body"[^>]*style="/);
});

test('editorial SSR HTML escapes XSS in title, summary, and body', () => {
  const html = injectCrawlerMetaIntoHtml(indexHtml, {
    locale: 'ko',
    title: '로마 기행문 · <script>alert(1)</script>',
    articleTitle: '<img src=x onerror=alert(1)>제목',
    description: '요약 <script>alert(2)</script>',
    keywords: '로마',
    canonicalUrl: 'https://www.gateo.kr/blog/e/xss-fixture',
    hreflangAlternates: [],
    ogImage: 'https://www.gateo.kr/og-image.png',
    editorialSlug: 'xss-fixture',
    placeName: '로마',
    placeSlug: 'rome',
    articleBody: '본문 <script>alert(3)</script> 그리고 <b>강조</b>',
    datePublished: '2026-11-13T01:40:20.400Z',
    dateModified: '2026-11-13T01:40:20.400Z',
    inLanguage: 'ko',
  });
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('<script>alert(2)</script>'), false);
  assert.equal(html.includes('<script>alert(3)</script>'), false);
  assert.equal(html.includes('<img src=x onerror=alert(1)>'), false);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;제목/);
  assert.match(html, /요약/);
  assert.match(html, /본문/);
  assert.equal(html.includes('<b>강조</b>'), false);
});

test('editorial search meta includes place name and travelogue keyword', () => {
  const meta = resolveCrawlerMeta('/blog/e/rome-travelogue', 'ko');
  const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
  const title = metaContent(html, /<title>([^<]*)<\/title>/i);
  const description = metaContent(html, /<meta name="description" content="([^"]*)"/i);
  const ogTitle = metaContent(html, /<meta property="og:title" content="([^"]*)"/i);
  const ogDescription = metaContent(html, /<meta property="og:description" content="([^"]*)"/i);
  const twitterTitle = metaContent(html, /<meta name="twitter:title" content="([^"]*)"/i);
  const twitterDescription = metaContent(html, /<meta name="twitter:description" content="([^"]*)"/i);

  for (const value of [title, ogTitle, twitterTitle]) {
    assert.match(value, /로마/);
    assert.match(value, /기행문/);
    assert.match(value, /석양 전의 콜로세움/);
  }
  for (const value of [description, ogDescription, twitterDescription]) {
    assert.match(value, /로마/);
  }
  assert.equal(
    buildEditorialSearchTitle({
      headline: '석양 전의 콜로세움',
      placeName: '로마',
      locale: 'ko',
    }),
    '로마 기행문 · 석양 전의 콜로세움',
  );
});

test('place root search meta includes the place name', () => {
  for (const slug of ['rome', 'paris', 'fez']) {
    const meta = resolveCrawlerMeta(`/place/${slug}`, 'ko');
    const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
    const title = metaContent(html, /<title>([^<]*)<\/title>/i);
    const description = metaContent(html, /<meta name="description" content="([^"]*)"/i);
    const ogTitle = metaContent(html, /<meta property="og:title" content="([^"]*)"/i);
    const ogDescription = metaContent(html, /<meta property="og:description" content="([^"]*)"/i);
    const twitterTitle = metaContent(html, /<meta name="twitter:title" content="([^"]*)"/i);
    const twitterDescription = metaContent(html, /<meta name="twitter:description" content="([^"]*)"/i);
    assert.ok(meta.placeName, `${slug} placeName`);
    for (const value of [title, description, ogTitle, ogDescription, twitterTitle, twitterDescription]) {
      assert.ok(value.includes(meta.placeName), `${slug} meta missing ${meta.placeName}: ${value}`);
    }
  }
});

test('BlogPosting JSON-LD is valid and not duplicated', () => {
  const meta = editorialMetaWithBody('rome-travelogue', 'ko');
  const html = injectCrawlerMetaIntoHtml(indexHtml, meta);
  const first = parseJsonLd(html, 'BlogPosting');
  const reinjected = injectCrawlerMetaIntoHtml(html, meta);
  const scripts = reinjected.match(/data-schema-type="BlogPosting"/g) || [];
  assert.equal(scripts.length, 1);
  assert.equal(first['@type'], 'BlogPosting');
  assert.equal(first.headline, '석양 전의 콜로세움');
  assert.match(first.description, /로마/);
  assert.ok(first.datePublished);
  assert.ok(first.dateModified);
  assert.equal(first.author?.name, 'GATEO');
  assert.equal(first.publisher?.name, 'GATEO');
  assert.ok(Array.isArray(first.image) && first.image[0]);
  assert.equal(first.mainEntityOfPage?.['@id'], 'https://www.gateo.kr/blog/e/rome-travelogue');
  assert.equal(first.inLanguage, 'ko');
  assert.match(String(first.keywords), /로마/);
  assert.match(String(first.articleBody), /레오나르도 익스프레스/);
  assert.equal(reinjected.includes('"@type":"Event"'), false);
});

test('client BlogPosting JSON-LD matches crawler type', () => {
  const schema = buildEditorialLogbookJsonLd(
    {
      is_editorial: true,
      status: 'published',
      title: '석양 전의 콜로세움',
      dek: '콜로세움과 포로는 한 장의 표로',
      content: '로마의 이틀은 오전의 콜로세움에서 시작해요.',
      location: '로마',
      locale: 'ko',
      published_at: '2026-11-13T01:40:20.400Z',
      images: ['https://www.gateo.kr/og-image.png'],
    },
    'https://www.gateo.kr/blog/e/rome-travelogue',
  );
  assert.equal(schema['@type'], 'BlogPosting');
  assert.equal(schema.headline, '석양 전의 콜로세움');
  assert.match(schema.description, /로마/);
  assert.equal(schema.mainEntityOfPage['@id'], 'https://www.gateo.kr/blog/e/rome-travelogue');
});

test('live editorial meta carries escaped body paragraphs', async () => {
  const live = await resolveEditorialCrawlerMetaLive('live-ssr-body-slug', 'ko', {
    row: {
      slug: 'live-ssr-body-slug',
      title: '새 글 제목',
      dek: '새 글 요약',
      content: '첫 문단입니다.\n\n둘째 문단에 <script>alert(9)</script> 가 있습니다.',
      images: ['https://www.gateo.kr/og-image.png'],
      published_at: '2026-12-01T00:00:00.000Z',
      place_slug: 'paris',
      locale: 'ko',
    },
  });
  assert.equal(live.placeName, '파리');
  assert.match(live.title, /파리 기행문/);
  const html = injectCrawlerMetaIntoHtml(indexHtml, live);
  assert.match(html, /첫 문단입니다/);
  assert.equal(html.includes('<script>alert(9)</script>'), false);
  assert.deepEqual(editorialBodyParagraphs('하나\n\n둘'), ['하나', '둘']);
  const built = buildEditorialBlogPostingJsonLd({
    headline: live.articleTitle,
    description: live.description,
    pageUrl: live.canonicalUrl,
    image: live.ogImage,
    datePublished: live.datePublished,
    inLanguage: 'ko',
    keywords: live.keywords,
  });
  assert.equal(built['@type'], 'BlogPosting');
});

test('place descriptions that already include the place name stay intact', () => {
  const gallery = crawlerPlaceMeta['abu-simbel'].gallery.ko;
  assert.equal(gallery.description.length, 160);
  assert.equal(gallery.description.includes(gallery.placeName), true);
  assert.equal(
    ensurePlaceNameInDescription(gallery.description, gallery.placeName, { max: META_DESCRIPTION_MAX }),
    gallery.description,
  );
  const meta = resolveCrawlerMeta('/place/abu-simbel/gallery', 'ko');
  assert.equal(meta.description, gallery.description);
  assert.equal(meta.description.length, 160);
});

test('missing place name is prefixed and only then length-capped', () => {
  const body = `${'콜로세움과 포로 유적 '.repeat(12)}바티칸 박물관까지 이어집니다.`;
  assert.equal(body.includes('로마'), false);
  const named = ensurePlaceNameInDescription(body, '로마', { max: 150 });
  assert.match(named, /^로마\. /);
  assert.ok(named.length <= 150);
  assert.equal(ensurePlaceNameInDescription('로마의 이틀 일정입니다.', '로마', { max: 10 }), '로마의 이틀 일정입니다.');
});

test('editorial place name falls back to Korean catalog label, not raw slug', () => {
  assert.equal(editorialPlaceNameFromReport({ location: '로마', place_slug: 'rome' }), '로마');
  assert.equal(editorialPlaceNameFromReport({ location: '', place_slug: 'rome', locale: 'ko' }), '로마');
  assert.equal(editorialPlaceNameFromReport({ place_slug: 'abu-simbel', locale: 'ko' }), '아부 심벨');
  assert.equal(editorialPlaceNameFromReport({ place_slug: 'not-a-real-place-xyz', locale: 'ko' }), '');
  const schema = buildEditorialLogbookJsonLd(
    {
      is_editorial: true,
      status: 'published',
      title: '석양 전의 콜로세움',
      dek: '콜로세움과 포로는 한 장의 표로',
      content: '로마의 이틀은 오전의 콜로세움에서 시작해요.',
      location: '',
      place_slug: 'rome',
      locale: 'ko',
      published_at: '2026-11-13T01:40:20.400Z',
      images: ['https://www.gateo.kr/og-image.png'],
    },
    'https://www.gateo.kr/blog/e/rome-travelogue',
  );
  assert.match(schema.description, /로마/);
  assert.equal(schema.description.includes('rome'), false);
  assert.match(String(schema.keywords), /로마/);
});

function assertCleanEditorialSearchTitle(title) {
  assert.equal(title, String(title || '').trim());
  assert.equal(/^\s*·/.test(title), false);
  assert.equal(/·\s*$/.test(title), false);
  assert.equal(title.includes(' ·  · '), false);
  assert.equal(title.includes('··'), false);
  assert.notEqual(title, '· 기행문');
  assert.notEqual(title, '기행문');
}

test('live ko editorial without crawlerPlaceMeta name omits slug from title', async () => {
  assert.equal(Boolean(crawlerPlaceMeta.hwacheon?.gallery?.ko?.placeName), false);
  const headline = '화천 산천어축제, 얼음낚시 예매 준비';
  const live = await resolveEditorialCrawlerMetaLive('short-20261230-hwacheon-ticketing', 'ko', {
    row: {
      slug: 'short-20261230-hwacheon-ticketing',
      title: headline,
      dek: '얼어붙은 화천천에서 산천어를 낚기 전, 날짜와 인원부터 정해 보는 겨울 나들이',
      content: '겨울의 화천천에는 얼음판이 넓게 깔려요.',
      images: ['https://www.gateo.kr/og-image.png'],
      published_at: '2026-12-30T01:58:11.806Z',
      place_slug: 'hwacheon',
      locale: 'ko',
    },
  });
  assert.equal(live.placeName, '');
  assert.equal(live.title, `${headline} · 기행문`);
  assertCleanEditorialSearchTitle(live.title);
  assert.equal(live.title.includes('hwacheon'), false);
  assert.equal(live.description.startsWith('hwacheon'), false);
  assert.equal(live.description.startsWith('.'), false);
  assert.equal(/^[,\s]/.test(live.keywords), false);
  assert.equal(live.keywords.includes(', ,'), false);
  assert.equal(live.keywords.startsWith('hwacheon'), false);
  assert.match(live.keywords, /기행문/);
  assert.match(live.keywords, /GATEO/);

  const html = injectCrawlerMetaIntoHtml(indexHtml, live);
  const title = metaContent(html, /<title>([^<]*)<\/title>/i);
  assert.equal(title, `${headline} · 기행문 | GATEO`);
  assertCleanEditorialSearchTitle(title.replace(/\s*\|\s*GATEO$/, ''));
  assert.equal(html.includes('hwacheon 기행문'), false);
  assert.equal(html.includes('hwacheon 여행 가이드'), false);
  assert.equal(html.includes('> 여행 가이드<'), false);
  assert.match(html, /href="\/place\/hwacheon"/);
  assert.match(html, />이 여행지 가이드 보기</);

  const jsonLd = parseJsonLd(html, 'BlogPosting');
  assert.equal(jsonLd.headline, headline);
  assert.equal(String(jsonLd.description).startsWith('hwacheon'), false);
  assert.equal(String(jsonLd.keywords).startsWith('hwacheon'), false);
  assert.equal(String(jsonLd.keywords).includes(', ,'), false);
  assert.match(String(jsonLd.keywords), /기행문/);
});

test('empty editorial title and empty place name stay empty without leftover separators', () => {
  assert.equal(buildEditorialSearchTitle({ headline: '', placeName: '', locale: 'ko' }), '');
  assert.equal(buildEditorialSearchTitle({ headline: '   ', placeName: '  ', locale: 'ko' }), '');
  assertCleanEditorialSearchTitle(
    buildEditorialSearchTitle({
      headline: '화천 산천어축제, 얼음낚시 예매 준비',
      placeName: '',
      locale: 'ko',
    }),
  );
  assert.equal(
    buildEditorialSearchTitle({
      headline: '화천 산천어축제, 얼음낚시 예매 준비',
      placeName: '',
      locale: 'ko',
    }),
    '화천 산천어축제, 얼음낚시 예매 준비 · 기행문',
  );
  assert.equal(
    buildEditorialSearchDescription({
      description: '얼어붙은 화천천에서 산천어를 낚기 전',
      placeName: '',
    }),
    '얼어붙은 화천천에서 산천어를 낚기 전',
  );
  assert.equal(
    buildEditorialSearchKeywords({
      placeName: '',
      countryName: '',
      headline: '화천 산천어축제, 얼음낚시 예매 준비',
      locale: 'ko',
    }),
    '화천 산천어축제, 얼음낚시 예매 준비, 기행문, 여행 블로그, GATEO',
  );
});

test('existing Korean catalog place names keep the prefixed editorial title', async () => {
  assert.equal(crawlerPlaceMeta.rome.gallery.ko.placeName, '로마');
  const live = await resolveEditorialCrawlerMetaLive('live-rome-place-name-slug', 'ko', {
    row: {
      slug: 'live-rome-place-name-slug',
      title: '석양 전의 콜로세움',
      dek: '콜로세움과 포로는 한 장의 표로',
      content: '로마의 이틀은 오전의 콜로세움에서 시작해요.',
      images: ['https://www.gateo.kr/og-image.png'],
      published_at: '2026-11-13T01:40:20.400Z',
      place_slug: 'rome',
      locale: 'ko',
    },
  });
  assert.equal(live.placeName, '로마');
  assert.equal(live.title, '로마 기행문 · 석양 전의 콜로세움');
  assert.equal(
    resolveCrawlerMeta('/blog/e/rome-travelogue', 'ko').title,
    '로마 기행문 · 석양 전의 콜로세움',
  );
});

test('live en editorial still falls back to the slug label when catalog name is missing', () => {
  const bundle = buildEditorialCrawlerMetaLiveBundle({
    slug: 'short-20261230-hwacheon-ticketing',
    title: '화천 산천어축제, 얼음낚시 예매 준비',
    dek: '얼어붙은 화천천에서 산천어를 낚기 전',
    content: '겨울의 화천천에는 얼음판이 넓게 깔려요.',
    place_slug: 'hwacheon',
    locale: 'en',
  });
  assert.equal(bundle.en.placeName, 'hwacheon');
  assert.equal(bundle.ko.placeName, '');
});

test('build-time ko editorial without travel-spot name omits slug from title', () => {
  const headline = '화천 산천어축제, 얼음낚시 예매 준비';
  const bundle = buildEditorialCrawlerMetaBundle({
    slug: 'short-20261230-hwacheon-ticketing',
    title: headline,
    dek: '얼어붙은 화천천에서 산천어를 낚기 전, 날짜와 인원부터 정해 보는 겨울 나들이',
    content: '겨울의 화천천에는 얼음판이 넓게 깔려요.',
    images: ['https://www.gateo.kr/og-image.png'],
    published_at: '2026-12-30T01:58:11.806Z',
    place_slug: 'hwacheon',
    locale: 'ko',
  });
  assert.equal(bundle.ko.placeName, '');
  assert.equal(bundle.en.placeName, 'hwacheon');
  const meta = finalizeEditorialCrawlerMeta(bundle.ko, 'ko');
  assert.equal(meta.title, `${headline} · 기행문`);
  assertCleanEditorialSearchTitle(meta.title);
  assert.equal(meta.title.includes('hwacheon'), false);
  assert.equal(String(meta.description).startsWith('hwacheon'), false);
  assert.equal(/^[,\s]/.test(meta.keywords), false);
  assert.equal(meta.keywords.includes(', ,'), false);
});

test('empty place name still keeps a non-empty /place link in crawler body', () => {
  for (const locale of ['ko', 'en']) {
    const html = injectCrawlerMetaIntoHtml(indexHtml, {
      locale,
      title: '화천 산천어축제, 얼음낚시 예매 준비 · 기행문',
      articleTitle: '화천 산천어축제, 얼음낚시 예매 준비',
      description: '얼어붙은 화천천에서 산천어를 낚기 전',
      keywords: '기행문, GATEO',
      canonicalUrl:
        locale === 'en'
          ? 'https://www.gateo.kr/blog/e/short-20261230-hwacheon-ticketing?lang=en'
          : 'https://www.gateo.kr/blog/e/short-20261230-hwacheon-ticketing',
      hreflangAlternates: [],
      ogImage: 'https://www.gateo.kr/og-image.png',
      editorialSlug: 'short-20261230-hwacheon-ticketing',
      placeName: '',
      placeSlug: 'hwacheon',
      articleBody: '겨울의 화천천에는 얼음판이 넓게 깔려요.',
      datePublished: '2026-12-30T01:58:11.806Z',
      dateModified: '2026-12-30T01:58:11.806Z',
      inLanguage: locale,
    });
    const href = locale === 'en' ? '/place/hwacheon?lang=en' : '/place/hwacheon';
    const label = locale === 'en' ? 'View this destination guide' : '이 여행지 가이드 보기';
    const link = html.match(new RegExp(`<a href="${href.replace('?', '\\?')}">([^<]*)</a>`));
    assert.ok(link, `${locale} place link present`);
    assert.equal(Boolean(String(link[1] || '').trim()), true, `${locale} place link text`);
    assert.equal(link[1], label);
  }
});
