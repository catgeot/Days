import { getEditorialSupabaseConfig } from './editorialSupabase.js';
import { festivalSeoPageUrl, isFestivalSeoContentId } from '../shared/seo/festivalEventJsonLd.js';

const LIST_TIMEOUT_MS = 4000;
const DETAIL_PAGE_SIZE = 1000;

export function escapeSitemapXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatLastmod(raw) {
  if (!raw) return '';
  const text = String(raw).trim();
  const compact = /^(\d{4})(\d{2})(\d{2})/.exec(text);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  const day = text.split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  return '';
}

function lastmodFromFestivalItem(item, fallback) {
  return (
    formatLastmod(item?.modifiedtime || item?.modifiedTime || item?.modified_time) ||
    formatLastmod(fallback)
  );
}

function contentIdFromItem(item) {
  const id = String(item?.contentId || item?.contentid || '').trim();
  return isFestivalSeoContentId(id) ? id : '';
}

function contentIdFromDetailKey(cacheKey) {
  const match = /^detail:ko:(\d{1,32})$/.exec(String(cacheKey || '').trim());
  return match ? match[1] : '';
}

/**
 * @param {Array<{ contentId?: string, lastmod?: string } | string>} rows
 * @param {{ fallbackLastmod?: string }} [options]
 */
export function buildSitemapFestivalsXml(rows, options = {}) {
  const fallback = formatLastmod(options.fallbackLastmod);
  const seen = new Set();
  const urls = [];

  for (const row of rows || []) {
    const contentId =
      typeof row === 'string' || typeof row === 'number'
        ? String(row).trim()
        : String(row?.contentId || row?.contentid || '').trim();
    if (!isFestivalSeoContentId(contentId) || seen.has(contentId)) continue;
    seen.add(contentId);
    const lastmod = formatLastmod(
      typeof row === 'object' ? row?.lastmod || row?.modifiedtime || row?.fetched_at : '',
    ) || fallback;
    const loc = escapeSitemapXml(festivalSeoPageUrl(contentId, 'ko'));
    const lastmodLine = lastmod ? `\n    <lastmod>${escapeSitemapXml(lastmod)}</lastmod>` : '';
    urls.push(`  <url>
    <loc>${loc}</loc>${lastmodLine}
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;
}

export function festivalSitemapRowsFromListPayload(payload, lastmod) {
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const rows = [];
  const seen = new Set();
  for (const item of items) {
    const contentId = contentIdFromItem(item);
    if (!contentId || seen.has(contentId)) continue;
    seen.add(contentId);
    rows.push({ contentId, lastmod: lastmodFromFestivalItem(item, lastmod) });
  }
  return rows;
}

export function festivalSitemapRowsFromDetailKeys(cacheRows) {
  const rows = [];
  const seen = new Set();
  for (const row of cacheRows || []) {
    const contentId = contentIdFromDetailKey(row?.cache_key);
    if (!contentId || seen.has(contentId)) continue;
    seen.add(contentId);
    rows.push({ contentId, lastmod: row?.fetched_at });
  }
  return rows;
}

async function supabaseGet(endpoint, options = {}) {
  const cfg = options.config ?? getEditorialSupabaseConfig();
  if (!cfg) return null;
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? LIST_TIMEOUT_MS;
  const res = await fetchImpl(endpoint, {
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res?.ok) return null;
  return res.json();
}

async function fetchLatestFestivalListRows(options = {}) {
  const cfg = options.config ?? getEditorialSupabaseConfig();
  if (!cfg) return [];
  const endpoint =
    `${cfg.url.replace(/\/+$/, '')}/rest/v1/tourapi_festival_cache` +
    '?select=payload,fetched_at' +
    '&cache_key=like.list:ko:rolling12*' +
    '&order=fetched_at.desc' +
    '&limit=1';
  try {
    const rows = await supabaseGet(endpoint, { ...options, config: cfg });
    if (!Array.isArray(rows) || !rows[0]) return [];
    return festivalSitemapRowsFromListPayload(rows[0].payload, rows[0].fetched_at);
  } catch {
    return [];
  }
}

async function fetchFestivalDetailKeyRows(options = {}) {
  const cfg = options.config ?? getEditorialSupabaseConfig();
  if (!cfg) return [];
  const collected = [];
  try {
    for (let offset = 0; offset < 5000; offset += DETAIL_PAGE_SIZE) {
      const endpoint =
        `${cfg.url.replace(/\/+$/, '')}/rest/v1/tourapi_festival_cache` +
        '?select=cache_key,fetched_at' +
        '&cache_key=like.detail:ko:*' +
        `&order=cache_key.asc&limit=${DETAIL_PAGE_SIZE}&offset=${offset}`;
      const rows = await supabaseGet(endpoint, { ...options, config: cfg });
      if (!Array.isArray(rows) || rows.length === 0) break;
      collected.push(...rows);
      if (rows.length < DETAIL_PAGE_SIZE) break;
    }
  } catch {
    return festivalSitemapRowsFromDetailKeys(collected);
  }
  return festivalSitemapRowsFromDetailKeys(collected);
}

/**
 * Live festival detail URLs from the public cache. Empty on timeout or missing config.
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number, config?: { url: string, key: string } | null }} [options]
 */
export async function fetchFestivalSitemapRows(options = {}) {
  const listRows = await fetchLatestFestivalListRows(options);
  if (listRows.length > 0) return listRows;
  return fetchFestivalDetailKeyRows(options);
}
