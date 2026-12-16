import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  PLACE_GALLERY_SECTION,
  consumePlaceGallerySectionAfterReview,
  parsePlaceGallerySectionFromHash,
  parsePlaceGallerySectionFromSearch,
  queuePlaceGallerySectionAfterReview,
  peekPlaceGallerySectionAfterReview,
  resolvePlaceGallerySectionAutoOpen,
} from '../../src/utils/placeGallerySectionFocus.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('parse hash and ?section= targets', () => {
  assert.equal(parsePlaceGallerySectionFromHash('#facts'), PLACE_GALLERY_SECTION.FACTS);
  assert.equal(parsePlaceGallerySectionFromHash('#stories'), PLACE_GALLERY_SECTION.STORIES);
  assert.equal(parsePlaceGallerySectionFromHash('#wiki'), null);
  assert.equal(parsePlaceGallerySectionFromSearch('?section=stories&lang=ko'), PLACE_GALLERY_SECTION.STORIES);
  assert.equal(parsePlaceGallerySectionFromSearch('?section=planner'), null);
});

test('review flash is in-memory and consumed once', () => {
  queuePlaceGallerySectionAfterReview('cairo', PLACE_GALLERY_SECTION.STORIES);
  assert.equal(
    resolvePlaceGallerySectionAutoOpen('cairo', { hash: '', search: '' }),
    PLACE_GALLERY_SECTION.STORIES,
  );
  assert.equal(peekPlaceGallerySectionAfterReview('cairo'), PLACE_GALLERY_SECTION.STORIES);
  assert.equal(consumePlaceGallerySectionAfterReview('cairo'), PLACE_GALLERY_SECTION.STORIES);
  assert.equal(peekPlaceGallerySectionAfterReview('cairo'), null);
  assert.equal(
    resolvePlaceGallerySectionAutoOpen('cairo', { hash: '', search: '' }),
    null,
  );
});

test('gallery local-info lists every topic collapsed and expands one topic', () => {
  const factsUi = readFileSync(join(root, 'src/components/PlaceCard/common/PlaceVerifiedFacts.jsx'), 'utf8');
  const cardsUi = readFileSync(join(root, 'src/components/PlaceCard/common/PlaceVisitStoryCards.jsx'), 'utf8');
  assert.match(factsUi, /usePlaceGallerySectionOpen\(\s*\n?\s*PLACE_GALLERY_SECTION\.FACTS[\s\S]*?\btrue\b/s);
  assert.match(factsUi, /PlaceFactsSectionHeader/);
  assert.equal(factsUi.includes('defaultSectionOpen'), false);
  assert.match(factsUi, /data-local-info-open=\{open \? 'true' : 'false'\}/);
  assert.match(factsUi, /aria-expanded=\{open\}/);
  assert.match(factsUi, /nextLocalInfoOpenId/);
  assert.doesNotMatch(factsUi, /summarizeLocalInfoLine/);
  assert.doesNotMatch(factsUi, /data-local-info-summary/);
  assert.doesNotMatch(factsUi, /data-local-info-open="true"/);
  assert.match(factsUi, /usePlaceGallerySectionOpen\(\s*\n?\s*PLACE_GALLERY_SECTION\.STORIES[\s\S]*cardsOn/s);
  assert.match(factsUi, /routeLocation\.pathname/);
  assert.match(factsUi, /id=\{PLACE_GALLERY_SECTION\.FACTS\}/);
  assert.match(factsUi, /id=\{PLACE_GALLERY_SECTION\.STORIES\}/);
  assert.equal(factsUi.includes('useState(true)'), false);
  assert.match(factsUi, /rounded-full px-2\.5 py-1 text-sm/);
  assert.match(factsUi, /size=\{16\}/);
  assert.equal(factsUi.includes('queuePlaceGallerySectionAfterReview'), false);
  assert.doesNotMatch(cardsUi, /data-section-toggle-label/);
  assert.doesNotMatch(cardsUi, /place\.facts\.expand/);
});

test('reviews tab queues stories expand after new review', () => {
  const reviewsTab = readFileSync(join(root, 'src/components/PlaceCard/tabs/ReviewsTab.jsx'), 'utf8');
  assert.match(reviewsTab, /queuePlaceGallerySectionAfterReview\(placeSlug, PLACE_GALLERY_SECTION\.STORIES\)/);
  assert.match(reviewsTab, /place-visit-stories-refresh/);
  const visitStoriesHook = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/useVisitStories.js'),
    'utf8',
  );
  assert.match(visitStoriesHook, /place-visit-stories-refresh/);
});

test('gallery column order and tile aspect reserve (12/5 owner: stories above photo grid)', () => {
  const gallery = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryView.jsx'),
    'utf8',
  );
  const scrollMem = readFileSync(
    join(root, 'src/components/PlaceCard/common/placeScrollMemory.js'),
    'utf8',
  );
  assert.match(gallery, /GALLERY_TILE_FALLBACK_ASPECT/);
  assert.match(gallery, /aspectRatio: tileAspectRatio/);
  assert.match(gallery, /columns-2 gap-4 space-y-4/);
  assert.doesNotMatch(gallery, /attachGalleryStoriesScrollCompensation/);
  assert.doesNotMatch(scrollMem, /attachGalleryStoriesScrollCompensation/);
  const scrollColumn = gallery.slice(gallery.indexOf('data-place-gallery-scroll'));
  assert.match(scrollColumn, /computePlaceGalleryPhotoGridReady|PlaceGalleryScrollEditorialColumn/);
  assert.match(scrollColumn, /data-place-gallery-photo-grid/);
  assert.match(scrollColumn, /data-place-gallery-photo-grid-scroll-reserve/);
  assert.match(scrollColumn, /photoGridReady && showLoadingChrome/);
});
