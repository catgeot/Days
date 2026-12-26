import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { afterEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { LocaleProvider } from '../../src/i18n/LocaleProvider.jsx';
import {
  CONFIRMED_CLOSING_KO,
  CONFIRMED_REVIEW_END_KO,
  CONFIRMED_STEP4_EN,
  CONFIRMED_STEP4_KO,
  CONFIRMED_STEP5_KO,
  FORBIDDEN_PUBLIC_EN,
  FORBIDDEN_PUBLIC_KO,
  HOW_REVIEWS_ARE_MADE_PATH,
  REVIEW_END_MAKING_LINK_KO,
  flattenHowReviewsAreMadeCopy,
  howReviewsAreMadeCopy,
  howReviewsAreMadeHref,
} from '../../src/pages/DailyReport/howReviewsAreMadeCopy.js';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(rootDir, rel), 'utf8');

function joinedProcessLine(step) {
  return `${step.name} — ${step.text}`;
}

test('T-79 confirmed Korean copy matches the four locked sentences', () => {
  const copy = howReviewsAreMadeCopy('ko');
  assert.equal(copy.closing, CONFIRMED_CLOSING_KO);
  assert.equal(joinedProcessLine(copy.process[3]), CONFIRMED_STEP4_KO);
  assert.equal(joinedProcessLine(howReviewsAreMadeCopy('en').process[3]), CONFIRMED_STEP4_EN);
  assert.equal(joinedProcessLine(copy.process[4]), CONFIRMED_STEP5_KO);
  assert.equal(
    `${ko.place.reviews.editorialDisclosure} ${ko.place.reviews.howReviewsAreMadeLink}`,
    CONFIRMED_REVIEW_END_KO,
  );
  assert.equal(ko.place.reviews.howReviewsAreMadeLink, REVIEW_END_MAKING_LINK_KO);
});

const PUBLIC_CITATION_MARKERS = [
  '대표님',
  '12/18',
  '12/24',
  '14:59',
  '15:52',
  '18:58',
  '17:42',
  '19:03',
  '19:25',
  '2026-12-18',
  '2026-12-24',
];

function publicHowReviewsCopyText() {
  return [
    flattenHowReviewsAreMadeCopy(howReviewsAreMadeCopy('ko')),
    flattenHowReviewsAreMadeCopy(howReviewsAreMadeCopy('en')),
    ko.place.reviews.editorialDisclosure,
    ko.place.reviews.howReviewsAreMadeLink,
    ko.logbook.officialReviewHub.howReviewsAreMadeLink,
    en.place.reviews.editorialDisclosure,
    en.place.reviews.howReviewsAreMadeLink,
    en.logbook.officialReviewHub.howReviewsAreMadeLink,
  ].join('\n');
}

test('T-79 public copy has zero 대표님 and date-time citations', () => {
  const text = publicHowReviewsCopyText();
  for (const marker of PUBLIC_CITATION_MARKERS) {
    assert.equal(text.includes(marker), false, marker);
  }
  const koCopy = howReviewsAreMadeCopy('ko');
  for (const item of [...koCopy.caseDong, ...koCopy.caseGong]) {
    if (!item.feedback) continue;
    assert.match(item.feedback, /^편집팀 피드백 — /);
  }
  const enCopy = howReviewsAreMadeCopy('en');
  for (const item of [...enCopy.caseDong, ...enCopy.caseGong]) {
    if (!item.feedback) continue;
    assert.match(item.feedback, /^Editorial team feedback — /);
  }
});

function assertNoPublicVersionOrLiveWording(text) {
  assert.equal(/\bv\d+\b/.test(text), false);
  assert.equal(text.includes('라이브'), false);
  assert.equal(/\ble live\b/i.test(text), false);
  assert.equal(/\bcurrent live\b/i.test(text), false);
}

test('T-79 public copy has zero version numbers and live wording', () => {
  assertNoPublicVersionOrLiveWording(publicHowReviewsCopyText());
});

test('T-79 public copy has zero forbidden titles', () => {
  const koText = [
    flattenHowReviewsAreMadeCopy(howReviewsAreMadeCopy('ko')),
    ko.place.reviews.editorialDisclosure,
    ko.place.reviews.howReviewsAreMadeLink,
    ko.logbook.officialReviewHub.howReviewsAreMadeLink,
  ].join('\n');
  const enText = [
    flattenHowReviewsAreMadeCopy(howReviewsAreMadeCopy('en')),
    en.place.reviews.editorialDisclosure,
    en.place.reviews.howReviewsAreMadeLink,
    en.logbook.officialReviewHub.howReviewsAreMadeLink,
  ].join('\n');

  for (const word of FORBIDDEN_PUBLIC_KO) {
    assert.equal(koText.includes(word), false, word);
  }
  assert.equal(koText.includes('외부 감사'), false);
  for (const word of FORBIDDEN_PUBLIC_EN) {
    assert.equal(enText.toLowerCase().includes(word.toLowerCase()), false, word);
  }
});

