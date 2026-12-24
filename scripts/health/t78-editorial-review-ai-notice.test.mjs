import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { ensureI18n } from '../../src/i18n/config.js';
import { FOOTER_CONTENT } from '../../src/pages/Home/data/footerData.js';
import {
  LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN,
  LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO,
} from '../../src/utils/logbookEditorialWritingNote.js';
import {
  EDITORIAL_REVIEW_AI_CHIP_EN,
  EDITORIAL_REVIEW_AI_CHIP_KO,
  EDITORIAL_REVIEW_AI_NOTICE_EN,
  EDITORIAL_REVIEW_AI_NOTICE_KO,
  EDITORIAL_REVIEW_TERMS_CLAUSE_EN,
  EDITORIAL_REVIEW_TERMS_CLAUSE_KO,
  EDITORIAL_REVIEW_TERMS_UPDATED,
  PLACE_REVIEW_SECTION_TITLE_EN,
  PLACE_REVIEW_SECTION_TITLE_KO,
} from '../../src/shared/reviews/editorialReviewDisclosure.js';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };
import { ReviewItem } from '../../src/components/PlaceCard/tabs/ReviewsTab.jsx';
import { PlaceVisitStoryCardScroller } from '../../src/components/PlaceCard/common/PlaceVisitStoryCards.jsx';
import LogbookEditorialReviewDetailHero from '../../src/logbookOfficialReviews/LogbookEditorialReviewDetailHero.jsx';
import LogbookOfficialReviewCardGrid from '../../src/pages/DailyReport/components/LogbookOfficialReviewCardGrid.jsx';
import { LogbookOfficialReviewHubListItem } from '../../src/pages/DailyReport/components/LogbookOfficialReviewHubCard.jsx';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const LONG_DISCLOSURE =
  'GATEO 편집 리뷰 · AI 보조 작성 · 공개 정보 기반 · 실제 방문 후기가 아닙니다.';
const LONG_BODY =
  '프라하 골목을 천천히 걸으며 성과 강이 한눈에 들어오는 언덕을 찾았어요. 저녁에는 강변 조명이 켜지고 다리가 물 위에 길게 비칩니다. 이 문장은 접힌 카드가 더보기를 쓰도록 충분히 길게 이어 둡니다.';

const noop = () => {};

function wrap(locale, node) {
  const i18n = ensureI18n(locale);
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(I18nextProvider, { i18n }, node),
    ),
  );
}

function editorialReview(overrides = {}) {
  return {
    id: 'ed-1',
    is_editorial: true,
    is_public: true,
    persona_label: '느린산책',
    content: LONG_BODY,
    content_blocks: null,
    created_at: '2026-11-01T00:00:00.000Z',
    disclosure: LONG_DISCLOSURE,
    images: [],
    likes_count: 0,
    views_count: 0,
    user: { display_name: 'GATEO' },
    ...overrides,
  };
}

function travelerReview(overrides = {}) {
  return {
    id: 'user-1',
    is_editorial: false,
    is_public: true,
    content: '직접 다녀온 뒤 남긴 후기입니다.',
    created_at: '2026-03-19T00:00:00.000Z',
    rating: 5,
    images: [],
    likes_count: 0,
    views_count: 1,
    user: { display_name: '여행자' },
    ...overrides,
  };
}

function renderReviewItem(locale, review, extra = {}) {
  return wrap(
    locale,
    React.createElement(ReviewItem, {
      review,
      user: null,
      onEdit: noop,
      onDelete: noop,
      onImageClick: noop,
      onToggleLike: noop,
      ...extra,
    }),
  );
}

