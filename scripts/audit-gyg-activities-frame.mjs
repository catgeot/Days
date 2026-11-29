/**
 * Offline probe of the public GetYourGuide activities.frame widget.
 * Not part of CI. No secrets. One polite in-flight gap, resume from a local cache.
 * Locale and currency match the Korean app widget: ko-KR / KRW, 12 items.
 *
 *   node scripts/audit-gyg-activities-frame.mjs --sample
 *   node scripts/audit-gyg-activities-frame.mjs
 *   node scripts/audit-gyg-activities-frame.mjs --reclassify
 *
 * Writes src/shared/serviceRegion/gygActivitiesFrameMap.json
 * Domestic Korea is omitted: those cards use MyRealTrip, not this iframe.
 */
import { writeFileSync, readFileSync, existsSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { TRAVEL_SPOTS } from '../src/pages/Home/data/travelSpots.js';
import { buildGygActivitiesSearchQuery, GYG_CITY_CONFIGS } from '../src/components/PlaceCard/tabs/planner/locationRules.js';
import { resolveTourPlaceQuery } from '../src/shared/serviceRegion/tourHomonymGuard.js';
import { normActivitiesFrameKey } from '../src/shared/serviceRegion/gygActivitiesFrameGuard.js';
import { GYG_PARTNER_ID } from '../src/utils/gygAffiliateLinks.js';
import hubs from '../src/pages/Home/data/cityAttractionHubs.json' with { type: 'json' };
import settlements from '../src/pages/Home/data/mapboxSettlementPlaces.json' with { type: 'json' };

const ROOT = resolve(import.meta.dirname, '..');
const MAP_PATH = resolve(ROOT, 'src/shared/serviceRegion/gygActivitiesFrameMap.json');
const CACHE_PATH = process.env.GYG_FRAME_CACHE || '/tmp/gyg-activities-frame-products-ko12.json';
const GAP_MS = 320;
const NEAR_KM = 180;
const args = new Set(process.argv.slice(2));
const sampleOnly = args.has('--sample');
const reclassify = args.has('--reclassify');

function domestic(loc) {
  const country = String(loc?.country || '');
  const countryEn = String(loc?.country_en || '').trim().toLowerCase();
  if (!country && !countryEn) return false;
  if (country === '한국' || country === '대한민국' || country.includes('한국')) return true;
  return (
    countryEn === 'korea' ||
    countryEn === 'south korea' ||
    countryEn === 'republic of korea' ||
    countryEn.includes('korea')
  );
}

function latinQuery(value) {
  const text = String(value || '').trim();
  if (!text || /[\uAC00-\uD7A3\u3040-\u30ff\u3400-\u9fff]/.test(text)) return '';
  if (!/[A-Za-z]/.test(text)) return '';
  return text;
}

export function collectPlaces(options = {}) {
  const keepLiveEmpty = Boolean(options.keepLiveEmpty);
  const places = [];
  const hubById = new Map(hubs.map((hub) => [hub.hubId, hub]));

  const push = (kind, loc, parent = {}) => {
    if (!loc || domestic(loc)) return;
    let q = buildGygActivitiesSearchQuery(loc);
    let liveEmpty = false;
    if (!q && keepLiveEmpty) {
      const plan = resolveTourPlaceQuery(loc);
      if (plan?.liveEmpty && plan.query) {
        q = plan.query;
        liveEmpty = true;
      }
    }
    if (!q) return;
    places.push({
      kind,
      q,
      liveEmpty,
      slug: String(loc.slug || '').trim().toLowerCase(),
      name: String(loc.name || loc.name_en || q),
      name_en: String(loc.name_en || ''),
      country: String(loc.country || ''),
      country_en: String(loc.country_en || ''),
      parentNameEn: latinQuery(parent.parentNameEn),
      parentCity: String(parent.parentCity || ''),
      lat: Number(loc.lat),
      lng: Number(loc.lng),
    });
  };

  for (const spot of TRAVEL_SPOTS) push('spot', spot);
  for (const hub of hubs) {
    push('hub', {
      slug: hub.hubId,
      name: hub.name,
      name_en: hub.name_en,
      country: hub.country,
      country_en: hub.country_en,
      lat: hub.lat,
      lng: hub.lng,
    });
    for (const attraction of hub.attractions || []) {
      push(
        'attr',
        {
          name: attraction.name,
          name_en: attraction.name_en,
          country: hub.country,
          country_en: hub.country_en,
          lat: attraction.lat ?? hub.lat,
          lng: attraction.lng ?? hub.lng,
        },
        { parentNameEn: hub.name_en, parentCity: hub.name },
      );
    }
  }
  for (const row of settlements) {
    const hub = hubById.get(row.hubId);
    for (const settlement of row.settlements || []) {
      push(
        'settlement',
        {
          slug: settlement.placeId,
          name: settlement.name,
          name_en: settlement.name_en,
          country: hub?.country,
          country_en: hub?.country_en,
          lat: settlement.lat,
          lng: settlement.lng,
        },
        { parentNameEn: hub?.name_en, parentCity: hub?.name },
      );
    }
  }
  return places;
}

function collectQueries(places) {
  const queries = new Map();
  const ensure = (q, asCountry = false) => {
    const text = String(q || '').trim();
    const key = normActivitiesFrameKey(text);
    if (!key) return null;
    if (!queries.has(key)) {
      queries.set(key, { key, q: text, asCountry, places: [] });
    }
    const row = queries.get(key);
    if (asCountry) row.asCountry = true;
    return row;
  };
  for (const place of places) {
    const row = ensure(place.q, false);
    if (row) row.places.push(place);
  }
  for (const place of places) {
    const country = latinQuery(place.country_en);
    if (country) ensure(country, true);
    const city = place.parentNameEn;
    if (city && normActivitiesFrameKey(city) !== normActivitiesFrameKey(place.q)) ensure(city, false);
  }
  return queries;
}

function loadCache() {
  if (!existsSync(CACHE_PATH)) return {};
  try {
    return JSON.parse(readFileSync(CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveCache(cache) {
  const tmp = `${CACHE_PATH}.tmp`;
  writeFileSync(tmp, JSON.stringify(cache));
  renameSync(tmp, CACHE_PATH);
}

function unescapeJs(value) {
  return String(value || '')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\n/g, ' ')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

export function parseActivitiesFrame(html) {
  const raw = String(html || '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<');
  const products = [];
  const re = /"title":\[0,"((?:\\.|[^"\\])*)"\]/g;
  let match;
  while ((match = re.exec(raw))) {
    const next = raw.indexOf('"title":[0,"', match.index + 12);
    const window = raw.slice(match.index, next === -1 ? match.index + 5000 : next);
    const abstract = window.match(/"abstract":\[0,"((?:\\.|[^"\\])*)"\]/);
    const location = window.match(/"primaryLocation":\[0,\{"id":\[0,(\d+)\],"name":\[0,"((?:\\.|[^"\\])*)"\]/);
    const lat = window.match(/"latitude":\[0,(-?\d+(?:\.\d+)?)\]/);
    const lng = window.match(/"longitude":\[0,(-?\d+(?:\.\d+)?)\]/);
    products.push({
      title: unescapeJs(match[1]),
      abstract: abstract ? unescapeJs(abstract[1]) : '',
      location: location ? unescapeJs(location[2]) : '',
      locationId: location ? location[1] : '',
      lat: lat ? Number(lat[1]) : null,
      lng: lng ? Number(lng[1]) : null,
    });
  }
  return products;
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

let nextAt = 0;
let slotChain = Promise.resolve();
function takeSlot() {
  const run = slotChain.then(async () => {
    const now = Date.now();
    const wait = Math.max(0, nextAt - now);
    nextAt = Math.max(now, nextAt) + GAP_MS;
    if (wait) await sleep(wait);
  });
  slotChain = run.then(() => {}, () => {});
  return run;
}

async function fetchQuery(q) {
  const url = new URL('https://widget.getyourguide.com/default/activities.frame');
  url.searchParams.set('q', q);
  url.searchParams.set('partner_id', GYG_PARTNER_ID);
  url.searchParams.set('locale_code', 'ko-KR');
  url.searchParams.set('currency', 'KRW');
  url.searchParams.set('number_of_items', '12');
  let lastStatus = 0;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await takeSlot();
    try {
      const response = await fetch(url, {
        headers: {
          'user-agent': 'gateo-gyg-audit/1.0 (catalog probe; contact via site)',
          accept: 'text/html',
        },
        signal: AbortSignal.timeout(25000),
      });
      lastStatus = response.status;
      if (response.status === 429 || response.status === 503) {
        await sleep(4000 * attempt);
        continue;
      }
      if (!response.ok) {
        await sleep(800 * attempt);
        continue;
      }
      const html = await response.text();
      if (/just a moment|cf-browser-verification|access denied/i.test(html) && !html.includes('"title":[0,"')) {
        await sleep(2000 * attempt);
        continue;
      }
      return { ok: true, products: parseActivitiesFrame(html) };
    } catch {
      await sleep(700 * attempt);
    }
  }
  return { ok: false, status: lastStatus, products: [] };
}

function normText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9가-힣\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TOKEN_STOP = new Set([
  'the', 'and', 'from', 'with', 'tour', 'tours', 'city', 'island', 'islands',
  'national', 'park', 'beach', 'region', 'province', 'of', 'de', 'del', 'la',
]);

function significantTokens(query) {
  return normText(query)
    .split(' ')
    .filter((word) => word.length >= 4 && !TOKEN_STOP.has(word));
}

function mentions(text, query) {
  const hay = ` ${normText(text)} `;
  const phrase = normText(query);
  if (phrase.length >= 4 && hay.includes(` ${phrase} `)) return true;
  const tokens = significantTokens(query);
  if (!tokens.length) return false;
  const hits = tokens.filter((token) => hay.includes(` ${token} `));
  if (!hits.length) return false;
  const longest = tokens.reduce((best, token) => (token.length > best.length ? token : best), '');
  if (longest.length >= 5 && !hits.includes(longest)) return false;
  const need = tokens.length === 1 ? 1 : Math.ceil(tokens.length / 2);
  return hits.length >= need;
}

const COUNTRY_ALIASES = {
  'united states': ['usa', 'united states of america'],
  'united kingdom': ['uk', 'britain', 'great britain'],
  'south korea': ['republic of korea'],
  'united arab emirates': ['uae'],
  czechia: ['czech republic'],
  'czech republic': ['czechia'],
  'myanmar (burma)': ['myanmar', 'burma'],
};

function mentionsCountry(text, countryEn) {
  if (mentions(text, countryEn)) return true;
  const aliases = COUNTRY_ALIASES[normText(countryEn)] || [];
  return aliases.some((alias) => mentions(text, alias));
}

export function kmBetween(a, b) {
  if (!Number.isFinite(a?.lat) || !Number.isFinite(a?.lng) || !Number.isFinite(b?.lat) || !Number.isFinite(b?.lng)) {
    return Infinity;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildCountryIndex(places) {
  const groups = new Map();
  for (const place of places) {
    const key = normActivitiesFrameKey(place.country_en);
    if (!key || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(place);
  }
  const index = new Map();
  for (const [key, list] of groups) {
    let minLat = 90;
    let maxLat = -90;
    let minLng = 180;
    let maxLng = -180;
    const names = new Set();
    let spanKm = 0;
    for (const place of list) {
      minLat = Math.min(minLat, place.lat);
      maxLat = Math.max(maxLat, place.lat);
      minLng = Math.min(minLng, place.lng);
      maxLng = Math.max(maxLng, place.lng);
      const name = normText(place.name_en);
      if (name.length >= 4) names.add(name);
    }
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        spanKm = Math.max(spanKm, kmBetween(list[i], list[j]));
      }
    }
    index.set(key, {
      minLat,
      maxLat,
      minLng,
      maxLng,
      wraps: maxLng - minLng > 180,
      spanKm,
      points: list,
      names,
    });
  }
  return index;
}

function mentionsCountryStem(text, countryEn) {
  if (mentionsCountry(text, countryEn)) return true;
  const token = normText(countryEn);
  if (token.length < 6 || token.includes(' ')) return false;
  return new RegExp(`\\b${token}[a-z]+\\b`).test(normText(text));
}

function productInCountry(product, countryEn, index) {
  const box = index.get(normActivitiesFrameKey(countryEn));
  if (!box) return false;
  const nearKm = box.spanKm <= 800 ? 500 : NEAR_KM;
  if (box.points.some((place) => kmBetween(place, product) <= nearKm)) return true;
  const where = normText(product.location);
  if (where.length >= 4 && box.names.has(where)) return true;
  if (normText(countryEn).length < 6) return false;
  if (!mentionsCountryStem(`${product.title || ''} ${product.abstract || ''}`, countryEn)) return false;
  if (!Number.isFinite(product.lat) || !Number.isFinite(product.lng)) return true;
  return box.points.some((place) => kmBetween(place, product) <= 2000);
}

const TOKEN_SKIP = new Set([
  'island', 'islands', 'park', 'beach', 'cathedral', 'observatory', 'lighthouse',
  'street', 'market', 'garden', 'gardens', 'museum', 'tower', 'lake', 'river',
  '섬', '공원', '해변', '대성당', '전망대', '등대', '거리', '시장', '정원', '박물관', '타워', '호수',
]);

function placeTokens(places, query) {
  const parents = new Set();
  for (const place of places) {
    for (const value of [place.parentCity, place.parentNameEn, place.country, place.country_en]) {
      const text = normText(value);
      if (text) parents.add(text);
    }
  }
  const tokens = [];
  for (const source of [query, ...places.flatMap((place) => [place.name, place.name_en])]) {
    for (const token of normText(source).split(' ')) {
      if (!token || parents.has(token) || TOKEN_SKIP.has(token)) continue;
      if (/[가-힣]/.test(token) ? token.length >= 2 : token.length >= 4) tokens.push(token);
    }
  }
  return [...new Set(tokens)];
}

function cardMentions(product, tokens) {
  const hay = normText(`${product.title || ''} ${product.abstract || ''} ${product.location || ''}`);
  if (!hay) return false;
  return tokens.some((token) => {
    if (/[가-힣]/.test(token)) return hay.includes(token);
    return hay.split(' ').some((word) => word === token);
  });
}

function locationIdsFor(places) {
  const ids = new Set();
  for (const place of places) {
    const blob = `${place.q || ''} ${place.name_en || ''} ${place.name || ''}`.toLowerCase();
    for (const config of GYG_CITY_CONFIGS) {
      if (config.keys.some((key) => blob.includes(String(key).toLowerCase()))) ids.add(String(config.locationId));
    }
  }
  return ids;
}

function mentionNear(product, anchors) {
  if (!anchors.length || !Number.isFinite(product.lat)) return true;
  const nearest = Math.min(...anchors.map((place) => kmBetween(place, product)));
  return nearest <= 320;
}

function productOnPlace(product, tokens, anchors, ids) {
  if (cardMentions(product, tokens) && mentionNear(product, anchors)) return true;
  if (product.locationId && ids.has(String(product.locationId))) return true;
  return anchors.some((place) => kmBetween(place, product) <= 80);
}

function singleCountry(places) {
  const countries = [...new Set(places.map((place) => String(place.country_en || '').trim()).filter(Boolean))];
  return countries.length === 1 ? countries[0] : '';
}

function productClearlyForeign(product, tokens, anchors, ids, countryEn, countryIndex) {
  if (productOnPlace(product, tokens, anchors, ids)) return false;
  if (countryEn && productInCountry(product, countryEn, countryIndex)) return false;
  if (!product.location && !Number.isFinite(product.lat)) return false;
  if (countryEn) return true;
  const nearest = anchors.length
    ? Math.min(...anchors.map((place) => kmBetween(place, product)))
    : Infinity;
  return (Boolean(product.location) && nearest > 80) || nearest > 400;
}

function isCountryLevel(meta) {
  return Boolean(
    meta.asCountry &&
      (meta.places.length === 0 ||
        meta.places.every((place) => normActivitiesFrameKey(place.q) === normActivitiesFrameKey(place.country_en))),
  );
}

function classifyQuery(meta, products, countryIndex) {
  if (!products) return 'error';
  if (!products.length) return 'none';
  if (isCountryLevel(meta)) {
    const country = meta.places[0]?.country_en || meta.q;
    const hits = products.filter((product) => productInCountry(product, country, countryIndex)).length;
    return hits * 2 >= products.length ? 'on' : 'off';
  }
  const tokens = placeTokens(meta.places, meta.q);
  const anchors = meta.places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
  const ids = locationIdsFor(meta.places);
  const countryEn = singleCountry(meta.places);
  if (products.some((product) => productOnPlace(product, tokens, anchors, ids))) return 'on';
  const foreign = products.filter((product) =>
    productClearlyForeign(product, tokens, anchors, ids, countryEn, countryIndex),
  ).length;
  return foreign * 2 > products.length ? 'off' : 'on';
}

function hangulAlias(places) {
  const names = [...new Set(places.map((place) => String(place.name || '').trim()).filter((name) => /[가-힣]/.test(name)))];
  if (names.length !== 1) return '';
  const alias = names[0];
  if (normActivitiesFrameKey(alias) === normActivitiesFrameKey(places[0]?.q)) return '';
  return alias;
}

function aliasNamesPlace(meta, products) {
  if (!products?.length) return false;
  const tokens = placeTokens(meta.places, meta.q);
  const anchors = meta.places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
  const named = products.some((product) => cardMentions(product, tokens) && mentionNear(product, anchors));
  if (!named) return false;
  if (!anchors.length) return true;
  const far = products.filter((product) => {
    if (!Number.isFinite(product.lat)) return false;
    return Math.min(...anchors.map((place) => kmBetween(place, product))) > 400;
  }).length;
  return far * 2 <= products.length;
}

function consensus(values) {
  const unique = [...new Set(values.map((value) => String(value || '').trim()).filter(Boolean))];
  return unique.length === 1 ? unique[0] : '';
}

export function parentOptions(places) {
  const options = [];
  const cityEn = consensus(places.map((place) => place.parentNameEn));
  const cityKo = consensus(places.map((place) => place.parentCity));
  const countryEn = consensus(places.map((place) => place.country_en));
  const countryKo = consensus(places.map((place) => place.country));
  const own = normActivitiesFrameKey(places[0]?.q);
  if (cityEn && normActivitiesFrameKey(cityEn) !== own) {
    options.push({ q: cityEn, ko: cityKo || cityEn, en: cityEn });
  }
  if (countryEn && normActivitiesFrameKey(countryEn) !== own) {
    options.push({ q: countryEn, ko: countryKo || countryEn, en: countryEn });
  }
  return { options, countryEn };
}

export function chooseParent(options, verdicts) {
  for (const option of options) {
    if (verdicts.get(normActivitiesFrameKey(option.q)) === 'on') return option;
  }
  return null;
}

function resolvedQuery(meta, cache, countryIndex) {
  const cached = cache[meta.key];
  const base = cached?.ok ? classifyQuery(meta, cached.products, countryIndex) : 'error';
  if (base !== 'off' || !meta.places.length) return { v: base, q: meta.q };
  const alias = hangulAlias(meta.places);
  const aliasHit = alias && cache[normActivitiesFrameKey(alias)];
  if (aliasHit?.ok && aliasNamesPlace(meta, aliasHit.products)) return { v: 'on', q: alias };
  return { v: 'off', q: meta.q };
}

function writeMap(places, queries, cache, countryIndex) {
  const resolved = new Map();
  const verdicts = new Map();
  for (const meta of queries.values()) {
    const row = resolvedQuery(meta, cache, countryIndex);
    resolved.set(meta.key, row);
    verdicts.set(meta.key, row.v);
  }

  const outQueries = {};
  for (const meta of [...queries.values()].sort((a, b) => a.key.localeCompare(b.key))) {
    const row = resolved.get(meta.key);
    const verdict = row?.v;
    if (!verdict || verdict === 'error') continue;
    const entry = { q: row.q, v: verdict };
    if (verdict !== 'on' && meta.places.length) {
      const { options, countryEn } = parentOptions(meta.places);
      const parent = chooseParent(options, verdicts);
      if (parent) {
        entry.fb = parent.q;
        entry.ko = parent.ko;
        entry.en = parent.en;
      }
      if (countryEn) entry.countryEn = countryEn;
    }
    outQueries[meta.key] = entry;
  }

  const counts = { onTopic: 0, fallback: 0, empty: 0, unprobed: 0 };
  const examples = { fallback: [], empty: [] };
  const kindRank = { label: 0, spot: 1, hub: 2, settlement: 3, attr: 4 };
  const ranked = [...places].sort((a, b) => (kindRank[a.kind] ?? 9) - (kindRank[b.kind] ?? 9));
  for (const place of ranked) {
    const verdict = verdicts.get(normActivitiesFrameKey(place.q));
    if (!verdict || verdict === 'error') {
      counts.unprobed += 1;
      continue;
    }
    if (verdict === 'on') {
      counts.onTopic += 1;
      continue;
    }
    const parent = chooseParent(parentOptions([place]).options, verdicts);
    const products = cache[normActivitiesFrameKey(place.q)]?.products || [];
    const sample = products.slice(0, 2).map((product) => product.title).filter(Boolean);
    if (parent) {
      counts.fallback += 1;
      if (examples.fallback.length < 12) {
        examples.fallback.push({
          name: place.name,
          kind: place.kind,
          query: place.q,
          fallback: parent.q,
          sample,
        });
      }
    } else {
      counts.empty += 1;
      if (examples.empty.length < 8) {
        examples.empty.push({ name: place.name, kind: place.kind, query: place.q, sample });
      }
    }
  }

  const summary = {
    places: counts.onTopic + counts.fallback + counts.empty,
    uniqueQueries: Object.keys(outQueries).length,
    onTopic: counts.onTopic,
    fallback: counts.fallback,
    empty: counts.empty,
    unprobed: counts.unprobed,
    examples,
  };
  const body = {
    version: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    summary,
    queries: outQueries,
  };
  writeFileSync(MAP_PATH, `${JSON.stringify(body, null, 2)}\n`);
  return summary;
}

function printSummary(summary) {
  console.log(JSON.stringify({
    places: summary.places,
    uniqueQueries: summary.uniqueQueries,
    onTopic: summary.onTopic,
    fallback: summary.fallback,
    empty: summary.empty,
    unprobed: summary.unprobed,
    fallbackExamples: summary.examples.fallback,
    emptyExamples: summary.examples.empty,
  }, null, 2));
}

async function probeAliases(queries, cache, countryIndex) {
  const pending = new Map();
  for (const meta of queries.values()) {
    const cached = cache[meta.key];
    if (!cached?.ok || !meta.places.length) continue;
    if (classifyQuery(meta, cached.products, countryIndex) !== 'off') continue;
    const alias = hangulAlias(meta.places);
    if (!alias) continue;
    const key = normActivitiesFrameKey(alias);
    if (!key || cache[key]?.ok || pending.has(key)) continue;
    pending.set(key, { key, q: alias, asCountry: false, places: meta.places });
  }
  if (!pending.size) return;
  console.log(`alias probe ${pending.size}`);
  await probe(pending, cache);
}

async function probe(queries, cache) {
  const pending = [...queries.values()].filter((meta) => !cache[meta.key]?.ok);
  console.log(`probe ${pending.length} queries (${queries.size} unique, cache ${Object.keys(cache).length})`);
  let done = 0;
  let index = 0;
  async function worker() {
    while (index < pending.length) {
      const meta = pending[index];
      index += 1;
      const result = await fetchQuery(meta.q);
      cache[meta.key] = {
        q: meta.q,
        ok: result.ok,
        products: (result.products || []).map((product) => ({
          title: product.title,
          abstract: product.abstract,
          location: product.location,
          locationId: product.locationId || '',
          lat: product.lat,
          lng: product.lng,
        })),
      };
      done += 1;
      if (done % 40 === 0 || done === pending.length) {
        saveCache(cache);
        console.log(`fetched ${done}/${pending.length} ${meta.q} products=${cache[meta.key].products.length} ok=${result.ok}`);
      }
    }
  }
  const workers = Math.min(2, Math.max(1, pending.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  saveCache(cache);
}

const SAMPLE = [
  'Paris',
  'Philippines',
  'Romblon',
  'Bora Bora',
  'Socotra',
  'Rarotonga, Cook Islands',
  'South Korea',
  'Khao Lak Phang Nga',
  'Boston Cambridge',
  'National Mall',
];

async function main() {
  const places = collectPlaces();
  // Island label is a Mapbox pin, not a catalog row. Probe the bare query the
  // iframe used before the Romblon → Philippines guard.
  places.push({
    kind: 'label',
    q: 'Romblon',
    name: '롬블론',
    name_en: 'Romblon',
    country: '필리핀',
    country_en: 'Philippines',
    parentNameEn: '',
    parentCity: '',
    lat: 12.5789,
    lng: 122.2706,
  });
  const queries = collectQueries(places);
  const countryIndex = buildCountryIndex(places);
  const cache = loadCache();
  if (args.has('--peek')) {
    const verdicts = new Map();
    for (const meta of queries.values()) {
      const hit = cache[meta.key];
      verdicts.set(meta.key, hit?.ok ? classifyQuery(meta, hit.products, countryIndex) : 'missing');
    }
    const counts = { on: 0, off: 0, none: 0, missing: 0, fallback: 0, empty: 0 };
    const offs = [];
    for (const place of places) {
      const verdict = verdicts.get(normActivitiesFrameKey(place.q));
      if (!verdict || verdict === 'missing') {
        counts.missing += 1;
        continue;
      }
      counts[verdict] += 1;
      if (verdict === 'on') continue;
      const parent = chooseParent(parentOptions([place]).options, verdicts);
      if (parent) counts.fallback += 1;
      else counts.empty += 1;
      if (place.kind === 'spot' || place.kind === 'label' || place.kind === 'hub') {
        const sample = cache[normActivitiesFrameKey(place.q)]?.products?.[0]?.title || '';
        offs.push(`${place.kind} | ${place.name} | ${place.q} | ${verdict} | ${parent?.q || '-'} | ${sample.slice(0, 70)}`);
      }
    }
    console.log(JSON.stringify(counts));
    console.log(offs.slice(0, 50).join('\n'));
    return;
  }
  if (sampleOnly) {
    for (const q of SAMPLE) {
      const key = normActivitiesFrameKey(q);
      if (!queries.has(key)) queries.set(key, { key, q, asCountry: q === 'Philippines' || q === 'South Korea', places: [] });
    }
    const sampleQueries = new Map();
    for (const meta of queries.values()) {
      if (SAMPLE.some((q) => normActivitiesFrameKey(q) === meta.key)) sampleQueries.set(meta.key, meta);
    }
    if (!reclassify) await probe(sampleQueries, cache);
    for (const meta of sampleQueries.values()) {
      const cached = cache[meta.key];
      const verdict = cached?.ok ? classifyQuery(meta, cached.products, countryIndex) : 'error';
      const titles = (cached?.products || []).map((product) => `${product.location} | ${product.title}`).slice(0, 4);
      console.log(`\n${meta.q} → ${verdict}`);
      for (const title of titles) console.log(`  ${title}`);
    }
    return;
  }
  if (!reclassify) await probe(queries, cache);
  await probeAliases(queries, cache, countryIndex);
  const summary = writeMap(places, queries, cache, countryIndex);
  printSummary(summary);
}

const invokedDirectly = process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'));
if (invokedDirectly) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