test('T-79 route, reserved path, and entry links stay wired', () => {
  const app = read('src/App.jsx');
  const reviews = read('src/components/PlaceCard/tabs/ReviewsTab.jsx');
  const hub = read('src/pages/DailyReport/components/LogbookOfficialReviewHubCard.jsx');
  const back = read('src/shared/navigation/logbookDetailBack.js');

  assert.match(app, /path="how-reviews-are-made"/);
  assert.match(app, /HowReviewsAreMade/);
  assert.ok(app.indexOf('path="how-reviews-are-made"') < app.indexOf('path=":id"'));
  assert.match(back, /how-reviews-are-made/);
  assert.match(reviews, /place-review-how-reviews-are-made-link/);
  assert.match(reviews, /review\.is_editorial === true/);
  assert.match(reviews, /place\.reviews\.howReviewsAreMadeLink/);
  assert.match(hub, /logbook-official-review-hub-how-reviews-are-made-link/);
  assert.match(hub, /inline-flex w-fit self-start/);
  assert.match(hub, /stopPropagation/);
  assert.equal(howReviewsAreMadeHref('', 'ko'), HOW_REVIEWS_ARE_MADE_PATH);
  assert.equal(howReviewsAreMadeHref('?lang=en', 'en'), `${HOW_REVIEWS_ARE_MADE_PATH}?lang=en`);
  assert.equal(HOW_REVIEWS_ARE_MADE_PATH, '/blog/how-reviews-are-made');
});

test('T-79 registers the new page in sitemap-core but not i18nHubPaths', () => {
  const sitemap = read('scripts/generate-sitemap.cjs');
  const seoUrls = read('src/i18n/seoUrls.js');
  const sitemapCore = read('public/sitemap-core.xml');
  const i18nHubBlock = sitemap.match(/const i18nHubPaths = \[([\s\S]*?)\];/);
  assert.ok(i18nHubBlock, 'generate-sitemap.cjs keeps i18nHubPaths');
  assert.equal(sitemap.includes('/blog/how-reviews-are-made'), true);
  assert.equal(i18nHubBlock[1].includes('how-reviews-are-made'), false);
  assert.equal(seoUrls.includes('how-reviews-are-made'), false);
  assert.equal(
    sitemapCore.includes('<loc>https://www.gateo.kr/blog/how-reviews-are-made</loc>'),
    true,
  );
  assert.equal(
    sitemapCore.includes('hreflang="en" href="https://www.gateo.kr/blog/how-reviews-are-made'),
    false,
  );
});

const pageDom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://www.gateo.kr/blog/how-reviews-are-made',
});

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
  });
}

setGlobal('window', pageDom.window);
setGlobal('document', pageDom.window.document);
setGlobal('navigator', pageDom.window.navigator);
setGlobal('HTMLElement', pageDom.window.HTMLElement);
setGlobal('Element', pageDom.window.Element);
setGlobal('Node', pageDom.window.Node);
setGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const { default: HowReviewsAreMade } = await import(
  '../../src/pages/DailyReport/HowReviewsAreMade.jsx'
);
const { i18n } = await import('../../src/i18n/config.js');

let pageRoot;
let pageContainer;

async function renderPage(locale) {
  await i18n.changeLanguage(locale);
  const entry =
    locale === 'en'
      ? '/blog/how-reviews-are-made?lang=en'
      : '/blog/how-reviews-are-made?lang=ko';
  const nextDom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: `https://www.gateo.kr${entry}`,
  });
  setGlobal('window', nextDom.window);
  setGlobal('document', nextDom.window.document);
  setGlobal('navigator', nextDom.window.navigator);
  setGlobal('HTMLElement', nextDom.window.HTMLElement);
  setGlobal('Element', nextDom.window.Element);
  setGlobal('Node', nextDom.window.Node);
  pageContainer = document.createElement('div');
  document.body.appendChild(pageContainer);
  pageRoot = createRoot(pageContainer);
  await act(async () => {
    pageRoot.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: [entry] },
        React.createElement(
          HelmetProvider,
          null,
          React.createElement(
            LocaleProvider,
            null,
            React.createElement(HowReviewsAreMade),
          ),
        ),
      ),
    );
  });
}

afterEach(async () => {
  if (pageRoot) {
    await act(async () => {
      pageRoot.unmount();
    });
    pageRoot = null;
  }
  pageContainer?.remove();
  pageContainer = null;
});

