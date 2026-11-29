/**
 * Runtime lookup for the offline activities.frame probe.
 * A query missing from the map keeps today's behavior (Mapbox pins not in the catalog).
 * `on` uses the place query. `off` / `none` use a parent region when that query is
 * on-topic, otherwise the empty state — the iframe is not mounted.
 */
import activitiesFrameMap from './gygActivitiesFrameMap.json' with { type: 'json' };

const PLACEHOLDER = new Set(['', 'explore', 'global', 'ocean', 'searching', '바다', '대륙']);

export function normActivitiesFrameKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // NFD splits Hangul into jamo. Recompose before the character filter or
    // a Korean alias key collapses to empty (후쿠오카 → "").
    .normalize('NFC')
    .replace(/[()（）]/g, ' ')
    .replace(/[^a-z0-9가-힣\s-]+/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeQuery(value) {
  const text = String(value || '').trim();
  if (!text || PLACEHOLDER.has(normActivitiesFrameKey(text))) return false;
  if (/[\uAC00-\uD7A3\u3040-\u30ff\u3400-\u9fff]/.test(text)) return false;
  return /[A-Za-z]/.test(text);
}

export function lookupActivitiesFrameQuery(query, frameMap = activitiesFrameMap) {
  const key = normActivitiesFrameKey(query);
  if (!key) return null;
  const queries = frameMap?.queries;
  if (!queries || typeof queries !== 'object') return null;
  return queries[key] || null;
}

/**
 * @param {object | null | undefined} location
 * @param {string | null | undefined} query
 * @param {object | null | undefined} [frameMap]
 * @returns {{ kind: 'primary', query: string } | { kind: 'fallback', query: string, labelKo: string, labelEn: string } | { kind: 'empty' } | null}
 */
export function resolveGygFrameGuard(location, query, frameMap = activitiesFrameMap) {
  const entry = lookupActivitiesFrameQuery(query, frameMap);
  if (!entry || entry.v === 'error') return null;
  const own = String(entry.q || query || '').trim();
  if (entry.v === 'on') return { kind: 'primary', query: own };

  const countryEn = String(location?.country_en || '').trim();
  const countryKo = String(location?.country || '').trim();
  const parentEn = String(location?.parentNameEn || '').trim();
  const parentKo = String(location?.parentCity || '').trim();
  const entryCountry = normActivitiesFrameKey(entry.countryEn);
  const locCountry = normActivitiesFrameKey(countryEn);
  const sameCountry = !locCountry || !entryCountry || locCountry === entryCountry;

  const candidates = [];
  if (sameCountry && isSafeQuery(entry.fb) && normActivitiesFrameKey(entry.fb) !== normActivitiesFrameKey(query)) {
    candidates.push({
      q: entry.fb,
      labelKo: entry.ko || entry.fb,
      labelEn: entry.en || entry.fb,
    });
  }
  if (isSafeQuery(parentEn) && normActivitiesFrameKey(parentEn) !== normActivitiesFrameKey(query)) {
    candidates.push({ q: parentEn, labelKo: parentKo || parentEn, labelEn: parentEn });
  }
  if (isSafeQuery(countryEn) && normActivitiesFrameKey(countryEn) !== normActivitiesFrameKey(query)) {
    const labelKo = /[\uAC00-\uD7A3]/.test(countryKo) ? countryKo : countryEn;
    candidates.push({ q: countryEn, labelKo, labelEn: countryEn });
  }

  const seen = new Set();
  for (const candidate of candidates) {
    const key = normActivitiesFrameKey(candidate.q);
    if (seen.has(key)) continue;
    seen.add(key);
    const parent = lookupActivitiesFrameQuery(candidate.q, frameMap);
    if (parent?.v !== 'on') continue;
    return {
      kind: 'fallback',
      query: String(parent.q || candidate.q).trim(),
      labelKo: candidate.labelKo,
      labelEn: candidate.labelEn,
    };
  }
  return { kind: 'empty' };
}
