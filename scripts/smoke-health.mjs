/**
 * gateo.kr API·사이트 헬스 스모크 — probe 2h · pages 6h
 * @see plans/site-health-monitoring-plan.md
 *
 * 역할: 빠른 liveness (HTML·JS 번들·Supabase REST·DB 캐시·place_videos). Edge upstream 호출 최소화.
 * 기능 플로우(MRT·MOONi·갤러리 UI 등)는 E2E Health + smoke-health-pages.spec.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from './lib/load-env-file.mjs';
import { smokeSupabaseFetch } from './lib/smoke-supabase-fetch.mjs';
import { maskPrivate } from './health/mask-private.mjs';
import { probePlaceChatIntroSummariesForLeaks } from './lib/probe-place-chat-intro-leak.mjs';
import { smokeSiteOrigin } from './health/smoke-site-origin.mjs';
import { GEMINI_MODELS } from '../src/utils/geminiModels.js';

/**
 * Model ids a Gemini liveness ping would use. The live P0-3 credit ping was
 * removed in #380 so this script stays liveness-only and does not call Gemini.
 * Ids stay on the SSOT (FAST unchanged, QUALITY/WRITE = 3.8-flash).
 */
export const SMOKE_GEMINI_PING_MODELS = [
  GEMINI_MODELS.FAST,
  GEMINI_MODELS.QUALITY,
  GEMINI_MODELS.WRITE,
];

if (!process.env.GITHUB_ACTIONS) {
  loadEnvFile();
}

const REQUEST_TIMEOUT_MS = 15_000;
/** Fail P0-4 when rolling12 cache row is older than this (hours). Override: SMOKE_FESTIVAL_CACHE_MAX_AGE_HOURS */
const FESTIVAL_CACHE_MAX_AGE_HOURS = Number(process.env.SMOKE_FESTIVAL_CACHE_MAX_AGE_HOURS) || 96;

let siteUrl = (process.env.SMOKE_SITE_URL || 'https://www.gateo.kr/').replace(/\/$/, '');
let siteOrigin = smokeSiteOrigin(siteUrl);
const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim().replace(/\s+/g, '');
const isCi = process.env.GITHUB_ACTIONS === 'true';

/** @type {{ ok: boolean, status: number, html: string } | null} */
let siteHomeSnapshot = null;

