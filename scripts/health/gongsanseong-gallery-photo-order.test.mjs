import assert from 'node:assert/strict';
import test from 'node:test';

import { applyPlaceGalleryPhotoOrderOverrides } from '../../src/utils/placeGalleryPhotoOrderOverrides.js';
import { buildPlaceGalleryJsonLd } from '../../src/pages/Home/lib/placeSeoOg.js';
import { PLACE_GALLERY_PHOTO_ORDER_OVERRIDES } from '../../scripts/data/place-gallery-photo-order-overrides.mjs';
import {
  GONGSANSEONG_DAY_LEAD_URL,
  GONGSANSEONG_NIGHT_URL,
  GONGSANSEONG_SCENIC_NOT_IN_TOUR_URL,
  gongsanseongProdLikeGalleryImages,
  gongsanseongTourFixtureImage,
} from '../../scripts/data/gongsanseong-gallery-order-fixture.mjs';
import { galleryImageDisplayUrl } from '../../src/utils/galleryKoreanOfficialStock.js';

const POND_URL =
  'https://tong.visitkorea.or.kr/cms/resource/37/4125137_image2_1.jpg';

function tourImage(title, url) {
  return gongsanseongTourFixtureImage(url, title);
}

test('gongsanseong override SSOT pins fortress lead and human alt', () => {
  assert.ok(PLACE_GALLERY_PHOTO_ORDER_OVERRIDES.gongsanseong?.leadAlt?.ko);
  const pond = tourImage('충남_공주시_공산성연지 (가을,연못)', POND_URL);
  const wall = tourImage('충남_공주시_공산성 (성곽)', GONGSANSEONG_DAY_LEAD_URL);

  const ordered = applyPlaceGalleryPhotoOrderOverrides('gongsanseong', [pond, wall], {
    locale: 'ko',
  });
  assert.equal(ordered[0].urls.regular, GONGSANSEONG_DAY_LEAD_URL);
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
  assert.doesNotMatch(first.contentUrl || '', /1137688/);
});

test('gongsanseong prod-like list — day wall 2500282 first, night 1137688 not lead', () => {
  const raw = gongsanseongProdLikeGalleryImages();
  assert.equal(raw.length, 23);
  const ordered = applyPlaceGalleryPhotoOrderOverrides('gongsanseong', raw, { locale: 'ko' });
  assert.equal(galleryImageDisplayUrl(ordered[0]), GONGSANSEONG_DAY_LEAD_URL);
  assert.notEqual(galleryImageDisplayUrl(ordered[0]), GONGSANSEONG_NIGHT_URL);
  assert.equal(ordered[0].alt_description, '공주 공산성');

  const nightIdx = ordered.findIndex((img) =>
    galleryImageDisplayUrl(img).includes('1137688'),
  );
  assert.ok(nightIdx > 0, 'night frame should not be first');

  const yeziIdx = ordered.findIndex((img) =>
    /연지/.test(img.alt_description || img.tourApi?.title || ''),
  );
  assert.ok(yeziIdx >= 5, '연지 frames should sit after early lead slots');
  assert.ok(yeziIdx >= 18, '연지 stays toward back (19~23번째 근처)');

  const htmlish = ordered
    .slice(0, 8)
    .map((img) => img.alt_description || '')
    .join(' ');
  assert.doesNotMatch(htmlish, /연지/);

  const scenicIdx = ordered.findIndex((img) =>
    galleryImageDisplayUrl(img).includes('3404541'),
  );
  assert.ok(scenicIdx > 0, 'scenic SSOT URL not in tour list must not lead');
});

test('gongsanseong when lead URL missing, night URL must not win over daytime tour', () => {
  const night = tourImage('공산성', GONGSANSEONG_NIGHT_URL);
  const day = tourImage('충남_공주시_공산성 (성문)', GONGSANSEONG_DAY_LEAD_URL);
  const withoutLead = applyPlaceGalleryPhotoOrderOverrides(
    'gongsanseong',
    [night, day],
    { locale: 'ko' },
  );
  assert.equal(galleryImageDisplayUrl(withoutLead[0]), GONGSANSEONG_DAY_LEAD_URL);

  const scenicFirst = [
    gongsanseongTourFixtureImage(GONGSANSEONG_SCENIC_NOT_IN_TOUR_URL, '공산성', 'korea-scenic-ssot'),
    night,
    day,
  ];
  const ordered = applyPlaceGalleryPhotoOrderOverrides('gongsanseong', scenicFirst, {
    locale: 'ko',
  });
  assert.equal(galleryImageDisplayUrl(ordered[0]), GONGSANSEONG_DAY_LEAD_URL);
});

test('bulguksa · jeju slugs unchanged (no override)', () => {
  const imgs = [
    tourImage('불국사', 'https://example.test/bulguksa.jpg'),
    tourImage('석굴', 'https://example.test/grotto.jpg'),
  ];
  assert.deepEqual(applyPlaceGalleryPhotoOrderOverrides('bulguksa', imgs), imgs);
  assert.deepEqual(applyPlaceGalleryPhotoOrderOverrides('jeju', imgs), imgs);
});

test('other slugs are untouched', () => {
  const a = tourImage('서울 전경', 'https://example.test/a.jpg');
  const b = tourImage('서울 야경', 'https://example.test/b.jpg');
  const ordered = applyPlaceGalleryPhotoOrderOverrides('seoul', [a, b], { locale: 'ko' });
  assert.deepEqual(ordered, [a, b]);
});