import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildPlaceReviewKeyLines,
  buildPlaceReviewKeyLinesByPlace,
  placeReviewVisitStoryDisplayTitle,
  placeReviewVisibleInVisitStories,
  placeVisitStoriesShowViewAll,
  stripPlaceNamePrefix,
} from '../../src/utils/placeReviewEditorial.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('place review lists tie-break equal created_at with id ascending', () => {
  const stories = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/useVisitStories.js'),
    'utf8',
  );
  const reviews = readFileSync(join(root, 'src/hooks/usePlaceReviews.js'), 'utf8');
  for (const src of [stories, reviews]) {
    assert.match(src, /\.order\('created_at', \{ ascending: false \}\)/);
    assert.match(src, /\.order\('id', \{ ascending: true \}\)/);
  }
});

test('useVisitStories does not select place_reviews.title', () => {
  const src = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/useVisitStories.js'),
    'utf8',
  );
  assert.match(src, /\.from\('place_reviews'\)/);
  assert.match(src, /select\('id, content, content_blocks, persona_label, is_public, is_editorial, created_at'\)/);
  const reviewsBlock = src.split(".from('place_reviews')")[1]?.split('.eq(')[0] ?? '';
  assert.doesNotMatch(reviewsBlock, /\btitle\b/);
});

test('placeReviewVisitStoryDisplayTitle trims on word boundary with ellipsis', () => {
  const long = 'A'.repeat(50);
  const spaced = `${'word '.repeat(12)}tail`;
  assert.equal(placeReviewVisitStoryDisplayTitle({ content: 'Short headline' }), 'Short headline');
  assert.match(placeReviewVisitStoryDisplayTitle({ content: long }), /…$/);
  const titled = placeReviewVisitStoryDisplayTitle({ content: spaced });
  assert.ok(titled.length <= 42);
  assert.match(titled, /…$/);
});

test('place card key line strips a leading place name and particle', () => {
  const names = ['프라하', 'Prague', 'prague'];
  assert.equal(
    stripPlaceNamePrefix('프라하는 카를교 인파에서 한 걸음만 비켜서도 공기가 달라져요', names),
    '카를교 인파에서 한 걸음만 비켜서도 공기가 달라져요',
  );
  assert.equal(
    stripPlaceNamePrefix('프라하의 밤 에너지는 맥주홀에서 시작해요.', names),
    '밤 에너지는 맥주홀에서 시작해요.',
  );
  assert.equal(
    stripPlaceNamePrefix('프라하에 하루를 맡기면 구시가 광장보다 강이 먼저예요', names),
    '하루를 맡기면 구시가 광장보다 강이 먼저예요',
  );
  assert.equal(
    stripPlaceNamePrefix('삿포로의 맛은 국물 두 그릇으로 나누면 또렷해져요', ['삿포로', 'Sapporo']),
    '맛은 국물 두 그릇으로 나누면 또렷해져요',
  );
  assert.equal(
    stripPlaceNamePrefix('처음 도착했을 때 무척 인상적인 여행지였어요', names),
    '처음 도착했을 때 무척 인상적인 여행지였어요',
  );
});

test('place card key line drops parenthetical foreign glosses', () => {
  assert.equal(
    stripPlaceNamePrefix('바츨라프 광장(Václavské náměstí, 광장 안내) 위쪽, 국립박물관 앞', ['프라하']),
    '바츨라프 광장 위쪽, 국립박물관 앞',
  );
});

test('sibling key lines that share four syllables move to the next clause', () => {
  const names = ['프라하'];
  const lines = buildPlaceReviewKeyLines([
    { content: '프라하는 같은시작 앞부분, 뒤의 문장이에요' },
    { content: '프라하는 같은시작 뒷부분, 다른 결말이에요' },
  ], names, 72);
  assert.equal(lines[0], '같은시작 앞부분, 뒤의 문장이에요');
  assert.equal(lines[1], '다른 결말이에요');
});

test('key line cut at a finished sentence does not add an ellipsis', () => {
  const [sapporo] = buildPlaceReviewKeyLines([
    { content: '삿포로의 맛은 국물 두 그릇으로 나누면 또렷해져요. 다음 문장은 카드에 넣지 않아요' },
  ], ['삿포로', 'Sapporo'], 36);
  assert.equal(sapporo, '맛은 국물 두 그릇으로 나누면 또렷해져요.');
  assert.doesNotMatch(sapporo, /[.。!?]\s*…$/);

  const [coast] = buildPlaceReviewKeyLines([
    { content: '카오락은 방삭·팍윕 해변, 한적한 쪽 해안이에요. 이어서 더 긴 설명이 이어져요' },
  ], ['카오락'], 36);
  assert.equal(coast, '방삭·팍윕 해변, 한적한 쪽 해안이에요.');
  assert.doesNotMatch(coast, /[.。!?]\s*…$/);

  const [bang] = buildPlaceReviewKeyLines([
    { content: '프라하는 첫 문장이다! 두 번째 문장은 길어서 카드 밖으로 넘어가요' },
  ], ['프라하'], 12);
  assert.equal(bang, '첫 문장이다!');

  const [periodMark] = buildPlaceReviewKeyLines([
    { content: '교토는 첫 골목이다。 두 번째 문장은 카드에 남기지 않아요' },
  ], ['교토'], 12);
  assert.equal(periodMark, '첫 골목이다。');
});

test('list title helper stays unstripped so the flag-off row is unchanged', () => {
  assert.equal(
    placeReviewVisitStoryDisplayTitle({ content: '프라하는 카를교 인파에서 한 걸음만 비켜요' }),
    '프라하는 카를교 인파에서 한 걸음만 비켜요',
  );
});

test('warehouse cards share the same key line helper per place', () => {
  const lines = buildPlaceReviewKeyLinesByPlace([
    { place_slug: 'prague', place_name: '프라하', content: '프라하는 카를교에서 시작해요' },
    { place_slug: 'sapporo', place_name: '삿포로', content: '삿포로의 맛은 국물이에요' },
  ], {
    maxLen: 72,
    namesFor: (review) => [review.place_name],
    placeKey: (review) => review.place_slug,
  });
  assert.deepEqual(lines, ['카를교에서 시작해요', '맛은 국물이에요']);
});

test('horizontal carousel caps at six review cards', () => {
  const editorial = readFileSync(
    join(root, 'src/utils/placeReviewEditorial.js'),
    'utf8',
  );
  assert.match(editorial, /export const PLACE_VISIT_STORY_CARD_MAX = 6/);
  const cards = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceVisitStoryCards.jsx'),
    'utf8',
  );
  assert.match(cards, /slice\(0, PLACE_VISIT_STORY_CARD_MAX\)/);
});

test('전체 보기 is only for 7 or more reviews', () => {
  assert.equal(placeVisitStoriesShowViewAll(1), false);
  assert.equal(placeVisitStoriesShowViewAll(6), false);
  assert.equal(placeVisitStoriesShowViewAll(7), true);
});

test('placeReviewVisibleInVisitStories requires is_public and preview text', () => {
  assert.equal(
    placeReviewVisibleInVisitStories({ is_public: false, content: 'hello' }),
    false,
  );
  assert.equal(
    placeReviewVisibleInVisitStories({ is_public: true, content: '   ' }),
    false,
  );
  assert.equal(
    placeReviewVisibleInVisitStories({ is_public: true, content: '공식 리뷰 본문' }),
    true,
  );
});
