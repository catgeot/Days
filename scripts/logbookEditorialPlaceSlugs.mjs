import { writeFileSync } from 'node:fs';

/** Client lock list. Article bodies stay in logbookEditorialPublished.json for sitemap/crawler only. */
export function editorialPlaceSlugsFromRows(rows) {
  const slugs = new Set();
  for (const row of rows) {
    const slug = String(row?.place_slug || '').trim().toLowerCase();
    if (slug) slugs.add(slug);
  }
  return [...slugs].sort();
}

export function writeEditorialPlaceSlugs(absPath, rows) {
  const slugs = editorialPlaceSlugsFromRows(rows);
  writeFileSync(absPath, `${JSON.stringify(slugs, null, 2)}\n`, 'utf8');
  return slugs;
}
