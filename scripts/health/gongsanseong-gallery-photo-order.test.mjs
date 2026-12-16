import assert from 'node:assert/strict';
import test from 'node:test';

import { applyPlaceGalleryPhotoOrderOverrides } from '../../src/utils/placeGalleryPhotoOrderOverrides.js';
import { buildPlaceGalleryJsonLd } from '../../src/pages/Home/lib/placeSeoOg.js';
import { PLACE_GALLERY_PHOTO_ORDER_OVERRIDES } from '../../scripts/data/place-gallery-photo-order-overrides.mjs';

const FORTRESS_URL =
  'https://tong.visitkorea.or.kr/cms/resource_photo/41/3404541_image2_1.jpg';
const POND_URL =
  'https://tong.visitkorea.or.kr/cms/resource_photo/99/2916020_image2_1.jpg';

function tourImage(title, url) {
  return {
    id: `tourapi-detail-${title}`,
    source: 'tourapi',
    urls: { regular: url, small: url },
    alt_description: title,
    tourApi: { kind: 'detailImage', title, rankScore: 70 },
  };
}

test('gongsanseong override SSOT pins fortress lead and human alt', () => {
  assert.ok(PLACE_GALLERY_PHOTO_ORDER_OVERRIDES.gongsanseong?.leadAlt?.ko);
  const pond = tourImage('충남_공주시_공산성연지 (가을,연못)', POND_URL);
  const wall = tourImage('충남_공주시_공산성 (성곽)', FORTRESS_URL);

  const ordered = applyPlaceGalleryPhotoOrderOverrides('gongsanseong', [pond, wall], {
    locale: 'ko',
  });
  assert.equal(ordered[0].urls.regular, FORTRESS_URL);
  assert.equal(ordered[1].urls.regular, POND_URL);
  assert.equal(ordered[0].alt_description, '공주 공산성');
  assert.doesNotMatch(ordered[0].alt_description || '', /연지/);

  const jsonLd = buildPlaceGalleryJsonLd({
    placeName: '공산성',
    description: 'desc',
    pageUrl: 'https://www.gateo.kr/place/gongsanseong',
    galleryImages: ordered,
    locale: 'ko',
  });
  const first = jsonLd.image[0];
  assert.equal(first.name, '공주 공산성');
  assert.doesNotMatch(first.name || '', /연지/);
  assert.doesNotMatch(first.caption || '', /연지/);
  assert.doesNotMatch(first.contentUrl || '', /2916020/);
});

test('other slugs are untouched', () => {
  const a = tourImage('서울 전경', 'https://example.test/a.jpg');
  const b = tourImage('서울 야경', 'https://example.test/b.jpg');
  const ordered = applyPlaceGalleryPhotoOrderOverrides('seoul', [a, b], { locale: 'ko' });
  assert.deepEqual(ordered, [a, b]);
});