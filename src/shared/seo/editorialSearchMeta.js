import { ensurePlaceNameInDescription, textIncludesPlaceName } from './ensureSearchPlaceName.js';

export const EDITORIAL_META_DESCRIPTION_MAX = 150;

export function editorialSearchKeyword(locale) {
  return locale === 'en' ? 'travelogue' : '기행문';
}

export function buildEditorialSearchTitle({ headline, placeName, locale = 'ko' } = {}) {
  const title = String(headline || '').trim();
  const place = String(placeName || '').trim();
  const keyword = editorialSearchKeyword(locale);
  if (!title) return place ? `${place} ${keyword}` : '';
  const hasPlace = textIncludesPlaceName(title, place);
  const hasKeyword = title.toLowerCase().includes(keyword.toLowerCase());
  if (hasPlace && hasKeyword) return title;
  if (!place) return hasKeyword ? title : `${title} · ${keyword}`;
  if (hasPlace) return `${title} · ${keyword}`;
  return `${place} ${keyword} · ${title}`;
}

export function buildEditorialSearchDescription({
  description,
  placeName,
  max = EDITORIAL_META_DESCRIPTION_MAX,
} = {}) {
  return ensurePlaceNameInDescription(description, placeName, { max });
}

export function buildEditorialSearchKeywords({
  placeName,
  countryName,
  headline,
  locale = 'ko',
} = {}) {
  const keyword = editorialSearchKeyword(locale);
  const blog = locale === 'en' ? 'travel blog' : '여행 블로그';
  return [placeName, countryName, headline, keyword, blog, 'GATEO']
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ');
}

function toIsoDate(value) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

const GATEO_ORG = {
  '@type': 'Organization',
  name: 'GATEO',
  url: 'https://www.gateo.kr',
};

export function buildEditorialBlogPostingJsonLd({
  headline,
  description,
  pageUrl,
  image,
  datePublished,
  dateModified,
  inLanguage = 'ko',
  keywords,
  articleBody,
} = {}) {
  const title = String(headline || '').trim();
  const url = String(pageUrl || '').trim();
  if (!title || !url) return null;

  const published = toIsoDate(datePublished);
  const modified = toIsoDate(dateModified) || published;
  const imageUrl = String(image || '').trim();
  const body = String(articleBody || '').trim();

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: String(description || '').trim() || title,
    inLanguage: inLanguage === 'en' ? 'en' : 'ko',
    ...(published ? { datePublished: published } : {}),
    ...(modified ? { dateModified: modified } : {}),
    url,
    author: GATEO_ORG,
    publisher: {
      ...GATEO_ORG,
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.gateo.kr/og-image.png',
      },
    },
    ...(imageUrl ? { image: [imageUrl] } : {}),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    ...(keywords ? { keywords } : {}),
    ...(body ? { articleBody: body } : {}),
    isAccessibleForFree: true,
  };
}
