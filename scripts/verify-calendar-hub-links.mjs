#!/usr/bin/env node
/**
 * Calendar hub place + blog links (local SSOT only).
 */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isPublishedPlaceSlug } from '../src/edge/publishedPlaceSlugs.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ANN_PATH = join(__dirname, '../src/pages/Calendar/data/historyAnniversaries2027.json');
const EDITORIAL_PATH = join(__dirname, '../src/data/logbookEditorialPublished.json');
const editorial = new Set(
  JSON.parse(readFileSync(EDITORIAL_PATH, 'utf8')).map((e) => e.slug),
);

const items = JSON.parse(readFileSync(ANN_PATH, 'utf8')).items;
const failures = [];
let placeChecks = 0;
let blogChecks = 0;

for (const item of items) {
  placeChecks += 1;
  if (!isPublishedPlaceSlug(item.placeSlug)) {
    failures.push({ type: 'place', id: item.id, slug: item.placeSlug });
  }
  if (item.blogSlug) {
    blogChecks += 1;
    if (!editorial.has(item.blogSlug)) {
      failures.push({ type: 'blog', id: item.id, slug: item.blogSlug });
    }
  }
}

console.log(
  JSON.stringify(
    {
      ok: failures.length === 0,
      placeLinksChecked: placeChecks,
      blogLinksChecked: blogChecks,
      failures,
    },
    null,
    2,
  ),
);

process.exit(failures.length ? 1 : 0);