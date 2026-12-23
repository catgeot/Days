import { resolveCanonicalPlace } from '../../pages/Home/lib/resolveCanonicalPlace.js';
import { isPublishedPlaceSlug } from '../../edge/publishedPlaceSlugs.js';
import { gatePlaceWriteKey, splitPlaceWriteLocaleKey } from './placeWriteGate.js';

function isKnownCanonicalSlug(slug) {
  const key = String(slug ?? '').trim().toLowerCase();
  if (!key) return false;
  if (isPublishedPlaceSlug(key)) return true;
  const resolved = resolveCanonicalPlace(key);
  return Boolean(resolved?.slug) && resolved.slug === key;
}

/** Catalog + published slug write gate for client RPC and Edge functions. */
export function gateCanonicalPlaceWriteKey(raw, ctx = {}, opts = {}) {
  const { base, suffix } = splitPlaceWriteLocaleKey(raw);
  const catalog = resolveCanonicalPlace(opts.aliasCanonical || base, ctx);
  const preferred = String(opts.aliasCanonical || catalog?.slug || base || '').trim();
  const gated = gatePlaceWriteKey(preferred || base, ctx, {
    ...opts,
    isKnownCanonicalSlug,
  });
  if (!gated.ok) return gated;
  return {
    ...gated,
    key: suffix ? `${gated.slug}${suffix}` : gated.slug,
  };
}

export async function lookupPlaceAliasCanonical(supabase, raw) {
  const alias = String(raw ?? '').trim();
  if (!alias || !supabase?.from) return '';
  const candidates = [...new Set([alias, alias.toLowerCase()])];
  for (const key of candidates) {
    const { data, error } = await supabase
      .from('place_alias')
      .select('canonical_slug')
      .eq('alias', key)
      .maybeSingle();
    if (error) continue;
    const canonical = String(data?.canonical_slug ?? '').trim();
    if (canonical) return canonical;
  }
  return '';
}

export async function gateCanonicalPlaceWriteKeyWithAlias(supabase, raw, ctx = {}) {
  const { base, suffix } = splitPlaceWriteLocaleKey(raw);
  const aliasCanonical = await lookupPlaceAliasCanonical(supabase, base);
  const gated = gateCanonicalPlaceWriteKey(base, ctx, { aliasCanonical });
  if (!gated.ok) return gated;
  return {
    ...gated,
    key: suffix ? `${gated.slug}${suffix}` : gated.slug,
  };
}
