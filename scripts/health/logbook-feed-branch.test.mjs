import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  filterLogbookOfficialReviewRows,
  LOGBOOK_REVIEW_FILTER_MAJOR,
  logbookReviewPlaceCountry,
} from '../../src/logbookOfficialReviews/groupLogbookOfficialReviews.js';
import { buildLogbookReviewArchiveFacets } from '../../src/logbookOfficialReviews/logbookReviewArchiveFacets.js';
import {
  applyLogbookFeedTypeToSearchParams,
  LOGBOOK_FEED_TYPE,
  parseLogbookFeedType,
} from '../../src/logbookOfficialReviews/logbookFeedBranch.js';
import {
  applyLogbookReviewArchiveFilterToSearchParams,
  parseLogbookReviewFilterFromSearch,
} from '../../src/logbookOfficialReviews/logbookReviewFilterUrl.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('logbook feed type query is review or travelogue', () => {
  assert.equal(parseLogbookFeedType(''), '');
  assert.equal(parseLogbookFeedType('?type=nope'), '');
  assert.equal(parseLogbookFeedType('?type=review'), LOGBOOK_FEED_TYPE.REVIEW);
  assert.equal(parseLogbookFeedType('?tab=public&type=travelogue'), LOGBOOK_FEED_TYPE.TRAVELOGUE);
  const next = applyLogbookFeedTypeToSearchParams(new URLSearchParams('tab=public&reviewer=야경렌즈'), 'review');
  assert.equal(next.get('type'), 'review');
  assert.equal(next.get('tab'), 'public');
  assert.equal(next.get('reviewer'), '야경렌즈');
  const cleared = applyLogbookFeedTypeToSearchParams(next, '');
  assert.equal(cleared.get('type'), null);
  assert.equal(cleared.get('reviewer'), '야경렌즈');
});

test('review place country comes from travel spots, domestic slugs share 한국', () => {
  assert.equal(logbookReviewPlaceCountry('paris').key, 'france');
  assert.equal(logbookReviewPlaceCountry('paris').labelKo, '프랑스');
  assert.equal(logbookReviewPlaceCountry('jeju').key, 'south-korea');
  assert.equal(logbookReviewPlaceCountry('tour-127128').key, 'south-korea');
  assert.equal(logbookReviewPlaceCountry('not-a-real-slug').key, 'other');
});

test('reviewer and country filters compose', () => {
  const rows = [
    { id: '1', place_slug: 'paris', persona_label: '야경렌즈' },
    { id: '2', place_slug: 'jeju', persona_label: '야경렌즈' },
    { id: '3', place_slug: 'paris', persona_label: 'GATEO 리뷰어 · 로컬하루' },
  ];
  const franceNight = filterLogbookOfficialReviewRows(
    rows,
    LOGBOOK_REVIEW_FILTER_MAJOR.ALL,
    null,
    '야경렌즈',
    'france',
  );
  assert.deepEqual(franceNight.map((row) => row.id), ['1']);
  const korea = filterLogbookOfficialReviewRows(
    rows,
    LOGBOOK_REVIEW_FILTER_MAJOR.DOMESTIC,
    null,
    null,
    'south-korea',
  );
  assert.deepEqual(korea.map((row) => row.id), ['2']);
});

test('archive facets are derived from rows, not the persona constant list', () => {
  const rows = [
    { place_slug: 'paris', persona_label: '흥이난다' },
    { place_slug: 'paris', persona_label: '흥이난다' },
    { place_slug: 'jeju', persona_label: '테스트렌즈' },
    { place_slug: 'jeju', persona_label: '테스트렌즈' },
    { place_slug: 'jeju', persona_label: '테스트렌즈' },
  ];
  const open = buildLogbookReviewArchiveFacets(rows);
  assert.deepEqual(
    open.reviewers.map((item) => item.label),
    ['흥이난다', '테스트렌즈'],
  );
  assert.equal(open.reviewers.find((item) => item.label === '흥이난다').count, 2);
  assert.equal(open.reviewers.some((item) => item.label === '야경렌즈'), false);
  const koreaOnly = buildLogbookReviewArchiveFacets(rows, { countryKey: 'south-korea' });
  assert.deepEqual(koreaOnly.reviewers.map((item) => `${item.label}:${item.count}`), ['테스트렌즈:3']);
  const nightOnly = buildLogbookReviewArchiveFacets(rows, { reviewer: '흥이난다' });
  assert.deepEqual(nightOnly.regions.map((region) => region.key), ['france']);
  assert.equal(nightOnly.regions[0].count, 2);
});

test('overseas, reviewer, and country are a strict intersection', () => {
  const rows = [
    { id: 'paris-night', place_slug: 'paris', persona_label: '야경렌즈' },
    { id: 'paris-family', place_slug: 'paris', persona_label: '가족나들이' },
    { id: 'amsterdam-night', place_slug: 'amsterdam', persona_label: '야경렌즈' },
    { id: 'jeju-night', place_slug: 'jeju', persona_label: '야경렌즈' },
  ];
  const withoutRegion = filterLogbookOfficialReviewRows(
    rows,
    LOGBOOK_REVIEW_FILTER_MAJOR.ALL,
    null,
    '야경렌즈',
    'france',
  );
  const withOverseas = filterLogbookOfficialReviewRows(
    rows,
    LOGBOOK_REVIEW_FILTER_MAJOR.OVERSEAS,
    null,
    '야경렌즈',
    'france',
  );
  assert.deepEqual(
    withOverseas.map((row) => row.id),
    withoutRegion.map((row) => row.id),
  );
  assert.deepEqual(withOverseas.map((row) => row.id), ['paris-night']);
});

