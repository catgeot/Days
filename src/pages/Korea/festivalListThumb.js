import { resolveListImageUrl } from '../../utils/listImageUrl.js';
import { normalizeFestivalItemImages } from './socialPromoFestivalsLogic.js';

/** When list thumb _image1_1 is missing or stalls, try the detail-sized variant next. */
function visitKoreaListThumbAlternateUrl(resolved) {
  const raw = String(resolved || '').trim();
  if (!raw || !/_image1_1\./i.test(raw)) return '';
  try {
    const parsed = new URL(raw);
    parsed.pathname = parsed.pathname.replace(/_image1_1\./gi, '_image2_1.');
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * List/promo thumbnail src — normalizes TourAPI fields and http(s) for <img>.
 * @param {Record<string, unknown> | null | undefined} item
 */
export function festivalItemThumbSrc(item) {
  const urls = festivalItemThumbCandidateUrls(item);
  return urls[0] || '';
}

/**
 * Resolved list-thumb URLs (https, deduped) — same order as legacy list tries.
 * @param {Record<string, unknown> | null | undefined} item
 * @returns {string[]}
 */
export function festivalItemThumbCandidateUrls(item) {
  if (!item) return [];
  const normalized = normalizeFestivalItemImages(item);
  const rawFields = [
    normalized.firstimage,
    normalized.imageUrl,
    normalized.firstimage2,
  ];
  const seen = new Set();
  const out = [];
  for (const raw of rawFields) {
    const resolved = resolveListImageUrl(String(raw || '').trim(), { role: 'list' });
    if (!resolved || seen.has(resolved)) continue;
    seen.add(resolved);
    out.push(resolved);
    const alt = visitKoreaListThumbAlternateUrl(resolved);
    if (alt && !seen.has(alt)) {
      seen.add(alt);
      out.push(alt);
    }
  }
  return out;
}
