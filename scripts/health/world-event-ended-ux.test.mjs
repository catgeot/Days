import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isWorldEventEnded,
  shouldShowWorldEventNextSeasonTbd,
} from '../../src/shared/worldEventEndedUx.js';
import { getWorldEventHubBadgeKind } from '../../src/shared/worldEventTimeline.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const KST_TODAY = '2026-12-01';

test('ended annual event shows next season TBD', () => {
  const oktoberfest = {
    id: 'munich-oktoberfest-2026',
    startDate: '2026-09-19',
    endDate: '2026-10-04',
    recurrence: 'annual',
  };
  assert.equal(getWorldEventHubBadgeKind(oktoberfest, KST_TODAY), 'ended');
  assert.equal(isWorldEventEnded(oktoberfest, KST_TODAY), true);
  assert.equal(shouldShowWorldEventNextSeasonTbd(oktoberfest, KST_TODAY), true);
});

test('ended fixed event does not show next season TBD', () => {
  const oneOff = {
    id: 'sample-fixed',
    startDate: '2026-10-01',
    endDate: '2026-10-02',
    recurrence: 'fixed',
  };
  assert.equal(shouldShowWorldEventNextSeasonTbd(oneOff, KST_TODAY), false);
});

test('hub and detail reference ended badge i18n', () => {
  const ko = JSON.parse(readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8'));
  assert.equal(ko.worldEventsHub.badge.ended, '종료된 행사');
  assert.equal(ko.worldEventsHub.sectionEnded, '종료된 행사');
  assert.equal(ko.worldEventDetail.endedBadge, '종료된 행사');
  assert.equal(ko.worldEventDetail.nextSeasonTbd, '다음 시즌 미정');
  const hubSrc = readFileSync(join(root, 'src/pages/WorldEvents/index.jsx'), 'utf8');
  assert.match(hubSrc, /WorldEventEndedBadge/);
  const detailSrc = readFileSync(join(root, 'src/pages/WorldEvents/EventDetailPage.jsx'), 'utf8');
  assert.match(detailSrc, /worldEventDetail\.endedBadge/);
});