import crawlerEditorialMeta from './crawlerEditorialMeta.generated.js';
import crawlerHubMeta from './crawlerHubMeta.generated.js';
import crawlerPlaceMeta from './crawlerPlaceMeta.generated.js';
import { resolveHubCrawlerPlaceMeta } from './resolveHubCrawlerPlaceMeta.js';
import {
  isExploreSeoCategory,
  isExploreSeoContinent,
} from '../pages/Home/lib/exploreCategorySeo.js';
import { isPlaceRootAliasTab } from '../shared/seo/placeCanonicalPath.js';
import { applyCrawlerSearchIntent } from './crawlerSearchIntentOverrides.js';
import { buildPlaceBaseDescription, META_DESCRIPTION_MAX } from './placeMetaDescription.js';
import { isConfirmedMissingPlaceSlug } from './publishedPlaceSlugs.js';
import { resolveWorldEventCrawlerMeta } from './worldEventCrawlerMeta.js';
import { ensurePlaceNameInDescription } from '../shared/seo/ensureSearchPlaceName.js';
import {
  buildEditorialSearchDescription,
  buildEditorialSearchKeywords,
  buildEditorialSearchTitle,
} from '../shared/seo/editorialSearchMeta.js';

const SITE_ORIGIN = 'https://www.gateo.kr';

function buildPlaceBaseUrl(slug, locale) {
  const path = `/place/${slug}`;
  if (locale === 'en') return `${SITE_ORIGIN}${path}?lang=en`;
  return `${SITE_ORIGIN}${path}`;
}

function buildPlaceBaseHreflang(slug) {
  const ko = buildPlaceBaseUrl(slug, 'ko');
  const en = buildPlaceBaseUrl(slug, 'en');
  return [
    { hreflang: 'ko', href: ko },
    { hreflang: 'en', href: en },
    { hreflang: 'x-default', href: ko },
  ];
}

function buildPlaceTabUrl(slug, tab, locale) {
  const path = `/place/${slug}/${tab}`;
  if (locale === 'en') return `${SITE_ORIGIN}${path}?lang=en`;
  return `${SITE_ORIGIN}${path}`;
}

function buildPlaceTabHreflang(slug, tab) {
  const ko = buildPlaceTabUrl(slug, tab, 'ko');
  const en = buildPlaceTabUrl(slug, tab, 'en');
  return [
    { hreflang: 'ko', href: ko },
    { hreflang: 'en', href: en },
    { hreflang: 'x-default', href: ko },
  ];
}

function decodePathSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function placeBaseTitle(placeName, locale) {
  const name = String(placeName || '').trim();
  if (locale === 'en') return `${name} travel — sights, planner, and AI docent`;
  return `${name} 여행 — 명소·플래너·AI 도슨트`;
}

const PLACE_TABS = new Set(['gallery', 'planner', 'wiki']);
const HUB_PATHS = new Set([
  '/',
  '/korea',
  '/korea/theme/scenic',
  '/korea/theme/courses',
  '/explore',
  '/blog',
  '/blog/curation',
  '/world-events',
]);

function normalizePath(pathname) {
  const raw = String(pathname || '').trim();
  if (!raw || raw === '/') return '/';
  return raw.replace(/\/+$/, '') || '/';
}

export function toCrawlerMetaRow(row, locale) {
  if (!row) return null;
  return {
    locale,
    title: row.title,
    description: row.description,
    keywords: row.keywords,
    canonicalUrl: row.canonicalUrl,
    hreflangAlternates: row.hreflangAlternates,
    ogImage: row.ogImage,
    placeName: row.placeName,
    countryName: row.countryName,
    slug: row.slug,
    tab: row.tab,
    destIata: row.destIata,
    galleryImages: row.galleryImages,
    editorialSlug: row.editorialSlug,
    articleTitle: row.articleTitle,
    placeSlug: row.placeSlug,
    robotsNoIndex: row.robotsNoIndex,
    articleBody: row.articleBody,
    datePublished: row.datePublished,
    dateModified: row.dateModified,
    inLanguage: row.inLanguage,
  };
}

function applyPlaceSearchPlaceName(row, locale) {
  if (!row) return row;
  const placeName = String(row.placeName || '').trim();
  if (!placeName) return row;
  return {
    ...row,
    title: row.title,
    description: ensurePlaceNameInDescription(row.description, placeName, { max: META_DESCRIPTION_MAX }),
    locale: locale === 'en' ? 'en' : row.locale,
  };
}

