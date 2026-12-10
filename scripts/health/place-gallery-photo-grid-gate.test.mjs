import assert from 'node:assert/strict';
import test from 'node:test';
import { computePlaceGalleryPhotoGridReady } from '../../src/components/PlaceCard/common/placeGalleryPhotoGridGate.js';

test('photo grid gate — stories or travelogue loading shell blocks photo column', () => {
  assert.equal(
    computePlaceGalleryPhotoGridReady({
      mountInGallery: true,
      hasFacts: false,
      stories: [],
      isLoading: true,
      reviewsLoading: true,
      reviewCount: 0,
      reviewsCountHint: null,
      travelogueEnabled: true,
      travelogueLoading: false,
      travelogueItemCount: 1,
      travelogueCountHint: 1,
    }),
    false,
  );
  assert.equal(
    computePlaceGalleryPhotoGridReady({
      mountInGallery: true,
      hasFacts: false,
      stories: [],
      isLoading: true,
      reviewsLoading: true,
      reviewCount: 0,
      reviewsCountHint: 0,
      travelogueEnabled: true,
      travelogueLoading: true,
      travelogueItemCount: 0,
      travelogueCountHint: 1,
    }),
    false,
  );
  assert.equal(
    computePlaceGalleryPhotoGridReady({
      mountInGallery: true,
      hasFacts: false,
      stories: [],
      isLoading: false,
      reviewsLoading: false,
      reviewCount: 0,
      reviewsCountHint: 0,
      travelogueEnabled: true,
      travelogueLoading: false,
      travelogueItemCount: 1,
      travelogueCountHint: 1,
    }),
    true,
  );
});