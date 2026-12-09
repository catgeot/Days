import assert from 'node:assert/strict';
import test from 'node:test';
import { computeGalleryFactsAndStoriesVisibility } from '../../src/components/PlaceCard/common/placeGalleryFactsAndStoriesVisibility.js';
import { computePlaceEditorialTravelogueVisibility } from '../../src/components/PlaceCard/common/placeEditorialTravelogueVisibility.js';
import { travelogueCountHintFromRows } from '../../src/components/PlaceCard/hooks/usePlaceEditorialTravelogues.js';

test('gallery visibility — unknown compact reserve, zero hides, >=1 shows cards shell', () => {
  const unknown = computeGalleryFactsAndStoriesVisibility({
    hasFacts: false,
    stories: [],
    isLoading: true,
    reviewsLoading: true,
    reviewCount: 0,
    reviewsCountHint: null,
  });
  assert.equal(unknown.showStoriesLoadingShell, true);

  const zero = computeGalleryFactsAndStoriesVisibility({
    hasFacts: false,
    stories: [],
    isLoading: true,
    reviewsLoading: true,
    reviewCount: 0,
    reviewsCountHint: 0,
  });
  assert.equal(zero.showStoriesLoadingShell, false);

  const many = computeGalleryFactsAndStoriesVisibility({
    hasFacts: false,
    stories: [],
    isLoading: true,
    reviewsLoading: true,
    reviewCount: 0,
    reviewsCountHint: 1,
  });
  assert.equal(many.showStoriesLoadingShell, true);
});

test('travelogue visibility — unknown uses compact shell, zero omits block', () => {
  const unknown = computePlaceEditorialTravelogueVisibility({
    isLoading: true,
    itemCount: 0,
    travelogueCountHint: null,
  });
  assert.equal(unknown.showLoadingShell, true);

  const zero = computePlaceEditorialTravelogueVisibility({
    isLoading: true,
    itemCount: 0,
    travelogueCountHint: 0,
  });
  assert.equal(zero.showLoadingShell, false);

  const hasOne = computePlaceEditorialTravelogueVisibility({
    isLoading: true,
    itemCount: 0,
    travelogueCountHint: 1,
  });
  assert.equal(hasOne.showLoadingShell, true);
});

test('travelogueCountHintFromRows matches list filter (editorial published only)', () => {
  const rows = [
    { id: '1', is_editorial: true, status: 'published', slug: 'a', title: 't', date: '2026-01-01' },
  ];
  assert.equal(travelogueCountHintFromRows(rows, []), 1);
  assert.equal(travelogueCountHintFromRows([], []), 0);
});