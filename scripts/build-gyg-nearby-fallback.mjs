/**
 * Offline nearby-tour map for activities.frame queries that are empty.
 * Does not call GetYourGuide. Reuses the committed verdict map.
 *
 *   node scripts/build-gyg-nearby-fallback.mjs
 *   node scripts/build-gyg-nearby-fallback.mjs --check
 *
 * Feasibility: same canonical country and ≤ 180 km, plus sourced cross-border
 * links in CURATED_NEARBY_LINKS. See gygNearbyFallback.js.
 * A candidate is kept only when its own verdict is "on" and its live top 3
 * stay in the target city (RELEVANCE_EXCLUDED_QUERIES).
 * liveEmpty origins (Tinian) are included even though the probe skips them.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectPlaces, parentOptions, chooseParent } from './audit-gyg-activities-frame.mjs';
import { normActivitiesFrameKey } from '../src/shared/serviceRegion/gygActivitiesFrameGuard.js';
import {
  CURATED_NEARBY_LINKS,
  LIVE_EMPTY_ANCHORS,
  NEARBY_LIMIT,
  NEARBY_MAX_KM,
  NEARBY_SAME_ISLAND_KM,
  canonCountry,
  haversineKm,
  hasNearbyCoords,
  isRelevanceExcludedQuery,
  RELEVANCE_EXCLUDED_QUERIES,
  selectCuratedCandidates,
  selectNearbyCandidates,
} from '../src/shared/serviceRegion/gygNearbyFallback.js';
import frameMap from '../src/shared/serviceRegion/gygActivitiesFrameMap.json' with { type: 'json' };

const ROOT = resolve(import.meta.dirname, '..');
const OUT_PATH = resolve(ROOT, 'src/shared/serviceRegion/gygNearbyFallbackMap.json');
const REJECTED_PATH = resolve(ROOT, 'src/shared/serviceRegion/gygNearbyFallbackRejected.md');
const checkOnly = process.argv.includes('--check');

function round4(value) {
  return Math.round(Number(value) * 10000) / 10000;
}

function withLiveEmptyAnchors(places) {
  const next = places.slice();
  for (const anchor of LIVE_EMPTY_ANCHORS) {
    const key = normActivitiesFrameKey(anchor.q);
    const exists = next.some(
      (place) => place.liveEmpty && normActivitiesFrameKey(place.q) === key && hasNearbyCoords(place),
    );
    if (!exists) next.push(anchor);
  }
  return next;
}

function nearestOn(origin, places, onQuery) {
  let best = null;
  for (const place of places) {
    const probed = String(onQuery(place) || '').trim();
    if (!probed || normActivitiesFrameKey(probed) === normActivitiesFrameKey(origin.q)) continue;
    if (!hasNearbyCoords(place)) continue;
    const km = haversineKm(origin, place);
    if (!best || km < best.km) {
      best = {
        nameEn: String(place.name_en || probed),
        countryEn: String(place.country_en || ''),
        km: Math.round(km * 10) / 10,
      };
    }
  }
  return best;
}

function rejectReason(origin, nearest) {
  const matched = CURATED_NEARBY_LINKS.some((link) =>
    (link.from || []).some((token) =>
      [origin.q, origin.name_en, origin.name, origin.slug, ...(origin.aliases || [])]
        .map((value) => normActivitiesFrameKey(value))
        .includes(normActivitiesFrameKey(token)),
    ),
  );
  if (matched) return 'curated-destination-not-on';
  if (!canonCountry(origin.country_en)) return 'non-country';
  if (!nearest) return 'no-on-place';
  if (canonCountry(nearest.countryEn) && canonCountry(nearest.countryEn) === canonCountry(origin.country_en)) {
    return 'same-country-over-180km';
  }
  return 'cross-border-no-curated-link';
}

export function renderRejectedMarkdown(map) {
  const lines = [
    '# Nearby tour fallback — still empty',
    '',
    'Each row is a place that still renders the empty tour state. `nearest on` is the closest catalog place whose activities.frame verdict is `on`, in any country. It is not shown in the product.',
    '',
    '| Place | Country | Nearest on | km | Why rejected |',
    '|---|---|---|---:|---|',
  ];
  for (const place of map.stillEmpty || []) {
    const nearest = place.nearestOn
      ? `${place.nearestOn} (${place.nearestCountry || '—'})`
      : '—';
    lines.push(
      `| ${place.nameEn} | ${place.countryEn || '—'} | ${nearest} | ${place.nearestKm ?? '—'} | ${place.reject} |`,
    );
  }
  lines.push('');
  return `${lines.join('\n')}\n`;
}

export function buildNearbyFallbackMap(
  places = withLiveEmptyAnchors(collectPlaces({ keepLiveEmpty: true })),
  queries = frameMap.queries,
) {
  const verdicts = new Map();
  const byKey = new Map();
  for (const [key, entry] of Object.entries(queries || {})) {
    verdicts.set(key, entry?.v);
    byKey.set(key, entry);
  }
  const onQuery = (place) => {
    const entry = byKey.get(normActivitiesFrameKey(place?.q));
    if (entry?.v !== 'on') return '';
    const probed = String(entry.q || place.q || '').trim();
    if (isRelevanceExcludedQuery(probed)) return '';
    return probed;
  };

  const empty = [];
  let liveEmpty = 0;
  for (const place of places) {
    if (place.liveEmpty) {
      liveEmpty += 1;
      empty.push(place);
      continue;
    }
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
    const sameCountry = selectNearbyCandidates(place, places, onQuery);
    const candidates = sameCountry.length
      ? sameCountry
      : selectCuratedCandidates(place, places, onQuery);
    if (!candidates.length) {
      const nearest = nearestOn(place, places, onQuery);
      stillEmpty.push({
        name: place.name,
        nameEn: place.name_en || place.q,
        q: place.q,
        kind: place.kind,
        countryEn: place.country_en || '',
        nearestOn: nearest?.nameEn || '',
        nearestCountry: nearest?.countryEn || '',
        nearestKm: nearest?.km ?? null,
        reject: rejectReason(place, nearest),
      });
      continue;
    }
    let slug = String(place.slug || '').trim().toLowerCase();
    if (!slug || usedSlugs.has(slug)) slug = '';
    if (slug) usedSlugs.add(slug);
    const row = {
      slug,
      q: place.q,
      name: place.name,
      nameEn: place.name_en || place.q,
      kind: place.kind,
      lat: round4(place.lat),
      lng: round4(place.lng),
      countryEn: place.country_en || '',
      candidates,
    };
    if (place.liveEmpty) {
      row.liveEmpty = true;
      if (place.aliases?.length) row.aliases = place.aliases;
      if (place.matchKm) row.matchKm = place.matchKm;
    }
    filled.push(row);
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
      crossBorder: 'curated-link-with-source',
      requireVerdict: 'on',
      relevanceExcluded: RELEVANCE_EXCLUDED_QUERIES,
      notes:
        'Same canonical country within 180 km, nearest first. Ocean and continent labels are not countries. same-island-label (≤ 25 km and the catalog names the candidate as that place) only repairs a split country string. Cross-border candidates come only from CURATED_NEARBY_LINKS, each with an https source, and only when the destination verdict is on. liveEmpty origins such as Tinian are included even though the probe does not query them. Queries in relevanceExcluded are verdict on but their live top 3 products are outside the target city, so they are not offered.',
    },
    summary: {
      frameEmpty: empty.length - liveEmpty,
      liveEmpty,
      considered: empty.length,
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
    `frame empty ${summary.frameEmpty} · liveEmpty ${summary.liveEmpty} · nearby ${summary.nearby} · still empty ${summary.stillEmpty}`,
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
  const rejected = renderRejectedMarkdown(map);
  if (checkOnly) {
    const { readFileSync } = await import('node:fs');
    const current = readFileSync(OUT_PATH, 'utf8');
    const currentRejected = readFileSync(REJECTED_PATH, 'utf8');
    if (current !== text || currentRejected !== rejected) {
      console.error('gyg nearby fallback map is stale. Re-run without --check.');
      process.exit(1);
    }
    console.log('nearby map matches');
  } else {
    writeFileSync(OUT_PATH, text);
    writeFileSync(REJECTED_PATH, rejected);
    console.log(`wrote ${OUT_PATH}`);
    console.log(`wrote ${REJECTED_PATH}`);
  }
}
