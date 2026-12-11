import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWorldEventHubBadgeKind } from '../../src/shared/worldEventTimeline.js';
import { shouldShowWorldEventNextSeasonTbd } from '../../src/shared/worldEventEndedUx.js';
import {
  formatWorldEventDateRange,
  getWorldEventsForHubRegion,
} from '../../src/utils/worldEvents.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const KST_TODAY = '2026-11-22';

/**
 * @param {import('../../src/utils/worldEvents.js').WorldEvent[]} events
 * @param {string} todayYmd
 */
function hubEndedSectionStartIndex(events, todayYmd) {
  return events.findIndex((event) => getWorldEventHubBadgeKind(event, todayYmd) === 'ended');
}

test('hub ended section: one heading marker directly above first ended card (source)', () => {
  const hubSrc = readFileSync(join(root, 'src/pages/WorldEvents/index.jsx'), 'utf8');
  assert.match(hubSrc, /worldEventsHub\.sectionEnded/, 'hub section heading i18n key');
  assert.match(hubSrc, /data-world-events-ended-section/, 'ended section DOM marker');
  assert.match(
    hubSrc,
    /showEndedSectionHeading/,
    'heading only when transitioning from non-ended to ended',
  );
  const markerCount = (hubSrc.match(/data-world-events-ended-section/g) ?? []).length;
  assert.equal(markerCount, 1, 'exactly one ended section heading in hub source');
});

test('hub ended section: i18n KO/EN section titles', () => {
  const ko = JSON.parse(readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8'));
  const en = JSON.parse(readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8'));
  assert.equal(ko.worldEventsHub.sectionEnded, '종료된 행사');
  assert.equal(en.worldEventsHub.sectionEnded, 'Ended events');
});

test('hub ended section: cards below heading are all ended (2026-11-22 KST)', () => {
  const all = getWorldEventsForHubRegion('all', KST_TODAY);
  const start = hubEndedSectionStartIndex(all, KST_TODAY);
  assert.ok(start >= 0, 'hub has ended events');
  assert.equal(all[start].id, 'edinburgh-fringe-2026', 'first ended row is Edinburgh Fringe');
  for (let i = 0; i < start; i += 1) {
    assert.notEqual(
      getWorldEventHubBadgeKind(all[i], KST_TODAY),
      'ended',
      `active row before section (${all[i].id})`,
    );
  }
  for (let i = start; i < all.length; i += 1) {
    assert.equal(
      getWorldEventHubBadgeKind(all[i], KST_TODAY),
      'ended',
      `ended row after section heading (${all[i].id})`,
    );
  }
});

test('hub ended section: ended cards show past dates and next-season TBD when annual', () => {
  const all = getWorldEventsForHubRegion('all', KST_TODAY);
  const start = hubEndedSectionStartIndex(all, KST_TODAY);
  const hubCardSrc = readFileSync(join(root, 'src/pages/WorldEvents/index.jsx'), 'utf8');
  assert.match(hubCardSrc, /formatWorldEventDateRange/, 'hub card shows date range');
  assert.match(hubCardSrc, /worldEventDetail\.nextSeasonTbd/, 'hub card next season TBD copy');

  for (let i = start; i < all.length; i += 1) {
    const event = all[i];
    const dates = formatWorldEventDateRange(event, 'ko');
    assert.ok(dates, `${event.id} past date label`);
    assert.equal(getWorldEventHubBadgeKind(event, KST_TODAY), 'ended', event.id);
    assert.equal(
      shouldShowWorldEventNextSeasonTbd(event, KST_TODAY),
      true,
      `${event.id} annual ended shows next season TBD`,
    );
  }
});