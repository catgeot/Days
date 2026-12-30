import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  canonicalLogbookReviewCountryKey,
  filterLogbookOfficialReviewRows,
  LOGBOOK_REVIEW_FILTER_MAJOR,
  logbookReviewPlaceCountry,
} from '../../src/logbookOfficialReviews/groupLogbookOfficialReviews.js';
import {
  buildLogbookReviewArchiveFacets,
  logbookReviewScopeChipsToShow,
} from '../../src/logbookOfficialReviews/logbookReviewArchiveFacets.js';
import {
  applyLogbookFeedTypeToSearchParams,
  LOGBOOK_FEED_TYPE,
  parseLogbookFeedType,
} from '../../src/logbookOfficialReviews/logbookFeedBranch.js';
import {
  applyLogbookReviewArchiveFilterToSearchParams,
  parseLogbookReviewFilterFromSearch,
} from '../../src/logbookOfficialReviews/logbookReviewFilterUrl.js';
import { resolveLogbookPublicDashboardSubtitle } from '../../src/pages/DailyReport/logbookPublicDashboardSubtitle.js';
import {
  buildLogbookTravelogueFeed,
  shouldShowLogbookChipRowFade,
  travelogueRowsForPlace,
} from '../../src/utils/logbookTravelogueFeed.js';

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

