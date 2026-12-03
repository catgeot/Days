import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const modUrl = pathToFileURL(join(root, 'src/pages/Home/lib/placeVideoCache.js')).href;
const {
  shouldRefreshPlaceVideoCache,
  isRetryBlockingRefetch,
  isMetadataExpired,
  placeVideosForClient,
  filterPlaceVideoList,
} = await import(modUrl);

const DAY = 24 * 60 * 60 * 1000;

test('shouldRefreshPlaceVideoCache returns true when last_updated older than 30 days and no backoff', () => {
  const now = Date.now();
  const row = {
    videos: [{ id: 'v1' }],
    next_retry_at: null,
    last_updated: new Date(now - 31 * DAY).toISOString(),
  };
  assert.equal(shouldRefreshPlaceVideoCache(row, now), true);
});

test('shouldRefreshPlaceVideoCache respects next_retry_at when metadata fresh', () => {
  const now = Date.now();
  const row = {
    videos: [{ id: 'v1' }],
    next_retry_at: new Date(now + DAY).toISOString(),
    last_updated: new Date(now - DAY).toISOString(),
  };
  assert.equal(shouldRefreshPlaceVideoCache(row, now), false);
});

test('placeVideosForClient strips title when last_updated expired', () => {
  const row = {
    videos: [{ id: 'a', title: 'old', channelTitle: 'c' }],
    last_updated: '2020-01-01T00:00:00.000Z',
  };
  assert.deepEqual(placeVideosForClient(row), [{ id: 'a' }]);
});

test('placeVideosForClient filters unrelated titles when query anchor given', () => {
  const row = {
    videos: [
      { id: 'noise', title: '미녀경찰 소개팅' },
      { id: 'ok', title: 'Aconcagua climb vlog' },
    ],
    last_updated: new Date().toISOString(),
  };
  const out = placeVideosForClient(row, {
    query: 'Aconcagua Argentina',
    name: '아콩카과',
  });
  assert.deepEqual(out.map((v) => v.id), ['ok']);
});

test('filterPlaceVideoList drops five Aconcagua noise titles on L3-shaped edge payload', () => {
  const edgeVideos = [
    { id: 'QCrzc9WjzxE', title: '미녀경찰 소개팅 라틴아메리카' },
    { id: 'N6s70JVnFw4', title: '한국남자가 아르헨티나로 여행가서 생긴 일' },
    { id: 'v3', title: '아르헨티나 부에노스아이레스 만원살기' },
    { id: 'v4', title: "'월급 90만원이요?' 물가100% 폭등한 나라의 미녀경찰과 데이트" },
    { id: 'v5', title: '아르헨티나 여행 브이로그 일상' },
    { id: 'good', title: 'Aconcagua base camp trek Argentina' },
  ];
  const out = filterPlaceVideoList(edgeVideos, {
    query: 'Aconcagua Argentina',
    name: '아콩카과',
    name_en: 'Aconcagua',
  });
  assert.deepEqual(out.map((v) => v.id), ['good']);
});

test('placeVideosForClient filters unrelated titles before metadata strip when expired', () => {
  const row = {
    videos: [
      { id: 'noise', title: '미녀경찰 소개팅' },
      { id: 'ok', title: '아콩카과 정상 등정 브이로그' },
    ],
    last_updated: '2020-01-01T00:00:00.000Z',
  };
  const out = placeVideosForClient(row, {
    query: 'Aconcagua Argentina',
    name: '아콩카과',
  });
  assert.deepEqual(out, [{ id: 'ok' }]);
});

test('filterPlaceVideoList skips relevance for free-search pins', () => {
  const generic = [{ id: 'm0', title: 'm0' }];
  assert.deepEqual(
    filterPlaceVideoList(generic, { query: '화곡리 서울', skipPlaceRelevance: true }),
    generic,
  );
});

test('filterPlaceVideoList without catalog query leaves generic list unchanged', () => {
  const generic = [
    { id: 'a', title: '서울 맛집 투어' },
    { id: 'b', title: '부산 여행 브이로그' },
  ];
  assert.deepEqual(filterPlaceVideoList(generic), generic);
});

test('expired metadata + future next_retry_at does not refetch (backoff gate)', () => {
  const now = Date.now();
  const row = {
    videos: [{ id: 'v1' }],
    next_retry_at: new Date(now + 2 * DAY).toISOString(),
    last_updated: new Date(now - 31 * DAY).toISOString(),
  };
  assert.equal(isMetadataExpired(row.last_updated, now), true);
  assert.equal(isRetryBlockingRefetch(row, now), true);
  assert.equal(shouldRefreshPlaceVideoCache(row, now), false);
});
