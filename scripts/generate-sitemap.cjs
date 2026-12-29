/**
 * Sitemap & RSS 생성 스크립트
 * 네이버 서치어드바이저 제출용
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// travelSpots 데이터 import
const travelSpotsPath = path.join(__dirname, '../src/pages/Home/data/travelSpots.js');
const travelSpotsContent = fs.readFileSync(travelSpotsPath, 'utf-8');

// TRAVEL_SPOTS 배열 추출
const travelSpotsMatch = travelSpotsContent.match(/export const TRAVEL_SPOTS = \[([\s\S]*?)\];/);
if (!travelSpotsMatch) {
  console.error('❌ TRAVEL_SPOTS 데이터를 찾을 수 없습니다.');
  process.exit(1);
}

const travelSpotsData = JSON.parse(`[${travelSpotsMatch[1]}]`);
const cityAttractionHubs = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../src/pages/Home/data/cityAttractionHubs.json'), 'utf-8'),
);
const URL_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PLACE_TAB_SEO_ROUTES = ['', '/gallery', '/planner', '/wiki'];

const baseUrl = 'https://www.gateo.kr';
const repoRoot = path.join(__dirname, '..');
const EXCLUDED_PLACE_URLS_PATH = path.join(
  repoRoot,
  'docs/seo/sitemap-excluded-place-urls-2026-12-26.txt',
);

function isoDay(raw) {
  const day = String(raw || '').split('T')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '';
}

let gitHistoryAvailable = null;
function canUseGitHistory() {
  if (gitHistoryAvailable != null) return gitHistoryAvailable;
  try {
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      cwd: repoRoot,
      encoding: 'utf8',
    }).trim();
    gitHistoryAvailable = shallow === 'false';
  } catch {
    gitHistoryAvailable = false;
  }
  return gitHistoryAvailable;
}

function gitLastmod(relPath) {
  if (!canUseGitHistory()) return '';
  try {
    return isoDay(
      execFileSync('git', ['log', '-1', '--format=%cI', '--', relPath], {
        cwd: repoRoot,
        encoding: 'utf8',
      }).trim(),
    );
  } catch {
    return '';
  }
}

function loadHubCrawlerPlaceMetaSlugs() {
  const slugs = new Set();
  const hubSrc = fs.readFileSync(
    path.join(repoRoot, 'src/edge/crawlerHubPlaceMeta.generated.js'),
    'utf8',
  );
  for (const match of hubSrc.matchAll(/"([a-z0-9]+(?:-[a-z0-9]+)*)":\{/g)) {
    slugs.add(match[1]);
  }
  return slugs;
}

function hubCrawlerPlaceMetaLastmod() {
  const hubSrc = fs.readFileSync(
    path.join(repoRoot, 'src/edge/crawlerHubPlaceMeta.generated.js'),
    'utf8',
  );
  return isoDay(hubSrc.match(/^\/\/ lastmod: (\d{4}-\d{2}-\d{2})$/m)?.[1]);
}

function loadCrawlerPlaceMetaSlugs() {
  const slugs = new Set();
  const placeSrc = fs.readFileSync(
    path.join(repoRoot, 'src/edge/crawlerPlaceMeta.generated.js'),
    'utf8',
  );
  const marker = 'export default ';
  const idx = placeSrc.indexOf(marker);
  if (idx < 0) {
    throw new Error('crawlerPlaceMeta.generated.js is missing export default');
  }
  const meta = JSON.parse(placeSrc.slice(idx + marker.length).replace(/;?\s*$/, ''));
  for (const slug of Object.keys(meta)) slugs.add(slug);
  for (const slug of hubCrawlerPlaceSlugs) slugs.add(slug);
  return slugs;
}

const hubCrawlerPlaceSlugs = loadHubCrawlerPlaceMetaSlugs();

function readCommittedLastmods() {
  const sitemapPath = path.join(repoRoot, 'public/sitemap-core.xml');
  if (!fs.existsSync(sitemapPath)) return new Map();
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const map = new Map();
  for (const block of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block[1].match(/<loc>([^<]+)<\/loc>/)?.[1];
    const lastmod = isoDay(block[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]);
    if (loc && lastmod) map.set(loc, lastmod);
  }
  return map;
}

const committedLastmods = readCommittedLastmods();

function lastmodForLoc(loc) {
  const pagePath = pathFromLoc(loc);
  if (!pagePath) return '';
  let sourced = '';
  if (pagePath === '/blog') {
    return '';
  } else if (pagePath === '/blog/curation') {
    sourced = gitLastmod('src/pages/DailyReport/Curation.jsx');
  } else if (pagePath === '/blog/how-reviews-are-made') {
    sourced = gitLastmod('src/pages/DailyReport/howReviewsAreMadeCopy.js');
  } else if (pagePath === '/world-events') {
    sourced = gitLastmod('src/edge/worldEventCrawlerSources.generated.js');
  } else if (pagePath.startsWith('/place/')) {
    const slug = pagePath.split('/')[2] || '';
    sourced = hubCrawlerPlaceSlugs.has(slug)
      ? hubCrawlerPlaceMetaLastmod() || gitLastmod('src/edge/crawlerHubPlaceMeta.generated.js')
      : gitLastmod('src/edge/crawlerPlaceMeta.generated.js');
  } else {
    sourced = gitLastmod('src/edge/crawlerHubMeta.generated.js');
  }
  return sourced || committedLastmods.get(loc) || '';
}

function maxLastmod(urls) {
  let latest = '';
  for (const url of urls) {
    if (url.lastmod && url.lastmod > latest) latest = url.lastmod;
  }
  return latest;
}

/** src/i18n/seoUrls.js I18N_HUB_PATHS 와 동기 */
const i18nHubPaths = [
  '/',
  '/explore',
  '/korea',
  '/korea/theme',
  '/korea/theme/scenic',
  '/korea/theme/courses',
  '/blog',
  '/blog/curation',
  '/world-events',
];

