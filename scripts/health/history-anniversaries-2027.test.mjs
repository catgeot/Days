import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { mappedEditorialBlogSlug } from '../../src/pages/Calendar/lib/anniversaryEditorialBlog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSON_PATH = join(
  __dirname,
  '../../src/pages/Calendar/data/historyAnniversaries2027.json',
);

test('history anniversaries 2027 — 52 items with valid dates', () => {
  const data = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  assert.equal(data.items.length, 52);
  for (const item of data.items) {
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.placeSlug);
    assert.ok(item.title);
    assert.equal(item.blogSlug, mappedEditorialBlogSlug(item));
  }
});