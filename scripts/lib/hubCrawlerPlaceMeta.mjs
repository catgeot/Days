import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { citiesData } from '../../src/pages/Home/data/citiesData.js';
import { formatPlaceSlug } from '../../src/shared/place/formatPlaceSlug.js';
import { resolveCanonicalPlace } from '../../src/shared/place/resolveCanonicalPlace.js';
import { stripHtmlAndMarkdown } from '../../src/edge/placeMetaDescription.js';

const URL_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OVERVIEW_STORE_MAX = 160;
const ATTRACTION_STORE_MAX = 6;
export const EDGE_BUNDLE_LIMIT_BYTES = 4_194_304;
export const EDGE_BUNDLE_SAFE_BYTES = EDGE_BUNDLE_LIMIT_BYTES - 65_536;
const FAKE_SUPABASE_HOSTS = new Set(['example.supabase.co']);

export function hubCanonicalSitemapSlug(hub) {
  const ctx = {
    country: hub?.country,
    country_en: hub?.country_en,
    lat: hub?.lat,
    lng: hub?.lng,
  };
  const candidates = [];
  const hubId = String(hub?.hubId || '').trim().toLowerCase();
  if (URL_SLUG_RE.test(hubId)) candidates.push(hubId);
  const fromEn = formatPlaceSlug(hub?.name_en || '');
  if (fromEn) candidates.push(fromEn);
  for (const raw of candidates) {
    const canon = String(resolveCanonicalPlace(raw, ctx)?.slug || raw).trim().toLowerCase();
    if (URL_SLUG_RE.test(canon)) return canon;
  }
  return '';
}

export function photoFromStatsRow(row) {
  const image = String(row?.image_url || '').trim();
  if (image) return image;
  const gallery = row?.gallery_urls;
  if (!Array.isArray(gallery)) return '';
  for (const item of gallery) {
    if (typeof item === 'string' && item.trim()) return item.trim();
    const urls = item?.urls || {};
    const candidate = String(urls.regular || urls.full || urls.small || item?.url || '').trim();
    if (candidate) return candidate;
  }
  return '';
}

export function indexPlaceStatsRows(rows) {
  const byId = new Map();
  for (const row of rows || []) {
    const key = String(row?.place_id || '').trim().toLowerCase();
    if (!key) continue;
    const prev = byId.get(key);
    if (!prev || (!photoFromStatsRow(prev) && photoFromStatsRow(row))) {
      byId.set(key, row);
    }
  }
  return byId;
}

export function lookupHubPlaceStats(statsById, hub, slug) {
  const keys = [slug, hub?.hubId]
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean);
  for (const key of keys) {
    const row = statsById.get(key);
    if (row && photoFromStatsRow(row)) return row;
  }
  for (const key of keys) {
    const row = statsById.get(key);
    if (row) return row;
  }
  return null;
}

