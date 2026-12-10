import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('festival grid thumbDecoded — layout size cache must not skip shimmer/decode', () => {
  const card = readFileSync(
    join(root, 'src/pages/Korea/components/FestivalGridPhotoCard.jsx'),
    'utf8',
  );
  assert.match(card, /const thumbDecoded = Boolean\(currentLoaded\?\.decoded\)/);
  assert.doesNotMatch(
    card,
    /const thumbDecoded = Boolean\(currentLoaded\?\.decoded \|\| initialPhotoSize\)/,
  );
  assert.match(card, /closest\('\[data-festival-list-scroll\]'\)/);
  assert.match(card, /addEventListener\('scroll'/);
  assert.match(card, /pendingShimmer=\{false\}/);
  assert.doesNotMatch(card, /FestivalGridThumbLoadingShimmer/);
});

test('place gallery grid — scrollport visibility + eager band for masonry lazy', () => {
  const gallery = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryView.jsx'),
    'utf8',
  );
  assert.match(gallery, /tileVisibleInGalleryScroller/);
  assert.match(gallery, /GALLERY_GRID_EAGER_TILE_COUNT = 24/);
  assert.match(gallery, /resolveListImageUrl/);
  assert.match(gallery, /data-place-gallery-scroll/);
  assert.match(gallery, /IntersectionObserver/);
  assert.match(gallery, /data-place-gallery-grid-tile/);
  assert.match(gallery, /droppedRef/);
  assert.match(gallery, /decode_stall/);
  assert.match(gallery, /data-place-gallery-grid-tile-sentinel/);
  assert.match(gallery, /addEventListener\('scroll'/);
  assert.match(gallery, /loadForced\]/);
});