function buildLocalePageUrl(path = '/', locale = 'ko') {
  const normalized = !path || path === '/' ? '/' : path.startsWith('/') ? path : `/${path}`;
  const base = `${baseUrl}${normalized === '/' ? '' : normalized}`;
  if (locale === 'en') {
    return normalized === '/' ? `${baseUrl}/?lang=en` : `${baseUrl}${normalized}?lang=en`;
  }
  return normalized === '/' ? `${baseUrl}/` : base;
}

function buildHreflangXml(path) {
  const alternates = [
    { hreflang: 'ko', href: buildLocalePageUrl(path, 'ko') },
    { hreflang: 'en', href: buildLocalePageUrl(path, 'en') },
    { hreflang: 'x-default', href: buildLocalePageUrl(path, 'ko') },
  ];
  return alternates
    .map(
      (alt) =>
        `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}"/>`,
    )
    .join('\n');
}

function isI18nHubPath(path) {
  return i18nHubPaths.includes(path);
}

function pathFromLoc(loc) {
  if (loc === baseUrl || loc === `${baseUrl}/`) return '/';
  if (loc.startsWith(baseUrl)) return loc.slice(baseUrl.length);
  return null;
}

function isExploreCategoryPath(path) {
  return /^\/explore\/[^/]+\/[^/]+$/.test(path);
}

function shouldIncludeHreflang(path) {
  return Boolean(path && (isI18nHubPath(path) || path.startsWith('/place/') || isExploreCategoryPath(path)));
}

/** 국내 투톱·테마 허브 (src/i18n/seoUrls.js I18N_HUB_PATHS · vite.config koreaRoutes 레거시와 동기) */
const koreaHubRoutes = [
  { path: '/korea', changefreq: 'daily', priority: '0.95' },
  // /korea/theme is a 308 to /korea/theme/scenic — keep it out of the sitemap.
  { path: '/korea/theme/scenic', changefreq: 'daily', priority: '0.95' },
  { path: '/korea/theme/courses', changefreq: 'weekly', priority: '0.7' },
];

function hubCanonicalSitemapSlug(hub, formatPlaceSlug, resolveCanonicalPlace) {
  const ctx = {
    country: hub?.country,
    country_en: hub?.country_en,
    lat: hub?.lat,
    lng: hub?.lng,
  };
  const candidates = [];
  const hubId = String(hub?.hubId || '').trim().toLowerCase();
  if (URL_SLUG_RE.test(hubId)) candidates.push(hubId);
  const fromEn = formatPlaceSlug(hub?.name_en || '');
  if (fromEn) candidates.push(fromEn);
  for (const raw of candidates) {
    const canon = String(resolveCanonicalPlace(raw, ctx)?.slug || raw).trim().toLowerCase();
    if (URL_SLUG_RE.test(canon)) return canon;
  }
  return '';
}

