#!/usr/bin/env node
/**
 * Exact /place slugs the SPA can resolve without session or network.
 * Edge middleware 404s only slugs outside this list (and outside runtime patterns).
 *
 *   node --import ./scripts/register-src-esm.mjs scripts/generate-published-place-slugs.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { placeSlugVariants } from '../src/pages/Home/lib/cityAttractionHubs.js';
import { citiesData } from '../src/pages/Home/data/citiesData.js';
import { TRAVEL_SPOTS } from '../src/pages/Home/data/travelSpots.js';
import { formatUrlName } from '../src/pages/Home/lib/formatUrlName.js';
import { EXPLORE_ALIAS_PLACE_ROUTE_PINS } from '../src/pages/Home/lib/koreaPlaceMatchDictionary.js';
import { listLegacyMishealPlaceSlugs } from '../src/pages/Home/lib/legacyMishealPlaceSlugs.js';
import { resolvePlaceTargetFromSlug } from '../src/pages/Home/lib/placeRouteHydrate.js';
import { TRAVEL_SPOT_PLACE_ID_ALIASES } from './data/travel-spot-place-id-aliases.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'src/edge/publishedPlaceSlugs.generated.js');
const hangulOutFile = join(root, 'src/edge/canonicalPlaceHangulRedirects.generated.js');
const latinOutFile = join(root, 'src/shared/place/canonicalPlaceLatinRedirects.generated.js');
const URL_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Pre-transliteration kebab (NFD only). Used to keep old published URLs on 308. */
export function legacyAsciiPlaceSlug(nameEn) {
  if (!nameEn) return '';
  return String(nameEn)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function readJson(relPath) {
  return JSON.parse(readFileSync(join(root, relPath), 'utf8'));
}

function addCandidate(set, value) {
  const slug = String(value ?? '').trim().toLowerCase();
  if (!slug || !URL_SLUG_RE.test(slug)) return;
  set.add(slug);
}

export function collectPublishedPlaceSlugs() {
  const candidates = new Set();

  for (const spot of TRAVEL_SPOTS) {
    addCandidate(candidates, spot.slug);
    addCandidate(candidates, spot.id);
    addCandidate(candidates, formatUrlName(spot.name_en || spot.name));
  }

  for (const row of readJson('src/pages/Home/data/travelSpots-list.json')) {
    addCandidate(candidates, row.slug);
    addCandidate(candidates, formatUrlName(row.name_en || row.name));
    for (const key of row.searchKeys || []) addCandidate(candidates, formatUrlName(key));
  }

  for (const alias of Object.keys(TRAVEL_SPOT_PLACE_ID_ALIASES)) {
    addCandidate(candidates, alias);
    addCandidate(candidates, formatUrlName(alias));
  }

  for (const city of citiesData || []) {
    addCandidate(candidates, city.slug);
    addCandidate(candidates, formatUrlName(city.name_en || city.name));
  }

  for (const alias of Object.keys(EXPLORE_ALIAS_PLACE_ROUTE_PINS)) {
    addCandidate(candidates, alias);
  }

  for (const slug of listLegacyMishealPlaceSlugs()) addCandidate(candidates, slug);

  const hubs = readJson('src/pages/Home/data/cityAttractionHubs.json');
  for (const hub of Array.isArray(hubs) ? hubs : []) {
    for (const slug of placeSlugVariants(hub.name_en, hub.name, hub.hubId, ...(hub.aliases || []))) {
      addCandidate(candidates, slug);
    }
    if (hub.hubId) addCandidate(candidates, hub.hubId);
    for (const attraction of hub.attractions || []) {
      for (const slug of placeSlugVariants(
        attraction.name_en,
        attraction.name,
        ...(attraction.aliases || []),
      )) {
        addCandidate(candidates, slug);
      }
    }
  }

  const settlements = readJson('src/pages/Home/data/mapboxSettlementPlaces.json');
  for (const row of Array.isArray(settlements) ? settlements : []) {
    for (const settlement of row.settlements || []) {
      for (const slug of placeSlugVariants(
        settlement.name_en,
        settlement.name,
        settlement.placeId,
        ...(settlement.aliases || []),
      )) {
        addCandidate(candidates, slug);
      }
    }
  }

  const scenic = readJson('src/pages/Home/data/koreaScenicSpots.json');
  for (const spot of scenic.spots || []) {
    addCandidate(candidates, spot.placeSlug);
    addCandidate(candidates, spot.id);
    if (spot.contentId) addCandidate(candidates, `tour-${spot.contentId}`);
  }

  addCandidate(candidates, 'gangwon');

  const published = [];
  for (const slug of candidates) {
    if (slug === 'gangwon' || resolvePlaceTargetFromSlug(slug)) published.push(slug);
  }
  published.sort();
  return published;
}

const HANGUL_RE = /[\uAC00-\uD7A3]/;

function addHangulRedirect(map, name, slug) {
  const key = String(name ?? '').trim();
  const canon = String(slug ?? '').trim().toLowerCase();
  if (!key || !canon || !HANGUL_RE.test(key)) return;
  if (!map[key]) map[key] = canon;
}

export function collectHangulCanonicalRedirects() {
  const map = {
    강원: 'gangwon',
    강원도: 'gangwon',
    강원특별자치도: 'gangwon',
    제주: 'jeju',
    제주도: 'jeju',
    제주시: 'jeju',
    제주특별자치도: 'jeju',
    서귀포: 'seogwipo',
    서귀포시: 'seogwipo',
  };

  for (const spot of TRAVEL_SPOTS) {
    addHangulRedirect(map, spot.name, spot.slug);
  }
  for (const row of readJson('src/pages/Home/data/travelSpots-list.json')) {
    addHangulRedirect(map, row.name, row.slug);
  }
  const hubs = readJson('src/pages/Home/data/cityAttractionHubs.json');
  for (const hub of Array.isArray(hubs) ? hubs : []) {
    addHangulRedirect(map, hub.name, hub.hubId);
    for (const alias of hub.aliases || []) addHangulRedirect(map, alias, hub.hubId);
  }
  return map;
}

function addLatinRedirectName(names, value) {
  const raw = String(value ?? '').trim();
  if (raw) names.add(raw);
}

export function collectLatinCanonicalRedirects() {
  const names = new Set();
  for (const spot of TRAVEL_SPOTS) {
    addLatinRedirectName(names, spot.name_en);
    addLatinRedirectName(names, spot.slug);
  }
  for (const row of readJson('src/pages/Home/data/travelSpots-list.json')) {
    addLatinRedirectName(names, row.name_en);
    addLatinRedirectName(names, row.slug);
    for (const key of row.searchKeys || []) addLatinRedirectName(names, key);
  }
  for (const city of citiesData || []) {
    addLatinRedirectName(names, city.name_en);
    addLatinRedirectName(names, city.slug);
  }
  const hubs = readJson('src/pages/Home/data/cityAttractionHubs.json');
  for (const hub of Array.isArray(hubs) ? hubs : []) {
    addLatinRedirectName(names, hub.name_en);
    addLatinRedirectName(names, hub.hubId);
    for (const alias of hub.aliases || []) addLatinRedirectName(names, alias);
    for (const attraction of hub.attractions || []) {
      addLatinRedirectName(names, attraction.name_en);
      for (const alias of attraction.aliases || []) addLatinRedirectName(names, alias);
    }
  }
  const settlements = readJson('src/pages/Home/data/mapboxSettlementPlaces.json');
  for (const row of Array.isArray(settlements) ? settlements : []) {
    for (const settlement of row.settlements || []) {
      addLatinRedirectName(names, settlement.name_en);
      addLatinRedirectName(names, settlement.placeId);
      for (const alias of settlement.aliases || []) addLatinRedirectName(names, alias);
    }
  }

  const map = {};
  for (const name of names) {
    const legacy = legacyAsciiPlaceSlug(name);
    const next = formatUrlName(name);
    if (!legacy || !next || legacy === next) continue;
    if (!URL_SLUG_RE.test(legacy) || !URL_SLUG_RE.test(next)) continue;
    if (!resolvePlaceTargetFromSlug(next) && !resolvePlaceTargetFromSlug(legacy)) continue;
    if (!map[legacy]) map[legacy] = next;
  }
  return map;
}

function render(slugs) {
  const body = slugs.map((slug) => `  '${slug}',`).join('\n');
  return `// Generated by scripts/generate-published-place-slugs.mjs — do not edit.
export const PUBLISHED_PLACE_SLUG_LIST = [
${body}
];
`;
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

function renderHangul(map) {
  const keys = Object.keys(map).sort((a, b) => a.localeCompare(b, 'ko'));
  const body = keys.map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(map[key])},`).join('\n');
  return `// Generated by scripts/generate-published-place-slugs.mjs — do not edit.
export const CANONICAL_PLACE_HANGUL_REDIRECTS = {
${body}
};
`;
}

function renderLatin(map) {
  const keys = Object.keys(map).sort();
  const body = keys.map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(map[key])},`).join('\n');
  return `// Generated by scripts/generate-published-place-slugs.mjs — do not edit.
export const CANONICAL_PLACE_LATIN_REDIRECTS = {
${body}
};
`;
}

if (isMain) {
  const latin = collectLatinCanonicalRedirects();
  writeFileSync(latinOutFile, renderLatin(latin));
  const slugs = collectPublishedPlaceSlugs();
  writeFileSync(outFile, render(slugs));
  const hangul = collectHangulCanonicalRedirects();
  writeFileSync(hangulOutFile, renderHangul(hangul));
  console.log(`generate:published-place-slugs ${slugs.length}`);
  console.log(`generate:canonical-hangul-redirects ${Object.keys(hangul).length}`);
  console.log(`generate:canonical-latin-redirects ${Object.keys(latin).length}`);
}
