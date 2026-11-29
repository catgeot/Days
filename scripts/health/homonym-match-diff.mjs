#!/usr/bin/env node
/**
 * PR #985 toolkit match impact — main (before) vs feature (after) resolver.
 * Read-only: paginates production place_toolkit via anon REST, simulates pickBestToolkitRow.
 *
 *   node --import ./scripts/register-src-esm.mjs scripts/health/homonym-match-diff.mjs
 *   node --import ./scripts/register-src-esm.mjs scripts/health/homonym-match-diff.mjs --write
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TRAVEL_SPOTS } from '../../src/pages/Home/data/travelSpots.js';
import { citiesData } from '../../src/pages/Home/data/citiesData.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import { pickBestToolkitRow, normalizePlaceKey } from '../../src/utils/toolkitPlaceIdResolve.js';
import { formatUrlName } from '../../src/pages/Home/lib/formatUrlName.js';
import { isExploreRestaurantItem } from '../../src/shared/search/tourRestaurantDetect.js';
import {
  TRAVEL_SPOT_TOOLKIT_SYNONYMS,
  TRAVEL_SPOT_LEGACY_TOOLKIT_IDS,
} from '../data/travel-spot-place-id-aliases.mjs';
import { fetchAllPlaceToolkits } from '../lib/fetch-place-toolkit.mjs';
import { createSupabaseScriptClient } from '../lib/supabase-script-env.mjs';
import * as afterTr from '../../src/utils/travelSpotResolve.js';
import * as beforeTr from './fixtures/travelSpotResolve.main.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '../..');
const OUT_MD = join(ROOT, 'docs/qa/pr985-match-diff.md');
const OUT_CSV = join(ROOT, 'docs/qa/pr985-match-diff.csv');
const LOCALE = 'ko';

const SANITY_KEYS = ['제주', '제주도', 'Jeju', 'New Delhi', '산티아고', '리마'];

const WRITE = process.argv.includes('--write');
const GITHUB_HEAD = 'b82a3d13fa0b05d7c24e66c9a38bf906400458a0';

function buildToolkitPlaceIdCandidates(trMod, location) {
  if (location == null) return [];
  if (typeof location === 'string') {
    const s = location.trim();
    return s ? [s] : [];
  }

  const out = [];
  const pushVariant = (variant) => {
    const s = String(variant ?? '').trim();
    if (!s || out.includes(s)) return;
    out.push(s);
  };
  const add = (v) => {
    const s = String(v ?? '').trim();
    if (!s) return;
    pushVariant(s);
    const lower = s.toLowerCase();
    if (lower !== s) pushVariant(lower);
    const slug = formatUrlName(s);
    if (slug && slug !== s && slug !== lower) pushVariant(slug);
  };

  const raw = location;
  const loc = trMod.mergeCanonicalTravelSpot(location);

  const collectEphemeral = (src) => {
    const ephemeralId = src?.id != null ? String(src.id).trim() : '';
    if (
      ephemeralId &&
      (ephemeralId.startsWith('search-') ||
        ephemeralId.startsWith('loc-') ||
        ephemeralId.startsWith('city-'))
    ) {
      return ephemeralId;
    }
    return '';
  };

  if (raw.uiPlace || loc.uiPlace) {
    const ephemeralFirst = collectEphemeral(raw) || collectEphemeral(loc);
    if (ephemeralFirst) add(ephemeralFirst);
  }

  const slugKey = trMod.getPlaceStableKey(loc);
  if (slugKey) add(slugKey);

  add(loc.place_id);
  add(loc.placeId);
  add(loc.slug);
  add(loc.name);
  add(loc.name_en);
  add(raw.place_id);
  add(raw.placeId);
  add(raw.slug);
  add(raw.name);
  add(raw.name_en);

  const synonyms = TRAVEL_SPOT_TOOLKIT_SYNONYMS[slugKey];
  if (synonyms) {
    for (const syn of synonyms) add(syn);
  }

  const legacyIds = TRAVEL_SPOT_LEGACY_TOOLKIT_IDS[slugKey];
  if (legacyIds) {
    for (const legacyId of legacyIds) add(legacyId);
  }

  for (const id of trMod.buildPlaceDbIdCandidates(loc)) add(id);
  for (const id of trMod.buildPlaceDbIdCandidates(raw)) add(id);

  for (const src of [loc, raw]) {
    const ephemeralId = collectEphemeral(src);
    if (ephemeralId) add(ephemeralId);
  }

  return out;
}

function simulateToolkitPick(trMod, allRows, location) {
  const candidates = buildToolkitPlaceIdCandidates(trMod, location);
  if (!candidates.length) return { place_id: null, candidates };

  const candSet = new Set(candidates.map((c) => normalizePlaceKey(c)));
  const data = allRows.filter((row) => candSet.has(normalizePlaceKey(row.place_id)));

  const picked = pickBestToolkitRow(data, location, LOCALE);
  if (picked) return { place_id: picked.place_id, candidates };

  const loc = trMod.mergeCanonicalTravelSpot(location);
  const stable = String(trMod.getPlaceStableKey(loc) || loc?.slug || '').toLowerCase();
  const allowLegacyGeoMismatchFallback =
    !isExploreRestaurantItem(loc) &&
    !String(loc?.kind || '').toLowerCase().includes('restaurant') &&
    !/^tour-\d+$/u.test(stable);

  if (!allowLegacyGeoMismatchFallback) {
    return { place_id: null, candidates };
  }

  const legacy = pickBestToolkitRow(data, null, LOCALE);
  return { place_id: legacy?.place_id ?? null, candidates };
}

function resolveCatalogSpot(trMod, key) {
  const lookup = trMod.buildSpotLookup(TRAVEL_SPOTS);
  return trMod.resolveTravelSpotFromPlaceId(lookup, TRAVEL_SPOTS, key);
}

function resolveLocationForKey(key) {
  const raw = String(key ?? '').trim();
  if (!raw) return null;

  const slugNorm = raw.toLowerCase();
  const fromRoute = resolvePlaceTargetFromSlug(slugNorm);
  if (fromRoute) return { location: fromRoute, via: 'route-slug' };

  const fromRouteOriginal = slugNorm !== raw ? resolvePlaceTargetFromSlug(raw) : null;
  if (fromRouteOriginal) return { location: fromRouteOriginal, via: 'route-slug' };

  if (formatUrlName(raw) !== slugNorm) {
    const kebabRoute = resolvePlaceTargetFromSlug(formatUrlName(raw));
    if (kebabRoute) return { location: kebabRoute, via: 'route-kebab' };
  }

  return {
    location: {
      slug: formatUrlName(raw) || slugNorm,
      name: raw,
      name_en: /[a-z]/i.test(raw) ? raw : undefined,
    },
    via: 'synthetic',
  };
}

function formatOutcome(placeId, spotSlug) {
  const t = placeId ? `toolkit:${placeId}` : 'toolkit:(none)';
  const s = spotSlug ? `spot:${spotSlug}` : 'spot:(none)';
  return `${t}; ${s}`;
}

function classifyChange(before, after, key, location) {
  if (before === after) return null;

  const homonymWrong = new Set(['santiago-de-compostela', 'kilimanjaro']);
  const slug = String(location?.slug || '').toLowerCase();
  const country = String(location?.country || '');

  if (homonymWrong.has(before) && after == null) {
    if (slug === 'santiago' && country.includes('칠레')) return 'fixed wrong match';
    if (slug === 'lima' && country.includes('페루')) return 'fixed wrong match';
    if (['산티아고', 'santiago', '리마', 'lima'].includes(String(key).toLowerCase())) {
      return 'fixed wrong match';
    }
    return 'fixed wrong match';
  }

  if (homonymWrong.has(after) && before == null) {
    return 'broke a correct match';
  }

  if (before && after && homonymWrong.has(after) && !homonymWrong.has(before)) {
    return 'broke a correct match';
  }

  if (before && !after) return 'unclear';
  if (!before && after) return 'unclear';
  return 'unclear';
}

function collectLookupKeys() {
  const keys = new Map();

  const add = (key, source) => {
    const k = String(key ?? '').trim();
    if (!k || k.length < 2) return;
    if (!keys.has(k)) keys.set(k, new Set());
    keys.get(k).add(source);
  };

  for (const s of TRAVEL_SPOTS) {
    add(s.slug, 'travelSpots');
    add(s.name, 'travelSpots');
    add(s.name_en, 'travelSpots');
    if (s.id != null) add(String(s.id), 'travelSpots');
    for (const kw of s.keywords || []) add(kw, 'travelSpots');
  }

  for (const c of citiesData || []) {
    add(c.slug, 'citiesData');
    add(c.name, 'citiesData');
    add(c.name_en, 'citiesData');
    if (c.name_en) add(formatUrlName(c.name_en), 'citiesData');
  }

  return keys;
}

function addToolkitKeys(keys, toolkitRows) {
  for (const row of toolkitRows) {
    addKey(keys, row.place_id, 'place_toolkit');
    if (row.name_ko) addKey(keys, row.name_ko, 'place_toolkit');
    if (row.name_en) addKey(keys, row.name_en, 'place_toolkit');
  }
}

function addKey(keys, key, source) {
  const k = String(key ?? '').trim();
  if (!k || k.length < 2) return;
  if (!keys.has(k)) keys.set(k, new Set());
  keys.get(k).add(source);
}

async function main() {
  const supabase = createSupabaseScriptClient();
  const select =
    'place_id, name_ko, name_en, essential_guide, essential_guide_en, toolkit_updated_at, lat, lng';
  const toolkitRows = await fetchAllPlaceToolkits(supabase, { select });
  const toolkitRowCount = toolkitRows.length;

  const keys = collectLookupKeys();
  addToolkitKeys(keys, toolkitRows);

  const changes = [];
  const sanity = [];

  for (const [key] of [...keys.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko'))) {
    const locWrap = resolveLocationForKey(key);
    if (!locWrap) continue;

    const beforeSpot = resolveCatalogSpot(beforeTr, key)?.spot?.slug ?? null;
    const afterSpot = resolveCatalogSpot(afterTr, key)?.spot?.slug ?? null;

    const beforePick = simulateToolkitPick(beforeTr, toolkitRows, locWrap.location);
    const afterPick = simulateToolkitPick(afterTr, toolkitRows, locWrap.location);

    const before = beforePick.place_id;
    const after = afterPick.place_id;

    const beforeOut = formatOutcome(before, beforeSpot);
    const afterOut = formatOutcome(after, afterSpot);

    const classification = classifyChange(before, after, key, locWrap.location);
    if (classification) {
      changes.push({
        key,
        before: beforeOut,
        after: afterOut,
        classification,
        sources: [...(keys.get(key) || [])].join('+'),
        via: locWrap.via,
      });
    }

    if (SANITY_KEYS.includes(key) || SANITY_KEYS.some((s) => normalizePlaceKey(s) === normalizePlaceKey(key))) {
      sanity.push({
        key,
        before: beforeOut,
        after: afterOut,
        changed: before !== after || beforeSpot !== afterSpot,
      });
    }
  }

  for (const sk of SANITY_KEYS) {
    if (!sanity.some((r) => r.key === sk)) {
      const locWrap = resolveLocationForKey(sk);
      const beforeSpot = resolveCatalogSpot(beforeTr, sk)?.spot?.slug ?? null;
      const afterSpot = resolveCatalogSpot(afterTr, sk)?.spot?.slug ?? null;
      const before = simulateToolkitPick(beforeTr, toolkitRows, locWrap?.location).place_id;
      const after = simulateToolkitPick(afterTr, toolkitRows, locWrap?.location).place_id;
      sanity.push({
        key: sk,
        before: formatOutcome(before, beforeSpot),
        after: formatOutcome(after, afterSpot),
        changed: before !== after || beforeSpot !== afterSpot,
      });
    }
  }

  const broke = changes.filter((c) => c.classification === 'broke a correct match');

  const lines = [];
  lines.push('# PR #985 place_toolkit match diff');
  lines.push('');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Compare: \`origin/main\` (before) → \`${GITHUB_HEAD}\` (after)`);
  lines.push(`Production \`place_toolkit\` rows (read-only anon REST): **${toolkitRowCount}**`);
  lines.push(`Lookup keys enumerated: **${keys.size}**`);
  lines.push(`Changed toolkit outcomes: **${changes.length}**`);
  lines.push(`「broke a correct match」: **${broke.length}**`);
  lines.push('');
  lines.push('## Changed keys');
  lines.push('');
  lines.push('| key | before → after | classification |');
  lines.push('| --- | --- | --- |');
  for (const row of changes) {
    lines.push(`| ${row.key} | ${row.before} → ${row.after} | ${row.classification} |`);
  }
  if (!changes.length) {
    lines.push('| _(none)_ | | |');
  }
  lines.push('');
  lines.push('## Sanity (제주, 제주도, Jeju, New Delhi, 산티아고, 리마)');
  lines.push('');
  lines.push('| key | before | after | changed? |');
  lines.push('| --- | --- | --- | --- |');
  for (const row of sanity.sort((a, b) => a.key.localeCompare(b.key, 'ko'))) {
    lines.push(`| ${row.key} | ${row.before} | ${row.after} | ${row.changed ? 'yes' : 'no'} |`);
  }
  lines.push('');

  const md = lines.join('\n');
  const csvHeader = 'key,before,after,classification,sources,via\n';
  const csvBody = changes
    .map((r) =>
      [r.key, r.before, r.after, r.classification, r.sources, r.via]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    )
    .join('\n');

  console.log(md);
  console.log('\n--- counts ---');
  console.log('toolkit rows:', toolkitRowCount);
  console.log('keys:', keys.size);
  console.log('changed:', changes.length);
  console.log('broke:', broke.length);

  if (WRITE) {
    mkdirSync(dirname(OUT_MD), { recursive: true });
    writeFileSync(OUT_MD, md, 'utf8');
    writeFileSync(OUT_CSV, csvHeader + csvBody + (csvBody ? '\n' : ''), 'utf8');
    console.log('Wrote', OUT_MD);
    console.log('Wrote', OUT_CSV);
  }

  if (broke.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});