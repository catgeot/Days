import { DEFAULT_OG_IMAGE, buildCrawlerGalleryJsonLd } from './edgeCrawlerSeoConstants.js';
import { resolveSocialShareImageUrl } from '../shared/seo/socialOgImage.js';
import { editorialBodyParagraphs } from '../shared/seo/editorialArticleBody.js';
import { buildEditorialBlogPostingJsonLd } from '../shared/seo/editorialSearchMeta.js';
import { buildFestivalEventJsonLd } from '../shared/seo/festivalEventJsonLd.js';

const CRAWLER_SSR_HIDDEN_STYLE =
  'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';

const SITE_NAME = 'GATEO';

function escapeAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** Place ImageGallery only. Festival Event JSON-LD is attached separately. */
function galleryImagesForSchema(meta) {
  if (meta?.worldEventId || meta?.festivalContentId) return null;
  const placeName = String(meta?.placeName || '').trim();
  if (!placeName) return null;
  if (Array.isArray(meta.galleryImages) && meta.galleryImages.length > 0) return meta.galleryImages;
  if (Array.isArray(meta.galleryImages)) return null;
  const ogImage = String(meta.ogImage || '').trim();
  if (!ogImage) return null;
  return [{ urls: { regular: ogImage } }];
}

function placeHref(slug, tab, locale) {
  const path = tab ? `/place/${slug}/${tab}` : `/place/${slug}`;
  return locale === 'en' ? `${path}?lang=en` : path;
}

function replaceRootInnerHtml(html, inner) {
  const openMatch = html.match(/<div id="root">/i);
  if (!openMatch || openMatch.index == null) return html;
  const openEnd = openMatch.index + openMatch[0].length;
  let depth = 1;
  let i = openEnd;
  while (i < html.length && depth > 0) {
    const nextOpen = html.indexOf('<div', i);
    const nextClose = html.indexOf('</div>', i);
    if (nextClose === -1) return html;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
      continue;
    }
    depth -= 1;
    if (depth === 0) {
      return `${html.slice(0, openMatch.index)}<div id="root">\n${inner}\n    </div>${html.slice(nextClose + 6)}`;
    }
    i = nextClose + 6;
  }
  return html;
}

export function buildCrawlerPlaceBodyHtml(meta) {
  const slug = String(meta?.slug || '').trim();
  const placeName = String(meta?.placeName || '').trim();
  if (!slug || !placeName) return '';

  const locale = meta.locale === 'en' ? 'en' : 'ko';
  const country = String(meta.countryName || '').trim();
  const destIata = String(meta.destIata || '').trim();
  const titlePlace = country ? `${placeName} (${country})` : placeName;
  const h1 =
    locale === 'en'
      ? `${escapeHtml(titlePlace)} — travel guide &amp; attractions`
      : `${escapeHtml(titlePlace)} - 여행 가이드 &amp; 명소`;
  const h2 =
    locale === 'en'
      ? 'Suggested routes and essentials (Gallery · Planner · AI docent)'
      : '추천 코스 및 필수 정보 (갤러리 · 플래너 · AI 도슨트)';
  const galleryLabel = locale === 'en' ? `${placeName} gallery` : `${placeName} 갤러리`;
  const plannerLabel =
    locale === 'en'
      ? `${placeName} planner · stays · tours`
      : `${placeName} 플래너 · 숙소 · 투어`;
  const wikiLabel = locale === 'en' ? `${placeName} AI docent` : `${placeName} AI 도슨트`;
  const airportLine = destIata
    ? locale === 'en'
      ? `Nearby airport: ${destIata}`
      : `인근 공항: ${destIata}`
    : locale === 'en'
      ? 'Airport, stay, and tour links are in the planner.'
      : '인근 공항 · 숙소 · 투어 안내는 플래너에서 확인할 수 있습니다.';

  const overview = String(meta.overviewBody || meta.description || '').trim();
  const attractions = Array.isArray(meta.attractionNames)
    ? meta.attractionNames.map((name) => String(name || '').trim()).filter(Boolean)
    : [];
  const attractionHeading =
    locale === 'en' ? `${escapeHtml(placeName)} attractions` : `${escapeHtml(placeName)} 주요 명소`;
  const attractionBlock = attractions.length
    ? `
        <h2>${attractionHeading}</h2>
        <ul>
${attractions.map((name) => `          <li>${escapeHtml(name)}</li>`).join('\n')}
        </ul>`
    : '';
  const photo = String(meta.ogImage || '').trim();
  const photoBlock = photo
    ? `
        <img src="${escapeAttr(photo)}" alt="${escapeAttr(
          locale === 'en' ? `${placeName} photo` : `${placeName} 대표 사진`,
        )}" />`
    : '';
  const overviewText = meta.hubCompact ? overview : meta.description;
  const keywordsBlock = meta.hubCompact ? '' : `\n        <p>${escapeHtml(meta.keywords)}</p>`;
  const extraHubBlock = meta.hubCompact ? `${attractionBlock}${photoBlock}` : '';

  return `      <!-- crawler-body-injected -->
      <article id="crawler-place-body">
        <h1>${h1}</h1>
        <p>${escapeHtml(overviewText)}</p>${keywordsBlock}${extraHubBlock}
        <h2>${h2}</h2>
        <nav>
          <ul>
            <li><a href="${escapeAttr(placeHref(slug, 'gallery', locale))}">${escapeHtml(galleryLabel)}</a></li>
            <li><a href="${escapeAttr(placeHref(slug, 'planner', locale))}">${escapeHtml(plannerLabel)}</a></li>
            <li><a href="${escapeAttr(placeHref(slug, 'wiki', locale))}">${escapeHtml(wikiLabel)}</a></li>
          </ul>
          <p>${escapeHtml(airportLine)}</p>
        </nav>
      </article>`;
}

