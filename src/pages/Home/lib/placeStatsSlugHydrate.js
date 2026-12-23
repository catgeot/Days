/**
 * place_stats 행 — 한글 place_id URL (/place/흥정계곡) 복원.
 */
import { supabase } from '../../../shared/api/supabase.js';
import { visitedRowToSearchSpot } from './visitedPlaceSearch.js';

const HANGUL_PLACE_SLUG_RE = /[\uAC00-\uD7A3]/;
const LATIN_PLACE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isHangulPlaceStatsSlug(slug) {
  const raw = String(slug ?? '').trim();
  return Boolean(raw) && HANGUL_PLACE_SLUG_RE.test(raw);
}

export function isLatinPlaceStatsSlug(slug) {
  const raw = String(slug ?? '').trim().toLowerCase();
  return Boolean(raw) && LATIN_PLACE_SLUG_RE.test(raw);
}

function postgrestQuoted(value) {
  return `"${String(value).replace(/"/g, '')}"`;
}

/** Exact ilike: `%` `_` `\` are wildcards unless escaped. */
export function escapePostgrestIlikeExact(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
}

export function placeStatsNameEnEquals(rowNameEn, query) {
  return String(rowNameEn ?? '').trim().toLowerCase() === String(query ?? '').trim().toLowerCase();
}

/**
 * @param {string} slug — URL segment (decoded)
 * @returns {Promise<object | null>}
 */
export async function fetchUiPlacePinFromPlaceStatsSlug(slug) {
  const raw = String(slug ?? '').trim();
  if (!raw || !isHangulPlaceStatsSlug(raw)) return null;

  const quoted = postgrestQuoted(raw);
  try {
    const { data: byId, error: idError } = await supabase
      .from('place_stats')
      .select('place_id, name_ko, name_en, lat, lng, image_url')
      .eq('place_id', raw)
      .maybeSingle();
    if (!idError && byId) {
      const spot = visitedRowToSearchSpot(byId);
      if (spot) {
        return {
          ...spot,
          slug: raw,
          canonical_slug: raw,
          place_id: raw,
        };
      }
    }

    const { data: byName, error: nameError } = await supabase
      .from('place_stats')
      .select('place_id, name_ko, name_en, lat, lng, image_url')
      .eq('name_ko', raw)
      .maybeSingle();
    if (!nameError && byName) {
      const placeId = String(byName.place_id || raw).trim();
      const spot = visitedRowToSearchSpot(byName);
      if (spot) {
        return {
          ...spot,
          slug: placeId,
          canonical_slug: placeId,
          place_id: placeId,
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * @returns {Promise<{ status: 'ok', pin: object } | { status: 'empty' } | { status: 'error', error: unknown }>}
 */
export async function fetchUiPlacePinFromPlaceStatsSlugForPlaceRoute(slug) {
  const raw = String(slug ?? '').trim();
  if (!raw || (!isHangulPlaceStatsSlug(raw) && !isLatinPlaceStatsSlug(raw))) return { status: 'empty' };

  const quoted = postgrestQuoted(raw);
  try {
    const { data: byId, error: idError } = await supabase
      .from('place_stats')
      .select('place_id, name_ko, name_en, lat, lng, image_url')
      .eq('place_id', raw)
      .maybeSingle();
    if (idError) return { status: 'error', error: idError };
    if (byId) {
      const spot = visitedRowToSearchSpot(byId);
      if (spot) {
        return {
          status: 'ok',
          pin: {
            ...spot,
            slug: raw,
            canonical_slug: raw,
            place_id: raw,
          },
        };
      }
    }

    const { data: byName, error: nameError } = await supabase
      .from('place_stats')
      .select('place_id, name_ko, name_en, lat, lng, image_url')
      .eq('name_ko', raw)
      .maybeSingle();
    if (nameError) return { status: 'error', error: nameError };
    if (byName) {
      const placeId = String(byName.place_id || raw).trim();
      const spot = visitedRowToSearchSpot(byName);
      if (spot) {
        return {
          status: 'ok',
          pin: {
            ...spot,
            slug: placeId,
            canonical_slug: placeId,
            place_id: placeId,
          },
        };
      }
    }

    if (isLatinPlaceStatsSlug(raw)) {
      const { data: byEnRows, error: enError } = await supabase
        .from('place_stats')
        .select('place_id, name_ko, name_en, lat, lng, image_url')
        .ilike('name_en', escapePostgrestIlikeExact(raw))
        .limit(5);
      if (enError) return { status: 'error', error: enError };
      const byEn = Array.isArray(byEnRows)
        ? byEnRows.find((row) => placeStatsNameEnEquals(row?.name_en, raw))
        : null;
      if (byEn) {
        const placeId = String(byEn.place_id || raw).trim();
        const spot = visitedRowToSearchSpot(byEn);
        if (spot) {
          return {
            status: 'ok',
            pin: {
              ...spot,
              slug: placeId,
              canonical_slug: placeId,
              place_id: placeId,
            },
          };
        }
      }
    }
    return { status: 'empty' };
  } catch (err) {
    return { status: 'error', error: err };
  }
}
