/**
 * Nearby tour fallback for activities.frame queries that stay empty
 * (no on-topic results and no parent region that is itself on).
 *
 * Eligibility is decided offline by scripts/build-gyg-nearby-fallback.mjs.
 * Runtime only reads the static map. A candidate must already be verdict "on".
 *
 * Feasibility:
 * - Same canonical country. Ocean, continent, and "unknown" labels are not countries.
 * - Great-circle distance ≤ 180 km (short domestic hop, ferry, or drive).
 * - Shared hub/parent name is recorded as `same-parent` (same island group or city).
 * - A second label for the same island (catalog parent/name matches, ≤ 25 km) is
 *   `same-island-label`. It only repairs split country strings such as
 *   Northern Mariana Islands vs USA on Saipan. It is not a cross-border hop.
 * - Cross-border only via CURATED_NEARBY_LINKS: a named pair, a published
 *   schedule URL, and a destination query whose verdict is already "on".
 *   No great-circle-only border hop. A link with no source is ignored.
 * - Nearest first. Kind breaks ties only. Cap 4 distinct queries.
 *
 * liveEmpty places (Tinian) are not in the activities.frame empty set because
 * the probe never queries them. The offline builder adds those origins and
 * resolves them with the same rules.
 */
import nearbyMap from './gygNearbyFallbackMap.json' with { type: 'json' };
import { normActivitiesFrameKey } from './gygActivitiesFrameGuard.js';

export const NEARBY_MAX_KM = 180;
export const NEARBY_SAME_ISLAND_KM = 25;
export const NEARBY_LIMIT = 4;

/**
 * Verdict "on" only means the widget frame rendered. These queries' live top 3
 * products are outside the target city, so the builder must not offer them.
 * Measured 2026-11-29 against activities.frame (ko-KR, partner LRKVVU4, 3 items).
 * docs/qa/pr982-resubmit-relevance.md
 */
export const RELEVANCE_EXCLUDED_QUERIES = [
  'Saipan American Memorial Park',
  'Maipú',
  'Museo de la Memoria',
  'Puente Alto',
];

const RELEVANCE_EXCLUDED_KEYS = new Set(
  RELEVANCE_EXCLUDED_QUERIES.map((query) => normActivitiesFrameKey(query)),
);

export function isRelevanceExcludedQuery(query) {
  return RELEVANCE_EXCLUDED_KEYS.has(normActivitiesFrameKey(query));
}

/**
 * Named short connections. `toQuery` must be a verdict-"on" catalog query.
 * `from` matches the empty place's q / name / slug. Display labels are the
 * island the schedule flies to; the iframe query stays `toQuery`.
 * Ferry Saipan–Tinian is not listed: the current public notice is a festival
 * sailing, not a regular timetable.
 */
export const CURATED_NEARBY_LINKS = [
  {
    id: 'tinian-saipan-flight',
    from: ['tinian', '티니안', 'san jose tinian'],
    toQuery: 'Saipan American Memorial Park',
    labelKo: '사이판',
    labelEn: 'Saipan',
    mode: 'flight',
    maxKm: 80,
    source: 'https://www.starmarianasair.com/flights-schedules',
    sourceNote:
      'Star Marianas Air published timetable: daily Saipan–Tinian (S2 1201–1210 and S2 2101–2110).',
  },
];

/** Globe pin for Tinian is not a catalog row. Same center as the homonym guard. */
export const LIVE_EMPTY_ANCHORS = [
  {
    kind: 'label',
    q: 'Tinian',
    liveEmpty: true,
    slug: 'tinian',
    name: '티니안',
    name_en: 'Tinian',
    country: '북마리아나 제도',
    country_en: 'Northern Mariana Islands',
    parentNameEn: '',
    parentCity: '',
    lat: 15,
    lng: 145.63,
    aliases: ['tinian', 'san jose tinian', '티니안'],
    matchKm: 80,
  },
];
const KIND_ORDER = { spot: 0, hub: 1, label: 1, settlement: 2, attr: 3 };

const NON_COUNTRY = new Set([
  'indian ocean',
  'pacific ocean',
  'atlantic ocean',
  'arctic ocean',
  'southern ocean',
  'ocean',
  'pacific',
  'atlantic',
  'asia',
  'europe',
  'africa',
  'north america',
  'south america',
  'oceania',
  'antarctica',
  'unknown',
  'world',
]);

