import { isEditorialSlugSafe } from './editorialSlug.js';
import { readStaticViteEnv } from '../shared/readStaticViteEnv.js';

const DEFAULT_TIMEOUT_MS = 1500;

const EDITORIAL_VITE_ENV_READERS = {
  VITE_SUPABASE_URL: () => import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: () => import.meta.env.VITE_SUPABASE_ANON_KEY,
};

/** @param {'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'} name */
function readEditorialViteEnv(name) {
  const read = EDITORIAL_VITE_ENV_READERS[name];
  const fromMeta = read ? readStaticViteEnv(read) : undefined;
  if (fromMeta != null && String(fromMeta).trim()) return String(fromMeta).trim();
  if (typeof process !== 'undefined' && process.env?.[name]) {
    const fromProcess = String(process.env[name]).trim();
    if (fromProcess) return fromProcess;
  }
  const fromHarness = globalThis.__VITE_ENV__?.[name];
  if (fromHarness != null && String(fromHarness).trim()) return String(fromHarness).trim();
  return '';
}

export function getEditorialSupabaseConfig() {
  const url = readEditorialViteEnv('VITE_SUPABASE_URL');
  const key = readEditorialViteEnv('VITE_SUPABASE_ANON_KEY');
  if (!url || !key) return null;
  return { url, key };
}

/**
 * Live published-row lookup.
 * `missing` is only a confirmed empty 200. Timeout, non-200, or no config is `unknown`
 * so a new post is not 404'd when the read fails.
 *
 * @param {string} slug
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<{ state: 'found' | 'missing' | 'unknown', row: object | null }>}
 */
export async function fetchPublishedEditorialLookup(slug, options = {}) {
  if (!isEditorialSlugSafe(slug)) return { state: 'missing', row: null };
  const cfg = getEditorialSupabaseConfig();
  if (!cfg) return { state: 'unknown', row: null };

  const select = 'slug,title,dek,content,images,disclosure_badge,published_at,place_slug,locale';
  const endpoint =
    `${cfg.url}/rest/v1/reports?select=${encodeURIComponent(select)}` +
    `&is_editorial=eq.true&status=eq.published&is_deleted=eq.false` +
    `&slug=eq.${encodeURIComponent(slug)}&limit=1`;

  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  try {
    const res = await fetchImpl(endpoint, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { state: 'unknown', row: null };
    const rows = await res.json();
    if (!Array.isArray(rows)) return { state: 'unknown', row: null };
    if (!rows[0]?.slug) return { state: 'missing', row: null };
    if (!rows[0]?.title) return { state: 'unknown', row: null };
    return { state: 'found', row: rows[0] };
  } catch {
    return { state: 'unknown', row: null };
  }
}

/**
 * @param {string} slug
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch }} [options]
 */
export async function fetchPublishedEditorialBySlug(slug, options = {}) {
  const lookup = await fetchPublishedEditorialLookup(slug, options);
  return lookup.state === 'found' ? lookup.row : null;
}

/**
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch }} [options]
 */
export async function fetchPublishedEditorialIndex(options = {}) {
  const cfg = getEditorialSupabaseConfig();
  if (!cfg) return [];

  const endpoint =
    `${cfg.url}/rest/v1/reports?select=${encodeURIComponent('slug,published_at')}` +
    '&is_editorial=eq.true&status=eq.published&is_deleted=eq.false' +
    '&order=published_at.desc';

  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  try {
    const res = await fetchImpl(endpoint, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.filter((row) => isEditorialSlugSafe(row?.slug));
  } catch {
    return [];
  }
}
