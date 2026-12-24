import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  editorialWritingNoteCopy,
  LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN,
  LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO,
  LOGBOOK_EDITORIAL_WRITING_NOTE_EN,
  LOGBOOK_EDITORIAL_WRITING_NOTE_KO,
} from '../../src/utils/logbookEditorialWritingNote.js';
import { FOOTER_CONTENT } from '../../src/pages/Home/data/footerData.js';
import { buildEditorialLogbookJsonLd } from '../../src/pages/DailyReport/lib/logbookEditorialJsonLd.js';
import { LOGBOOK_EDITORIAL_DISCLOSURE_KO } from '../../src/utils/logbookEditorial.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('T-75 writing note copy matches the Solon Korean and English originals', () => {
  assert.deepEqual(LOGBOOK_EDITORIAL_WRITING_NOTE_KO, {
    title: '작성 안내',
    notice: 'GATEO 에디터 · AI 보조 · 실제 방문기 아님',
    body: '이 글은 공개된 자료와 현지 정보를 바탕으로 GATEO 에디터가 AI의 도움을 받아 썼어요. 방문 전 현지 정보는 공식 안내로 한 번 더 확인해 주세요.',
  });
  assert.deepEqual(LOGBOOK_EDITORIAL_WRITING_NOTE_EN, {
    title: 'Writing note',
    notice: 'GATEO Editor · AI-assisted · not a personal trip report',
    body: 'Written by GATEO Editor with generative AI assistance based on publicly available materials and local information. Please verify local details with official sources before visiting.',
  });
  assert.equal(editorialWritingNoteCopy({ locale: 'ko' }).title, '작성 안내');
  assert.equal(editorialWritingNoteCopy({ locale: 'en' }).title, 'Writing note');
});

test('T-75 live terms add the travelogue AI clause next to Article 3', () => {
  assert.equal(
    LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO,
    'GATEO 기행문(/blog)은 운영자가 공개된 자료와 현지 정보를 바탕으로 생성형 인공지능의 도움을 받아 작성한 편집 콘텐츠이며, 작성자가 직접 방문한 기록(실제 방문기)이 아닙니다. 각 기행문 본문 끝의 «작성 안내»에서 이를 알려 드립니다.',
  );
  assert.equal(
    LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN,
    'GATEO travelogues (/blog) are editorial content written by the operator with the assistance of generative AI, based on publicly available materials and local information, and are not records of a personal visit.',
  );
  assert.match(FOOTER_CONTENT.terms.content, /최종 업데이트: 2026-12-25/);
  assert.match(FOOTER_CONTENT.terms.contentEn, /Last updated: 2026-12-25/);
  assert.match(FOOTER_CONTENT.terms.content, /3\. AI\(MOONi 등\)/);
  assert.equal(FOOTER_CONTENT.terms.content.includes(`6. ${LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO}`), true);
  assert.equal(FOOTER_CONTENT.terms.contentEn.includes(`6. ${LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN}`), true);
});

test('T-75 editorial detail removes the top badge and places the writing note before comments', () => {
  const viewer = read('src/pages/DailyReport/PublicViewer.jsx');
  const header = read('src/pages/DailyReport/components/EditorialArticleHeader.jsx');
  const note = read('src/pages/DailyReport/components/EditorialWritingNote.jsx');
  const slot = read('src/pages/DailyReport/components/LogbookReactionSlot.jsx');

  assert.doesNotMatch(viewer, /EditorialLogbookBadge/);
  assert.doesNotMatch(viewer, /data-editorial-logbook-badge-header/);
  assert.match(viewer, /EditorialArticleHeader/);
  assert.match(header, /LogbookArticleHead/);
  assert.match(header, /data-editorial-article-meta/);
  assert.match(header, /readCount/);
  assert.match(header, /tone="pill"/);
  assert.match(slot, /aria-pressed=\{liked\}/);
  assert.match(slot, /type="button"/);
  assert.match(slot, /tone === 'pill'/);

  const bodyIdx = viewer.indexOf('<LogbookBody');
  const noteIdx = viewer.indexOf('<EditorialWritingNote');
  const endActionsIdx = viewer.indexOf('data-editorial-article-end-actions');
  const commentsIdx = viewer.indexOf('<LogbookComments');
  assert.ok(bodyIdx >= 0 && noteIdx > bodyIdx, 'writing note follows the article body');
  assert.ok(endActionsIdx > noteIdx, 'end like/comment row follows the writing note');
  assert.ok(commentsIdx > endActionsIdx, 'comments follow the end participation row');
  assert.match(note, /data-editorial-writing-note/);
  assert.match(viewer, /leaveComment/);
  assert.match(viewer, /stripEditorialTrailingAiNotice/);
  assert.doesNotMatch(viewer, /이 글은 GATEO 에디터 · AI 보조 · 실제 방문기 아님 글이다/);
});

test('T-75 keeps list chips, JSON-LD disclosure, and place review notices', () => {
  const feed = read('src/pages/DailyReport/components/RecentList.jsx');
  const reviews = read('src/components/PlaceCard/tabs/ReviewsTab.jsx');
  const jsonLd = read('src/pages/DailyReport/lib/logbookEditorialJsonLd.js');
  const inject = read('src/edge/injectCrawlerMeta.js');
  const vercel = read('vercel.json');

  assert.match(feed, /<EditorialLogbookBadge report=\{report\} \/>/);
  assert.match(jsonLd, /editorialLogbookDisclosure/);
  assert.match(inject, /buildCrawlerEditorialJsonLd/);
  assert.match(reviews, /review\.is_editorial === true \?/);
  assert.match(reviews, /place\.reviews\.editorialDisclosure/);
  assert.match(vercel, /"cursor\/\*": false/);

  const schema = buildEditorialLogbookJsonLd(
    {
      is_editorial: true,
      status: 'published',
      title: '석양 전의 콜로세움',
      dek: '',
      content: '',
      location: '로마',
      locale: 'ko',
      published_at: '2026-11-13T01:40:20.400Z',
      images: ['https://www.gateo.kr/og-image.png'],
      disclosure_badge: LOGBOOK_EDITORIAL_DISCLOSURE_KO,
    },
    'https://www.gateo.kr/blog/e/rome-travelogue',
  );
  assert.match(schema.description, /GATEO 에디터 · AI 보조 · 실제 방문기 아님|로마/);
});
