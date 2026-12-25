import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { FOOTER_CONTENT, resolveFooterBlock } from '../../src/pages/Home/data/footerData.js';
import {
  LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN,
  LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO,
} from '../../src/utils/logbookEditorialWritingNote.js';

const KO_DISCLOSURE = 'GATEO 편집팀이 공개 정보를 바탕으로 AI 도구를 활용해 정리하고 검수했어요.';
const EN_DISCLOSURE = 'Compiled and reviewed by the GATEO editorial team using AI tools, based on public information.';
const KO_TERMS_APPEND =
  'GATEO 리뷰어 명의의 편집 리뷰(장소 페이지 리뷰, 리뷰 창고)는 GATEO 편집팀이 공개된 자료와 현지 정보를 바탕으로 기획하고, AI 도구를 활용해 작성한 뒤 검수하여 싣는 편집 콘텐츠이며, 특정인이 직접 방문하여 쓴 후기가 아닙니다.';
const EN_TERMS_APPEND =
  'Editorial reviews under the GATEO reviewer names (place page reviews and the review hub) are editorial content planned by the GATEO editorial team based on publicly available materials and local information, drafted with the help of AI tools and reviewed before publication, and are not firsthand reviews written by someone who visited.';
const DB_DISCLOSURE = 'GATEO 편집 리뷰 · AI 보조 작성 · 실제 방문 후기가 아닙니다.';
const BODY_MARK = '정보 확인일: 2026-12-01';
const BODY =
  '공산성 성곽을 따라 걷다 보면 금강이 내려다보여요. 성안 길은 완만하고 전망 포인트가 이어집니다. 정보 확인일: 2026-12-01 · 일정은 현지 사정에 따라 바뀔 수 있어요.';

const { ensureI18n } = await import('../../src/i18n/config.js');
const { ReviewItem } = await import('../../src/components/PlaceCard/tabs/ReviewsTab.jsx');

function editorialReview(overrides = {}) {
  return {
    id: 'rev-editorial-1',
    content: BODY,
    content_blocks: null,
    persona_label: '성곽산책',
    disclosure: DB_DISCLOSURE,
    is_public: true,
    is_editorial: true,
    created_at: '2026-11-01T09:00:00.000Z',
    rating: null,
    user_id: 'editorial',
    user: { id: 'editorial', display_name: 'GATEO', avatar_url: null },
    likes_count: 0,
    views_count: 3,
    images: [],
    ...overrides,
  };
}

function renderReviewHtml({ locale, review, initialExpanded = false }) {
  const i18n = ensureI18n(locale);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(
        I18nextProvider,
        { i18n },
        createElement(ReviewItem, {
          review,
          user: null,
          onEdit() {},
          onDelete() {},
          onImageClick() {},
          onToggleLike() {},
          onRequireLogin() {},
          initialExpanded,
        }),
      ),
    ),
  );
}

function countOccurrences(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function assertDisclosureAtBodyEnd(html, copy, readsLabel, linkLabel, href) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`);
  const rootEl = dom.window.document.body;
  const text = rootEl.textContent || '';
  assert.equal(countOccurrences(text, copy), 1, 'disclosure appears once');
  assert.equal(text.includes(DB_DISCLOSURE), false, 'DB disclosure is not shown for editorial reviews');

  const body = rootEl.querySelector('[data-review-body]');
  assert.ok(body, 'review body is rendered');
  const line = `${copy} ${linkLabel}`;
  const disclosure = [...rootEl.querySelectorAll('p')].find((node) => node.textContent === line);
  assert.ok(disclosure, 'disclosure paragraph is rendered');
  const link = disclosure.querySelector('a');
  assert.equal(link?.textContent, linkLabel);
  assert.equal(link?.getAttribute('href'), href);
  assert.equal(link?.className.includes('underline'), true);
  assert.equal(disclosure.className.includes('text-[11px]'), true);
  assert.equal(disclosure.className.includes('text-gray-500'), true);
  assert.equal(disclosure.className.includes('border'), false);
  assert.equal(disclosure.className.includes('bg-gray-50'), false);

  const likeRow = [...rootEl.querySelectorAll('div')].find(
    (node) => (node.textContent || '').includes(readsLabel) && node.className.includes('border-t'),
  );
  assert.ok(likeRow, 'like/read row is rendered');

  const beforeBody = html.slice(0, html.indexOf('data-review-body'));
  assert.equal(beforeBody.includes(copy), false, 'disclosure is not above the body');
  assert.ok(
    body.compareDocumentPosition(disclosure) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
    'disclosure follows the body',
  );
  assert.ok(
    disclosure.compareDocumentPosition(likeRow) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
    'like/read row follows the disclosure',
  );
  assert.ok(text.indexOf(BODY_MARK) < text.indexOf(copy), 'disclosure follows the last body line');
  assert.ok(text.indexOf(copy) < text.indexOf(readsLabel), 'disclosure sits above the reads line');
}

test('editorial review disclosure renders once after the body in Korean, collapsed and expanded', () => {
  const collapsed = renderReviewHtml({
    locale: 'ko',
    review: editorialReview(),
    initialExpanded: false,
  });
  assertDisclosureAtBodyEnd(collapsed, KO_DISCLOSURE, '읽음', '제작 과정 보기 ›', '/blog/how-reviews-are-made');

  const expanded = renderReviewHtml({
    locale: 'ko',
    review: editorialReview(),
    initialExpanded: true,
  });
  assertDisclosureAtBodyEnd(expanded, KO_DISCLOSURE, '읽음', '제작 과정 보기 ›', '/blog/how-reviews-are-made');
});

test('editorial review disclosure uses the English copy once after the body', () => {
  const html = renderReviewHtml({
    locale: 'en',
    review: editorialReview(),
    initialExpanded: true,
  });
  assertDisclosureAtBodyEnd(
    html,
    EN_DISCLOSURE,
    'views',
    'See how reviews are made ›',
    '/blog/how-reviews-are-made?lang=en',
  );
  assert.equal(html.includes(KO_DISCLOSURE), false);
});

test('non-editorial review keeps the previous disclosure behavior', () => {
  const html = renderReviewHtml({
    locale: 'ko',
    review: editorialReview({
      is_editorial: false,
      persona_label: null,
      user: { id: 'traveler', display_name: '여행자', avatar_url: null },
      rating: 5,
    }),
    initialExpanded: true,
  });
  assert.equal(html.includes(KO_DISCLOSURE), false);
  assert.equal(html.includes(DB_DISCLOSURE), false);
});

test('terms article 3 clause 6 keeps the travelogue sentence and appends the review sentence', () => {
  assert.match(FOOTER_CONTENT.terms.content, /최종 업데이트: 2026-12-25/);
  assert.match(FOOTER_CONTENT.terms.contentEn, /Last updated: 2026-12-25/);

  const ko = resolveFooterBlock('terms', 'ko').content;
  const en = resolveFooterBlock('terms', 'en').content;
  const koClause = `6. ${LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO} ${KO_TERMS_APPEND}`;
  const enClause = `6. ${LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN} ${EN_TERMS_APPEND}`;
  assert.equal(ko.includes(koClause), true);
  assert.equal(en.includes(enClause), true);
  assert.equal(ko.includes(`${LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO}${KO_TERMS_APPEND}`), false);
});
