#!/usr/bin/env node
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isPublishedPlaceSlug } from '../src/edge/publishedPlaceSlugs.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSON_PATH = join(
  __dirname,
  '../src/pages/Calendar/data/historyAnniversaries2027.json',
);
const EDITORIAL_PATH = join(__dirname, '../src/data/logbookEditorialPublished.json');

let failed = 0;

function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error(`FAIL  ${msg}`);
    return false;
  }
  console.log(`OK    ${msg}`);
  return true;
}

function main() {
  const data = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  const editorialSlugs = new Set(
    JSON.parse(readFileSync(EDITORIAL_PATH, 'utf8')).map((e) => e.slug),
  );

  assert(data.meta?.count === 52, 'meta.count === 52');
  assert(data.items?.length === 52, 'items.length === 52');

  for (const item of data.items) {
    assert(/^\d{4}-\d{2}-\d{2}$/.test(item.date), `${item.id}: valid date`);
    assert(
      isPublishedPlaceSlug(item.placeSlug),
      `${item.id}: published place slug ${item.placeSlug}`,
    );
    assert(item.historicalBackground, `${item.id}: historicalBackground`);
    assert(item.todaysMeaning, `${item.id}: todaysMeaning`);
    if (item.blogSlug) {
      assert(editorialSlugs.has(item.blogSlug), `${item.id}: blog slug ${item.blogSlug}`);
    }
  }

  if (failed) process.exit(1);
  console.log(`PASS  history anniversaries (${data.items.length})`);
}

main();