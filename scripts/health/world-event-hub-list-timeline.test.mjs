import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareWorldEventsForHubList,
  filterWorldEventsForHub,
  getWorldEventHubBadgeKind,
  getWorldEventHubSortTier,
  getWorldEventTimelineBucket,
  isWorldEventActiveForHub,
  WORLD_EVENT_LONG_SEASON_DAYS,
} from '../../src/shared/worldEventTimeline.js';
import { todayYmdKst } from '../../src/shared/tripWindow.js';
import { getWorldEventsForHubRegion, getWorldEventsForSlug } from '../../src/utils/worldEvents.js';

const KST_TODAY = '2026-11-22';

test('KST today helper uses Asia/Seoul', () => {
  const kst = todayYmdKst(new Date('2026-11-21T15:30:00.000Z'));
  assert.equal(kst, '2026-11-22');
  const kstPrev = todayYmdKst(new Date('2026-11-21T14:59:59.000Z'));
  assert.equal(kstPrev, '2026-11-21');
});

test('past events stay on hub with ended badge (active filter unchanged for place rail)', () => {
  const endedYesterday = { id: 'x', startDate: '2026-11-01', endDate: '2026-11-21' };
  assert.equal(getWorldEventTimelineBucket(endedYesterday, KST_TODAY), 'past');
  assert.equal(isWorldEventActiveForHub(endedYesterday, KST_TODAY), false);
  assert.equal(getWorldEventHubBadgeKind(endedYesterday, KST_TODAY), 'ended');
  const endsToday = { id: 'y', startDate: '2026-11-20', endDate: '2026-11-22' };
  assert.equal(getWorldEventTimelineBucket(endsToday, KST_TODAY), 'ongoing');
  assert.equal(isWorldEventActiveForHub(endsToday, KST_TODAY), true);
  const noEnd = { id: 'z', startDate: '2026-10-01' };
  assert.equal(getWorldEventTimelineBucket(noEnd, KST_TODAY), 'past');
});

test('hub region list includes ended rows after active tiers (2026-11-22 KST)', () => {
  const all = getWorldEventsForHubRegion('all', KST_TODAY);
  assert.ok(all.length >= 25);
  const pastIds = [
    'munich-oktoberfest-2026',
    'istanbul-marathon-2026',
    'edinburgh-fringe-2026',
  ];
  for (const id of pastIds) {
    const row = all.find((e) => e.id === id);
    assert.ok(row, `${id} appears on hub with ended treatment`);
    assert.equal(getWorldEventHubBadgeKind(row, KST_TODAY), 'ended', id);
  }
  const firstPastIndex = all.findIndex(
    (event) => getWorldEventTimelineBucket(event, KST_TODAY) === 'past',
  );
  if (firstPastIndex >= 0) {
    for (let i = 0; i < firstPastIndex; i += 1) {
      assert.notEqual(
        getWorldEventTimelineBucket(all[i], KST_TODAY),
        'past',
        `active before ended block (${all[i].id})`,
      );
    }
  }
});

test('hub sort: short ongoing before upcoming before long season', () => {
  const dubai = { id: 'dubai-fitness-challenge-2026', startDate: '2026-10-31', endDate: '2026-11-29' };
  const vienna = {
    id: 'vienna-staatsoper-season-2026',
    startDate: '2026-09-01',
    endDate: '2027-06-30',
  };
  const seoulLantern = {
    id: 'seoul-lantern-festival-2026',
    startDate: '2026-12-11',
    endDate: '2027-01-31',
  };
  assert.equal(getWorldEventHubSortTier(dubai, KST_TODAY), 0);
  assert.equal(getWorldEventHubSortTier(seoulLantern, KST_TODAY), 1);
  assert.equal(
    getWorldEventHubSortTier(vienna, KST_TODAY),
    2,
    `long season threshold ${WORLD_EVENT_LONG_SEASON_DAYS}d`,
  );
  const ordered = [vienna, seoulLantern, dubai].sort((a, b) =>
    compareWorldEventsForHubList(a, b, KST_TODAY),
  );
  assert.deepEqual(
    ordered.map((e) => e.id),
    [dubai.id, seoulLantern.id, vienna.id],
  );
});

test('filterWorldEventsForHub keeps upcoming and ongoing only', () => {
  const sample = [
    { id: 'a', startDate: '2026-08-01', endDate: '2026-08-10' },
    { id: 'b', startDate: '2026-12-01', endDate: '2026-12-05' },
    { id: 'c', startDate: '2026-11-01', endDate: '2026-11-25' },
  ];
  const active = filterWorldEventsForHub(sample, KST_TODAY);
  assert.deepEqual(
    active.map((e) => e.id).sort(),
    ['b', 'c'],
  );
});

test('place slug lists exclude past events like hub (2026-11-22 KST)', () => {
  const pastOnlySlugs = ['munich', 'istanbul', 'edinburgh', 'london'];
  for (const slug of pastOnlySlugs) {
    const events = getWorldEventsForSlug(slug, KST_TODAY);
    assert.equal(events.length, 0, `${slug} place list empty when only past events`);
    for (const event of events) {
      assert.notEqual(getWorldEventTimelineBucket(event, KST_TODAY), 'past', event.id);
    }
  }

  const munichIds = getWorldEventsForSlug('munich', KST_TODAY).map((e) => e.id);
  assert.ok(!munichIds.includes('munich-oktoberfest-2026'));

  const vienna = getWorldEventsForSlug('vienna', KST_TODAY);
  assert.ok(vienna.length >= 1, 'vienna has active events for place rail');
  assert.ok(
    vienna.some((e) => e.id === 'vienna-staatsoper-season-2026'),
    'vienna staatsoper season still listed',
  );
  for (const event of vienna) {
    assert.notEqual(getWorldEventTimelineBucket(event, KST_TODAY), 'past', event.id);
  }
});