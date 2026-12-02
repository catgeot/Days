#!/usr/bin/env node
/**
 * Read-only — overseas hub cities: place_chat_intro (REST) vs citiesData gallery fallback.
 * Output JSON to AUDIT_OUT or stdout.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listCityAttractionHubs, hubToPlacePin } from '../src/pages/Home/lib/cityAttractionHubs.js';
import {
  findCitiesDataRowForHubLocation,
  getCitiesDataGalleryIntroText,
  isOverseasHubCityPlace,
} from '../src/pages/Home/lib/hubCitiesDataGalleryIntro.js';
import { buildPlaceChatIntroKeys } from '../src/pages/Home/lib/placeChatIntro.js';
import { isPlaceChatIntroSummaryAccepted } from '../src/pages/Home/lib/placeChatIntroLimits.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT =
  process.env.AUDIT_OUT || join('/opt/cursor/artifacts', 'hub-citiesdata-intro-coverage.json');

function maskKey(key) {
  const s = String(key || '');
  if (s.length <= 8) return '****';
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

async function fetchIntroKeySet() {
  const base = String(process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anon = String(process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!base || !anon) {
    return { keys: new Set(), source: 'missing_env', maskedKey: maskKey(anon) };
  }
  const url = `${base}/rest/v1/place_chat_intro?select=destination_key,summary&limit=20000`;
  const res = await fetch(url, {
    headers: {
      apikey: anon,
      Authorization: `Bearer ${anon}`,
    },
  });
  if (!res.ok) {
    return { keys: new Set(), source: `http_${res.status}`, maskedKey: maskKey(anon) };
  }
  const rows = await res.json();
  const keys = new Set();
  for (const row of rows) {
    const key = String(row?.destination_key || '').trim();
    const summary = String(row?.summary || '').trim();
    if (!key || !summary) continue;
    if (!isPlaceChatIntroSummaryAccepted(summary)) continue;
    keys.add(key);
  }
  return { keys, source: 'rest', maskedKey: maskKey(anon), rowCount: rows.length };
}

function hubHasDbIntro(pin, keySet) {
  const keys = buildPlaceChatIntroKeys(pin, 'ko');
  return keys.some((k) => keySet.has(k));
}

async function main() {
  const { keys: dbKeys, source, maskedKey, rowCount } = await fetchIntroKeySet();
  const hubs = listCityAttractionHubs();
  const overseasHubCities = [];
  for (const hub of hubs) {
    const pin = hubToPlacePin(hub);
    if (!isOverseasHubCityPlace(pin)) continue;
    const cityRow = findCitiesDataRowForHubLocation(pin);
    const citiesKo = getCitiesDataGalleryIntroText(cityRow, 'ko');
    const hasDb = hubHasDbIntro(pin, dbKeys);
    overseasHubCities.push({
      hubId: hub.hubId,
      hasDbIntro: hasDb,
      hasCitiesDataKo: Boolean(citiesKo),
      citiesDataFallback: Boolean(!hasDb && citiesKo),
      stillEmpty: Boolean(!hasDb && !citiesKo),
    });
  }

  const withFallback = overseasHubCities.filter((h) => h.citiesDataFallback).length;
  const stillEmpty = overseasHubCities.filter((h) => h.stillEmpty);
  const report = {
    dbQuery: { source, maskedAnonKey: maskedKey, rowCount: rowCount ?? null, acceptedKeys: dbKeys.size },
    overseasHubCityCount: overseasHubCities.length,
    citiesDataFallbackCount: withFallback,
    stillEmptyCount: stillEmpty.length,
    stillEmptyHubSlugs: stillEmpty.map((h) => h.hubId).sort(),
    hubs: overseasHubCities,
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({
    citiesDataFallbackCount: report.citiesDataFallbackCount,
    stillEmptyCount: report.stillEmptyCount,
    overseasHubCityCount: report.overseasHubCityCount,
    out: OUT,
  }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});