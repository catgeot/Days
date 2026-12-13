import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  placeReviewCardsBuildFlag,
  placeTravelogueCardBuildFlag,
} from '../lib/gateo-vercel-build-env.mjs';
import { editorialQueryPlaceSlug } from '../../src/utils/placeEditorialTravelogue.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('place-review-cards e2e build mirrors production flags (review cards on, desktop-left-info off)', () => {
  const cfg = readFileSync(join(root, 'playwright.config.place-review-cards.js'), 'utf8');
  assert.doesNotMatch(cfg, /VITE_GATEO_PLACE_DESKTOP_LEFT_INFO=1/);
  assert.match(cfg, /VERCEL_ENV=production/);
  assert.match(cfg, /VITE_GATEO_PLACE_REVIEW_CARDS=1/);
  assert.match(cfg, /VITE_GATEO_PLACE_TRAVELOGUE_CARD=1/);
  assert.equal(placeReviewCardsBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(placeTravelogueCardBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(placeTravelogueCardBuildFlag({ VERCEL_ENV: 'production' }), '1');
});

test('place-review-cards e2e vite bakes onepage + floating toolbar on for production mirror', async () => {
  const { placeOnepageBuildFlag, floatingToolbarBuildFlag } = await import(
    '../lib/gateo-vercel-build-env.mjs'
  );
  assert.equal(placeOnepageBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(floatingToolbarBuildFlag({ VERCEL_ENV: 'production' }), '1');
});

test('editorial place slugs for prague seoul busan khao-lak match reports.place_slug', () => {
  for (const slug of ['prague', 'seoul', 'busan', 'khao-lak']) {
    const target = resolvePlaceTargetFromSlug(slug, { savedTrips: [], category: 'paradise' });
    assert.ok(target, `resolvePlaceTargetFromSlug(${slug})`);
    assert.equal(String(target.slug).toLowerCase(), slug, `location.slug for ${slug}`);
    assert.equal(editorialQueryPlaceSlug(target), slug, `editorialQueryPlaceSlug for ${slug}`);
  }
});

test('editorial travelogue card does not wait on visit-stories loading', () => {
  const hook = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/usePlaceEditorialTravelogues.js'),
    'utf8',
  );
  assert.doesNotMatch(hook, /isLoading:\s*isLoading\s*\|\|\s*storiesLoading/);
  assert.match(hook, /placeTravelogueCountHintCache/);
  assert.match(hook, /fetchEditorialTraveloguesByPlaceSlug/);
  assert.match(hook, /assemblePlaceEditorialTravelogues/);
  assert.doesNotMatch(hook, /fetchRelatedBlogRows/);
  assert.match(hook, /travelogueCountHintFromRows/);
  const card = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceEditorialTravelogueCard.jsx'),
    'utf8',
  );
  assert.match(card, /data-place-travelogue-loading/);
  assert.match(card, /PlaceEditorialTravelogueCardSkeleton/);
  assert.match(card, /data-place-travelogue-skeleton/);
  assert.doesNotMatch(card, /slug\s*===/);
});

test('travelogue visibility — compact shell while loading, no block when 0 items', async () => {
  const { computePlaceEditorialTravelogueVisibility } = await import(
    '../../src/components/PlaceCard/common/placeEditorialTravelogueVisibility.js'
  );
  const loadingUnknown = computePlaceEditorialTravelogueVisibility({
    isLoading: true,
    itemCount: 0,
    travelogueCountHint: null,
  });
  assert.equal(loadingUnknown.showLoadingShell, true);
  const loadingZero = computePlaceEditorialTravelogueVisibility({
    isLoading: true,
    itemCount: 0,
    travelogueCountHint: 0,
  });
  assert.equal(loadingZero.showLoadingShell, false);
  assert.equal(loadingUnknown.shouldRender, true);
  const empty = computePlaceEditorialTravelogueVisibility({ isLoading: false, itemCount: 0 });
  assert.equal(empty.knowsNoTravelogue, true);
  assert.equal(empty.shouldRender, false);
});