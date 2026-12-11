import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildPersistPlaceGalleryArgs,
  freshGalleryImagesForAppend,
  isThinStockOnlyGallery,
} from '../../src/shared/api/placeGalleryPersist.js';
import {
  filterGalleryImagesForPersist,
  galleryPhotoPositivelyMatchesTarget,
  galleryUnsplashSearchQuery,
  resolveGallerySaveTarget,
} from '../../src/utils/gallerySaveGuard.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const hook = readFileSync(
  join(root, 'src/components/PlaceCard/hooks/usePlaceGallery.js'),
  'utf8',
);

const clark = resolveGallerySaveTarget({
  slug: 'clark',
  name: '클락',
  name_en: 'Clark',
  country: '필리핀',
  country_en: 'Philippines',
}, 'clark');

function photo(id, fields) {
  return {
    id,
    source: 'unsplash',
    urls: { small: `https://images.unsplash.com/${id}`, regular: `https://images.unsplash.com/${id}` },
    ...fields,
  };
}

test('load-more append sends only new ids and no refresh timestamp', () => {
  const stored = [photo('kept-1'), photo('kept-2')];
  const merged = [...stored, photo('fresh-1')];
  const fresh = freshGalleryImagesForAppend(stored, merged);
  assert.deepEqual(fresh.map((img) => img.id), ['fresh-1']);
  assert.deepEqual(freshGalleryImagesForAppend(stored, stored), []);

  const args = buildPersistPlaceGalleryArgs({
    placeId: 'clark',
    mode: 'append',
    images: fresh,
    imageUrl: null,
  });
  assert.equal(args.p_mode, 'append');
  assert.equal(args.p_place_id, 'clark');
  assert.deepEqual(args.p_images.map((img) => img.id), ['fresh-1']);
  assert.deepEqual(
    Object.keys(args).sort(),
    ['p_image_url', 'p_images', 'p_mode', 'p_place_id'],
  );
  assert.equal(Object.hasOwn(args, 'last_updated'), false);
  assert.equal(Object.hasOwn(args, 'p_last_updated'), false);
});

test('load-more persist is append and does not stamp the 7-day SWR clock', () => {
  const marker = hook.indexOf('if (forceRefresh) {\n          // 새로 붙은 사진만 append');
  assert.ok(marker > 0, 'load-more append branch');
  const end = hook.indexOf('} else if (allImagesRef.current.length > 0 && canPersistGallery)', marker);
  assert.ok(end > marker);
  const branch = hook.slice(marker, end);
  assert.match(branch, /persistGallery\('append', appended\)/);
  assert.match(branch, /freshGalleryImagesForAppend\(imagesBeforePersist, allImagesRef\.current\)/);
  assert.doesNotMatch(branch, /writeGallerySwrAt/);
  assert.doesNotMatch(branch, /persistGallery\('replace'/);
  assert.doesNotMatch(branch, /last_updated/);
  assert.match(hook, /if \(!forceRefresh\) writeGallerySwrAt\(stablePlaceKey\)/);
  assert.match(hook, /payloadMode === 'merge_keep_hero' \|\| payloadMode === 'append'/);
});

test('clark search override names Freeport, Angeles, and Pampanga', () => {
  const start = hook.indexOf('clark:');
  assert.ok(start > 0);
  const block = hook.slice(start, start + 420);
  assert.match(block, /primary: 'Clark Freeport Pampanga Philippines'/);
  assert.match(block, /backup: 'Clark International Airport Angeles City Pampanga'/);
  assert.doesNotMatch(block, /Manila|마닐라|Visayas|비사야|Bataan|바탄|Cebu|세부|Boracay|보라카이/);
  assert.equal(
    galleryUnsplashSearchQuery('Clark Freeport Pampanga Philippines', clark),
    'Clark Freeport Pampanga Philippines',
  );
  assert.equal(
    galleryUnsplashSearchQuery('Clark International Airport Angeles City Pampanga', clark),
    'Clark International Airport Angeles City Pampanga Philippines',
  );
  assert.doesNotMatch(hook, /GALLERY_DB_SKIP_SLUGS = new Set\(\[[^\]]*clark/);
});

test('clark persist keeps Pampanga photos and drops Pasay, Visayas, and Bataan', () => {
  const kept = [
    photo('crk', { alt_description: 'Scenic highway view with road signs pointing to Clark and Floridablanca' }),
    photo('freeport', { description: 'Clark Freeport Zone, Pampanga, Philippines' }),
    photo('angeles', { alt_description: 'Angeles City skyline in Pampanga' }),
  ];
  const dropped = [
    photo('moa', { alt_description: 'The iconic Globe at SM Mall of Asia, Pasay City, Philippines' }),
    photo('moa-2', { alt_description: 'SM Mall of Asia Globe in Pasay City, Philippines' }),
    photo('visayas', { alt_description: 'A highway through lush mountains in Western Visayas, Philippines' }),
    photo('bagac', { alt_description: 'Las Casas Filipinas de Acuzar in Bagac, Philippines' }),
    photo('manila', { description: 'Intramuros, Manila, Philippines' }),
  ];
  const philippinesOnly = photo('statue', {
    alt_description: 'A bronze statue in a park in the Philippines',
  });
  const saved = filterGalleryImagesForPersist([...dropped, ...kept, philippinesOnly], clark);
  assert.deepEqual(saved.map((img) => img.id), ['crk', 'freeport', 'angeles', 'statue']);
  assert.equal(galleryPhotoPositivelyMatchesTarget(philippinesOnly, clark), true);
  assert.equal(
    galleryPhotoPositivelyMatchesTarget(
      photo('la', { alt_description: 'downtown Los Angeles at night' }),
      clark,
    ),
    false,
  );
});

test('thin stock refetch still skips Pexels rows and rows longer than 7', () => {
  const unsplash = (id) => photo(id, { source: 'unsplash' });
  const pexels = (id) => photo(id, { source: 'pexels', urls: { small: `https://images.pexels.com/${id}` } });
  assert.equal(isThinStockOnlyGallery([unsplash('a'), unsplash('b')], 7), true);
  assert.equal(isThinStockOnlyGallery(Array.from({ length: 8 }, (_, i) => unsplash(`u-${i}`)), 7), false);
  assert.equal(isThinStockOnlyGallery([pexels('p1'), pexels('p2'), unsplash('u')], 7), false);
  assert.equal(
    isThinStockOnlyGallery([
      { id: 'tourapi-1', source: 'tourapi', urls: { small: 'https://tong.visitkorea.or.kr/a.jpg' } },
      unsplash('u'),
    ], 7),
    false,
  );
  assert.match(hook, /isThinStockOnlyGallery\(images, GALLERY_THIN_STOCK_REFETCH_MAX\)/);
  assert.match(hook, /GALLERY_THIN_STOCK_REFETCH_MAX = 7/);
});