export function finalizeEditorialCrawlerMeta(row, locale = 'ko', extras = {}) {
  if (!row) return null;
  const loc = locale === 'en' ? 'en' : 'ko';
  const headline = String(row.articleTitle || row.title || '').trim();
  const placeName = String(row.placeName || '').trim();
  const countryName = String(row.countryName || '').trim();
  const articleBody = String(row.articleBody || extras.articleBody || '').trim();
  return toCrawlerMetaRow(
    {
      ...row,
      locale: loc,
      articleTitle: headline,
      title: buildEditorialSearchTitle({ headline, placeName, locale: loc }),
      description: buildEditorialSearchDescription({
        description: row.description,
        placeName,
      }),
      keywords:
        row.keywords ||
        buildEditorialSearchKeywords({ placeName, countryName, headline, locale: loc }),
      articleBody,
      datePublished: row.datePublished,
      dateModified: row.dateModified,
      inLanguage: row.inLanguage || loc,
    },
    loc,
  );
}

export function parseCrawlerPath(pathname) {
  const path = normalizePath(pathname);
  if (HUB_PATHS.has(path)) {
    return { kind: 'hub', path };
  }

  const exploreCategoryMatch = path.match(/^\/explore\/([^/]+)\/([^/]+)$/);
  if (exploreCategoryMatch) {
    const [, continent, category] = exploreCategoryMatch;
    if (isExploreSeoContinent(continent) && isExploreSeoCategory(category)) {
      return { kind: 'explore-category', path, continent, category };
    }
  }

  const worldEventMatch = path.match(/^\/world-events\/([^/]+)$/);
  if (worldEventMatch) {
    return { kind: 'world-event', id: decodePathSegment(worldEventMatch[1]) };
  }

  const baseMatch = path.match(/^\/place\/([^/]+)$/);
  if (baseMatch) {
    return { kind: 'place-base', slug: baseMatch[1] };
  }

  const tabMatch = path.match(/^\/place\/([^/]+)\/([^/]+)$/);
  if (tabMatch) {
    const [, slug, tab] = tabMatch;
    if (PLACE_TABS.has(tab)) return { kind: 'place-tab', slug, tab };
    // aliasTab selects the #833 title/description. Canonical and og:url are the tab itself.
    if (isPlaceRootAliasTab(tab)) return { kind: 'place-base', slug, aliasTab: tab.toLowerCase() };
    return null;
  }

  const editorialMatch = path.match(/^\/blog\/e\/([^/]+)$/);
  if (editorialMatch) {
    return { kind: 'editorial-logbook', slug: editorialMatch[1] };
  }

  return null;
}

/** @deprecated use parseCrawlerPath */
export function parseCrawlerPlacePath(pathname) {
  const parsed = parseCrawlerPath(pathname);
  if (!parsed || parsed.kind !== 'place-tab') return null;
  return { slug: parsed.slug, tab: parsed.tab };
}