const COUNTRY_ALIAS = new Map([
  ['usa', 'united states'],
  ['us', 'united states'],
  ['u s', 'united states'],
  ['united states of america', 'united states'],
  ['uk', 'united kingdom'],
  ['u k', 'united kingdom'],
  ['britain', 'united kingdom'],
  ['great britain', 'united kingdom'],
  ['england', 'united kingdom'],
  ['scotland', 'united kingdom'],
  ['wales', 'united kingdom'],
  ['northern ireland', 'united kingdom'],
  ['czechia', 'czech republic'],
  ['czech republic', 'czech republic'],
  ['russian federation', 'russia'],
  ['viet nam', 'vietnam'],
  ['uae', 'united arab emirates'],
  ['burma', 'myanmar'],
  ['myanmar burma', 'myanmar'],
  ['republic of korea', 'south korea'],
  ['republic of china', 'taiwan'],
  ['prc', 'china'],
  ['peoples republic of china', 'china'],
]);

export function haversineKm(a, b) {
  const lat1 = Number(a?.lat);
  const lng1 = Number(a?.lng);
  const lat2 = Number(b?.lat);
  const lng2 = Number(b?.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function hasNearbyCoords(place) {
  const lat = Number(place?.lat);
  const lng = Number(place?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

/** @returns {string} canonical country, or '' when the label is not a country */
export function canonCountry(value) {
  const key = normActivitiesFrameKey(value);
  if (!key || NON_COUNTRY.has(key)) return '';
  return COUNTRY_ALIAS.get(key) || key;
}

function sameIslandLabel(origin, place, km) {
  if (km > NEARBY_SAME_ISLAND_KM) return false;
  const originKey = normActivitiesFrameKey(origin?.name_en || origin?.q);
  if (!originKey || originKey.length < 4) return false;
  const parent = normActivitiesFrameKey(place?.parentNameEn);
  const name = normActivitiesFrameKey(place?.name_en || place?.q);
  return parent === originKey || name === originKey || name.startsWith(`${originKey} `);
}

/**
 * @param {object} origin
 * @param {object[]} catalog
 * @param {(place: object) => string} onQuery returns the probed "on" query, or ''
 */
export function selectNearbyCandidates(origin, catalog, onQuery) {
  const ownKey = normActivitiesFrameKey(origin?.q);
  const originCountry = canonCountry(origin?.country_en);
  if (!ownKey || !hasNearbyCoords(origin)) return [];
  const parent = normActivitiesFrameKey(origin?.parentNameEn);
  const ranked = [];
  for (const place of catalog || []) {
    const probed = String(onQuery(place) || '').trim();
    const key = normActivitiesFrameKey(probed);
    if (!key || key === ownKey) continue;
    if (!hasNearbyCoords(place)) continue;
    const km = haversineKm(origin, place);
    if (km > NEARBY_MAX_KM) continue;
    const sameCountry = Boolean(originCountry) && canonCountry(place?.country_en) === originCountry;
    const sameParent = Boolean(parent) && parent === normActivitiesFrameKey(place?.parentNameEn);
    let reason = '';
    if (sameCountry) reason = sameParent ? 'same-parent' : 'same-country-180km';
    else if (sameIslandLabel(origin, place, km)) reason = 'same-island-label';
    if (!reason) continue;
    ranked.push({
      q: probed,
      name: String(place?.name || probed).trim(),
      nameEn: String(place?.name_en || probed).trim(),
      km: Math.round(km * 10) / 10,
      reason,
      kind: String(place?.kind || ''),
    });
  }
  ranked.sort(
    (a, b) =>
      a.km - b.km ||
      (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) ||
      a.q.localeCompare(b.q),
  );
  const seen = new Set();
  const out = [];
  for (const row of ranked) {
    const key = normActivitiesFrameKey(row.q);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      q: row.q,
      name: row.name,
      nameEn: row.nameEn,
      km: row.km,
      reason: row.reason,
      kind: row.kind,
    });
    if (out.length >= NEARBY_LIMIT) break;
  }
  return out;
}

function originTokens(origin) {
  return [origin?.q, origin?.name_en, origin?.name, origin?.slug, ...(origin?.aliases || [])]
    .map((value) => normActivitiesFrameKey(value))
    .filter(Boolean);
}

/**
 * Cross-border candidates from a sourced schedule. Empty when the destination
 * query is not verdict "on", the link has no source, or the on place is
 * farther than the link's maxKm.
 * @param {object} origin
 * @param {object[]} catalog
 * @param {(place: object) => string} onQuery
 * @param {object[]} [links]
 */
export function selectCuratedCandidates(origin, catalog, onQuery, links = CURATED_NEARBY_LINKS) {
  const tokens = new Set(originTokens(origin));
  if (!tokens.size || !hasNearbyCoords(origin)) return [];
  const ranked = [];
  for (const link of links || []) {
    const source = String(link?.source || '').trim();
    const toQuery = String(link?.toQuery || '').trim();
    if (!source.startsWith('https://') || !toQuery) continue;
    const from = (link.from || []).map((value) => normActivitiesFrameKey(value)).filter(Boolean);
    if (!from.some((token) => tokens.has(token))) continue;
    const maxKm = Number(link.maxKm) > 0 ? Number(link.maxKm) : NEARBY_MAX_KM;
    let best = null;
    for (const place of catalog || []) {
      const probed = String(onQuery(place) || '').trim();
      if (normActivitiesFrameKey(probed) !== normActivitiesFrameKey(toQuery)) continue;
      if (!hasNearbyCoords(place)) continue;
      const km = haversineKm(origin, place);
      if (km > maxKm) continue;
      if (!best || km < best.km) best = { place, km, probed };
    }
    if (!best) continue;
    ranked.push({
      q: best.probed,
      name: String(link.labelKo || best.place.name || best.probed).trim(),
      nameEn: String(link.labelEn || best.place.name_en || best.probed).trim(),
      km: Math.round(best.km * 10) / 10,
      reason: `curated-${link.mode || 'flight'}`,
      kind: String(best.place.kind || ''),
      source,
      sourceNote: String(link.sourceNote || '').trim(),
      via: String(best.place.name_en || best.probed).trim(),
    });
  }
  ranked.sort((a, b) => a.km - b.km || a.q.localeCompare(b.q));
  const seen = new Set();
  const out = [];
  for (const row of ranked) {
    const key = normActivitiesFrameKey(row.q);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
    if (out.length >= NEARBY_LIMIT) break;
  }
  return out;
}

export function lookupNearbyEntry(location, query, map = nearbyMap) {
  const list = Array.isArray(map?.places) ? map.places : [];
  if (!list.length || !location) return null;
  const slug = String(location.slug || '').trim().toLowerCase();
  if (slug) {
    const bySlug = list.find((entry) => String(entry.slug || '').toLowerCase() === slug);
    if (bySlug?.candidates?.length) return bySlug;
  }
  const placeId = String(location.placeId || '').trim().toLowerCase();
  if (placeId) {
    const byId = list.find((entry) => String(entry.placeId || '').toLowerCase() === placeId);
    if (byId?.candidates?.length) return byId;
  }
  const ident = new Set(
    [slug, placeId, query, location.name_en, location.name, location.name_ko]
      .map((value) => normActivitiesFrameKey(value))
      .filter(Boolean),
  );
  if (ident.size) {
    let aliasHit = null;
    let aliasKm = Infinity;
    for (const entry of list) {
      if (!entry?.candidates?.length || !entry.aliases?.length) continue;
      const aliases = entry.aliases.map((value) => normActivitiesFrameKey(value)).filter(Boolean);
      if (!aliases.some((token) => ident.has(token))) continue;
      const km = hasNearbyCoords(location) && hasNearbyCoords(entry) ? haversineKm(location, entry) : 0;
      const limit = Number(entry.matchKm) > 0 ? Number(entry.matchKm) : 8;
      if (km > limit || km >= aliasKm) continue;
      aliasHit = entry;
      aliasKm = km;
    }
    if (aliasHit) return aliasHit;
  }
  const key = normActivitiesFrameKey(query || location.name_en || location.name);
  if (!key || !hasNearbyCoords(location)) return null;
  let best = null;
  let bestKm = 8;
  for (const entry of list) {
    if (!entry?.candidates?.length) continue;
    const same =
      normActivitiesFrameKey(entry.q) === key ||
      normActivitiesFrameKey(entry.nameEn) === key;
    if (!same) continue;
    const km = haversineKm(location, entry);
    if (km < bestKm) {
      best = entry;
      bestKm = km;
    }
  }
  return best;
}