test('T-78 terms Article 3.6 keeps the travelogue sentence and appends the review clause', () => {
  assert.equal(EDITORIAL_REVIEW_TERMS_UPDATED, '2026-12-25');
  assert.match(FOOTER_CONTENT.terms.content, /^최종 업데이트: 2026-12-25/m);
  assert.match(FOOTER_CONTENT.terms.contentEn, /^Last updated: 2026-12-25/m);
  const koLine = `6. ${LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO} ${EDITORIAL_REVIEW_TERMS_CLAUSE_KO}`;
  const enLine = `6. ${LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN} ${EDITORIAL_REVIEW_TERMS_CLAUSE_EN}`;
  assert.equal(FOOTER_CONTENT.terms.content.includes(koLine), true);
  assert.equal(FOOTER_CONTENT.terms.contentEn.includes(enLine), true);
  assert.equal(
    FOOTER_CONTENT.terms.content.includes(
      '6. GATEO 기행문(/blog)은 운영자가 공개된 자료와 현지 정보를 바탕으로 생성형 인공지능의 도움을 받아 작성한 편집 콘텐츠이며, 작성자가 직접 방문한 기록(실제 방문기)이 아닙니다. 각 기행문 본문 끝의 «작성 안내»에서 이를 알려 드립니다.',
    ),
    true,
  );
});

test('T-78 collapsed and expanded editorial review cards show the short notice, not the long disclosure', () => {
  const collapsedKo = renderReviewItem('ko', editorialReview());
  const expandedKo = renderReviewItem('ko', editorialReview(), { initialExpanded: true });
  const collapsedEn = renderReviewItem('en', editorialReview());
  const travelerKo = renderReviewItem('ko', travelerReview());
  const travelerEn = renderReviewItem('en', travelerReview());

  for (const html of [collapsedKo, expandedKo]) {
    assert.match(html, /data-editorial-review-ai-notice/);
    assert.equal(html.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), true);
    assert.equal(html.includes(LONG_DISCLOSURE), false);
  }
  assert.equal(collapsedEn.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), true);
  assert.doesNotMatch(travelerKo, /data-editorial-review-ai-notice/);
  assert.equal(travelerKo.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), false);
  assert.equal(travelerEn.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), false);
});

test('T-78 visit-story preview cards keep the GATEO reviewer badge and add the AI chip', () => {
  const stories = [
    {
      id: 'ed-1',
      kind: 'review',
      editorial: true,
      title: '프라하 골목',
      source: editorialReview(),
    },
    {
      id: 'user-1',
      kind: 'review',
      editorial: false,
      title: '여행자 후기',
      source: travelerReview(),
    },
  ];
  const htmlKo = wrap(
    'ko',
    React.createElement(PlaceVisitStoryCardScroller, {
      stories,
      location: { slug: 'prague', name: '프라하' },
    }),
  );
  const htmlEn = wrap(
    'en',
    React.createElement(PlaceVisitStoryCardScroller, {
      stories,
      location: { slug: 'prague', name: 'Prague' },
    }),
  );
  assert.match(htmlKo, /GATEO 리뷰어/);
  assert.equal(htmlKo.includes(EDITORIAL_REVIEW_AI_CHIP_KO), true);
  assert.equal(htmlKo.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), true);
  assert.match(htmlEn, /GATEO reviewer/);
  assert.equal(htmlEn.includes(EDITORIAL_REVIEW_AI_CHIP_EN), true);
  assert.equal(htmlEn.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), true);
  const travelerOnly = wrap(
    'ko',
    React.createElement(PlaceVisitStoryCardScroller, {
      stories: [stories[1]],
      location: { slug: 'prague', name: '프라하' },
    }),
  );
  assert.doesNotMatch(travelerOnly, /data-editorial-review-ai-chip/);
  assert.doesNotMatch(travelerOnly, /data-editorial-review-ai-notice/);
});

