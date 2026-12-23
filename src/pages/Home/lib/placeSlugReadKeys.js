import { getPlaceUrlParam } from './formatUrlName.js';
import { canonicalPlaceSlug } from './resolveCanonicalPlace.js';
import { formatPlaceSlug } from '../../../shared/place/formatPlaceSlug.js';

/** Canonical write key plus legacy slug/id variants for existing rows. */
export function buildPlaceSlugReadKeys(locationOrSlug) {
  const out = [];
  const push = (value) => {
    const s = String(value ?? '').trim();
    if (!s || out.includes(s)) return;
    out.push(s);
    const lower = s.toLowerCase();
    if (lower !== s && !out.includes(lower)) out.push(lower);
  };

  if (locationOrSlug == null) return out;
  if (typeof locationOrSlug === 'string') {
    push(locationOrSlug);
    push(canonicalPlaceSlug(locationOrSlug));
    push(formatPlaceSlug(locationOrSlug));
    return out;
  }

  const loc = locationOrSlug;
  const idStr = loc.id != null ? String(loc.id) : '';
  if (idStr.startsWith('search-') || idStr.startsWith('loc-')) {
    push(idStr);
  }
  push(getPlaceUrlParam(loc));
  push(canonicalPlaceSlug(loc));
  push(loc.canonical_slug);
  push(loc.slug);
  push(loc.place_id);
  push(formatPlaceSlug(loc.name_en));
  if (loc.name) push(loc.name);
  return out;
}

export function canonicalPlaceWriteSlug(locationOrSlug) {
  if (locationOrSlug == null) return '';
  if (typeof locationOrSlug === 'string') {
    return canonicalPlaceSlug(locationOrSlug) || formatPlaceSlug(locationOrSlug) || locationOrSlug.trim();
  }
  const idStr = locationOrSlug.id != null ? String(locationOrSlug.id) : '';
  if (idStr.startsWith('search-') || idStr.startsWith('loc-')) {
    const canon = getPlaceUrlParam(locationOrSlug);
    if (canon && !canon.startsWith('search-') && !canon.startsWith('loc-')) return canon;
    return idStr;
  }
  return (
    getPlaceUrlParam(locationOrSlug) ||
    canonicalPlaceSlug(locationOrSlug) ||
    String(locationOrSlug.slug || idStr || '').trim()
  );
}
