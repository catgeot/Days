import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { placeReviewCardsBuildFlag } from '../lib/gateo-vercel-build-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('place-review-cards e2e build mirrors production flags (review cards on, desktop-left-info off)', () => {
  const cfg = readFileSync(join(root, 'playwright.config.place-review-cards.js'), 'utf8');
  assert.doesNotMatch(cfg, /VITE_GATEO_PLACE_DESKTOP_LEFT_INFO=1/);
  assert.match(cfg, /VERCEL_ENV=production/);
  assert.match(cfg, /VITE_GATEO_PLACE_REVIEW_CARDS=1/);
  assert.match(cfg, /VITE_GATEO_PLACE_TRAVELOGUE_CARD=1/);
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'production' }), '1');
});

test('editorial travelogue card does not wait on visit-stories loading', () => {
  const hook = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/usePlaceEditorialTravelogues.js'),
    'utf8',
  );
  assert.doesNotMatch(hook, /isLoading:\s*isLoading\s*\|\|\s*storiesLoading/);
  const card = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceEditorialTravelogueCard.jsx'),
    'utf8',
  );
  assert.match(card, /data-place-travelogue-loading/);
  assert.match(card, /PlaceEditorialTravelogueCardSkeleton/);
});