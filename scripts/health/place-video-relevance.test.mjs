import assert from 'node:assert/strict';
import { test } from 'node:test';
import catalog from '../../supabase/functions/fetch-place-videos/placeVideoCatalog.json' with { type: 'json' };
import {
  buildAnchoredPrimaryQuery,
  buildPlaceVideoRelevanceAnchor,
  filterRelevantPlaceVideos,
  placeVideoMentionsAnchor,
  placeVideoSearchLocale,
} from '../../supabase/functions/_shared/placeVideoRelevance.mjs';

test('Aconcagua anchor rejects Korea-only Argentina vlog titles', () => {
  const q = catalog.places.aconcagua;
  const anchor = buildPlaceVideoRelevanceAnchor(q, { extraAliases: ['아콩카과'] });
  const bad = [
    { title: "'월급 90만원이요?' 물가100% 폭등한 나라의 미녀경찰과 데이트 - 라틴아메리카(27)" },
    { title: '한국남자가 아르헨티나로 여행가서 생긴 일' },
    { title: '아르헨티나 부에노스아이레스 만원살기' },
  ];
  for (const row of bad) {
    assert.equal(placeVideoMentionsAnchor(row, anchor), false, row.title);
  }
  const ok = { title: 'Aconcagua summit climb Argentina trekking' };
  assert.equal(placeVideoMentionsAnchor(ok, anchor), true);
});

test('filtered list drops unrelated cached rows', () => {
  const anchor = buildPlaceVideoRelevanceAnchor('Aconcagua Argentina', { extraAliases: ['아콩카과'] });
  const out = filterRelevantPlaceVideos(
    [
      { id: 'a', title: '미녀경찰 소개팅' },
      { id: 'b', title: 'Aconcagua base camp hike' },
    ],
    anchor,
  );
  assert.deepEqual(out.map((v) => v.id), ['b']);
});

test('Latin catalog uses en search locale and hiking-anchored query', () => {
  const q = catalog.places.aconcagua;
  assert.deepEqual(placeVideoSearchLocale(q, 'ko'), { relevanceLanguage: 'en', regionCode: 'AR' });
  assert.match(buildAnchoredPrimaryQuery(q, 'ko'), /Aconcagua Argentina hiking climb travel vlog/i);
});

test('anchor-required video with no title channel or summary is rejected', () => {
  const anchor = buildPlaceVideoRelevanceAnchor('Aconcagua Argentina', { extraAliases: ['아콩카과'] });
  assert.equal(placeVideoMentionsAnchor({ id: 'x' }, anchor), false);
  assert.equal(placeVideoMentionsAnchor({ id: 'x', channelTitle: '   ' }, anchor), false);
});

test('Kyoto anchor accepts Japanese script title (京都)', () => {
  const anchor = buildPlaceVideoRelevanceAnchor('Kyoto Japan', {
    slug: 'kyoto',
    extraAliases: ['교토'],
    searchKeys: ['kyoto', '교토'],
  });
  assert.equal(
    placeVideoMentionsAnchor({ title: '京都 祇園 観光ガイド' }, anchor),
    true,
  );
  assert.equal(
    placeVideoMentionsAnchor({ title: '오사카 먹방 브이로그' }, anchor),
    false,
  );
});

test('아콩카과 in title passes Aconcagua anchor', () => {
  const anchor = buildPlaceVideoRelevanceAnchor('Aconcagua Argentina', { extraAliases: ['아콩카과'] });
  assert.equal(placeVideoMentionsAnchor({ title: '아콩카과 정상 등반' }, anchor), true);
});

test('Korean domestic place keeps ko locale', () => {
  const q = '부산 대한민국';
  assert.deepEqual(placeVideoSearchLocale(q, 'ko'), { relevanceLanguage: 'ko', regionCode: 'KR' });
  assert.match(buildAnchoredPrimaryQuery(q, 'ko'), /여행 브이로그/);
});