function uniqueNames(values) {
  const out = [];
  const seen = new Set();
  for (const raw of values || []) {
    const name = String(raw || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

export function hubExactNames(hub, locale = 'ko') {
  if (locale === 'en') {
    return uniqueNames([hub?.name_en, ...(hub?.aliases || [])]);
  }
  return uniqueNames([hub?.name, ...(hub?.aliases || [])]);
}

export function lookupExactIntro(introByKey, hub, locale = 'ko') {
  const country = locale === 'en' ? hub?.country_en : hub?.country;
  const suffix = locale === 'en' ? '@en' : '';
  for (const name of hubExactNames(hub, locale)) {
    const keys = [];
    if (country) keys.push(`${country} ${name}${suffix}`);
    keys.push(`${name}${suffix}`);
    if (locale === 'en') {
      if (country) keys.push(`${country} ${name}`);
      keys.push(name);
    }
    for (const key of keys) {
      const summary = String(introByKey.get(key) || '').trim();
      if (summary) return summary;
    }
  }
  return '';
}

export function lookupExactCitiesDataDesc(hub, slug, locale = 'ko') {
  const name = String(hub?.name || '').trim();
  const nameEn = String(hub?.name_en || '').trim();
  const rows = (citiesData || []).filter((row) => {
    const slugMatch = String(row?.slug || '').trim().toLowerCase() === slug;
    const nameMatch = (name && row?.name === name) || (nameEn && row?.name_en === nameEn);
    return slugMatch || nameMatch;
  });
  const countryHits = rows.filter(
    (row) =>
      row?.country === hub?.country ||
      row?.country_en === hub?.country_en ||
      row?.country === hub?.country_en ||
      row?.country_en === hub?.country,
  );
  const pool = countryHits.length ? countryHits : rows;
  if (pool.length !== 1) return '';
  if (locale === 'en') {
    const en = String(pool[0]?.desc_en || '').trim();
    if (!en || /[\u3131-\u318e\uac00-\ud7a3]/.test(en)) return '';
    return en;
  }
  return String(pool[0]?.desc || '').trim();
}

export function resolveHubOverview(introByKey, hub, slug) {
  const ko =
    lookupExactIntro(introByKey, hub, 'ko') || lookupExactCitiesDataDesc(hub, slug, 'ko');
  const en =
    lookupExactIntro(introByKey, hub, 'en') || lookupExactCitiesDataDesc(hub, slug, 'en');
  return { ko, en, any: Boolean(ko || en) };
}

export function hubHasRequiredNames(hub) {
  return Boolean(
    String(hub?.name || '').trim() &&
      String(hub?.name_en || '').trim() &&
      String(hub?.country || '').trim(),
  );
}

export function isHubCrawlerMetaEligible({ hub, slug, statsRow, overview }) {
  if (!slug || !hubHasRequiredNames(hub)) return false;
  if (!photoFromStatsRow(statsRow)) return false;
  if (!String(overview?.ko || '').trim()) return false;
  return true;
}

function clipOverview(text) {
  const clean = stripHtmlAndMarkdown(text);
  if (clean.length <= OVERVIEW_STORE_MAX) return clean;
  return clean.slice(0, OVERVIEW_STORE_MAX).trim();
}

function attractionNames(hub) {
  const names = [];
  const seen = new Set();
  for (const attraction of hub?.attractions || []) {
    const name = String(attraction?.name || attraction?.name_en || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
    if (names.length >= ATTRACTION_STORE_MAX) break;
  }
  return names;
}

export function hubPlaceExposure(statsRow) {
  const views = Number(statsRow?.view_count);
  if (Number.isFinite(views) && views > 0) return views;
  const score = Number(statsRow?.total_score);
  return Number.isFinite(score) && score > 0 ? score : 0;
}

export function buildCompactHubCrawlerRow(hub, slug, statsRow, overview) {
  const row = {
    n: String(hub.name || '').trim(),
    ne: String(hub.name_en || '').trim(),
    c: String(hub.country || '').trim(),
    ce: String(hub.country_en || '').trim(),
    img: photoFromStatsRow(statsRow),
    ko: clipOverview(overview.ko),
    a: attractionNames(hub),
  };
  const en = clipOverview(overview.en);
  if (en) row.en = en;
  return row;
}

export function applyHubMetaBundleBudget(meta, exposureBySlug, options = {}) {
  const safeBytes = options.safeBytes ?? EDGE_BUNDLE_SAFE_BYTES;
  const baseBytes = options.baseBytes ?? 0;
  const kept = { ...meta };
  const dropped = [];
  const sizeOf = (rows) =>
    baseBytes + Buffer.byteLength(`export default ${JSON.stringify(rows)};\n`, 'utf8');
  while (Object.keys(kept).length > 0 && sizeOf(kept) > safeBytes) {
    const slug = Object.keys(kept).sort((a, b) => {
      const exposure = (exposureBySlug.get(a) || 0) - (exposureBySlug.get(b) || 0);
      return exposure !== 0 ? exposure : a.localeCompare(b);
    })[0];
    dropped.push(slug);
    delete kept[slug];
  }
  return { meta: kept, dropped, bytes: sizeOf(kept) };
}

export function loadTravelSpotSlugSet(root) {
  const spots = JSON.parse(readFileSync(join(root, 'src/pages/Home/data/travelSpots-list.json'), 'utf8'));
  return new Set(
    (Array.isArray(spots) ? spots : [])
      .map((spot) => String(spot?.slug || '').trim().toLowerCase())
      .filter(Boolean),
  );
}

export function loadCityAttractionHubs(root) {
  return JSON.parse(readFileSync(join(root, 'src/pages/Home/data/cityAttractionHubs.json'), 'utf8'));
}

export function buildHubCrawlerPlaceMeta({
  hubs,
  travelSpotSlugs,
  statsById,
  introByKey,
}) {
  const meta = {};
  const seen = new Set();
  for (const hub of Array.isArray(hubs) ? hubs : []) {
    const slug = hubCanonicalSitemapSlug(hub);
    if (!slug || seen.has(slug) || travelSpotSlugs.has(slug)) continue;
    seen.add(slug);
    const statsRow = lookupHubPlaceStats(statsById, hub, slug);
    const overview = resolveHubOverview(introByKey, hub, slug);
    if (!isHubCrawlerMetaEligible({ hub, slug, statsRow, overview })) continue;
    meta[slug] = buildCompactHubCrawlerRow(hub, slug, statsRow, overview);
  }
  return meta;
}

export const PLACE_STATS_CRAWLER_SELECT_LEGACY =
  'place_id,image_url,gallery_urls,view_count,total_score';
/** PostgREST alias — first gallery slot only (crawler `photoFromStatsRow` uses index 0 when valid). */
export const PLACE_STATS_CRAWLER_SELECT_LIGHT =
  'place_id,image_url,view_count,total_score,gallery_first:gallery_urls->0';

export function shouldFetchProdHubCrawlerSources(env = process.env) {
  const force = String(env.GATEO_HUB_CRAWLER_PROD_READ || env.FORCE_HUB_CRAWLER_PROD_READ || '')
    .trim()
    .toLowerCase();
  if (force === '1' || force === 'true' || force === 'yes') return true;
  if (env.VERCEL_ENV === 'production') return true;
  if (env.CI === 'true' || env.GITHUB_ACTIONS === 'true') return false;
  if (env.VERCEL_ENV === 'preview') return false;
  return true;
}

export function normalizePlaceStatsCrawlerRow(row) {
  if (!row || typeof row !== 'object') return row;
  if (!Object.prototype.hasOwnProperty.call(row, 'gallery_first')) return row;
  const { gallery_first, ...rest } = row;
  const gallery_urls = gallery_first == null ? [] : [gallery_first];
  return { ...rest, gallery_urls };
}

export function canReadProdSupabase(env = process.env) {
  const url = String(env.VITE_SUPABASE_URL || '').trim();
  const key = String(env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return { ok: false, reason: 'missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' };
  let host = '';
  try {
    host = new URL(url).host;
  } catch {
    return { ok: false, reason: 'invalid VITE_SUPABASE_URL' };
  }
  if (FAKE_SUPABASE_HOSTS.has(host) || key === 'test-anon-key' || key === 'e2e-anon-placeholder') {
    return { ok: false, reason: 'placeholder Supabase credentials' };
  }
  if (!shouldFetchProdHubCrawlerSources(env)) {
    return { ok: false, reason: 'hub crawler prod scan skipped for CI/preview build' };
  }
  return { ok: true, url: url.replace(/\/$/, ''), key };
}

async function fetchAllRows(baseUrl, key, table, select, pageSize, statsOut) {
  const rows = [];
  let start = 0;
  for (;;) {
    const response = await fetch(`${baseUrl}/rest/v1/${table}?select=${encodeURIComponent(select)}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Range: `${start}-${start + pageSize - 1}`,
      },
    });
    if (!response.ok) {
      throw new Error(`${table} anon read failed: HTTP ${response.status}`);
    }
    const raw = await response.text();
    if (statsOut) statsOut.responseBytes += Buffer.byteLength(raw, 'utf8');
    const chunk = JSON.parse(raw);
    if (!Array.isArray(chunk)) {
      throw new Error(`${table} anon read returned a non-list payload`);
    }
    rows.push(...chunk);
    if (chunk.length < pageSize) break;
    start += pageSize;
  }
  return rows;
}

export async function fetchProdHubCrawlerSources(env = process.env) {
  const access = canReadProdSupabase(env);
  if (!access.ok) return access;
  const fetchStats = { responseBytes: 0 };
  const statsRaw = await fetchAllRows(
    access.url,
    access.key,
    'place_stats',
    PLACE_STATS_CRAWLER_SELECT_LIGHT,
    60,
    fetchStats,
  );
  const stats = statsRaw.map(normalizePlaceStatsCrawlerRow);
  const intros = await fetchAllRows(
    access.url,
    access.key,
    'place_chat_intro',
    'destination_key,summary',
    400,
    fetchStats,
  );
  const introByKey = new Map();
  for (const row of intros) {
    const key = String(row?.destination_key || '');
    const summary = String(row?.summary || '').trim();
    if (key && summary) introByKey.set(key, summary);
  }
  return {
    ok: true,
    statsById: indexPlaceStatsRows(stats),
    introByKey,
    statsCount: stats.length,
    introCount: intros.length,
    fetchResponseBytes: fetchStats.responseBytes,
  };
}

/** Compare lightweight gallery-first rows against full `gallery_urls` for crawler photo parity. */
export async function auditHubCrawlerGalleryPhotoParity(env = process.env) {
  const url = String(env.VITE_SUPABASE_URL || '').trim();
  const key = String(env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) {
    return { ok: false, reason: 'missing Supabase credentials' };
  }
  const baseUrl = url.replace(/\/$/, '');
  const pageSize = 60;
  const diffs = [];
  let legacyBytes = 0;
  let lightBytes = 0;
  let rowCount = 0;
  let start = 0;
  for (;;) {
    const legacyRes = await fetch(
      `${baseUrl}/rest/v1/place_stats?select=${encodeURIComponent(PLACE_STATS_CRAWLER_SELECT_LEGACY)}`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Range: `${start}-${start + pageSize - 1}`,
        },
      },
    );
    const lightRes = await fetch(
      `${baseUrl}/rest/v1/place_stats?select=${encodeURIComponent(PLACE_STATS_CRAWLER_SELECT_LIGHT)}`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Range: `${start}-${start + pageSize - 1}`,
        },
      },
    );
    if (!legacyRes.ok || !lightRes.ok) {
      return { ok: false, reason: `HTTP legacy=${legacyRes.status} light=${lightRes.status}` };
    }
    const legacyText = await legacyRes.text();
    const lightText = await lightRes.text();
    legacyBytes += Buffer.byteLength(legacyText, 'utf8');
    lightBytes += Buffer.byteLength(lightText, 'utf8');
    const legacyChunk = JSON.parse(legacyText);
    const lightChunk = JSON.parse(lightText).map(normalizePlaceStatsCrawlerRow);
    if (!Array.isArray(legacyChunk) || !Array.isArray(lightChunk)) {
      return { ok: false, reason: 'non-list payload' };
    }
    for (let i = 0; i < legacyChunk.length; i += 1) {
      const legacyPhoto = photoFromStatsRow(legacyChunk[i]);
      const lightPhoto = photoFromStatsRow(lightChunk[i]);
      if (legacyPhoto !== lightPhoto) {
        diffs.push({
          place_id: legacyChunk[i]?.place_id || lightChunk[i]?.place_id,
          legacyPhoto,
          lightPhoto,
        });
      }
    }
    rowCount += legacyChunk.length;
    if (legacyChunk.length < pageSize) break;
    start += pageSize;
  }
  return {
    ok: true,
    rowCount,
    legacyBytes,
    lightBytes,
    diffCount: diffs.length,
    diffs: diffs.slice(0, 20),
  };
}
