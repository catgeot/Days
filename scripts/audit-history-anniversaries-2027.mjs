#!/usr/bin/env node
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isPublishedPlaceSlug } from '../src/edge/publishedPlaceSlugs.js';
import {
  fetchPublishedEditorialSlugSet,
  mappedEditorialBlogSlug,
} from '../src/pages/Calendar/lib/anniversaryEditorialBlog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSON_PATH = join(
  __dirname,
  '../src/pages/Calendar/data/historyAnniversaries2027.json',
);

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

async function main() {
  const data = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  const publishedSlugs = await fetchPublishedEditorialSlugSet();
  const livePublishCheck =
    publishedSlugs.size > 0 &&
    !String(process.env.VITE_SUPABASE_URL || '').includes('example.supabase.co');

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
    const mapped = mappedEditorialBlogSlug(item);
    assert(
      item.blogSlug === mapped,
      `${item.id}: blogSlug matches explicit map (${item.blogSlug} vs ${mapped})`,
    );
    if (livePublishCheck && item.blogSlug) {
      assert(
        publishedSlugs.has(item.blogSlug),
        `${item.id}: published editorial ${item.blogSlug}`,
      );
    }
  }

  if (failed) process.exit(1);
  console.log(`PASS  history anniversaries (${data.items.length})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});