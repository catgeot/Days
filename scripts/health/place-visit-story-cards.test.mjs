import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  placeReviewCardsBuildFlag,
  placeTravelogueCardBuildFlag,
} from '../lib/gateo-vercel-build-env.mjs';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoPlaceReviewCardsEnabled,
} from '../../src/shared/gateoFeatureFlags.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('place review cards default on for Vercel production/preview; local off unless explicit 1', () => {
  assert.equal(placeReviewCardsBuildFlag({}), '');
  assert.equal(placeReviewCardsBuildFlag({ VITE_GATEO_PLACE_REVIEW_CARDS: '1', VERCEL_ENV: 'production' }), '1');
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_REVIEW_CARDS: '0' }), '');
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_REVIEW_CARDS: 'false' }), '');
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_PLACE_REVIEW_CARDS: '0' }), '');
  assert.equal(placeReviewCardsBuildFlag({ VITE_GATEO_PLACE_REVIEW_CARDS: '1' }), '1');
  assert.equal(placeReviewCardsBuildFlag({ VITE_GATEO_PLACE_REVIEW_CARDS: 'false' }), '');

  const key = GATEO_ENV_FLAG_NAMES.PLACE_REVIEW_CARDS;
  const prev = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '';
  assert.equal(isGateoPlaceReviewCardsEnabled(), false);
  globalThis.__VITE_ENV__[key] = '1';
  assert.equal(isGateoPlaceReviewCardsEnabled(), true);
  if (prev === undefined) delete globalThis.__VITE_ENV__[key];
  else globalThis.__VITE_ENV__[key] = prev;
});

test('vite bakes the place review cards flag from placeReviewCardsBuildFlag', () => {
  const vite = readFileSync(join(root, 'vite.config.js'), 'utf8');
  assert.match(vite, /placeReviewCardsBuildFlag/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_PLACE_REVIEW_CARDS/);
});

test('place travelogue card default on for Vercel production/preview; local off unless explicit 1', () => {
  assert.equal(placeTravelogueCardBuildFlag({}), '');
  assert.equal(
    placeTravelogueCardBuildFlag({ VITE_GATEO_PLACE_TRAVELOGUE_CARD: '1', VERCEL_ENV: 'production' }),
    '1',
  );
  assert.equal(placeTravelogueCardBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(
    placeTravelogueCardBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_TRAVELOGUE_CARD: '0' }),
    '',
  );
  assert.equal(
    placeTravelogueCardBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_TRAVELOGUE_CARD: 'false' }),
    '',
  );
  assert.equal(placeTravelogueCardBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(
    placeTravelogueCardBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_PLACE_TRAVELOGUE_CARD: '0' }),
    '',
  );
  assert.equal(placeTravelogueCardBuildFlag({ VITE_GATEO_PLACE_TRAVELOGUE_CARD: '1' }), '1');
  assert.equal(placeTravelogueCardBuildFlag({ VITE_GATEO_PLACE_TRAVELOGUE_CARD: 'false' }), '');
});

test('vite bakes the place travelogue card flag from placeTravelogueCardBuildFlag', () => {
  const vite = readFileSync(join(root, 'vite.config.js'), 'utf8');
  assert.match(vite, /placeTravelogueCardBuildFlag/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_PLACE_TRAVELOGUE_CARD/);
});

test('horizontal story cards reuse the warehouse photo fallback and do not scroll the page', () => {
  const cards = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceVisitStoryCards.jsx'),
    'utf8',
  );
  const stories = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceVerifiedFacts.jsx'),
    'utf8',
  );
  const grid = readFileSync(
    join(root, 'src/pages/DailyReport/components/LogbookOfficialReviewCardGrid.jsx'),
    'utf8',
  );
  assert.match(cards, /LogbookOfficialReviewHubCardMedia/);
  assert.match(cards, /buildPlaceReviewKeyLines/);
  assert.match(cards, /place\.facts\.officialReviewerBadge/);
  assert.match(cards, /place\.facts\.travelerReviewBadge/);
  assert.match(cards, /place\.facts\.reviewCardCta/);
  assert.match(cards, /place\.facts\.viewAllStories/);
  assert.match(cards, /PLACE_VISIT_STORY_CARD_MAX/);
  assert.match(cards, /data-visit-story-end-card/);
  assert.match(cards, /place\.facts\.viewAllReviewsInTab/);
  assert.match(cards, /data-visit-story-scroll/);
  assert.doesNotMatch(cards, /data-section-toggle-label/);
  assert.doesNotMatch(cards, /scrollIntoView/);
  assert.doesNotMatch(cards, /window\.scrollTo/);
  assert.doesNotMatch(cards, /화면은 그대로예요/);
  assert.doesNotMatch(cards, /옆으로 넘기면/);
  assert.doesNotMatch(cards, /aria-label=["']이전/);
  assert.doesNotMatch(cards, /aria-label=["']다음/);
  assert.match(stories, /isGateoPlaceReviewCardsEnabled/);
  assert.match(stories, /data-visit-story-title/);
  assert.match(grid, /buildPlaceReviewKeyLinesByPlace/);
});

test('GATEO travelogue card matches visit-story card visual weight', () => {
  const travelogue = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceEditorialTravelogueCard.jsx'),
    'utf8',
  );
  assert.match(travelogue, /data-place-travelogue-title/);
  assert.match(travelogue, /data-place-travelogue-cta/);
  assert.match(travelogue, /h-\[110px\].*lg:h-\[118px\]/s);
  assert.match(travelogue, /rounded-2xl border border-white\/10 bg-white\/\[0\.045\]/);
  assert.doesNotMatch(travelogue, /h-24 w-24/);
});