test('usa and united-states merge into one 미국 facet', () => {
  assert.equal(canonicalLogbookReviewCountryKey('usa'), 'united-states');
  assert.equal(canonicalLogbookReviewCountryKey('united-states'), 'united-states');
  assert.equal(canonicalLogbookReviewCountryKey('US'), 'united-states');
  assert.equal(logbookReviewPlaceCountry('new-york').key, 'united-states');
  assert.equal(logbookReviewPlaceCountry('new-york').labelKo, '미국');
  assert.equal(logbookReviewPlaceCountry('san-francisco').key, 'united-states');
  assert.equal(logbookReviewPlaceCountry('hawaii').key, 'hawaii');
  assert.equal(logbookReviewPlaceCountry('guam').key, 'guam');
  assert.equal(logbookReviewPlaceCountry('saipan').key, 'northern-mariana-islands');

  const rows = [
    ...Array.from({ length: 5 }, (_, index) => ({ id: `usa-${index}`, place_slug: 'new-york' })),
    ...Array.from({ length: 3 }, (_, index) => ({ id: `us-${index}`, place_slug: 'san-francisco' })),
    { id: 'hi', place_slug: 'hawaii' },
    { id: 'gu', place_slug: 'guam' },
    { id: 'sp', place_slug: 'saipan' },
  ];
  const facets = buildLogbookReviewArchiveFacets(rows);
  const united = facets.regions.filter((region) => region.key === 'united-states' || region.key === 'usa');
  assert.equal(united.length, 1);
  assert.equal(united[0].key, 'united-states');
  assert.equal(united[0].labelKo, '미국');
  assert.equal(united[0].count, 8);
  assert.equal(facets.regions.find((region) => region.key === 'hawaii').count, 1);
  assert.equal(facets.regions.find((region) => region.key === 'guam').count, 1);
  assert.equal(facets.regions.find((region) => region.key === 'northern-mariana-islands').count, 1);

  const selected = filterLogbookOfficialReviewRows(rows, LOGBOOK_REVIEW_FILTER_MAJOR.ALL, null, null, 'united-states');
  assert.equal(selected.length, 8);
  const legacy = filterLogbookOfficialReviewRows(rows, LOGBOOK_REVIEW_FILTER_MAJOR.ALL, null, null, 'usa');
  assert.equal(legacy.length, 8);
  assert.equal(parseLogbookReviewFilterFromSearch('?type=review&country=usa').countryKey, 'united-states');
  const written = applyLogbookReviewArchiveFilterToSearchParams(new URLSearchParams('type=review'), {
    countryKey: 'usa',
  });
  assert.equal(written.get('country'), 'united-states');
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

test('travelogue header, chip, and list share one published feed', () => {
  const publishedToday = {
    id: 'reef-today',
    title: '그린 섬의 산호 바다',
    location: '그레이트 배리어 리프',
    is_editorial: true,
    is_public: true,
    status: 'published',
    date: '2026-12-04',
    published_at: '2026-12-04T01:40:35.525Z',
  };
  const olderSamePlace = {
    ...publishedToday,
    id: 'reef-older',
    title: '그레이트 배리어 리프, 산호가 알을 낳는 밤',
    date: '2026-11-22',
    published_at: '2026-11-22T00:00:00.000Z',
  };
  const draft = {
    ...publishedToday,
    id: 'draft',
    title: '초고',
    status: 'draft',
  };
  const visitor = {
    id: 'visitor',
    title: '파리 골목',
    location: '파리',
    is_editorial: false,
    is_public: true,
    status: null,
    date: '2026-10-01',
  };
  const feed = buildLogbookTravelogueFeed([publishedToday, olderSamePlace, draft, visitor]);
  const listed = travelogueRowsForPlace(feed.rows, '');
  assert.equal(feed.rows.some((row) => row.id === 'draft'), false);
  assert.equal(feed.rows.some((row) => row.id === 'reef-today'), true);
  assert.equal(feed.count, listed.length);
  assert.equal(feed.placeChipSum, listed.length);
  assert.equal(feed.placeChips.find((chip) => chip.name === '그레이트 배리어 리프')?.count, 2);

  const subtitle = resolveLogbookPublicDashboardSubtitle({
    reportsLoading: false,
    travelogueCount: feed.count,
    reviewHubEnabled: true,
    reviewsLoading: false,
    reviewsLoadFailed: false,
    reviewCount: 143,
    locationFilter: '',
    filteredTravelogueCount: listed.length,
    t: (_key, vars) => `기행문 ${vars.travelogues} / 합계 ${vars.total}`,
  });
  assert.equal(subtitle, `기행문 ${feed.count} / 합계 ${feed.count + 143}`);

  const dashboard = readFileSync(join(root, 'src/pages/DailyReport/Dashboard.jsx'), 'utf8');
  const recent = readFileSync(join(root, 'src/pages/DailyReport/components/RecentList.jsx'), 'utf8');
  assert.match(dashboard, /buildLogbookTravelogueFeed/);
  assert.match(dashboard, /travelogueCount: travelogueFeed\.count/);
  assert.match(recent, /buildLogbookTravelogueFeed/);
  assert.match(recent, /xl:flex-wrap/);
  assert.match(recent, /더 보기/);
  assert.match(recent, /LogbookPlaceRegionDropdown/);
  assert.match(recent, /LOGBOOK_FEED_TYPE\.TRAVELOGUE/);
});

test('region scope chips hide a zero count unless that chip is selected', () => {
  const chips = [
    { id: 'all', count: 7 },
    { id: 'domestic', count: 0 },
    { id: 'overseas', count: 7 },
  ];
  assert.deepEqual(
    logbookReviewScopeChipsToShow(chips, 'all').map((chip) => chip.id),
    ['all', 'overseas'],
  );
  assert.deepEqual(
    logbookReviewScopeChipsToShow(chips, 'domestic').map((chip) => chip.id),
    ['all', 'domestic', 'overseas'],
  );
  const filter = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookOfficialReviewFilter.jsx'),
    'utf8',
  );
  assert.match(filter, /logbookReviewScopeChipsToShow\(majorOptions, major\)/);
});

test('place chip fade shows only while a single row still hides chips', () => {
  assert.equal(shouldShowLogbookChipRowFade({
    scrollWidth: 900,
    clientWidth: 390,
    scrollLeft: 0,
    flexWrap: 'nowrap',
  }), true);
  assert.equal(shouldShowLogbookChipRowFade({
    scrollWidth: 900,
    clientWidth: 390,
    scrollLeft: 520,
    flexWrap: 'nowrap',
  }), false);
  assert.equal(shouldShowLogbookChipRowFade({
    scrollWidth: 900,
    clientWidth: 1280,
    scrollLeft: 0,
    flexWrap: 'wrap',
  }), false);
});

test('review card links keep the review query on the list path and after focus', () => {
  const hub = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookOfficialReviewHubCard.jsx'),
    'utf8',
  );
  const grid = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookOfficialReviewCardGrid.jsx'),
    'utf8',
  );
  const reviewsTab = readFileSync(
    join(root, 'src/components/PlaceCard/tabs/ReviewsTab.jsx'),
    'utf8',
  );
  assert.match(hub, /buildPlaceReviewsHref\(placePath, review\.id\)/);
  assert.match(grid, /buildPlaceReviewsHref\(placePath, review\.id\)/);
  assert.doesNotMatch(reviewsTab, /placeReviewFocusSearchWithoutReview/);
});
