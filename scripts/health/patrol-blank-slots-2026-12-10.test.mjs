import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('festival grid thumbDecoded — layout size cache must not skip decode', () => {
  const card = readFileSync(
    join(root, 'src/pages/Korea/components/FestivalGridPhotoCard.jsx'),
    'utf8',
  );
  assert.match(card, /const thumbDecoded = Boolean\(currentLoaded\?\.decoded\)/);
  assert.doesNotMatch(
    card,
    /const thumbDecoded = Boolean\(currentLoaded\?\.decoded \|\| initialPhotoSize\)/,
  );
  assert.match(card, /scrollportEager/);
  assert.match(card, /addEventListener\('scroll'/);
  assert.match(card, /data-festival-grid-thumb-fallback/);
  assert.doesNotMatch(card, /FestivalGridThumbLoadingShimmer/);
});

test('festival photo frame — mount-relative deadline for eager grid thumbs', () => {
  const frame = readFileSync(join(root, 'src/pages/Korea/festivalPhotoFrame.js'), 'utf8');
  assert.match(frame, /FESTIVAL_PHOTO_MOUNT_DEADLINE_MS/);
  assert.match(frame, /mountAtRef/);
});

test('patrol e2e spec — seoul festival grid only (no place gallery)', () => {
  const spec = readFileSync(
    join(root, 'e2e/patrol-blank-slots-2026-12-10.spec.js'),
    'utf8',
  );
  assert.match(spec, /seoul festival grid/i);
  assert.doesNotMatch(spec, /installSokchoGalleryMocks/);
  assert.doesNotMatch(spec, /place\/sokcho/);
  assert.match(spec, /time=fullPeriod/);
  assert.match(spec, /rollingFestivalYmdWindow/);
});