function pushPlaceTabUrls(urls, slug, basePriority) {
  for (const suffix of PLACE_TAB_SEO_ROUTES) {
    const isGallery = suffix === '/gallery';
    const isPlanner = suffix === '/planner';
    const isWiki = suffix === '/wiki';
    const loc = `${baseUrl}/place/${slug}${suffix}`;
    urls.push({
      loc,
      lastmod: lastmodForLoc(loc),
      changefreq: 'weekly',
      priority: isGallery
        ? Math.max(basePriority - 0.05, 0.65).toFixed(2)
        : isPlanner
          ? Math.max(basePriority - 0.1, 0.6).toFixed(2)
          : isWiki
            ? Math.max(basePriority - 0.12, 0.58).toFixed(2)
            : String(basePriority),
    });
  }
}

// Sitemap 생성
function generateSitemap(hubSlugs = [], crawlerPlaceMetaSlugs = new Set()) {
  const urls = [];
  const excludedPlaceUrls = [];

  const pushHub = (loc, changefreq, priority) => {
    urls.push({
      loc,
      lastmod: lastmodForLoc(loc),
      changefreq,
      priority,
    });
  };

  // 메인 페이지
  pushHub(baseUrl, 'daily', '1.0');

  // 탐색 페이지
  pushHub(`${baseUrl}/explore`, 'weekly', '0.9');

  koreaHubRoutes.forEach((route) => {
    pushHub(`${baseUrl}${route.path}`, route.changefreq, route.priority);
  });

  // 로그북 · AI 큐레이션 (실제 라우트 /blog — /logbook 레거시는 vercel redirect)
  pushHub(`${baseUrl}/blog`, 'daily', '0.8');
  pushHub(`${baseUrl}/blog/curation`, 'weekly', '0.85');
  pushHub(`${baseUrl}/blog/how-reviews-are-made`, 'weekly', '0.6');
  pushHub(`${baseUrl}/world-events`, 'weekly', '0.85');

  // Editorial /blog/e/* → dynamic sitemap-blog.xml (Edge middleware + Supabase)

  // 각 여행지 — 기본·갤러리·플래너·위키. 크롤러 메타가 있는 slug만 넣는다.
  const seenPlaceSlugs = new Set();
  const considerPlaceSlug = (slug, basePriority) => {
    if (!slug || seenPlaceSlugs.has(slug)) return;
    seenPlaceSlugs.add(slug);
    if (!crawlerPlaceMetaSlugs.has(slug)) {
      for (const suffix of PLACE_TAB_SEO_ROUTES) {
        excludedPlaceUrls.push(`${baseUrl}/place/${slug}${suffix}`);
      }
      return;
    }
    pushPlaceTabUrls(urls, slug, basePriority);
  };

  travelSpotsData.forEach((spot) => {
    const slug = String(spot.slug || '').trim().toLowerCase();
    const basePriority = spot.tier === 1 ? 0.9 : spot.tier === 2 ? 0.8 : 0.7;
    considerPlaceSlug(slug, basePriority);
  });

  hubSlugs.forEach((slug) => {
    considerPlaceSlug(slug, 0.7);
  });

  // 카테고리별 탐색 페이지
  const continents = ['asia', 'europe', 'north_america', 'south_america', 'oceania', 'africa'];
  // adventure/culture/nature/urban 308 to the same continent's paradise.
  const categories = ['paradise'];

  continents.forEach(continent => {
    categories.forEach(category => {
      const loc = `${baseUrl}/explore/${continent}/${category}`;
      urls.push({
        loc,
        lastmod: lastmodForLoc(loc),
        changefreq: 'weekly',
        priority: '0.7'
      });
    });
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:mobile="http://www.google.com/schemas/sitemap-mobile/1.0"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls.map(url => {
  const hubPath = pathFromLoc(url.loc);
  const hreflangBlock =
    hubPath && shouldIncludeHreflang(hubPath) ? `\n${buildHreflangXml(hubPath)}` : '';
  const lastmodLine = url.lastmod ? `\n    <lastmod>${url.lastmod}</lastmod>` : '';
  return `  <url>
    <loc>${url.loc}</loc>${hreflangBlock}${lastmodLine}
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`;
}).join('\n')}
</urlset>`;

  excludedPlaceUrls.sort();
  return { xml, urls, excludedPlaceUrls };
}

function placeGalleryPath(slug) {
  return `/place/${slug}/gallery`;
}

function buildPlaceGalleryUrl(slug, locale = 'ko') {
  return buildLocalePageUrl(placeGalleryPath(slug), locale);
}

function getEnPlaceDesc(spot, overrides) {
  const override = overrides?.[spot.slug];
  if (override?.desc_en) {
    return override.desc_en.trim();
  }
  const name = spot.name_en || spot.name;
  const country = spot.country_en || spot.country;
  return `Plan your trip to ${name}, ${country}. Travel photos, guides, and itinerary ideas on GATEO.`;
}

// RSS 피드 생성 — gallery tab = PlaceCard·crawler canonical SSOT
function generateRSS(locale = 'ko', overrides = {}) {
  const recentSpots = travelSpotsData
    .filter((spot) => spot.tier <= 2)
    .slice(0, 50);

  const currentDate = new Date();
  const isEn = locale === 'en';
  const selfHref = isEn ? `${baseUrl}/rss-en.xml` : `${baseUrl}/rss.xml`;
  const alternateHref = isEn ? `${baseUrl}/rss.xml` : `${baseUrl}/rss-en.xml`;
  const alternateLang = isEn ? 'ko' : 'en';

  const channelTitle = isEn
    ? 'GATEO | Every destination in the world, the first door to start your trip'
    : 'GATEO | 세상의 모든 여행지, 여행을 시작하는 첫 번째 문';
  const channelDescription = isEn
    ? 'Discover festivals and sights worldwide and plan your itinerary. Plan and record trips with AI docent MOONi on a 3D globe — GATEO.'
    : '상품이 아닌 여행지 중심으로 어디를 어떻게 가고 무엇을 즐길지 탐색하는 GATEO(게이트오). 3D 지구본, AI 도슨트 MOONi, 공공 기관 최신 데이터로 전 세계 여행지·국내 축제·기행문·로그북까지 한 번에 연결합니다.';

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${channelTitle}</title>
    <link>${baseUrl}</link>
    <description>${channelDescription}</description>
    <language>${isEn ? 'en' : 'ko'}</language>
    <lastBuildDate>${currentDate.toUTCString()}</lastBuildDate>
    <atom:link href="${selfHref}" rel="self" type="application/rss+xml" />
    <atom:link href="${alternateHref}" rel="alternate" hreflang="${alternateLang}" type="application/rss+xml" />

${recentSpots
  .map((spot, index) => {
    const itemDate = new Date(currentDate);
    itemDate.setDate(itemDate.getDate() - index);

    const galleryUrl = buildPlaceGalleryUrl(spot.slug, isEn ? 'en' : 'ko');
    const galleryUrlKo = buildPlaceGalleryUrl(spot.slug, 'ko');
    const galleryUrlEn = buildPlaceGalleryUrl(spot.slug, 'en');

    let fullDescription;
    let itemTitle;

    if (isEn) {
      const enDesc = getEnPlaceDesc(spot, overrides);
      const keywords = overrides?.[spot.slug]?.keywords_en || spot.keywords;
      fullDescription = `
        <h2>${spot.name_en || spot.name}</h2>
        <p><strong>Country:</strong> ${spot.country_en || spot.country}</p>
        <p><strong>Category:</strong> ${spot.primaryCategory || spot.category}</p>
        <p>${enDesc}</p>
        ${keywords ? `<p><strong>Keywords:</strong> ${keywords.join(', ')}</p>` : ''}
        <p><a href="${galleryUrlEn}">View travel photos →</a></p>
        <p><a href="${galleryUrlKo}" hreflang="ko">한국어</a></p>
      `
        .trim()
        .replace(/\s+/g, ' ');
      itemTitle = `${spot.name_en || spot.name} - ${spot.country_en || spot.country} Travel Guide`;
    } else {
      fullDescription = `
        <h2>${spot.name} (${spot.name_en})</h2>
        <p><strong>국가:</strong> ${spot.country} (${spot.country_en})</p>
        <p><strong>카테고리:</strong> ${spot.primaryCategory || spot.category}</p>
        <p>${spot.desc || `${spot.name} 여행 정보, 관광지, 액티비티, 교통편, 숙박 정보를 확인하세요.`}</p>
        ${spot.keywords ? `<p><strong>키워드:</strong> ${spot.keywords.join(', ')}</p>` : ''}
        <p><a href="${galleryUrlKo}">자세히 보기 →</a></p>
        <p><a href="${galleryUrlEn}" hreflang="en">English</a></p>
      `
        .trim()
        .replace(/\s+/g, ' ');
      itemTitle = `${spot.name} (${spot.name_en}) - ${spot.country} 여행 가이드`;
    }

    return `    <item>
      <title>${itemTitle}</title>
      <link>${galleryUrl}</link>
      <description><![CDATA[${fullDescription}]]></description>
      <category>${spot.primaryCategory || spot.category}</category>
      <pubDate>${itemDate.toUTCString()}</pubDate>
      <guid isPermaLink="true">${galleryUrl}</guid>
    </item>`;
  })
  .join('\n')}
  </channel>
</rss>`;

  return rss;
}

// 파일 저장
function sitemapIndexEntry(loc, lastmod) {
  const lastmodLine = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : '';
  return `  <sitemap>
    <loc>${loc}</loc>${lastmodLine}
  </sitemap>`;
}

function generateSitemapIndex({ coreLastmod } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapIndexEntry(`${baseUrl}/sitemap-core.xml`, coreLastmod)}
${sitemapIndexEntry(`${baseUrl}/sitemap-blog.xml`, '')}
${sitemapIndexEntry(`${baseUrl}/sitemap-festivals.xml`, '')}
</sitemapindex>`;
}

async function main() {
  const { PLACE_SEO_EN_OVERRIDES } = await import('../src/data/placeSeoEnOverrides.js');
  const { formatPlaceSlug } = await import('../src/shared/place/formatPlaceSlug.js');
  const { resolveCanonicalPlace } = await import('../src/shared/place/resolveCanonicalPlace.js');

  const hubSlugs = [];
  const seenHubSlugs = new Set();
  for (const hub of Array.isArray(cityAttractionHubs) ? cityAttractionHubs : []) {
    const slug = hubCanonicalSitemapSlug(hub, formatPlaceSlug, resolveCanonicalPlace);
    if (!slug || seenHubSlugs.has(slug)) continue;
    seenHubSlugs.add(slug);
    hubSlugs.push(slug);
  }

  const crawlerPlaceMetaSlugs = loadCrawlerPlaceMetaSlugs();
  const sitemapCore = generateSitemap(hubSlugs, crawlerPlaceMetaSlugs);
  const sitemapIndex = generateSitemapIndex({
    coreLastmod: maxLastmod(sitemapCore.urls),
  });
  const rssKo = generateRSS('ko', PLACE_SEO_EN_OVERRIDES);
  const rssEn = generateRSS('en', PLACE_SEO_EN_OVERRIDES);

  const publicDir = process.env.SITEMAP_PUBLIC_DIR || path.join(__dirname, '../public');
  const excludedPath = process.env.SITEMAP_EXCLUDED_PATH || EXCLUDED_PLACE_URLS_PATH;
  fs.mkdirSync(publicDir, { recursive: true });
  fs.mkdirSync(path.dirname(excludedPath), { recursive: true });
  fs.writeFileSync(excludedPath, `${sitemapCore.excludedPlaceUrls.join('\n')}\n`, 'utf-8');
  fs.writeFileSync(path.join(publicDir, 'sitemap-core.xml'), sitemapCore.xml, 'utf-8');
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapIndex, 'utf-8');
  fs.writeFileSync(path.join(publicDir, 'rss.xml'), rssKo, 'utf-8');
  fs.writeFileSync(path.join(publicDir, 'rss-en.xml'), rssEn, 'utf-8');

  const urlCount = (sitemapCore.xml.match(/<url>/g) || []).length;
  console.log('✅ Sitemap 생성 완료: public/sitemap.xml (index) + sitemap-core.xml');
  console.log(
    `   - core ${urlCount}개 URL (korea 허브 ${koreaHubRoutes.length}); excluded place ${sitemapCore.excludedPlaceUrls.length}; blog → /sitemap-blog.xml (live); festivals → /sitemap-festivals.xml (live)`,
  );
  console.log('✅ RSS 피드 생성 완료: public/rss.xml · public/rss-en.xml');
  console.log('   - 최근 50개 여행지 · gallery canonical 링크');
  console.log('');
  console.log('📌 네이버 서치어드바이저 제출 정보:');
  console.log(`   - Sitemap URL: ${baseUrl}/sitemap.xml`);
  console.log(`   - RSS URL (KO): ${baseUrl}/rss.xml`);
  console.log(`   - RSS URL (EN): ${baseUrl}/rss-en.xml`);
}

main().catch((error) => {
  console.error('❌ 파일 생성 실패:', error.message);
  process.exit(1);
});
