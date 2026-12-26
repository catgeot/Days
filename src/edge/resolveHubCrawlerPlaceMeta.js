import crawlerHubPlaceMeta from './crawlerHubPlaceMeta.generated.js';
import {
  placeBaseFallbackDescription,
  trimMetaDescription,
} from './placeMetaDescription.js';
import { getPlaceSearchTabTitle } from '../data/placeSearchIntent.js';

const SITE_ORIGIN = 'https://www.gateo.kr';

function localeOf(locale) {
  return locale === 'en' ? 'en' : 'ko';
}

function placeNameOf(row, locale) {
  return locale === 'en' ? String(row.ne || row.n || '').trim() : String(row.n || row.ne || '').trim();
}

function countryNameOf(row, locale) {
  return locale === 'en' ? String(row.ce || row.c || '').trim() : String(row.c || row.ce || '').trim();
}

function overviewOf(row, locale) {
  if (locale === 'en') return String(row.en || '').trim();
  return String(row.ko || row.en || '').trim();
}

function attractionsOf(row, locale) {
  const list = locale === 'en' ? row.ae || row.a : row.a || row.ae;
  return Array.isArray(list) ? list.map((name) => String(name || '').trim()).filter(Boolean) : [];
}

function buildPlaceUrl(slug, tab, locale) {
  const path = tab ? `/place/${slug}/${tab}` : `/place/${slug}`;
  if (locale === 'en') return `${SITE_ORIGIN}${path}?lang=en`;
  return `${SITE_ORIGIN}${path}`;
}

function buildHreflang(slug, tab) {
  const ko = buildPlaceUrl(slug, tab, 'ko');
  const en = buildPlaceUrl(slug, tab, 'en');
  return [
    { hreflang: 'ko', href: ko },
    { hreflang: 'en', href: en },
    { hreflang: 'x-default', href: ko },
  ];
}

function placeBaseTitle(placeName, locale) {
  const name = String(placeName || '').trim();
  if (locale === 'en') return `${name} travel — sights, planner, and AI docent`;
  return `${name} 여행 — 명소·플래너·AI 도슨트`;
}

function descriptionOf(row, locale) {
  const placeName = placeNameOf(row, locale);
  const overview = overviewOf(row, locale);
  if (overview) return trimMetaDescription(overview) || placeBaseFallbackDescription(placeName, locale);
  return placeBaseFallbackDescription(placeName, locale);
}

export function getHubCrawlerPlaceMetaRow(slug) {
  const key = String(slug || '').trim();
  return crawlerHubPlaceMeta?.[key] || null;
}

export function listHubCrawlerPlaceMetaSlugs() {
  return Object.keys(crawlerHubPlaceMeta || {});
}

export function resolveHubCrawlerPlaceMeta(slug, locale = 'ko', tab = 'base') {
  const row = getHubCrawlerPlaceMetaRow(slug);
  if (!row) return null;
  const loc = localeOf(locale);
  const placeName = placeNameOf(row, loc);
  if (!placeName) return null;
  const countryName = countryNameOf(row, loc);
  const overview = overviewOf(row, loc);
  const attractions = attractionsOf(row, loc);
  const resolvedTab = tab && tab !== 'base' ? tab : '';
  const title = resolvedTab
    ? getPlaceSearchTabTitle(
        { name: row.n, name_en: row.ne },
        loc,
        resolvedTab,
      )
    : placeBaseTitle(placeName, loc);

  return {
    locale: loc,
    title,
    description: descriptionOf(row, loc),
    keywords: '',
    canonicalUrl: buildPlaceUrl(slug, resolvedTab, loc),
    hreflangAlternates: buildHreflang(slug, resolvedTab),
    ogImage: String(row.img || '').trim(),
    placeName,
    countryName,
    slug,
    tab: resolvedTab || 'base',
    galleryImages: row.img
      ? [
          {
            urls: { regular: row.img },
            alt_description: loc === 'en' ? `${placeName} travel photo` : `${placeName} 여행 사진`,
          },
        ]
      : undefined,
    hubCompact: true,
    overviewBody: overview,
    attractionNames: attractions,
  };
}
