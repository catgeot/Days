import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const publicViewer = readFileSync(join(root, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
const detail = readFileSync(join(root, 'src/pages/DailyReport/Detail.jsx'), 'utf8');
const clearance = readFileSync(
  join(root, 'src/pages/DailyReport/logbookArticleClearance.js'),
  'utf8',
);
const editorialBack = readFileSync(
  join(root, 'src/pages/DailyReport/components/EditorialTraveloguePublicBack.jsx'),
  'utf8',
);
const badge = readFileSync(
  join(root, 'src/pages/DailyReport/components/EditorialLogbookBadge.jsx'),
  'utf8',
);

test('PublicViewer editorial uses scroll chrome back below md (not narrowed body column)', () => {
  assert.match(publicViewer, /EditorialTraveloguePublicBack/);
  assert.doesNotMatch(publicViewer, /LOGBOOK_EDITORIAL_BODY_COLUMN_MAX_MD/);
  assert.match(detail, /logbookDetailBack/);
  assert.match(publicViewer, /LOGBOOK_ARTICLE_PAGE_PAD/);
  assert.match(publicViewer, /LOGBOOK_ARTICLE_END_CLEARANCE/);
  assert.match(detail, /LOGBOOK_ARTICLE_PAGE_PAD/);
  assert.doesNotMatch(publicViewer, /max-md:!pr-/);
  assert.doesNotMatch(detail, /max-md:!pr-/);
  assert.doesNotMatch(clearance, /LOGBOOK_ARTICLE_INLINE_CLEARANCE/);
  assert.match(clearance, /LOGBOOK_ARTICLE_CREDIT_CLEARANCE/);
  assert.match(clearance, /LOGBOOK_ARTICLE_END_CLEARANCE/);
  assert.match(clearance, /LOGBOOK_EDITORIAL_TRAVELOGUE_BACK_SOLID/);
  assert.match(clearance, /safe-area-inset-bottom/);
  assert.match(clearance, /safe-area-inset-right/);
  assert.match(publicViewer, /data-editorial-logbook-badge-header/);
  assert.match(
    publicViewer,
    /pt-\[calc\(max\(2rem,env\(safe-area-inset-top,0px\)\)\+3\.5rem\)\] md:pt-12/,
  );
  assert.match(
    publicViewer,
    /max-md:pr-\[calc\(2\.75rem\+max\(1\.25rem,env\(safe-area-inset-right/,
  );
});

test('Editorial travelogue scroll back hides on downward scroll and shows bar on upward', () => {
  assert.match(editorialBack, /data-editorial-travelogue-back-bar/);
  assert.match(editorialBack, /data-editorial-travelogue-back-shell/);
  assert.match(editorialBack, /prefers-reduced-motion: reduce/);
  assert.match(editorialBack, /TOP_SCROLL_Y = 80/);
  assert.match(editorialBack, /AppOutlineBackButton/);
  assert.match(editorialBack, /min-width: 768px/);
});

test('Editorial detail badge exposes data-editorial-logbook-badge', () => {
  assert.match(badge, /data-editorial-logbook-badge/);
  assert.match(badge, /variant === 'detail'/);
});