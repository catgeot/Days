import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import {
  mappedEditorialBlogSlug,
  resolveAnniversaryBlogSlug,
} from '../../src/pages/Calendar/lib/anniversaryEditorialBlog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSON_PATH = join(
  __dirname,
  '../../src/pages/Calendar/data/historyAnniversaries2027.json',
);

const KNOWN_PUBLISHED = new Set([
  'kobe-travelogue',
  'prague-palach-velvet-travelogue',
  'athens-independence-day',
  'delhi-republic-day',
  'berlin-holocaust-remembrance',
]);

test('anniversary editorial blog — explicit map resolves only mapped anniversaries', () => {
  const { items } = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  const byId = new Map(items.map((item) => [item.id, item]));

  const expectations = [
    ['ann-01', 'prague-palach-velvet-travelogue'],
    ['ann-02', 'kobe-travelogue'],
    ['ann-03', 'delhi-republic-day'],
    ['ann-04', 'berlin-holocaust-remembrance'],
    ['ann-12', 'athens-independence-day'],
  ];

  for (const [id, slug] of expectations) {
    const item = byId.get(id);
    assert.ok(item, id);
    assert.equal(mappedEditorialBlogSlug(item), slug);
    assert.equal(resolveAnniversaryBlogSlug(item, KNOWN_PUBLISHED), slug);
  }

  let resolvedCount = 0;
  for (const item of items) {
    if (resolveAnniversaryBlogSlug(item, KNOWN_PUBLISHED)) resolvedCount += 1;
  }
  assert.equal(resolvedCount, 5);
});

test('anniversary editorial blog — unpublished slug hides button', () => {
  const { items } = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  const kobe = items.find((item) => item.id === 'ann-02');
  assert.equal(resolveAnniversaryBlogSlug(kobe, new Set()), null);
});