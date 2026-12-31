import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { HOME_SITEMAP_MENU_GROUPS } from '../../src/pages/Home/lib/homeSitemapMenu.js';
import { homeSitemapMenuHrefForItemKey } from '../../src/pages/Home/lib/homeSitemapMenuArrivals.js';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('IB-13 — record menu has single curation item to /blog/curation', () => {
  const record = HOME_SITEMAP_MENU_GROUPS.find((g) => g.groupKey === 'record');
  assert.ok(record);
  const curationRows = record.items.filter((i) => String(i.labelKey).includes('curation') || i.itemKey === 'curation');
  assert.equal(curationRows.length, 1);
  assert.equal(curationRows[0].itemKey, 'curation');
  assert.equal(homeSitemapMenuHrefForItemKey('curation'), '/blog/curation');
  assert.equal(ko.home.sitemapMenu.items.curation.label, '큐레이션');
  assert.equal(en.home.sitemapMenu.items.curation.label, 'Curation');
  assert.equal(record.items.some((i) => i.itemKey === 'ai_curation'), false);
  assert.equal(record.items.some((i) => i.itemKey === 'curation_studio'), false);
});

test('IB-12/13 — curation hub exposes taste grid and redirects legacy hash', () => {
  const hub = read('src/pages/DailyReport/components/CurationHub.jsx');
  assert.match(hub, /data-testid="curation-taste-grid"/);
  assert.match(hub, /data-testid="curation-my-recommendations"/);
  assert.match(hub, /data-testid="curation-history-more"/);
  assert.match(hub, /openTasteSurveyWithTags/);
  assert.match(hub, /curation-taste-survey-chip-\$\{opt\.id\}/);
  assert.match(hub, /data-testid="curation-taste-survey-dismiss"/);
  assert.match(hub, /const handlePickTaste = \(tagId\) => \{\s*\n\s*openTasteSurveyWithTags\(\[tagId\]\)/);
  assert.match(hub, /data-testid="curation-taste-survey-scroll-fade"/);
  assert.match(hub, /data-scroll-hint-visible/);
  assert.match(hub, /pointer-events-none/);
  assert.match(hub, /max-h-\[85vh\] overflow-y-auto/);
  assert.doesNotMatch(hub, /startExplore/);
  assert.doesNotMatch(hub, /scrollIntoView/);
  const arrival = read('src/pages/DailyReport/hooks/useLogbookSitemapMenuArrival.js');
  assert.match(arrival, /navigate\('\/blog\/curation'/);
  const dashboard = read('src/pages/DailyReport/Dashboard.jsx');
  assert.doesNotMatch(dashboard, /AICurationCard/);
  assert.match(dashboard, /logbook-dashboard-curation-link/);
  const hubCard = read('src/pages/DailyReport/components/LogbookOfficialReviewHubCard.jsx');
  assert.match(hubCard, /LogbookCurationPromoCard/);
  assert.equal(ko.logbook.dashboard.curation, '큐레이션');
  assert.equal(ko.logbook.curationPage.title, '큐레이션');
  assert.equal(ko.logbook.curationPage.seoTitle, 'AI 여행 큐레이션 · 숨은 낙원 추천');
  assert.equal(ko.logbook.curationHub.tastePickBody, '취향을 누르면 더 자세히 고를 수 있어요.');
});