test('T-79 page renders Korean sections and confirmed closing', async () => {
  await renderPage('ko');
  const page = document.querySelector('[data-testid="how-reviews-are-made-page"]');
  assert.ok(page);
  assert.match(page.textContent, /GATEO 리뷰는 이렇게 만들어집니다/);
  assert.match(page.textContent, /일곱 가지 시선/);
  assert.match(page.textContent, /한 편이 실리기까지/);
  assert.match(page.textContent, /시행착오에서 생긴 원칙/);
  assert.match(page.textContent, /구리 동구릉/);
  assert.match(page.textContent, /공주 공산성/);
  assert.equal(howReviewsAreMadeCopy('ko').caseGong[2].step, '3 게시본');
  assert.equal(
    howReviewsAreMadeCopy('ko').caseDong[4].step,
    '5 유래를 바로잡고 숲의 감각 보강 (지금 실린 글)',
  );
  assert.equal(page.textContent.includes('3 게시본 (지금 실린 글)'), false);
  assert.equal(page.textContent.includes('3 게시본'), true);
  assert.equal(
    page.textContent.includes('5 유래를 바로잡고 숲의 감각 보강 (지금 실린 글)'),
    true,
  );
  assert.equal(
    document.querySelector('[data-testid="how-reviews-are-made-closing"]').textContent,
    CONFIRMED_CLOSING_KO,
  );
  assert.equal(document.title, 'GATEO 리뷰는 이렇게 만들어집니다 | GATEO');
  assert.equal(
    document.querySelector('meta[name="description"]')?.getAttribute('content'),
    'GATEO 리뷰가 자료를 모으고, 새로 쓰고, 사실을 확인하고, 다시 쓰는 과정을 거쳐 실리는 방법을 소개해요.',
  );
  assert.equal(
    document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    'https://www.gateo.kr/blog/how-reviews-are-made',
  );
  assert.equal(page.textContent.includes(CONFIRMED_STEP4_KO), true);
  assert.equal(
    page.textContent.includes(
      '외부 검토 — 다시 쓴 리뷰는 GATEO 밖의 검토자가 지명 유래, 장소 위치, 역사와 수치, 동선이 헷갈리는 곳을 한 번 더 살펴봐요.',
    ),
    false,
  );
  assert.equal(page.textContent.includes(CONFIRMED_STEP5_KO), true);
  for (const word of FORBIDDEN_PUBLIC_KO) {
    assert.equal(page.textContent.includes(word), false, word);
  }
  for (const marker of PUBLIC_CITATION_MARKERS) {
    assert.equal(page.textContent.includes(marker), false, marker);
  }
  assertNoPublicVersionOrLiveWording(page.textContent);
  assert.match(page.textContent, /편집팀 피드백 — /);
});

test('T-79 page renders English title and closing without forbidden words', async () => {
  await renderPage('en');
  const page = document.querySelector('[data-testid="how-reviews-are-made-page"]');
  assert.ok(page);
  assert.match(page.textContent, /How GATEO reviews are made/);
  assert.match(page.textContent, /Seven perspectives/);
  assert.equal(page.textContent.includes(CONFIRMED_STEP4_EN), true);
  assert.equal(
    page.textContent.includes(
      'Outside review — A rewritten review is looked over once more by a checker outside GATEO, for place-name origins, locations, history and figures, and routes that are easy to mix up.',
    ),
    false,
  );
  assert.equal(howReviewsAreMadeCopy('en').caseGong[2].step, '3 Published text');
  assert.equal(
    howReviewsAreMadeCopy('en').caseDong[4].step,
    '5 Correcting the origin and the sense of the forest (published version)',
  );
  assert.equal(page.textContent.includes('3 Published text (published version)'), false);
  assert.equal(page.textContent.includes('3 Published text'), true);
  assert.equal(
    page.textContent.includes(
      '5 Correcting the origin and the sense of the forest (published version)',
    ),
    true,
  );
  assert.equal(document.title, 'How GATEO reviews are made | GATEO');
  assert.equal(
    document.querySelector('meta[name="description"]')?.getAttribute('content'),
    'How a GATEO review is gathered, written, fact-checked, and rewritten before it is published.',
  );
  assert.equal(
    document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    'https://www.gateo.kr/blog/how-reviews-are-made?lang=en',
  );
  const closing = document.querySelector('[data-testid="how-reviews-are-made-closing"]').textContent;
  assert.match(closing, /editorial team/);
  assert.match(closing, /not firsthand accounts/);
  for (const word of FORBIDDEN_PUBLIC_EN) {
    assert.equal(page.textContent.toLowerCase().includes(word.toLowerCase()), false, word);
  }
  for (const marker of PUBLIC_CITATION_MARKERS) {
    assert.equal(page.textContent.includes(marker), false, marker);
  }
  assertNoPublicVersionOrLiveWording(page.textContent);
  assert.match(page.textContent, /Editorial team feedback — /);
});
