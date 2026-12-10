import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resolveListImageUrl } from '../../src/utils/listImageUrl.js';

test('resolveListImageUrl — VisitKorea list uses _image1_1 thumb variant', () => {
  const url = resolveListImageUrl(
    'https://tong.visitkorea.or.kr/cms/resource/86/4113386_image2_1.jpg',
    { role: 'list' },
  );
  assert.match(url, /_image1_1\.jpg$/);
  assert.doesNotMatch(url, /_image2_1\./);
});

test('resolveListImageUrl — VisitKorea cms2 website originals map to resource thumbs', () => {
  const url = resolveListImageUrl(
    'https://tong.visitkorea.or.kr/cms2/website/27/1691327.jpg',
    { role: 'list' },
  );
  assert.equal(
    url,
    'https://tong.visitkorea.or.kr/cms/resource/27/1691327_image1_1.jpg',
  );
});

test('resolveListImageUrl — VisitKorea hero keeps _image2_1', () => {
  const raw =
    'https://tong.visitkorea.or.kr/cms/resource/86/4113386_image2_1.jpg';
  assert.equal(resolveListImageUrl(raw, { role: 'hero' }), raw);
});

test('resolveListImageUrl — Unsplash list width param', () => {
  const url = resolveListImageUrl('https://images.unsplash.com/photo-abc', {
    role: 'list',
    width: 192,
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('w'), '192');
});