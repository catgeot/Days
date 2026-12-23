const DEFAULT_TIMEOUT_MS = 1200;

export function getPlaceSlugSupabaseConfig() {
  const url = String(process.env.VITE_SUPABASE_URL || '').trim();
  const key = String(process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

async function restGet(endpoint, options = {}) {
  const cfg = getPlaceSlugSupabaseConfig();
  if (!cfg) return { state: 'unknown', rows: null };
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  try {
    const res = await fetchImpl(endpoint, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { state: 'unknown', rows: null };
    const rows = await res.json();
    if (!Array.isArray(rows)) return { state: 'unknown', rows: null };
    return { state: rows.length ? 'found' : 'missing', rows };
  } catch {
    return { state: 'unknown', rows: null };
  }
}

/**
 * place_alias then place_stats. `unknown` must not 404.
 * @returns {Promise<{ state: 'alias' | 'stats' | 'missing' | 'unknown', canonical?: string }>}
 */
export async function lookupLivePlaceSlug(slug, options = {}) {
  const raw = String(slug ?? '').trim();
  if (!raw) return { state: 'missing' };
  const cfg = getPlaceSlugSupabaseConfig();
  if (!cfg) return { state: 'unknown' };

  const aliasEq = encodeURIComponent(raw);
  const aliasUrl =
    `${cfg.url}/rest/v1/place_alias?select=alias,canonical_slug` +
    `&alias=eq.${aliasEq}&limit=1`;
  const aliasHit = await restGet(aliasUrl, options);
  if (aliasHit.state === 'unknown') return { state: 'unknown' };
  const canonical = String(aliasHit.rows?.[0]?.canonical_slug || '').trim().toLowerCase();
  if (aliasHit.state === 'found' && canonical) {
    return { state: 'alias', canonical };
  }

  const statsUrl =
    `${cfg.url}/rest/v1/place_stats?select=place_id` +
    `&place_id=eq.${encodeURIComponent(raw)}&limit=1`;
  const statsHit = await restGet(statsUrl, options);
  if (statsHit.state === 'unknown') return { state: 'unknown' };
  if (statsHit.state === 'found' && statsHit.rows?.[0]?.place_id) {
    return { state: 'stats' };
  }
  return { state: 'missing' };
}
