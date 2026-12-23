import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('planner hybrid notice is a short footer line, not a top box', () => {
  const planner = read('src/components/PlaceCard/tabs/PlannerTab.jsx');
  const ko = JSON.parse(read('src/i18n/locales/ko.json'));
  const en = JSON.parse(read('src/i18n/locales/en.json'));

  assert.doesNotMatch(planner, /isEssentialStage \? renderHybridNotice/);
  assert.doesNotMatch(planner, /bg-blue-50\/50 p-4 rounded-xl border border-blue-100/);
  assert.match(planner, /data-testid="planner-hybrid-notice"/);
  const noticeCallIdx = planner.lastIndexOf('{renderHybridNotice()}');
  const checklistIdx = planner.indexOf('planner-pre-travel-checklist');
  const footerNavIdx = planner.indexOf('variant="footer"');
  assert.ok(noticeCallIdx > checklistIdx);
  assert.ok(noticeCallIdx < footerNavIdx);

  assert.equal(
    ko.place.planner.hybridNotice,
    '일부 링크는 제휴광고이며, AI가 만든 팁은 시기에 따라 달라질 수 있습니다.',
  );
  assert.equal(
    en.place.planner.hybridNotice,
    'Some links are partner ads. AI-generated tips may change over time.',
  );
  assert.ok(ko.place.planner.hybridNotice.length < 80);
  assert.ok(en.place.planner.hybridNotice.length < 90);
  assert.doesNotMatch(ko.place.planner.hybridNotice, /하이브리드 정보 안내/);
});

test('planner visited agencies start collapsed as a one-line toggle', () => {
  const directory = read('src/components/travelAgencies/TravelAgencyDirectory.jsx');
  const planner = read('src/components/PlaceCard/tabs/PlannerTab.jsx');
  const ko = JSON.parse(read('src/i18n/locales/ko.json'));
  const en = JSON.parse(read('src/i18n/locales/en.json'));

  assert.match(planner, /TravelAgencyDirectory variant="planner"/);
  assert.match(directory, /data-testid="planner-visited-agencies-toggle"/);
  assert.match(directory, /aria-expanded=\{plannerOpen\}/);
  assert.match(directory, /const \[plannerOpen, setPlannerOpen\] = useState\(false\)/);
  assert.match(directory, /plannerOpen \? '▴' : '▾'/);
  assert.match(directory, /home\.agencies\.plannerToggle/);
  assert.equal(ko.home.agencies.plannerToggle, '방문한 여행사 ({{count}})');
  assert.equal(en.home.agencies.plannerToggle, 'Visited agencies ({{count}})');
});
