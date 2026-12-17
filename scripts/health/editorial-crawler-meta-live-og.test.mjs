import assert from 'node:assert/strict';
import test from 'node:test';

import { PLACE_SEO_OG_IMAGE_OVERRIDES } from '../../src/data/placeSeoOgImageOverrides.js';
import { DEFAULT_SITE_OG_IMAGE } from '../../src/shared/seo/socialOgImage.js';
import { buildEditorialCrawlerMetaLiveBundle } from '../../src/edge/editorialCrawlerMetaLive.js';

const WIKIMEDIA_COVER =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Example.jpg/1200px-Example.jpg';

test('allowlisted new-york uses place SEO override when cover is Wikimedia', () => {
  const bundle = buildEditorialCrawlerMetaLiveBundle({
    slug: 'new-york-travelogue',
    title: '뉴욕 기행',
    place_slug: 'new-york',
    content: '본문',
    images: [{ src: WIKIMEDIA_COVER }],
  });
  assert.equal(bundle.ko.ogImage, PLACE_SEO_OG_IMAGE_OVERRIDES['new-york']);
  assert.match(bundle.ko.ogImage, /photo-1661564728515-52b7c51da9cd/);
});

test('non-allowlisted place_slug uses default OG when cover is Wikimedia', () => {
  const bundle = buildEditorialCrawlerMetaLiveBundle({
    slug: 'london-travelogue',
    title: '런던 기행',
    place_slug: 'london',
    content: '본문',
    images: [{ src: WIKIMEDIA_COVER }],
  });
  assert.equal(bundle.ko.ogImage, DEFAULT_SITE_OG_IMAGE);
  assert.notEqual(bundle.ko.ogImage, PLACE_SEO_OG_IMAGE_OVERRIDES.london);
});