export function buildCrawlerFestivalBodyHtml(meta) {
  const id = String(meta?.festivalContentId || '').trim();
  const headline = String(meta?.title || '').trim();
  if (!id || !headline) return '';
  return `      <!-- crawler-body-injected -->
      <article id="crawler-festival-body">
        <h1>${escapeHtml(headline)}</h1>
        <p>${escapeHtml(meta.description)}</p>
      </article>`;
}

export function buildCrawlerFestivalJsonLd(meta) {
  if (!meta?.festivalContentId) return null;
  if (meta.eventJsonLd && meta.eventJsonLd['@type'] === 'Event') return meta.eventJsonLd;
  return buildFestivalEventJsonLd({
    contentId: meta.festivalContentId,
    name: meta.title,
    startDate: meta.festivalStartDate,
    endDate: meta.festivalEndDate,
    placeName: meta.festivalPlaceName,
    address: meta.festivalAddress,
    image: meta.ogImage,
    description: meta.description,
    url: meta.canonicalUrl,
    locale: meta.locale,
  });
}

export function buildCrawlerWorldEventBodyHtml(meta) {
  const id = String(meta?.worldEventId || '').trim();
  const headline = String(meta?.title || '').trim();
  if (!id || !headline) return '';
  return `      <!-- crawler-body-injected -->
      <article id="crawler-world-event-body">
        <h1>${escapeHtml(headline)}</h1>
        <p>${escapeHtml(meta.description)}</p>
      </article>`;
}

export function buildCrawlerEditorialBodyHtml(meta) {
  const slug = String(meta?.editorialSlug || '').trim();
  const headline = String(meta?.articleTitle || meta?.title || '').trim();
  if (!slug || !headline) return '';
  const locale = meta.locale === 'en' ? 'en' : 'ko';
  const placeName = String(meta?.placeName || '').trim();
  const placeSlug = String(meta?.placeSlug || '').trim();
  const placeHref = placeSlug ? (locale === 'en' ? `/place/${placeSlug}?lang=en` : `/place/${placeSlug}`) : '';
  const placeLinkLabel = placeName
    ? locale === 'en'
      ? `${placeName} travel guide`
      : `${placeName} 여행 가이드`
    : locale === 'en'
      ? 'View this destination guide'
      : '이 여행지 가이드 보기';
  const placeLink = placeHref
    ? `<p><a href="${escapeAttr(placeHref)}">${escapeHtml(placeLinkLabel)}</a></p>`
    : '';
  const summary = String(meta?.description || '').trim();
  const paragraphs = editorialBodyParagraphs(meta?.articleBody || '');
  const bodyHtml = paragraphs.map((para) => `        <p>${escapeHtml(para)}</p>`).join('\n');
  return `      <!-- crawler-body-injected -->
      <article id="crawler-editorial-body" style="${CRAWLER_SSR_HIDDEN_STYLE}">
        <h1>${escapeHtml(headline)}</h1>
        ${summary ? `<p>${escapeHtml(summary)}</p>` : ''}
${bodyHtml}
        ${placeLink}
      </article>`;
}

export function buildCrawlerEditorialJsonLd(meta) {
  if (!meta?.editorialSlug) return null;
  return buildEditorialBlogPostingJsonLd({
    headline: meta.articleTitle || meta.title,
    description: meta.description,
    pageUrl: meta.canonicalUrl,
    image: meta.ogImage,
    datePublished: meta.datePublished,
    dateModified: meta.dateModified,
    inLanguage: meta.inLanguage || meta.locale,
    keywords: meta.keywords,
    articleBody: meta.articleBody,
  });
}