test('facet chip counts equal the filtered row count', () => {
  const rows = [
    { place_slug: 'paris', persona_label: '야경렌즈' },
    { place_slug: 'paris', persona_label: '가족나들이' },
    { place_slug: 'amsterdam', persona_label: '야경렌즈' },
    { place_slug: 'jeju', persona_label: '야경렌즈' },
    { place_slug: 'jeju', persona_label: '로컬하루' },
  ];
  const cases = [
    { major: LOGBOOK_REVIEW_FILTER_MAJOR.ALL, reviewer: '', countryKey: 'france' },
    { major: LOGBOOK_REVIEW_FILTER_MAJOR.ALL, reviewer: '야경렌즈', countryKey: 'france' },
    { major: LOGBOOK_REVIEW_FILTER_MAJOR.OVERSEAS, reviewer: '야경렌즈', countryKey: 'france' },
  ];
  for (const active of cases) {
    const visible = filterLogbookOfficialReviewRows(
      rows,
      active.major,
      null,
      active.reviewer || null,
      active.countryKey || null,
    );
    const facets = buildLogbookReviewArchiveFacets(rows, active);
    if (active.reviewer) {
      const chip = facets.reviewers.find((item) => item.label === active.reviewer);
      assert.equal(chip.count, visible.length);
    } else {
      const sum = facets.reviewers.reduce((total, item) => total + item.count, 0);
      assert.equal(sum, visible.length);
    }
    const majorKey = active.major === LOGBOOK_REVIEW_FILTER_MAJOR.ALL ? 'all' : active.major;
    assert.equal(facets.majorCounts[majorKey], visible.length);
    const country = facets.regions.find((region) => region.key === active.countryKey);
    assert.equal(country.count, visible.length);
  }

  const kept = buildLogbookReviewArchiveFacets(rows, {
    major: LOGBOOK_REVIEW_FILTER_MAJOR.DOMESTIC,
    reviewer: '가족나들이',
    countryKey: 'france',
  });
  assert.equal(kept.reviewers.find((item) => item.label === '가족나들이').count, 0);
  assert.equal(kept.regions.find((region) => region.key === 'france').count, 0);
  assert.equal(kept.reviewers.some((item) => item.label === '로컬하루'), false);
});

test('archive url keeps type and domestic region while setting reviewer and country', () => {
  const base = applyLogbookFeedTypeToSearchParams(new URLSearchParams('tab=public&region=overseas'), 'review');
  const next = applyLogbookReviewArchiveFilterToSearchParams(base, {
    reviewer: 'GATEO 리뷰어 · 야경렌즈',
    countryKey: 'France',
  });
  assert.equal(next.get('type'), 'review');
  assert.equal(next.get('region'), 'overseas');
  assert.equal(next.get('reviewer'), '야경렌즈');
  assert.equal(next.get('country'), 'france');
  const parsed = parseLogbookReviewFilterFromSearch(next);
  assert.equal(parsed.reviewer, '야경렌즈');
  assert.equal(parsed.countryKey, 'france');
  assert.equal(parsed.major, 'overseas');
  const cleared = applyLogbookReviewArchiveFilterToSearchParams(next, { reviewer: '', countryKey: '' });
  assert.equal(cleared.get('reviewer'), null);
  assert.equal(cleared.get('country'), null);
  assert.equal(cleared.get('type'), 'review');
});

test('blog wires branch chips and archive filters without a new write flag', () => {
  const dashboard = readFileSync(join(root, 'src/pages/DailyReport/Dashboard.jsx'), 'utf8');
  const hub = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookOfficialReviewHubCard.jsx'),
    'utf8',
  );
  const chips = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookFeedBranchChips.jsx'),
    'utf8',
  );
  const archive = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookReviewArchiveFilters.jsx'),
    'utf8',
  );
  assert.match(dashboard, /LogbookFeedBranchChips/);
  assert.match(dashboard, /replace: false/);
  assert.match(dashboard, /LOGBOOK_FEED_TYPE\.TRAVELOGUE/);
  assert.match(dashboard, /LOGBOOK_FEED_TYPE\.REVIEW/);
  assert.match(chips, /logbook-feed-branch-review/);
  assert.match(chips, /logbook-feed-branch-travelogue/);
  assert.match(chips, /logbook\.feedBranch\.review/);
  assert.match(chips, /logbook\.feedBranch\.travelogue/);
  assert.match(hub, /LogbookReviewArchiveFilters/);
  assert.match(hub, /applyLogbookReviewArchiveFilterToSearchParams/);
  assert.match(hub, /buildLogbookReviewArchiveFacets/);
  assert.match(archive, /logbook-review-archive-reviewer/);
  assert.match(archive, /logbook-review-region/);
  assert.match(archive, /min-h-\[24px\]/);
  assert.match(archive, /▾/);
  assert.match(hub, /majorCounts/);
  assert.match(hub, /effectiveMajor/);
  assert.doesNotMatch(archive, /LOGBOOK_OFFICIAL_REVIEWER_DROPDOWN_ORDER/);
});
