/**
 * Offline nearby-tour map for activities.frame queries that are empty.
 * Does not call GetYourGuide. Reuses the committed verdict map.
 *
 *   node scripts/build-gyg-nearby-fallback.mjs
 *   node scripts/build-gyg-nearby-fallback.mjs --check
 *
 * Feasibility: same canonical country and ≤ 180 km. See gygNearbyFallback.js.
 * A candidate is kept only when its own verdict is "on".
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectPlaces, parentOptions, chooseParent } from './audit-gyg-activities-frame.mjs';
import { normActivitiesFrameKey } from '../src/shared/serviceRegion/gygActivitiesFrameGuard.js';
import {
  NEARBY_LIMIT,
  NEARBY_MAX_KM,
  NEARBY_SAME_ISLAND_KM,
  selectNearbyCandidates,
} from '../src/shared/serviceRegion/gygNearbyFallback.js';
import frameMap from '../src/shared/serviceRegion/gygActivitiesFrameMap.json' with { type: 'json' };

const ROOT = resolve(import.meta.dirname, '..');
const OUT_PATH = resolve(ROOT, 'src/shared/serviceRegion/gygNearbyFallbackMap.json');
const checkOnly = process.argv.includes('--check');

function round4(value) {
  return Math.round(Number(value) * 10000) / 10000;
}

export function buildNearbyFallbackMap(places = collectPlaces(), queries = frameMap.queries) {
  const verdicts = new Map();
  const byKey = new Map();
  for (const [key, entry] of Object.entries(queries || {})) {
    verdicts.set(key, entry?.v);
    byKey.set(key, entry);
  }
  const onQuery = (place) => {
    const entry = byKey.get(normActivitiesFrameKey(place?.q));
    if (entry?.v !== 'on') return '';
    return String(entry.q || place.q || '').trim();
  };

  const empty = [];
  for (const place of places) {
    const verdict = verdicts.get(normActivitiesFrameKey(place.q));
    if (!verdict || verdict === 'error' || verdict === 'on') continue;
    const parent = chooseParent(parentOptions([place]).options, verdicts);
    if (parent) continue;
    empty.push(place);
  }

  const usedSlugs = new Set();
  const filled = [];
  const stillEmpty = [];
  for (const place of empty) {
    const candidates = selectNearbyCandidates(place, places, onQuery);
    if (!candidates.length) {
      stillEmpty.push({
        name: place.name,
        nameEn: place.name_en || place.q,
        q: place.q,
        kind: place.kind,
        countryEn: place.country_en || '',
      });
      continue;
    }
    let slug = String(place.slug || '').trim().toLowerCase();
    if (!slug || usedSlugs.has(slug)) slug = '';
    if (slug) usedSlugs.add(slug);
    filled.push({
      slug,
      q: place.q,
      name: place.name,
      nameEn: place.name_en || place.q,
      kind: place.kind,
      lat: round4(place.lat),
      lng: round4(place.lng),
      countryEn: place.country_en || '',
      candidates,
    });
  }

  filled.sort((a, b) => String(a.nameEn).localeCompare(String(b.nameEn)) || a.q.localeCompare(b.q));
  stillEmpty.sort((a, b) => String(a.nameEn).localeCompare(String(b.nameEn)) || a.q.localeCompare(b.q));

  return {
    version: 1,
    generatedAt: '2026-11-29',
    rule: {
      maxKm: NEARBY_MAX_KM,
      sameIslandKm: NEARBY_SAME_ISLAND_KM,
      limit: NEARBY_LIMIT,
      sameCountry: true,
      crossBorder: false,
      requireVerdict: 'on',
      notes:
        'Same canonical country within 180 km, nearest first. Ocean and continent labels are not countries. same-island-label (≤ 25 km and the catalog names the candidate as that place) only repairs a split country string. No curated ferry or flight edges.',
    },
    summary: {
      empty: empty.length,
      nearby: filled.length,
      stillEmpty: stillEmpty.length,
    },
    stillEmpty,
    places: filled,
  };
}

function printReport(map) {
  const { summary, places, stillEmpty } = map;
  console.log(
    `empty ${summary.empty} · nearby ${summary.nearby} · still empty ${summary.stillEmpty}`,
  );
  const samples = places.slice(0, 15);
  for (const place of samples) {
    const top = place.candidates[0];
    console.log(
      `${place.nameEn} → ${top.nameEn} · ${top.km} km · ${top.reason} · +${place.candidates.length - 1} more`,
    );
  }
  if (stillEmpty.length && stillEmpty.length < 60) {
    console.log('still empty:');
    for (const place of stillEmpty) console.log(`  ${place.name} (${place.nameEn})`);
  }
}

const invokedDirectly = process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'));
if (invokedDirectly) {
  const map = buildNearbyFallbackMap();
  printReport(map);
  const text = `${JSON.stringify(map, null, 2)}\n`;
  if (checkOnly) {
    const { readFileSync } = await import('node:fs');
    const current = readFileSync(OUT_PATH, 'utf8');
    if (current !== text) {
      console.error('gygNearbyFallbackMap.json is stale. Re-run without --check.');
      process.exit(1);
    }
    console.log('nearby map matches');
  } else {
    writeFileSync(OUT_PATH, text);
    console.log(`wrote ${OUT_PATH}`);
  }
}
