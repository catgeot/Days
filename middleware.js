import { isCrawlerRequest } from './src/edge/botDetect.js';
import { injectCrawlerMetaIntoHtml } from './src/edge/injectCrawlerMeta.js';
import { fetchPublishedEditorialIndex, fetchPublishedEditorialLookup } from './src/edge/editorialSupabase.js';
import { resolveEditorialCrawlerMetaLive } from './src/edge/resolveEditorialCrawlerMetaLive.js';
import { editorialBodyPlainText } from './src/shared/seo/editorialArticleBody.js';
import { buildSitemapBlogXml } from './src/edge/sitemapBlogXml.js';
import { buildSitemapFestivalsXml, fetchFestivalSitemapRows } from './src/edge/sitemapFestivalsXml.js';
import { resolveFestivalCrawlerMeta } from './src/edge/festivalCrawlerMeta.js';
import { resolvePermanentRedirectPath } from './src/edge/permanentRedirects.js';
import { resolveCanonicalPlaceRedirectPath } from './src/edge/canonicalPlaceRedirect.js';
import { lookupLivePlaceSlug } from './src/edge/placeSlugLiveLookup.js';
import { isConfirmedMissingPlaceSlug } from './src/edge/publishedPlaceSlugs.js';
import {
  buildCrawlerSoft404Meta,
  getCrawlerMetaKind,
  parseCrawlerPath,
  resolveCrawlerMeta,
} from './src/edge/resolveCrawlerMeta.js';

const SITEMAP_BLOG_CACHE = 'public, s-maxage=300, stale-while-revalidate=600';
const CRAWLER_LIVE_CACHE = 'public, s-maxage=300, stale-while-revalidate=600, max-age=0';

export const config = {
  matcher: [
    '/sitemap-blog.xml',
    '/sitemap-festivals.xml',
    '/',
    '/korea',
    '/korea/theme',
    '/korea/theme/scenic',
    '/korea/theme/courses',
    '/explore',
    '/explore/:continent/:category',
    '/blog',
    '/blog/curation',
    '/blog/e/:editorialSlug',
    '/world-events',
    '/world-events/:eventId',
    '/place/:slug',
    '/place/:slug/gallery',
    '/place/:slug/planner',
    '/place/:slug/wiki',
    // Matcher is what invokes this function. Without these, Googlebot gets index.html
    // (no canonical, og:url = homepage) even though placeCanonicalPath already fixes the SPA.
    '/place/:slug/reviews',
    '/place/:slug/video',
    '/place/:slug/events',
  ],
};

async function serveSitemapBlog() {
  const rows = await fetchPublishedEditorialIndex();
  const body = buildSitemapBlogXml(rows);
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': SITEMAP_BLOG_CACHE,
      'x-sitemap-blog': 'live',
    },
  });
}

async function serveSitemapFestivals() {
  const rows = await fetchFestivalSitemapRows();
  const body = buildSitemapFestivalsXml(rows);
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': SITEMAP_BLOG_CACHE,
      'x-sitemap-festivals': 'live',
    },
  });
}

function redirectPermanent(requestUrl, targetPath) {
  const dest = new URL(targetPath, requestUrl.origin);
  dest.search = requestUrl.search;
  return new Response(null, {
    status: 308,
    headers: {
      Location: dest.toString(),
      'cache-control': 'public, max-age=3600',
    },
  });
}

async function serveConfirmedMissing(request, pathname, locale) {
  const meta = buildCrawlerSoft404Meta(pathname, locale);
  let html = `<!doctype html><html lang="${locale === 'en' ? 'en' : 'ko'}"><head><meta name="robots" content="noindex"><title>${meta.title}</title></head><body></body></html>`;
  try {
    const indexUrl = new URL('/index.html', request.url);
    const indexRes = await fetch(indexUrl.toString(), {
      headers: { 'x-middleware-subrequest': '1' },
    });
    if (indexRes.ok) {
      html = injectCrawlerMetaIntoHtml(await indexRes.text(), meta);
    }
  } catch {
    // Keep the 404. Falling through would be HTTP 200 for a page that does not exist.
  }
  return new Response(html, {
    status: 404,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
      'x-crawler-meta': 'not-found',
    },
  });
}

async function serveCrawlerHtml(request, pathname, meta, metaSource) {
  const indexUrl = new URL('/index.html', request.url);
  const indexRes = await fetch(indexUrl.toString(), {
    headers: { 'x-middleware-subrequest': '1' },
  });
  if (!indexRes.ok) return;

  const html = injectCrawlerMetaIntoHtml(await indexRes.text(), meta);
  const kind = meta?.festivalContentId
    ? 'korea-festival'
    : getCrawlerMetaKind(pathname) || 'tier1-place';

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': metaSource === 'live' ? CRAWLER_LIVE_CACHE : 'public, max-age=0, must-revalidate',
      'x-crawler-meta': kind,
      ...(metaSource === 'live' ? { 'x-crawler-meta-source': 'live' } : {}),
    },
  });
}

