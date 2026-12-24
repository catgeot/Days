import { getEditorialSupabaseConfig } from './editorialSupabase.js';
import {
  buildFestivalEventJsonLd,
  buildFestivalSearchDescription,
  festivalSeoFieldsFromDetail,
  festivalSeoHreflang,
  festivalSeoLocationText,
  festivalSeoPageUrl,
  formatFestivalSeoDates,
  isFestivalSeoContentId,
} from '../shared/seo/festivalEventJsonLd.js';

const DETAIL_TIMEOUT_MS = 2500;

export function formatFestivalShareDates(startRaw, endRaw) {
  return formatFestivalSeoDates(startRaw, endRaw);
}

export function absoluteFestivalImageUrl(raw) {
  let url = String(raw ?? '').trim();
  if (!url || /^(javascript|data):/i.test(url)) return '';
  if (url.startsWith('//')) url = `https:${url}`;
  else if (/^http:\/\//i.test(url)) url = `https://${url.slice('http://'.length)}`;
  if (!/^https:\/\//i.test(url)) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function isFestivalContentId(value) {
  return isFestivalSeoContentId(value);
}

export function festivalSharePageUrl(contentId, locale = 'ko') {
  return festivalSeoPageUrl(contentId, locale);
}

export function festivalShareDescription(dates, location, name = '') {
  return buildFestivalSearchDescription({ name, dates, location });
}

/**
 * TourAPI festivalDetail (intro/common) → crawler meta.
 * Returns null when the payload cannot fill a festival preview.
 * @param {object | null | undefined} detail
 * @param {string} contentId
 * @param {'ko' | 'en'} [locale]
 */
export function buildFestivalCrawlerMeta(detail, contentId, locale = 'ko') {
  const id = String(contentId ?? '').trim();
  const fields = festivalSeoFieldsFromDetail(detail, id);
  if (!fields) return null;

  const dates = formatFestivalSeoDates(fields.startDate, fields.endDate);
  const location = festivalSeoLocationText(fields.placeName, fields.address);
  const description = buildFestivalSearchDescription({
    name: fields.name,
    dates,
    location,
  });
  if (!fields.name || !fields.image || !(dates || location)) return null;

  const loc = locale === 'en' ? 'en' : 'ko';
  const canonicalUrl = festivalSeoPageUrl(id, loc);
  return {
    locale: loc,
    title: fields.name,
    ogTitle: fields.name,
    description,
    keywords: `${fields.name}, 축제, GATEO`,
    canonicalUrl,
    hreflangAlternates: festivalSeoHreflang(id),
    ogImage: fields.image,
    festivalContentId: id,
    festivalPlaceName: fields.placeName,
    festivalAddress: fields.address,
    festivalStartDate: fields.startDate,
    festivalEndDate: fields.endDate,
    eventJsonLd: buildFestivalEventJsonLd({
      ...fields,
      description,
      url: canonicalUrl,
      locale: loc,
    }),
  };
}

async function fetchFestivalDetail(contentId, options = {}) {
  const cfg = options.config ?? getEditorialSupabaseConfig();
  if (!cfg) return null;
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? DETAIL_TIMEOUT_MS;
  const endpoint = `${cfg.url.replace(/\/+$/, '')}/functions/v1/tourapi-proxy`;
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        action: 'festivalDetail',
        locale: 'ko',
        contentId,
        contentTypeId: '15',
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res?.ok) return null;
    const data = await res.json();
    if (!data || data.ok === false) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Live festival preview. Null → caller keeps the /korea hub meta.
 * @param {string} contentId
 * @param {'ko' | 'en'} [locale]
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number, config?: { url: string, key: string } | null }} [options]
 */
export async function resolveFestivalCrawlerMeta(contentId, locale = 'ko', options = {}) {
  const id = String(contentId ?? '').trim();
  if (!isFestivalContentId(id)) return null;
  const detail = await fetchFestivalDetail(id, options);
  if (!detail) return null;
  return buildFestivalCrawlerMeta(detail, id, locale);
}
