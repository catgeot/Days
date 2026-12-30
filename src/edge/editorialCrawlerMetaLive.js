const META_DESCRIPTION_MAX = 150;
const SITE_ORIGIN = 'https://www.gateo.kr';
import { PLACE_SEO_OG_IMAGE_OVERRIDES } from '../data/placeSeoOgImageOverrides.js';
import { DEFAULT_SITE_OG_IMAGE, resolveSocialShareImageUrl } from '../shared/seo/socialOgImage.js';
import { editorialBodyPlainText } from '../shared/seo/editorialArticleBody.js';
import { buildEditorialSearchKeywords } from '../shared/seo/editorialSearchMeta.js';
import crawlerPlaceMeta from './crawlerPlaceMeta.generated.js';

const DEFAULT_OG_IMAGE = DEFAULT_SITE_OG_IMAGE;
const UNSPLASH_HOST = 'images.unsplash.com';

/** Live editorial OG may use place SEO override only for these slugs (wrong-pool risk elsewhere). */
const LIVE_EDITORIAL_PLACE_OG_OVERRIDE_SLUGS = new Set(['new-york']);

function buildEditorialPageUrl(slug, locale) {
  const path = `/blog/e/${slug}`;
  if (locale === 'en') return `${SITE_ORIGIN}${path}?lang=en`;
  return `${SITE_ORIGIN}${path}`;
}

function buildEditorialHreflang(slug) {
  const path = `/blog/e/${slug}`;
  return [
    { hreflang: 'ko', href: `${SITE_ORIGIN}${path}` },
    { hreflang: 'en', href: `${SITE_ORIGIN}${path}?lang=en` },
    { hreflang: 'x-default', href: `${SITE_ORIGIN}${path}` },
  ];
}

function placeLabelFromSlug(placeSlug) {
  return String(placeSlug || '')
    .replace(/-/g, ' ')
    .trim();
}

function livePlaceName(placeSlug, locale) {
  const slug = String(placeSlug || '').trim();
  if (!slug) return '';
  const localized = crawlerPlaceMeta?.[slug]?.gallery?.[locale === 'en' ? 'en' : 'ko']?.placeName;
  const name = String(localized || '').trim();
  if (name) return name;
  // ko titles must not fall back to the raw slug (`hwacheon 기행문 · …`).
  if (locale === 'en') return placeLabelFromSlug(slug);
  return '';
}

function liveCountryName(placeSlug, locale) {
  const slug = String(placeSlug || '').trim();
  if (!slug) return '';
  return String(crawlerPlaceMeta?.[slug]?.gallery?.[locale === 'en' ? 'en' : 'ko']?.countryName || '').trim();
}

function normalizePlain(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function stripMarkdownSnippet(content, maxLen = 160) {
  const plain = normalizePlain(
    String(content || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`[^`]+`/g, ' ')
      .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*]\([^)]*\)/g, ' ')
      .replace(/[#>*_~\-]/g, ' '),
  );
  if (!plain) return '';
  if (maxLen > 0 && plain.length > maxLen) {
    return `${plain.slice(0, maxLen).trim()}…`;
  }
  return plain;
}

function resolveLiveEditorialDescription(row, maxLen = META_DESCRIPTION_MAX) {
  const titleNorm = normalizePlain(row?.title);
  const explicit = normalizePlain(row?.dek ?? row?.excerpt ?? '');
  if (explicit && explicit !== titleNorm) {
    return explicit.length > maxLen ? `${explicit.slice(0, maxLen).trim()}…` : explicit;
  }
  return stripMarkdownSnippet(row?.content, maxLen);
}

function imageObjectSrc(img) {
  if (!img || typeof img !== 'object') return '';
  return (
    img.src ||
    img.url ||
    img.urls?.regular ||
    img.urls?.full ||
    img.image_url ||
    ''
  );
}

function withUnsplashWidth(src, width) {
  if (!src || !src.includes(UNSPLASH_HOST)) return src;
  try {
    const parsed = new URL(src);
    parsed.searchParams.set('auto', 'format');
    parsed.searchParams.set('fit', 'crop');
    parsed.searchParams.set('w', String(width));
    parsed.searchParams.set('q', '80');
    return parsed.toString();
  } catch {
    return src;
  }
}

function resolveLiveEditorialOgImage(row) {
  const images = row?.images;
  if (Array.isArray(images) && images.length > 0) {
    for (const img of images) {
      const src = imageObjectSrc(img);
      if (!src) continue;
      const sized = withUnsplashWidth(src, 1200);
      const shareUrl = resolveSocialShareImageUrl(sized, '');
      if (shareUrl) return shareUrl;
    }
  }
  const placeSlug = String(row?.place_slug || '').trim();
  if (
    placeSlug &&
    LIVE_EDITORIAL_PLACE_OG_OVERRIDE_SLUGS.has(placeSlug) &&
    PLACE_SEO_OG_IMAGE_OVERRIDES[placeSlug]
  ) {
    return PLACE_SEO_OG_IMAGE_OVERRIDES[placeSlug];
  }
  return DEFAULT_OG_IMAGE;
}

/**
 * Edge-only editorial meta from a Supabase row (no app data imports).
 *
 * @param {object} row
 * @returns {Record<'ko'|'en', object>}
 */
export function buildEditorialCrawlerMetaLiveBundle(row) {
  const slug = String(row.slug || '').trim();
  const placeSlug = row.place_slug || null;
  const placeNameKo = livePlaceName(placeSlug, 'ko');
  const placeNameEn = livePlaceName(placeSlug, 'en');
  const countryKo = liveCountryName(placeSlug, 'ko');
  const countryEn = liveCountryName(placeSlug, 'en');
  const headline = String(row.title || '').trim();
  const description = resolveLiveEditorialDescription(row);
  const ogImage = resolveLiveEditorialOgImage(row);
  const articleBody = editorialBodyPlainText(row.content);
  const datePublished = row.published_at || row.date || null;
  const dateModified = row.updated_at || datePublished;
  const inLanguage = String(row.locale || 'ko').toLowerCase().startsWith('en') ? 'en' : 'ko';

  const kwKo = buildEditorialSearchKeywords({
    placeName: placeNameKo,
    countryName: countryKo,
    headline,
    locale: 'ko',
  });
  const kwEn = buildEditorialSearchKeywords({
    placeName: placeNameEn,
    countryName: countryEn,
    headline,
    locale: 'en',
  });

  const base = {
    title: headline,
    description,
    ogImage,
    editorialSlug: slug,
    articleTitle: headline,
    placeName: placeNameKo,
    countryName: countryKo,
    placeSlug,
    datePublished,
    dateModified,
    inLanguage,
    articleBody,
  };

  return {
    ko: {
      ...base,
      keywords: kwKo,
      canonicalUrl: buildEditorialPageUrl(slug, 'ko'),
      hreflangAlternates: buildEditorialHreflang(slug),
    },
    en: {
      ...base,
      keywords: kwEn,
      placeName: placeNameEn,
      countryName: countryEn,
      canonicalUrl: buildEditorialPageUrl(slug, 'en'),
      hreflangAlternates: buildEditorialHreflang(slug),
    },
  };
}
