#!/usr/bin/env node
/**
 * Calendar hub place + blog links.
 */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isPublishedPlaceSlug } from '../src/edge/publishedPlaceSlugs.js';
import {
  fetchPublishedEditorialSlugSet,
  mappedEditorialBlogSlug,
  resolveAnniversaryBlogSlug,
} from '../src/pages/Calendar/lib/anniversaryEditorialBlog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ANN_PATH = join(__dirname, '../src/pages/Calendar/data/historyAnniversaries2027.json');

const items = JSON.parse(readFileSync(ANN_PATH, 'utf8')).items;
const failures = [];
let placeChecks = 0;
let blogLinksResolvable = 0;

const publishedSlugs = await fetchPublishedEditorialSlugSet();
const livePublishCheck =
  publishedSlugs.size > 0 &&
  !String(process.env.VITE_SUPABASE_URL || '').includes('example.supabase.co');

for (const item of items) {
  placeChecks += 1;
  if (!isPublishedPlaceSlug(item.placeSlug)) {
    failures.push({ type: 'place', id: item.id, slug: item.placeSlug });
  }
  const mapped = mappedEditorialBlogSlug(item);
  if (item.blogSlug !== mapped) {
    failures.push({
      type: 'blog-map',
      id: item.id,
      blogSlug: item.blogSlug,
      mapped,
    });
  }
  if (resolveAnniversaryBlogSlug(item, publishedSlugs)) {
    blogLinksResolvable += 1;
  } else if (livePublishCheck && item.blogSlug) {
    failures.push({
      type: 'blog-unpublished',
      id: item.id,
      slug: item.blogSlug,
    });
  }
}

console.log(
  JSON.stringify(
    {
      ok: failures.length === 0,
      placeLinksChecked: placeChecks,
      blogLinksResolvable,
      livePublishCheck,
      publishedEditorialCount: publishedSlugs.size,
      failures,
    },
    null,
    2,
  ),
);

process.exit(failures.length ? 1 : 0);