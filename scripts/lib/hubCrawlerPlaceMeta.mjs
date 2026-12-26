import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { citiesData } from '../../src/pages/Home/data/citiesData.js';
import { formatPlaceSlug } from '../../src/shared/place/formatPlaceSlug.js';
import { resolveCanonicalPlace } from '../../src/shared/place/resolveCanonicalPlace.js';
import { stripHtmlAndMarkdown } from '../../src/edge/placeMetaDescription.js';

const URL_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OVERVIEW_STORE_MAX = 400;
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
  if (!overview?.any) return false;
  return true;
}

function clipOverview(text) {
  const clean = stripHtmlAndMarkdown(text);
  if (clean.length <= OVERVIEW_STORE_MAX) return clean;
  return clean.slice(0, OVERVIEW_STORE_MAX).trim();
}

function attractionNames(hub, locale) {
  const names = [];
  for (const attraction of hub?.attractions || []) {
    const name =
      locale === 'en'
        ? String(attraction?.name_en || attraction?.name || '').trim()
        : String(attraction?.name || attraction?.name_en || '').trim();
    if (name) names.push(name);
  }
  return names;
}

export function buildCompactHubCrawlerRow(hub, slug, statsRow, overview) {
  return {
    n: String(hub.name || '').trim(),
    ne: String(hub.name_en || '').trim(),
    c: String(hub.country || '').trim(),
    ce: String(hub.country_en || '').trim(),
    img: photoFromStatsRow(statsRow),
    ko: clipOverview(overview.ko),
    en: clipOverview(overview.en),
    a: attractionNames(hub, 'ko'),
    ae: attractionNames(hub, 'en'),
  };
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
  return { ok: true, url: url.replace(/\/$/, ''), key };
}

async function fetchAllRows(baseUrl, key, table, select, pageSize) {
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
    const chunk = await response.json();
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
  const stats = await fetchAllRows(
    access.url,
    access.key,
    'place_stats',
    'place_id,image_url,gallery_urls',
    60,
  );
  const intros = await fetchAllRows(
    access.url,
    access.key,
    'place_chat_intro',
    'destination_key,summary',
    400,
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
  };
}
