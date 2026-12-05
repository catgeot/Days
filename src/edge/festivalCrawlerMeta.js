import { getEditorialSupabaseConfig } from './editorialSupabase.js';

const SITE_ORIGIN = 'https://www.gateo.kr';
const DETAIL_TIMEOUT_MS = 2500;

function pick(...values) {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return '';
}

function plain(value) {
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function row(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function ymd(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  const day = digits.slice(0, 8);
  const month = Number(day.slice(4, 6));
  const date = Number(day.slice(6, 8));
  if (month < 1 || month > 12 || date < 1 || date > 31) return '';
  return day;
}

function koreanDate(day, withYear) {
  if (!day) return '';
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(4, 6));
  const date = Number(day.slice(6, 8));
  if (withYear) return `${year}년 ${month}월 ${date}일`;
  return `${month}월 ${date}일`;
}

export function formatFestivalShareDates(startRaw, endRaw) {
  const start = ymd(startRaw);
  const end = ymd(endRaw);
  const startText = koreanDate(start, true);
  const endText = koreanDate(end, true);
  if (!startText && !endText) return '';
  if (!endText || start === end) return startText || endText;
  if (!startText) return endText;
  if (start.slice(0, 4) === end.slice(0, 4)) return `${startText}–${koreanDate(end, false)}`;
  return `${startText}–${endText}`;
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
  return /^\d{1,32}$/.test(String(value ?? '').trim());
}

export function festivalSharePageUrl(contentId, locale = 'ko') {
  const id = String(contentId ?? '').trim();
  const params = new URLSearchParams();
  params.set('festival', id);
  if (locale === 'en') params.set('lang', 'en');
  return `${SITE_ORIGIN}/korea?${params.toString()}`;
}

export function festivalShareDescription(dates, location) {
  const when = plain(dates);
  const where = plain(location);
  if (when && where) return `${when}, ${where}`;
  return when || where;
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
  if (!isFestivalContentId(id) || !detail || detail.ok === false) return null;
  const intro = row(detail.intro);
  const common = row(detail.common);
  if (!intro && !common) return null;

  const name = plain(pick(common?.title, intro?.title, detail.title));
  const image = absoluteFestivalImageUrl(
    pick(
      common?.firstimage,
      common?.firstImage,
      common?.imageUrl,
      intro?.firstimage,
      intro?.firstImage,
      common?.firstimage2,
      intro?.firstimage2,
    ),
  );
  const dates = formatFestivalShareDates(
    pick(intro?.eventStartDate, intro?.eventstartdate, common?.eventStartDate, common?.eventstartdate),
    pick(intro?.eventEndDate, intro?.eventenddate, common?.eventEndDate, common?.eventenddate),
  );
  const location = plain(pick(common?.addr1, intro?.addr1, intro?.eventplace, intro?.eventPlace));
  const description = festivalShareDescription(dates, location);
  if (!name || !image || !description) return null;

  const loc = locale === 'en' ? 'en' : 'ko';
  const canonicalUrl = festivalSharePageUrl(id, loc);
  const koUrl = festivalSharePageUrl(id, 'ko');
  const enUrl = festivalSharePageUrl(id, 'en');
  return {
    locale: loc,
    title: name,
    ogTitle: name,
    description,
    keywords: `${name}, 축제, GATEO`,
    canonicalUrl,
    hreflangAlternates: [
      { hreflang: 'ko', href: koUrl },
      { hreflang: 'en', href: enUrl },
      { hreflang: 'x-default', href: koUrl },
    ],
    ogImage: image,
    festivalContentId: id,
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
