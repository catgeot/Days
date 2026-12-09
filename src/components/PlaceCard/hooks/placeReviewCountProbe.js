import { supabase } from '../../../shared/api/supabase';

const inflightBySlug = new Map();

export async function fetchPlaceReviewCountHint(slug) {
  const key = String(slug || '').trim();
  if (!key) return { hint: null, error: null };

  const existing = inflightBySlug.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const probe = await supabase
        .from('place_reviews')
        .select('id')
        .eq('place_slug', key)
        .eq('is_public', true)
        .limit(1);
      if (probe.error) {
        return { hint: null, error: probe.error };
      }
      const count = Array.isArray(probe.data) ? probe.data.length : 0;
      return { hint: count, error: null };
    } finally {
      inflightBySlug.delete(key);
    }
  })();

  inflightBySlug.set(key, promise);
  return promise;
}

export function resetPlaceReviewCountProbeForTests() {
  inflightBySlug.clear();
}