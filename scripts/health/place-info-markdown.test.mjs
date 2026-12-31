import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import PlaceInfoMarkdown from '../../src/components/PlaceCard/common/PlaceInfoMarkdown.jsx';
import { parseSmartLinks } from '../../src/components/PlaceCard/common/CopyableText.jsx';
import { WORLD_EVENTS_FACTS_TONE } from '../../src/components/PlaceCard/common/placeWorldEventsTone.js';
import {
  buildStayRegionSearchUrl,
  classifyHref,
  parsePlaceInfoDocument,
  placeInfoNeedsStructure,
} from '../../src/utils/placeInfoMarkdown.js';

const SEOUL = { slug: 'seoul', name: '서울', country: '대한민국' };

const SAMPLE = [
  '**입국**',
  '',
  'K-ETA는 [K-ETA 신청](https://www.k-eta.go.kr/)에서 해요.',
  '공식 주소 https://www.k-eta.go.kr/apply.',
  '',
  '- 여권',
  '- 항공권',
  '',
  '| 항목 | 내용 |',
  '| --- | --- |',
  '| 비자 | [나쁜](javascript:alert(1)) |',
  '| 공식 | [K-ETA](https://www.k-eta.go.kr/) |',
  '',
  '[@명동·종로@] 일대',
].join('\n');

test('safe http(s) links stay, unsafe schemes do not', () => {
  assert.equal(classifyHref('https://www.k-eta.go.kr/').kind, 'external');
  assert.equal(classifyHref('http://www.k-eta.go.kr/notice').kind, 'external');
  assert.equal(classifyHref('javascript:alert(1)').kind, 'blocked');
  assert.equal(classifyHref('JaVaScRiPt:alert(1)').kind, 'blocked');
  assert.equal(classifyHref('data:text/html,hi').kind, 'blocked');
  assert.equal(classifyHref('vbscript:msg').kind, 'blocked');
  assert.equal(classifyHref('//evil.example').kind, 'blocked');
  assert.equal(classifyHref('file:///tmp/x').kind, 'blocked');
  assert.equal(classifyHref('https://user:pass@evil.example').kind, 'blocked');
  assert.equal(classifyHref('https://en.wikipedia.org/wiki/Seoul_(city)').kind, 'external');
  assert.equal(placeInfoNeedsStructure('[K-ETA](https://en.wikipedia.org/wiki/Seoul_(city))'), true);
});

test('markdown document keeps headings, lists, tables, links, and stay markers', () => {
  assert.equal(placeInfoNeedsStructure(SAMPLE), true);
  assert.equal(placeInfoNeedsStructure('한 줄'), false);
  const blocks = parsePlaceInfoDocument(SAMPLE, { extractStayMarkers: true });
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[0].inlines[0].text, '입국');
  assert.equal(blocks.some((block) => block.type === 'ul'), true);
  const table = blocks.find((block) => block.type === 'table');
  assert.ok(table);
  assert.equal(table.headers.length, 2);
  assert.equal(table.rows.length, 2);
  assert.equal(table.rows[0][1].map((node) => node.text || '').join(''), '나쁜');
  assert.equal(table.rows[0][1].some((node) => node.type === 'link'), false);
  assert.equal(table.rows[1][1][0].type, 'link');
  assert.match(table.rows[1][1][0].href, /^https:\/\/www\.k-eta\.go\.kr\/?$/);
  const stay = blocks.flatMap((block) => block.inlines || []).find((node) => node.type === 'stay');
  assert.equal(stay.label, '명동·종로');
});