export function buildCrawlerHeadTags(meta) {
  const {
    locale,
    title,
    description,
    keywords,
    canonicalUrl,
    hreflangAlternates = [],
    ogImage,
    robotsNoIndex,
  } = meta;
  const seoTitle = meta.seoTitleBrandFirst
    ? `${SITE_NAME} | ${title}`
    : `${title} | ${SITE_NAME}`;
  const socialTitle = String(meta.ogTitle || '').trim() || seoTitle;
  const ogLocale = locale === 'en' ? 'en_US' : 'ko_KR';
  const ogLocaleAlt = locale === 'en' ? 'ko_KR' : 'en_US';
  const desc = escapeAttr(description);
  const kw = escapeAttr(keywords);
  const imageUrl = escapeAttr(resolveSocialShareImageUrl(ogImage || DEFAULT_OG_IMAGE));
  const hreflang = robotsNoIndex
    ? ''
    : hreflangAlternates
        .map(
          (alt) =>
            `    <link rel="alternate" hreflang="${escapeAttr(alt.hreflang)}" href="${escapeAttr(alt.href)}" />`,
        )
        .join('\n');

  const galleryPhotos = galleryImagesForSchema(meta);
  const gallerySchema = galleryPhotos
    ? buildCrawlerGalleryJsonLd({ ...meta, galleryImages: galleryPhotos })
    : null;
  const editorialSchema = meta?.editorialSlug ? buildCrawlerEditorialJsonLd(meta) : null;
  const festivalSchema = meta?.festivalContentId ? buildCrawlerFestivalJsonLd(meta) : null;
  const jsonLdParts = [];
  if (gallerySchema) {
    jsonLdParts.push(
      `<script type="application/ld+json" data-schema-type="ImageGallery">${escapeJsonForScript(gallerySchema)}</script>`,
    );
  }
  if (editorialSchema) {
    jsonLdParts.push(
      `<script type="application/ld+json" data-schema-type="BlogPosting">${escapeJsonForScript(editorialSchema)}</script>`,
    );
  }
  if (festivalSchema) {
    jsonLdParts.push(
      `<script type="application/ld+json" data-schema-type="Event">${escapeJsonForScript(festivalSchema)}</script>`,
    );
  }
  const jsonLdBlock = jsonLdParts.length ? `\n    ${jsonLdParts.join('\n    ')}` : '';
  const ogType = meta?.editorialSlug ? 'article' : 'website';

  const robotsTag = robotsNoIndex ? `    <meta name="robots" content="noindex, nofollow" />\n` : '';
  const canonicalTag = canonicalUrl
    ? `    <link rel="canonical" href="${escapeAttr(canonicalUrl)}" />\n`
    : '';

  return `<!-- crawler-meta-injected -->
    <title>${escapeAttr(seoTitle)}</title>
    <meta name="description" content="${desc}" />
    <meta name="keywords" content="${kw}" />
${robotsTag}${canonicalTag}${hreflang ? `${hreflang}\n` : ''}
    <meta property="og:type" content="${ogType}" />
    <meta property="og:url" content="${escapeAttr(canonicalUrl || '')}" />
    <meta property="og:title" content="${escapeAttr(socialTitle)}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="${ogLocale}" />
    <meta property="og:locale:alternate" content="${ogLocaleAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${escapeAttr(canonicalUrl || '')}" />
    <meta name="twitter:title" content="${escapeAttr(socialTitle)}" />
    <meta name="twitter:description" content="${desc}" />
    <meta name="twitter:image" content="${imageUrl}" />${jsonLdBlock}`;
}

export function injectCrawlerMetaIntoHtml(html, meta) {
  const headTags = buildCrawlerHeadTags(meta);
  let out = html.replace(/<html[^>]*>/i, `<html lang="${escapeAttr(meta.locale)}">`);

  out = out.replace(/<title>[\s\S]*?<\/title>/gi, '');
  out = out.replace(/<meta\b[^>]*\bname=["']description["'][^>]*>/gi, '');
  out = out.replace(/<meta\b[^>]*\bname=["']keywords["'][^>]*>/gi, '');
  out = out.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi, '');
  out = out.replace(/<link\b[^>]*\brel=["']alternate["'][^>]*\bhreflang=["'][^"']+["'][^>]*>/gi, '');
  out = out.replace(/<meta\b[^>]*\bproperty=["']og:[^"']+["'][^>]*>/gi, '');
  out = out.replace(/<meta\b[^>]*\bname=["']twitter:[^"']+["'][^>]*>/gi, '');
  out = out.replace(
    /<script type="application\/ld\+json" data-schema-type="ImageGallery">[\s\S]*?<\/script>/gi,
    '',
  );
  out = out.replace(
    /<script type="application\/ld\+json" data-schema-type="BlogPosting">[\s\S]*?<\/script>/gi,
    '',
  );
  out = out.replace(
    /<script type="application\/ld\+json" data-schema-type="EditorialLogbookArticle">[\s\S]*?<\/script>/gi,
    '',
  );
  out = out.replace(
    /<script type="application\/ld\+json" data-schema-type="Event">[\s\S]*?<\/script>/gi,
    '',
  );
  out = out.replace(/<!-- crawler-meta-injected -->[\s\S]*?(?=<meta|<link rel="icon"|<script)/i, '');

  out = out.replace(/<head>/i, `<head>\n${headTags}\n`);

  const bodyHtml = meta?.worldEventId
    ? buildCrawlerWorldEventBodyHtml(meta)
    : meta?.editorialSlug
      ? buildCrawlerEditorialBodyHtml(meta)
      : meta?.festivalContentId
        ? buildCrawlerFestivalBodyHtml(meta)
        : buildCrawlerPlaceBodyHtml(meta);
  if (bodyHtml) {
    out = replaceRootInnerHtml(out, bodyHtml);
  }
  return out;
}
