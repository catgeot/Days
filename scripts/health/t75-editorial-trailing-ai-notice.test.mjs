import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { injectCrawlerMetaIntoHtml } from '../../src/edge/injectCrawlerMeta.js';
import { resolveEditorialCrawlerMetaLive } from '../../src/edge/resolveEditorialCrawlerMetaLive.js';
import { ensureI18n } from '../../src/i18n/config.js';
import EditorialWritingNote from '../../src/pages/DailyReport/components/EditorialWritingNote.jsx';
import LogbookBody from '../../src/pages/DailyReport/components/LogbookBody.jsx';
import { editorialBodyParagraphs, editorialBodyPlainText } from '../../src/shared/seo/editorialArticleBody.js';
import {
  isEditorialTrailingAiNoticeLine,
  stripEditorialTrailingAiNotice,
} from '../../src/utils/stripEditorialTrailingAiNotice.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const editorialPublished = JSON.parse(read('src/data/logbookEditorialPublished.json'));
const indexHtml = read('index.html');

const BODY_KEEP =
  '로마의 이틀은 오전의 콜로세움에서 시작해, 이튿날 바티칸 박물관으로 이어져요.\n\nGATEO 로마 페이지에서 MOONi에게 여행 날짜를 알려 주세요.\n\n현지 정보 확인일: 2026-11-13';

const NOTICE_VARIANTS = [
  '이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 글이다.',
  '이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 글이에요.',
  '이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 입니다.',
  '이 글은 **GATEO 에디터 · AI 보조 · 실제 방문기 아님** 글이에요.',
  '*이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 글이다.*',
  '> 이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 글이에요.',
  'This piece is written by GATEO Editor · AI-assisted · not a personal trip report.',
  '**This piece is written by GATEO Editor · AI-assisted · not a personal trip report.**',
];

function renderEditorialEnd(content, locale = 'ko') {
  const i18n = ensureI18n(locale);
  const stripped = stripEditorialTrailingAiNotice(content);
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        I18nextProvider,
        { i18n },
        React.createElement(
          React.Fragment,
          null,
          React.createElement(LogbookBody, {
            content: stripped,
            readerTypography: true,
            showImageOverlay: false,
          }),
          React.createElement(EditorialWritingNote, {
            report: { locale, is_editorial: true },
          }),
        ),
      ),
    ),
  );
}

test('strip helper removes live Korean endings, markdown wrappers, HR, and English notices', () => {
  for (const notice of NOTICE_VARIANTS) {
    assert.equal(isEditorialTrailingAiNoticeLine(notice), true, notice);
    const withBlank = `${BODY_KEEP}\n\n${notice}\n`;
    assert.equal(stripEditorialTrailingAiNotice(withBlank), BODY_KEEP);

    const withRule = `${BODY_KEEP}\n\n---\n\n${notice}`;
    assert.equal(stripEditorialTrailingAiNotice(withRule), BODY_KEEP);

    const withStars = `${BODY_KEEP}\n\n***\n${notice}`;
    assert.equal(stripEditorialTrailingAiNotice(withStars), BODY_KEEP);
  }
});

test('strip helper keeps mid-body GATEO and editor sentences and unrelated endings', () => {
  const mid =
    'GATEO 에디터가 현지 공식 안내를 모아 동선을 적었어요.\n\n마지막 문단은 트레비 분수에서 하루를 접어요.';
  assert.equal(stripEditorialTrailingAiNotice(mid), mid);
  assert.equal(
    stripEditorialTrailingAiNotice(`${BODY_KEEP}\n\nGATEO는 여행사가 아니며 예약은 각 서비스에서 이뤄져요.`),
    `${BODY_KEEP}\n\nGATEO는 여행사가 아니며 예약은 각 서비스에서 이뤄져요.`,
  );
  assert.equal(isEditorialTrailingAiNoticeLine('GATEO 로마 페이지를 함께 열어 두세요.'), false);
});