test('T-78 review hub cards and detail hero show Korean and English notices', () => {
  const review = editorialReview({
    place_slug: 'prague',
    place_name: '프라하',
    place_name_en: 'Prague',
  });
  const gridKo = wrap(
    'ko',
    React.createElement(LogbookOfficialReviewCardGrid, {
      reviews: [review],
      hubLinkState: {},
    }),
  );
  const gridEn = wrap(
    'en',
    React.createElement(LogbookOfficialReviewCardGrid, {
      reviews: [review],
      hubLinkState: {},
    }),
  );
  const heroKo = wrap(
    'ko',
    React.createElement(LogbookEditorialReviewDetailHero, { review }),
  );
  const heroEn = wrap(
    'en',
    React.createElement(LogbookEditorialReviewDetailHero, { review }),
  );
  assert.equal(gridKo.includes(EDITORIAL_REVIEW_AI_CHIP_KO), true);
  assert.equal(gridKo.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), true);
  assert.equal(gridEn.includes(EDITORIAL_REVIEW_AI_CHIP_EN), true);
  assert.equal(gridEn.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), true);
  assert.equal(heroKo.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), true);
  assert.equal(heroEn.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), true);
  assert.equal(heroKo.includes(LONG_DISCLOSURE), false);

  const listKo = wrap(
    'ko',
    React.createElement(
      'ul',
      null,
      React.createElement(LogbookOfficialReviewHubListItem, {
        review,
        hubLinkState: {},
      }),
    ),
  );
  const listEn = wrap(
    'en',
    React.createElement(
      'ul',
      null,
      React.createElement(LogbookOfficialReviewHubListItem, {
        review,
        hubLinkState: {},
      }),
    ),
  );
  assert.match(listKo, /logbook-official-review-hub-persona-badge/);
  assert.equal(listKo.includes(EDITORIAL_REVIEW_AI_CHIP_KO), true);
  assert.equal(listKo.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), true);
  assert.equal(listEn.includes(EDITORIAL_REVIEW_AI_CHIP_EN), true);
  assert.equal(listEn.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), true);
  assert.equal(listKo.includes(LONG_DISCLOSURE), false);
});

test('T-78 ReviewsTab no longer renders the disclosure field', () => {
  const reviews = readFileSync(join(root, 'src/components/PlaceCard/tabs/ReviewsTab.jsx'), 'utf8');
  assert.doesNotMatch(reviews, /review\.disclosure/);
  assert.match(reviews, /EditorialReviewAiNotice/);
});

test('T-78 place-card review section title uses the shared constants', () => {
  assert.equal(ko.place.facts.storiesTitle, PLACE_REVIEW_SECTION_TITLE_KO);
  assert.equal(en.place.facts.storiesTitle, PLACE_REVIEW_SECTION_TITLE_EN);
  const facts = readFileSync(join(root, 'src/components/PlaceCard/common/PlaceVerifiedFacts.jsx'), 'utf8');
  assert.match(facts, /placeReviewSectionTitleCopy/);
  assert.equal(facts.includes('다녀온 이야기'), false);
  assert.equal(facts.includes('Trip notes'), false);
});

test('T-78 screens read notice copy from the shared constants file', () => {
  const noticeUi = readFileSync(
    join(root, 'src/components/PlaceCard/common/EditorialReviewAiNotice.jsx'),
    'utf8',
  );
  const footer = readFileSync(join(root, 'src/pages/Home/data/footerData.js'), 'utf8');
  assert.match(noticeUi, /editorialReviewDisclosure/);
  assert.equal(noticeUi.includes(EDITORIAL_REVIEW_AI_NOTICE_KO), false);
  assert.equal(noticeUi.includes(EDITORIAL_REVIEW_AI_NOTICE_EN), false);
  assert.match(footer, /EDITORIAL_REVIEW_TERMS_CLAUSE_KO/);
  assert.match(footer, /EDITORIAL_REVIEW_TERMS_CLAUSE_EN/);
  assert.equal(FOOTER_CONTENT.terms.content.includes(`«${EDITORIAL_REVIEW_AI_NOTICE_KO}»`), true);
  assert.equal(FOOTER_CONTENT.terms.contentEn.includes(`"${EDITORIAL_REVIEW_AI_NOTICE_EN}"`), true);
});