test('rendered prose is a table with a scroll wrapper and only safe links', () => {
  const html = renderToStaticMarkup(createElement(PlaceInfoMarkdown, {
    text: SAMPLE,
    tone: 'dark',
    stayMode: 'search',
    location: SEOUL,
    staySuffix: '숙소',
  }));
  assert.match(html, /data-place-info-markdown/);
  assert.match(html, /<h3[^>]*>입국<\/h3>/);
  assert.match(html, /<ul[^>]*class="[^"]*space-y-2/);
  assert.match(html, /class="[^"]*mb-3/);
  assert.match(html, /data-place-info-table/);
  assert.match(html, /overflow-x-auto/);
  assert.doesNotMatch(html, /select-none/);
  assert.match(html, /<table/);
  assert.match(html, /<th[^>]*>항목<\/th>/);
  assert.match(html, /<td[^>]*>비자<\/td>/);
  assert.match(html, /href="https:\/\/www\.k-eta\.go\.kr\/"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, />나쁜</);
  assert.doesNotMatch(html, /나쁜\)/);
  assert.doesNotMatch(html, /javascript:/i);
  assert.doesNotMatch(html, /data:text/i);
  assert.match(html, /data-stay-region="명동·종로"/);
  const stayHref = html.match(/data-stay-region="명동·종로"[^>]*href="([^"]+)"|href="([^"]+)"[^>]*data-stay-region="명동·종로"/);
  const href = stayHref?.[1] || stayHref?.[2] || '';
  assert.match(decodeURIComponent(href), /명동·종로/);
  assert.match(href, /^https:\/\//);
});

test('stay-region search uses the neighborhood plus the place name', () => {
  const href = buildStayRegionSearchUrl(SEOUL, '명동·종로', '숙소');
  const keyword = new URL(href).searchParams.get('keyword');
  assert.match(keyword, /명동·종로/);
  assert.match(keyword, /서울/);
  assert.match(keyword, /숙소/);
  assert.match(buildStayRegionSearchUrl(SEOUL, '명동·종로', '숙소'), /^https:\/\//);
});

test('one-page events tone matches local-info weight', () => {
  assert.equal(WORLD_EVENTS_FACTS_TONE.shell.includes('bg-black/35'), false);
  assert.match(WORLD_EVENTS_FACTS_TONE.title, /text-base/);
  assert.match(WORLD_EVENTS_FACTS_TONE.title, /font-bold/);
  assert.match(WORLD_EVENTS_FACTS_TONE.card, /border-white\/10/);
  assert.match(WORLD_EVENTS_FACTS_TONE.card, /bg-white\/\[0\.04\]/);
  assert.equal(WORLD_EVENTS_FACTS_TONE.cta.includes('bg-amber-500'), false);
  assert.equal(WORLD_EVENTS_FACTS_TONE.cta.includes('bg-indigo-500'), false);
  assert.match(WORLD_EVENTS_FACTS_TONE.cta, /text-xs/);
});

test('one-page surfaces and both renderers use the shared prose', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const mobile = readFileSync(join(root, 'src/components/PlaceCard/common/PlaceOnepageGalleryMobile.jsx'), 'utf8');
  const panel = readFileSync(join(root, 'src/components/PlaceCard/panels/PlaceChatPanel.jsx'), 'utf8');
  const facts = readFileSync(join(root, 'src/components/PlaceCard/common/PlaceVerifiedFacts.jsx'), 'utf8');
  const planner = readFileSync(join(root, 'src/components/PlaceCard/tabs/planner/components/ToolkitCard.jsx'), 'utf8');
  assert.match(mobile, /tone="facts"/);
  assert.match(panel, /tone="facts"/);
  assert.match(facts, /PlaceInfoMarkdown/);
  assert.match(facts, /placeInfoNeedsStructure/);
  assert.match(facts, /parseSmartLinks/);
  assert.match(facts, /slot\.id === 'stay-area' \? 'search' : 'smart'/);
  assert.match(planner, /PlaceInfoMarkdown/);
  assert.match(planner, /stayMode=\{type === 'accommodation' \? 'search' : 'smart'\}/);
});

test('SID smart link is not a Sydney place link', () => {
  const html = renderToStaticMarkup(createElement(PlaceInfoMarkdown, {
    text: '[@아밀카르 카브랄 국제공항(SID)@]\n살 (SID) 공항 도착\n[ESTA](https://esta.cbp.dhs.gov/)',
    tone: 'dark',
    stayMode: 'smart',
    location: { slug: 'cape-verde', name: '카보베르데' },
    renderSmartText: (value) => parseSmartLinks(value, '카보베르데', 'airport'),
  }));
  assert.match(html, /아밀카르 카브랄 국제공항\(SID\)/);
  assert.match(html, /살 \(SID\) 공항 도착/);
  assert.doesNotMatch(html, /시드니|\/place\/sydney/i);
  assert.match(html, /href="https:\/\/esta\.cbp\.dhs\.gov\/"/);
  assert.match(html, /target="_blank"/);
  assert.doesNotMatch(html, /\[@/);
});
