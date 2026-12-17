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
 * Larger VisitKorea CMS file of the same photo (`_image2_1` 940px → `_image1_1` 1620px).
 * Other hosts and other filenames stay empty so the caller keeps the current URL.
 * @param {string | null | undefined} resolved
 * @returns {string}
 */
export function visitKoreaSamePhotoLargerUrl(resolved) {
  const raw = String(resolved || '').trim();
  if (!raw || !/_image2_1\./i.test(raw)) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return '';
  }
  const host = parsed.hostname;
  const visitKorea =
    host === 'tong.visitkorea.or.kr'
    || host === 'cdn.visitkorea.or.kr'
    || host.endsWith('.visitkorea.or.kr');
  if (!visitKorea) return '';
  parsed.pathname = parsed.pathname.replace(/_image2_1\./gi, '_image1_1.');
  const next = parsed.toString();
  return next === raw ? '' : next;
}

/**
 * @param {string[]} urls
 * @returns {string[]}
 */
export function festivalThumbCandidatesPreferLarger(urls) {
  const list = Array.isArray(urls) ? urls.filter(Boolean) : [];
  const larger = visitKoreaSamePhotoLargerUrl(list[0]);
  if (!larger || list.includes(larger)) return list;
  return [larger, ...list];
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