export default async function middleware(request) {
  const url = new URL(request.url);

  if (url.pathname === '/sitemap-blog.xml') {
    try {
      return await serveSitemapBlog();
    } catch {
      return new Response(buildSitemapBlogXml([]), {
        status: 200,
        headers: {
          'content-type': 'application/xml; charset=utf-8',
          'cache-control': 'public, max-age=60',
          'x-sitemap-blog': 'fallback-empty',
        },
      });
    }
  }

  if (url.pathname === '/sitemap-festivals.xml') {
    try {
      return await serveSitemapFestivals();
    } catch {
      return new Response(buildSitemapFestivalsXml([]), {
        status: 200,
        headers: {
          'content-type': 'application/xml; charset=utf-8',
          'cache-control': 'public, max-age=60',
          'x-sitemap-festivals': 'fallback-empty',
        },
      });
    }
  }

  const redirectPath = resolvePermanentRedirectPath(url.pathname);
  if (redirectPath) {
    return redirectPermanent(url, redirectPath);
  }

  const placeCanonPath = resolveCanonicalPlaceRedirectPath(url.pathname);
  if (placeCanonPath) {
    return redirectPermanent(url, placeCanonPath);
  }

  const parsed = parseCrawlerPath(url.pathname);
  if (!parsed) {
    return;
  }

  const locale = url.searchParams.get('lang') === 'en' ? 'en' : 'ko';

  if (
    (parsed.kind === 'place-base' || parsed.kind === 'place-tab') &&
    isConfirmedMissingPlaceSlug(parsed.slug)
  ) {
    const live = await lookupLivePlaceSlug(parsed.slug);
    if (live.state === 'alias' && live.canonical && live.canonical !== String(parsed.slug).toLowerCase()) {
      const tabMatch = url.pathname.match(/^\/place\/[^/]+(\/[^/]+)?\/?$/);
      const tab = tabMatch?.[1] || '';
      return redirectPermanent(url, `/place/${live.canonical}${tab}`);
    }
    if (live.state === 'stats' || live.state === 'unknown') {
      // Confirmed catalog miss, but a live row or a failed read must not 404 a real pin.
    } else {
      return serveConfirmedMissing(request, url.pathname, locale);
    }
  }

  // Build bundle first. Live read only when the slug is absent from the bundle.
  // `unknown` (timeout, 5xx, no config) does not 404 — a new post must stay reachable.
  let liveEditorialRow = null;
  if (parsed.kind === 'editorial-logbook' && !resolveCrawlerMeta(url.pathname, locale)) {
    const lookup = await fetchPublishedEditorialLookup(parsed.slug);
    if (lookup.state === 'missing') {
      return serveConfirmedMissing(request, url.pathname, locale);
    }
    if (lookup.state === 'found') liveEditorialRow = lookup.row;
  }

  const injectEditorialShellForBrowsers = parsed.kind === 'editorial-logbook';
  if (!isCrawlerRequest(request) && !injectEditorialShellForBrowsers) {
    return;
  }

  let meta = resolveCrawlerMeta(url.pathname, locale);
  let metaSource = meta ? 'bundle' : null;

  // Keep ?festival= on the share URL. Unknown ids stay on the /korea hub meta.
  if (parsed.kind === 'hub' && parsed.path === '/korea') {
    const festivalId = url.searchParams.get('festival');
    if (festivalId) {
      try {
        const festivalMeta = await resolveFestivalCrawlerMeta(festivalId, locale);
        if (festivalMeta) {
          meta = festivalMeta;
          metaSource = 'live';
        }
      } catch {
        // Hub meta already resolved above.
      }
    }
  }

  if (!meta && liveEditorialRow) {
    meta = await resolveEditorialCrawlerMetaLive(parsed.slug, locale, { row: liveEditorialRow });
    metaSource = meta ? 'live' : null;
  }

  if (!meta) {
    return;
  }

  // Full article text stays off the edge bundle. Bundled posts still SSR the body
  // from a live read; a failed read keeps title + summary only.
  if (parsed.kind === 'editorial-logbook') {
    if (!liveEditorialRow) {
      const lookup = await fetchPublishedEditorialLookup(parsed.slug);
      if (lookup.state === 'found') liveEditorialRow = lookup.row;
    }
    if (liveEditorialRow) {
      meta = {
        ...meta,
        articleBody: editorialBodyPlainText(liveEditorialRow.content) || meta.articleBody,
        datePublished: meta.datePublished || liveEditorialRow.published_at || liveEditorialRow.date || null,
        dateModified:
          liveEditorialRow.updated_at ||
          meta.dateModified ||
          liveEditorialRow.published_at ||
          liveEditorialRow.date ||
          null,
      };
      if (metaSource === 'bundle') metaSource = 'live';
    }
  }

  return serveCrawlerHtml(request, url.pathname, meta, metaSource);
}