test('published snapshot bodies lose only the trailing AI notice', () => {
  assert.ok(editorialPublished.length >= 16);
  for (const row of editorialPublished) {
    const original = String(row.content || '');
    const last = original.replace(/\r\n/g, '\n').trim().split('\n').filter((line) => line.trim()).at(-1);
    assert.equal(isEditorialTrailingAiNoticeLine(last), true, row.slug);
    const stripped = stripEditorialTrailingAiNotice(original);
    assert.equal(stripped.includes('실제 방문기 아님'), false, row.slug);
    assert.match(stripped, /사진 출처|현지 정보 확인일/);
    assert.ok(stripped.length > 200, row.slug);
    assert.equal(editorialBodyPlainText(original).includes('실제 방문기 아님'), false, row.slug);
  }
});

test('client and SSR render paths show the writing note once without the legacy trailing notice', async () => {
  const viewer = read('src/pages/DailyReport/PublicViewer.jsx');
  const ssr = read('src/shared/seo/editorialArticleBody.js');
  assert.match(viewer, /stripEditorialTrailingAiNotice/);
  assert.match(viewer, /content=\{editorialBodyContent\}/);
  assert.match(ssr, /stripEditorialTrailingAiNotice/);

  const content = `${BODY_KEEP}\n\n---\n\n이 글은 **GATEO 에디터 · AI 보조 · 실제 방문기 아님** 글이에요.`;
  const html = renderEditorialEnd(content, 'ko');
  assert.equal((html.match(/data-editorial-writing-note/g) || []).length, 1);
  assert.match(html, /작성 안내/);
  assert.match(html, /GATEO 에디터 · AI 보조 · 실제 방문기 아님/);
  assert.equal(html.includes('이 글은 GATEO 에디터'), false);
  assert.equal(html.includes('실제 방문기 아님 글이에요'), false);
  assert.match(html, /GATEO 로마 페이지에서 MOONi에게/);
  assert.match(html, /현지 정보 확인일: 2026-11-13/);

  const english = `${BODY_KEEP}\n\nThis piece is written by GATEO Editor · AI-assisted · not a personal trip report.`;
  const englishHtml = renderEditorialEnd(english, 'en');
  assert.equal((englishHtml.match(/data-editorial-writing-note/g) || []).length, 1);
  assert.match(englishHtml, /Writing note/);
  assert.equal(englishHtml.includes('This piece is written by GATEO Editor'), false);
  assert.match(englishHtml, /GATEO 로마 페이지에서 MOONi에게/);

  const live = await resolveEditorialCrawlerMetaLive('live-trailing-notice-slug', 'ko', {
    row: {
      slug: 'live-trailing-notice-slug',
      title: '석양 전의 콜로세움',
      dek: '콜로세움과 포로',
      content,
      images: ['https://www.gateo.kr/og-image.png'],
      published_at: '2026-11-13T01:40:20.400Z',
      place_slug: 'rome',
      locale: 'ko',
    },
  });
  const crawlerHtml = injectCrawlerMetaIntoHtml(indexHtml, live);
  assert.match(crawlerHtml, /id="crawler-editorial-body"/);
  assert.equal(crawlerHtml.includes('실제 방문기 아님 글이에요'), false);
  assert.equal(crawlerHtml.includes('이 글은 GATEO 에디터'), false);
  assert.match(crawlerHtml, /현지 정보 확인일: 2026-11-13/);
  assert.equal(
    editorialBodyParagraphs(content).at(-1),
    '현지 정보 확인일: 2026-11-13',
  );

  const unstrippedPlain = `${BODY_KEEP}\n\n이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 글이다.`;
  const injected = injectCrawlerMetaIntoHtml(indexHtml, {
    ...live,
    articleBody: unstrippedPlain,
  });
  assert.equal(injected.includes('이 글은 GATEO 에디터'), false);
  assert.match(injected, /현지 정보 확인일: 2026-11-13/);
});