function isLocalHost(url) {
  try {
    const { hostname } = new URL(url);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

function allowInsecureLocalTls(url) {
  if (isLocalHost(url) && url.startsWith('https://')) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  }
}

async function resolveSiteUrl(preferred) {
  allowInsecureLocalTls(preferred);
  if (!isLocalHost(preferred) || !preferred.startsWith('http://')) {
    return preferred;
  }
  try {
    const response = await fetchWithTimeout(`${preferred}/`);
    if (response.ok) return preferred;
  } catch {
    /* fall through */
  }
  const httpsUrl = preferred.replace(/^http:\/\//i, 'https://');
  allowInsecureLocalTls(httpsUrl);
  try {
    const response = await fetchWithTimeout(`${httpsUrl}/`);
    if (response.ok) {
      console.log(
        `[smoke-health] local HTTP unreachable — using ${httpsUrl} (Vite basic-ssl). Set SMOKE_SITE_URL=${httpsUrl}`,
      );
      return httpsUrl;
    }
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    console.log(
      `[smoke-health] local site probe failed (${preferred} / ${httpsUrl}): ${detail}. Is npm run dev running?`,
    );
  }
  return preferred;
}

/** @type {Array<{ id: string, name: string, status: 'pass' | 'warn' | 'fail' | 'skip', detail: string, priority: 'P0' | 'P1' }>} */
const checks = [];

function record(id, name, status, detail, priority) {
  checks.push({ id, name, status, detail, priority });
}

function smokeLog(...parts) {
  console.log(maskPrivate(parts.join(' ')));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function supabaseFetch(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  return smokeSupabaseFetch(url, options, fetchWithTimeout, timeoutMs);
}

function supabaseHeaders() {
  return {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
  };
}

async function loadSiteHomeOnce() {
  if (siteHomeSnapshot) return siteHomeSnapshot;
  try {
    const response = await fetchWithTimeout(`${siteUrl}/`);
    const html = await response.text();
    siteHomeSnapshot = { ok: response.ok, status: response.status, html };
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    siteHomeSnapshot = { ok: false, status: 0, html: '', error: detail };
  }
  return siteHomeSnapshot;
}

async function probeSiteHtml() {
  const id = 'P0-1';
  const name = 'Site HTML';
  const home = await loadSiteHomeOnce();
  if (home.error) {
    record(id, name, 'fail', home.error, 'P0');
    return;
  }
  if (!home.ok) {
    record(id, name, 'fail', `HTTP ${home.status}`, 'P0');
    return;
  }
  const html = home.html;
  const hasShell = /<title[\s>]/i.test(html) && /id=["']root["']/i.test(html);
  if (!hasShell) {
    record(id, name, 'fail', 'Missing <title> or #root in HTML', 'P0');
    return;
  }
  if (!/GATEO/i.test(html)) {
    record(id, name, 'fail', 'Missing GATEO in document title/meta', 'P0');
    return;
  }
  record(id, name, 'pass', `HTTP ${home.status}`, 'P0');
}

async function probeJsBundle() {
  const id = 'P0-2';
  const name = 'Vite JS bundle';
  const home = await loadSiteHomeOnce();
  if (home.error) {
    record(id, name, 'fail', home.error, 'P0');
    return;
  }
  if (!home.ok) {
    record(id, name, 'fail', `home HTTP ${home.status}`, 'P0');
    return;
  }
  try {
    const match = home.html.match(/src="(\/assets\/index-[^"]+\.js)"/);
    if (!match) {
      record(id, name, 'fail', 'No /assets/index-*.js in index.html', 'P0');
      return;
    }
    const assetUrl = new URL(match[1], siteUrl).href;
    const asset = await fetchWithTimeout(assetUrl);
    const body = await asset.text();
    if (!asset.ok) {
      record(id, name, 'fail', `HTTP ${asset.status} for ${match[1]}`, 'P0');
      return;
    }
    if (body.length < 5000 || !/\b(import|export|function)\b/.test(body)) {
      record(id, name, 'fail', `Suspicious bundle payload (${body.length} bytes)`, 'P0');
      return;
    }
    record(id, name, 'pass', `${match[1]} (${body.length} bytes)`, 'P0');
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    record(id, name, 'fail', detail, 'P0');
  }
}

async function probeSupabaseRest() {
  const id = 'P0-3';
  const name = 'Supabase REST';
  if (!supabaseUrl || !anonKey) {
    record(
      id,
      name,
      'fail',
      isCi
        ? 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing — Repository secrets 확인'
        : 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing',
      'P0',
    );
    return;
  }
  if (!anonKey.startsWith('eyJ') || anonKey.length < 100) {
    record(id, name, 'fail', 'anon key format invalid (JWT eyJ… expected)', 'P0');
    return;
  }
  try {
    const response = await supabaseFetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/`, {
      headers: supabaseHeaders(),
    });
    if (response.ok || response.status === 401) {
      record(id, name, 'pass', `HTTP ${response.status}`, 'P0');
      return;
    }
    record(id, name, 'fail', `HTTP ${response.status}`, 'P0');
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    record(id, name, 'fail', detail, 'P0');
  }
}

async function probeTourapiFestivalCache() {
  const id = 'P0-4';
  const name = 'tourapi festival cache';

  if (!supabaseUrl || !anonKey) {
    record(id, name, 'fail', 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing', 'P0');
    return;
  }

  const base = supabaseUrl.replace(/\/$/, '');
  const cacheUrl =
    `${base}/rest/v1/tourapi_festival_cache` +
    '?select=cache_key,fetched_at,payload' +
    '&cache_key=like.list:ko:rolling12*' +
    '&order=fetched_at.desc' +
    '&limit=1';

  try {
    const response = await supabaseFetch(cacheUrl, {
      headers: { ...supabaseHeaders(), Accept: 'application/json' },
    });
    if (response.status === 401 || response.status === 403) {
      record(id, name, 'fail', `GET cache HTTP ${response.status} — anon SELECT policy`, 'P0');
      return;
    }
    if (!response.ok) {
      record(id, name, 'fail', `GET cache HTTP ${response.status}`, 'P0');
      return;
    }
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      record(id, name, 'fail', 'No rolling12 ko cache row (Edge festivalWindow may not have run)', 'P0');
      return;
    }
    const row = rows[0];
    const items = row?.payload?.items;
    const n = Array.isArray(items) ? items.length : 0;
    if (n < 1) {
      record(id, name, 'fail', `cache_key=${row?.cache_key ?? '?'} items=${n}`, 'P0');
      return;
    }
    const fetchedAt = row?.fetched_at ? Date.parse(row.fetched_at) : NaN;
    if (!Number.isFinite(fetchedAt)) {
      record(id, name, 'fail', 'fetched_at missing or invalid', 'P0');
      return;
    }
    const ageHours = (Date.now() - fetchedAt) / 3_600_000;
    if (ageHours > FESTIVAL_CACHE_MAX_AGE_HOURS) {
      record(
        id,
        name,
        'fail',
        `cache stale ${ageHours.toFixed(1)}h > ${FESTIVAL_CACHE_MAX_AGE_HOURS}h (${row.cache_key})`,
        'P0',
      );
      return;
    }
    record(
      id,
      name,
      'pass',
      `${row.cache_key} items=${n} age=${ageHours.toFixed(1)}h`,
      'P0',
    );
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    record(id, name, 'fail', detail, 'P0');
  }
}

async function probeFetchPlaceVideos() {
  const id = 'P0-5';
  const name = 'place_videos cache';

  if (!supabaseUrl || !anonKey) {
    record(id, name, 'fail', 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing', 'P0');
    return;
  }

  const base = supabaseUrl.replace(/\/$/, '');

  try {
    const cacheRes = await supabaseFetch(
      `${base}/rest/v1/place_videos?place_id=eq.paris&select=place_id,videos&limit=1`,
      {
        headers: { ...supabaseHeaders(), Accept: 'application/json' },
      },
    );
    if (cacheRes.status >= 400) {
      record(id, name, 'fail', `GET place_videos HTTP ${cacheRes.status}`, 'P0');
      return;
    }
    const rows = await cacheRes.json();
    if (!Array.isArray(rows)) {
      record(id, name, 'fail', 'GET place_videos body not array', 'P0');
      return;
    }
    if (rows.length === 0) {
      record(id, name, 'fail', 'No place_videos row for paris', 'P0');
      return;
    }
    const videos = rows[0]?.videos;
    const videoCount = Array.isArray(videos) ? videos.length : 0;
    if (videoCount < 1) {
      record(id, name, 'fail', 'paris place_videos cache empty', 'P0');
      return;
    }

    record(id, name, 'pass', `paris videos=${videoCount} (anon REST only, no Edge)`, 'P0');
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    record(id, name, 'fail', detail, 'P0');
  }
}

async function probePlaceChatIntroLeak() {
  const id = 'P0-6';
  const name = 'place_chat_intro leak scan';

  if (!supabaseUrl || !anonKey) {
    record(id, name, 'fail', 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing', 'P0');
    record('P0-7', 'place_chat_intro wrong city', 'fail', 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing', 'P0');
    return;
  }

  try {
    const { ok, scanned, leaks, wrongOverviews } = await probePlaceChatIntroSummariesForLeaks({
      supabaseUrl,
      anonKey,
      fetch: (url, options) => supabaseFetch(url, options),
    });
    probePlaceChatIntroWrongCity(wrongOverviews, scanned);
    if (!ok) {
      const sample = leaks
        .slice(0, 3)
        .map((row) => `${row.destination_key} (${row.reason})`)
        .join('; ');
      record(
        id,
        name,
        'fail',
        `${leaks.length} leaky summary row(s) of ${scanned} — ${sample}`,
        'P0',
      );
      return;
    }
    record(id, name, 'pass', `${scanned} rows scanned`, 'P0');
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    record(id, name, 'fail', detail, 'P0');
    record('P0-7', 'place_chat_intro wrong city', 'fail', detail, 'P0');
  }
}

function probePlaceChatIntroWrongCity(wrongOverviews, scanned) {
  const id = 'P0-7';
  const name = 'place_chat_intro wrong city';
  if (!wrongOverviews) {
    record(id, name, 'fail', 'overview scan missing', 'P0');
    return;
  }
  const failures = wrongOverviews.failures || [];
  const warnings = wrongOverviews.warnings || [];
  if (!wrongOverviews.ok) {
    const sample = failures
      .slice(0, 3)
      .map((row) => `${row.destination_key} (${(row.reasons || []).join(',')})`)
      .join('; ');
    record(
      id,
      name,
      'fail',
      `${failures.length} mismatched overview row(s) of ${scanned} — ${sample}`,
      'P0',
    );
    return;
  }
  const warnNote = warnings.length ? `, warnings=${warnings.length}` : '';
  record(id, name, 'pass', `${scanned} rows scanned${warnNote}`, 'P0');
}

async function probeSitemap() {
  const id = 'P1-1';
  const name = 'Sitemap';
  try {
    const response = await fetchWithTimeout(`${siteOrigin}/sitemap.xml`);
    const xml = await response.text();
    if (!response.ok) {
      record(id, name, 'fail', `HTTP ${response.status}`, 'P1');
      return;
    }
    const isIndex = /<sitemapindex[\s>]/i.test(xml);
    const isUrlset = /<urlset[\s>]/i.test(xml);
    if (!isIndex && !isUrlset) {
      record(id, name, 'fail', 'Missing <urlset> or <sitemapindex> in sitemap.xml', 'P1');
      return;
    }
    if (isIndex) {
      const coreRes = await fetchWithTimeout(`${siteOrigin}/sitemap-core.xml`);
      const coreXml = await coreRes.text();
      if (!coreRes.ok || !/<urlset[\s>]/i.test(coreXml)) {
        record(id, name, 'fail', `sitemap-core.xml HTTP ${coreRes.status}`, 'P1');
        return;
      }
      const blogRes = await fetchWithTimeout(`${siteOrigin}/sitemap-blog.xml`);
      const blogXml = await blogRes.text();
      if (!blogRes.ok || !/<urlset[\s>]/i.test(blogXml)) {
        record(id, name, 'fail', `sitemap-blog.xml HTTP ${blogRes.status}`, 'P1');
        return;
      }
      const festivalsRes = await fetchWithTimeout(`${siteOrigin}/sitemap-festivals.xml`);
      const festivalsXml = await festivalsRes.text();
      if (!festivalsRes.ok || !/<urlset[\s>]/i.test(festivalsXml)) {
        record(id, name, 'fail', `sitemap-festivals.xml HTTP ${festivalsRes.status}`, 'P1');
        return;
      }
    }
    record(id, name, 'pass', `HTTP ${response.status}`, 'P1');
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'timeout' : error.message;
    record(id, name, 'fail', detail, 'P1');
  }
}

function printSummary() {
  const p0Checks = checks.filter((c) => c.priority === 'P0');
  const p0Failed = p0Checks.some((c) => c.status === 'fail');
  const ok = !p0Failed;

  for (const check of checks) {
    const tag = check.status.toUpperCase().padEnd(4);
    smokeLog(`[smoke-health] ${check.id} ${tag} ${check.name} — ${check.detail}`);
  }

  const p0Warn = p0Checks.filter((c) => c.status === 'warn');
  if (p0Warn.length && ok) {
    smokeLog(
      `[smoke-health] note: ${p0Warn.map((c) => c.id).join(', ')} warn (upstream degraded, exit 0)`,
    );
  }

  const summary = {
    ok,
    checks: checks.map((c) => ({ ...c, detail: maskPrivate(c.detail) })),
  };
  console.log(JSON.stringify(summary));

  const resultFile = process.env.SMOKE_RESULT_FILE?.trim();
  if (resultFile) {
    fs.mkdirSync(path.dirname(resultFile), { recursive: true });
    fs.writeFileSync(resultFile, `${JSON.stringify(summary)}\n`, 'utf8');
  }

  return ok ? 0 : 1;
}

siteUrl = await resolveSiteUrl(siteUrl);
siteOrigin = smokeSiteOrigin(siteUrl);

await probeSiteHtml();
await probeJsBundle();
await probeSupabaseRest();
await probeTourapiFestivalCache();
await probeFetchPlaceVideos();
await probePlaceChatIntroLeak();
await probeSitemap();

process.exit(printSummary());