export function resolveCrawlerMeta(pathname, locale = 'ko') {
  const parsed = parseCrawlerPath(pathname);
  if (!parsed) return null;

  if (parsed.kind === 'hub' || parsed.kind === 'explore-category') {
    const hubMeta = applyCrawlerSearchIntent(toCrawlerMetaRow(crawlerHubMeta?.[parsed.path]?.[locale], locale), {
      kind: 'hub',
      path: parsed.path,
      locale,
    });
    if (parsed.path === '/') {
      return { ...hubMeta, seoTitleBrandFirst: true };
    }
    return hubMeta;
  }

  if (parsed.kind === 'place-base') {
    const gallery = crawlerPlaceMeta?.[parsed.slug]?.gallery?.[locale];
    if (!gallery) {
      const hubRow = resolveHubCrawlerPlaceMeta(
        parsed.slug,
        locale,
        parsed.aliasTab || 'base',
      );
      if (!hubRow) return null;
      return applyPlaceSearchPlaceName(
        applyCrawlerSearchIntent(hubRow, {
          kind: 'place',
          slug: parsed.slug,
          tab: parsed.aliasTab || 'base',
          locale,
          placeName: hubRow.placeName,
        }),
        locale,
      );
    }
    const row = toCrawlerMetaRow(
      {
        ...gallery,
        title: placeBaseTitle(gallery.placeName, locale),
        description: buildPlaceBaseDescription({
          placeName: gallery.placeName,
          galleryDescription: gallery.description,
          locale,
        }),
        canonicalUrl: parsed.aliasTab
          ? buildPlaceTabUrl(parsed.slug, parsed.aliasTab, locale)
          : buildPlaceBaseUrl(parsed.slug, locale),
        hreflangAlternates: parsed.aliasTab
          ? buildPlaceTabHreflang(parsed.slug, parsed.aliasTab)
          : buildPlaceBaseHreflang(parsed.slug),
        tab: 'base',
        galleryImages: undefined,
      },
      locale,
    );
    return applyPlaceSearchPlaceName(
      applyCrawlerSearchIntent(row, {
        kind: 'place',
        slug: parsed.slug,
        tab: parsed.aliasTab || 'base',
        locale,
        placeName: gallery.placeName,
      }),
      locale,
    );
  }

  if (parsed.kind === 'place-tab') {
    const stored = crawlerPlaceMeta?.[parsed.slug]?.[parsed.tab]?.[locale];
    const row = stored
      ? toCrawlerMetaRow(stored, locale)
      : resolveHubCrawlerPlaceMeta(parsed.slug, locale, parsed.tab);
    return applyPlaceSearchPlaceName(
      applyCrawlerSearchIntent(row, {
        kind: 'place',
        slug: parsed.slug,
        tab: parsed.tab,
        locale,
        placeName: row?.placeName,
      }),
      locale,
    );
  }

  if (parsed.kind === 'world-event') {
    return resolveWorldEventCrawlerMeta(parsed.id, locale);
  }

  if (parsed.kind === 'editorial-logbook') {
    const row = crawlerEditorialMeta?.[parsed.slug]?.[locale];
    if (!row) return null;
    const articleBody =
      row.articleBody || crawlerEditorialMeta?.[parsed.slug]?.ko?.articleBody || '';
    return finalizeEditorialCrawlerMeta({ ...row, articleBody }, locale);
  }

  return null;
}

/**
 * Sync place check only. Blog slugs are decided live in middleware so a post
 * published after the build is not marked missing here.
 */
export function isCrawlerSoft404Path(pathname) {
  const parsed = parseCrawlerPath(pathname);
  if (!parsed || (parsed.kind !== 'place-base' && parsed.kind !== 'place-tab')) return false;
  return isConfirmedMissingPlaceSlug(parsed.slug);
}

export function buildCrawlerSoft404Meta(pathname, locale = 'ko') {
  const path = normalizePath(pathname);
  const loc = locale === 'en' ? 'en' : 'ko';
  const title = loc === 'en' ? 'Page not found' : '페이지를 찾을 수 없습니다';
  const description =
    loc === 'en'
      ? 'This URL is not on GATEO. Return to the home page or use site search.'
      : '요청한 GATEO 페이지가 없습니다. 홈 또는 검색으로 이동하세요.';
  return {
    locale: loc,
    title,
    description,
    keywords: '',
    canonicalUrl: '',
    hreflangAlternates: [],
    robotsNoIndex: true,
    soft404Path: path,
  };
}

/** @deprecated use resolveCrawlerMeta */
export function resolveCrawlerPlaceMeta(pathname, locale = 'ko') {
  return resolveCrawlerMeta(pathname, locale);
}

export function getCrawlerMetaKind(pathname) {
  const parsed = parseCrawlerPath(pathname);
  if (!parsed) return null;
  if (parsed.kind === 'explore-category') return 'explore-category';
  if (parsed.kind === 'hub') {
    if (parsed.path === '/') return 'home';
    if (parsed.path === '/korea') return 'korea';
    if (parsed.path === '/korea/theme/scenic') return 'scenic';
    if (parsed.path === '/korea/theme/courses') return 'courses';
    if (parsed.path === '/explore') return 'explore';
    if (parsed.path === '/blog') return 'blog';
    if (parsed.path === '/blog/curation') return 'curation';
    if (parsed.path === '/world-events') return 'world-events';
    return 'hub';
  }
  if (parsed.kind === 'world-event') return 'world-event';
  if (parsed.kind === 'place-base') return 'tier1-place-base';
  if (parsed.kind === 'editorial-logbook') return 'editorial-logbook';
  return 'tier1-place';
}

export function getCrawlerPlaceMetaSlugCount() {
  return Object.keys(crawlerPlaceMeta || {}).length;
}
