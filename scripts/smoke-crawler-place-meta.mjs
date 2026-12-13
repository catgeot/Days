#!/usr/bin/env node
/**
 * Crawler HTML — hub + all TRAVEL_SPOTS place meta inject smoke (Googlebot + portal UAs).
 *
 *   npm run smoke:crawler-place-meta
 *
 * #3: TRAVEL_SPOTS slug count · santorini/hawaii/cancun in meta · body semantic HTML · kakao/daum/slack bots
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isCrawlerRequest } from '../src/edge/botDetect.js';
import { injectCrawlerMetaIntoHtml } from '../src/edge/injectCrawlerMeta.js';
import {
  getCrawlerMetaKind,
  getCrawlerPlaceMetaSlugCount,
  parseCrawlerPath,
  parseCrawlerPlacePath,
  resolveCrawlerMeta,
} from '../src/edge/resolveCrawlerMeta.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const GOOGLEBOT_UA =
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const EXPECTED_SLUG_COUNT = 275;

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error(`FAIL  ${msg}`);
    return false;
  }
  console.log(`OK    ${msg}`);
  return true;
}

function googlebotRequest(pathname, locale = 'ko') {
  const suffix = locale === 'en' ? '?lang=en' : '';
  return new Request(`https://www.gateo.kr${pathname}${suffix}`, {
    headers: { 'user-agent': GOOGLEBOT_UA },
  });
}

function uaRequest(ua, pathname = '/place/tokyo/gallery') {
  return new Request(`https://www.gateo.kr${pathname}`, {
    headers: { 'user-agent': ua },
  });
}

assert(
  getCrawlerPlaceMetaSlugCount() === EXPECTED_SLUG_COUNT,
  `crawler meta covers all TRAVEL_SPOTS (${EXPECTED_SLUG_COUNT} slugs)`,
);

const tokyoGalleryKo = resolveCrawlerMeta('/place/tokyo/gallery', 'ko');
assert(Boolean(tokyoGalleryKo?.title), 'tokyo gallery KO meta resolved');
assert(/도쿄|東京|tokyo/i.test(tokyoGalleryKo.title), 'tokyo gallery KO title localized');
assert(tokyoGalleryKo.slug === 'tokyo', 'tokyo gallery meta includes slug');
assert(Boolean(tokyoGalleryKo.countryName), 'tokyo gallery meta includes countryName');

const tokyoGalleryEn = resolveCrawlerMeta('/place/tokyo/gallery', 'en');
assert(/Tokyo/i.test(tokyoGalleryEn.title), 'tokyo gallery EN title');
assert(tokyoGalleryEn.canonicalUrl.includes('lang=en'), 'tokyo gallery EN canonical has lang=en');

const tokyoBaseKo = resolveCrawlerMeta('/place/tokyo', 'ko');
assert(tokyoBaseKo?.canonicalUrl === 'https://www.gateo.kr/place/tokyo', 'tokyo base canonical is itself');
assert(!String(tokyoBaseKo?.title || '').includes('갤러리'), 'tokyo base title is not the gallery title');
assert(tokyoGalleryKo.canonicalUrl === 'https://www.gateo.kr/place/tokyo/gallery', 'gallery canonical unchanged');
const parisBaseKo = resolveCrawlerMeta('/place/paris', 'ko');
assert(parisBaseKo?.canonicalUrl === 'https://www.gateo.kr/place/paris', 'paris base canonical');
assert(parisBaseKo?.title === '파리 여행 — 명소·플래너·AI 도슨트', 'paris base title');
const parisGalleryKo = resolveCrawlerMeta('/place/paris/gallery', 'ko');
assert(parisGalleryKo?.canonicalUrl === 'https://www.gateo.kr/place/paris/gallery', 'paris gallery canonical unchanged');
assert(String(parisGalleryKo?.title || '').includes('갤러리'), 'paris gallery title unchanged');
for (const tab of ['reviews', 'video', 'events']) {
  const alias = resolveCrawlerMeta(`/place/paris/${tab}`, 'ko');
  assert(alias?.canonicalUrl === `https://www.gateo.kr/place/paris/${tab}`, `paris ${tab} canonical is the tab URL`);
  assert(alias?.title === parisBaseKo.title, `paris ${tab} title matches place root`);
  assert(alias?.description === parisBaseKo.description, `paris ${tab} description matches place root`);
  assert(parseCrawlerPath(`/place/paris/${tab}`)?.kind === 'place-base', `paris ${tab} parsed as place root`);
}
assert(resolveCrawlerMeta('/place/hwaseong-fortress/reviews', 'ko') == null, 'non-catalog alias has no bundled meta');
assert(parseCrawlerPath('/place/hwaseong-fortress/reviews')?.kind === 'place-base', 'non-catalog alias still parsed');
assert(parseCrawlerPath('/place/paris/not-a-tab') == null, 'unknown place tab stays out of crawler scope');

const angkorPlanner = resolveCrawlerMeta('/place/angkor-wat/planner', 'en');
assert(/Angkor Wat/i.test(angkorPlanner.title), 'angkor planner EN title');
assert(/trip|travel|plan/i.test(angkorPlanner.description), 'angkor planner EN description');

const HOME_KO_INJECTED_TITLE = 'GATEO | 세상의 모든 여행지, 여행을 시작하는 첫 번째 문';
const HOME_EN_INJECTED_TITLE = 'GATEO | Every destination in the world, the first door to start your trip';

const homeKo = resolveCrawlerMeta('/', 'ko');
assert(/세상의 모든 여행지|첫 번째 문/i.test(homeKo.title), 'home KO title');
assert(homeKo.seoTitleBrandFirst === true, 'home KO uses brand-first crawler title');
assert(homeKo.description.includes('여행지 중심'), 'home KO description');

const homeEn = resolveCrawlerMeta('/', 'en');
assert(/Every destination|first door/i.test(homeEn.title), 'home EN title');
assert(homeEn.seoTitleBrandFirst === true, 'home EN uses brand-first crawler title');
assert(homeEn.canonicalUrl.includes('lang=en'), 'home EN canonical');

const koreaKo = resolveCrawlerMeta('/korea', 'ko');
assert(koreaKo.title.includes('축제'), 'korea KO title');
assert(koreaKo.description.includes('축제'), 'korea KO description');

const koreaEn = resolveCrawlerMeta('/korea', 'en');
assert(/Korea festivals/i.test(koreaEn.title), 'korea EN title');
assert(koreaEn.canonicalUrl.endsWith('/korea?lang=en'), 'korea EN canonical');

const scenicKo = resolveCrawlerMeta('/korea/theme/scenic', 'ko');
assert(scenicKo.title.includes('명승'), 'scenic KO title');
assert(scenicKo.description.includes('명승'), 'scenic KO description');
assert(scenicKo.canonicalUrl.endsWith('/korea/theme/scenic'), 'scenic KO canonical');

const scenicEn = resolveCrawlerMeta('/korea/theme/scenic', 'en');
assert(/scenic/i.test(scenicEn.title), 'scenic EN title');
assert(scenicEn.canonicalUrl.includes('/korea/theme/scenic?lang=en'), 'scenic EN canonical');

const exploreKo = resolveCrawlerMeta('/explore', 'ko');
assert(/세상의 모든 여행지|첫 번째 문/i.test(exploreKo.title), 'explore KO title matches home default');
assert(exploreKo.canonicalUrl.endsWith('/explore'), 'explore KO canonical');

const exploreEn = resolveCrawlerMeta('/explore', 'en');
assert(/Every destination|first door/i.test(exploreEn.title), 'explore EN title');
assert(exploreEn.canonicalUrl.includes('/explore?lang=en'), 'explore EN canonical');

assert(parseCrawlerPlacePath('/place/tokyo/video') === null, 'video is not an indexed place-tab');
assert(parseCrawlerPath('/place/tokyo/video')?.kind === 'place-base', 'video alias parses as place root');
const phuketGalleryKo = resolveCrawlerMeta('/place/phuket/gallery', 'ko');
assert(Boolean(phuketGalleryKo?.title), 'phuket tier2 gallery KO meta resolved');
assert(/푸켓|Phuket/i.test(phuketGalleryKo.title), 'phuket gallery KO title localized');
assert(Boolean(phuketGalleryKo?.ogImage), 'phuket gallery meta includes ogImage');
assert(phuketGalleryKo.ogImage.startsWith('https://images.unsplash.com/'), 'phuket ogImage is slug pool URL');
assert(
  phuketGalleryKo.ogImage !== 'https://www.gateo.kr/og-image.png',
  'phuket ogImage not global default',
);

const phuketBaseKo = resolveCrawlerMeta('/place/phuket', 'ko');
assert(phuketBaseKo?.canonicalUrl === 'https://www.gateo.kr/place/phuket', 'phuket base canonical is itself');
assert(!String(phuketBaseKo?.title || '').includes('갤러리'), 'phuket base title is not the gallery title');

const seychellesGalleryKo = resolveCrawlerMeta('/place/seychelles/gallery', 'ko');
assert(Boolean(seychellesGalleryKo?.title), 'seychelles tier2 pop79 gallery KO meta resolved');
assert(/세이셸|Seychelles/i.test(seychellesGalleryKo.title), 'seychelles gallery KO title localized');
assert(Boolean(seychellesGalleryKo?.ogImage), 'seychelles gallery meta includes ogImage');

const hamburgGalleryKo = resolveCrawlerMeta('/place/hamburg/gallery', 'ko');
assert(Boolean(hamburgGalleryKo?.title), 'hamburg tier2 pop76 batch3 gallery KO meta resolved');
assert(/함부르크|Hamburg/i.test(hamburgGalleryKo.title), 'hamburg gallery KO title localized');
assert(Boolean(hamburgGalleryKo?.ogImage), 'hamburg gallery meta includes ogImage');

const boholGalleryKo = resolveCrawlerMeta('/place/bohol/gallery', 'ko');
assert(Boolean(boholGalleryKo?.title), 'bohol tier2 pop70–79 batch4 gallery KO meta resolved');
assert(/보홀|Bohol/i.test(boholGalleryKo.title), 'bohol gallery KO title localized');
assert(Boolean(boholGalleryKo?.ogImage), 'bohol gallery meta includes ogImage');

const santoriniGalleryKo = resolveCrawlerMeta('/place/santorini/gallery', 'ko');
assert(Boolean(santoriniGalleryKo?.title), 'santorini pop<70 gallery KO meta resolved');
assert(/산토리니|Santorini/i.test(santoriniGalleryKo.title), 'santorini gallery KO title localized');

const hawaiiGalleryKo = resolveCrawlerMeta('/place/hawaii/gallery', 'ko');
assert(Boolean(hawaiiGalleryKo?.title), 'hawaii gallery KO meta resolved');
assert(/하와이|Hawaii/i.test(hawaiiGalleryKo.title), 'hawaii gallery KO title localized');

const cancunGalleryKo = resolveCrawlerMeta('/place/cancun/gallery', 'ko');
assert(Boolean(cancunGalleryKo?.title), 'cancun gallery KO meta resolved');
assert(/칸쿤|Cancun/i.test(cancunGalleryKo.title), 'cancun gallery KO title localized');

const tokyoPlannerKo = resolveCrawlerMeta('/place/tokyo/planner', 'ko');
assert(/ICN.*HND|인천.*HND/i.test(tokyoPlannerKo.description), 'tokyo tier1 planner crawler desc includes ICN→HND');
assert(/항공|직항/.test(tokyoPlannerKo.description), 'tokyo planner crawler desc mentions flight route');
assert(/ICN.*HND|항공/.test(tokyoPlannerKo.keywords), 'tokyo planner crawler keywords include flight route');

const phuketPlannerKo = resolveCrawlerMeta('/place/phuket/planner', 'ko');
assert(/ICN.*HKT|인천.*HKT/i.test(phuketPlannerKo.description), 'phuket tier2 planner crawler desc includes ICN→HKT');
assert(/푸켓.*항공|항공 경로/.test(phuketPlannerKo.keywords.replace(/\s/g, '')), 'phuket planner crawler flight keywords');
assert(/MOONi|무니/.test(phuketPlannerKo.description), 'phuket planner crawler desc mentions MOONi');

const tokyoWikiKo = resolveCrawlerMeta('/place/tokyo/wiki', 'ko');
assert(Boolean(tokyoWikiKo?.title), 'tokyo wiki KO meta resolved');
assert(/도쿄|스케치/.test(tokyoWikiKo.title), 'tokyo wiki KO title has sketch intent');
assert(/로컬 왓슨|현지 팁/.test(tokyoWikiKo.description), 'tokyo wiki crawler desc includes Local Watson');
assert(/자유여행/.test(tokyoWikiKo.keywords), 'tokyo wiki crawler keywords include 자유여행');
assert(parseCrawlerPath('/place/tokyo/wiki')?.tab === 'wiki', 'wiki path parsed as wiki tab');

assert(parseCrawlerPath('/korea').kind === 'hub', 'korea parsed as hub');
assert(parseCrawlerPath('/korea/theme/scenic').kind === 'hub', 'scenic parsed as hub');
assert(parseCrawlerPath('/explore').kind === 'hub', 'explore parsed as hub');
assert(parseCrawlerPath('/blog').kind === 'hub', 'blog parsed as hub');
assert(parseCrawlerPath('/blog/curation').kind === 'hub', 'curation parsed as hub');
assert(parseCrawlerPath('/explore/asia') === null, 'explore single-segment path not in crawler scope');
assert(parseCrawlerPath('/explore/asia/paradise')?.kind === 'explore-category', 'explore category parsed');
assert(parseCrawlerPath('/explore/asia/island') === null, 'explore island category not in SEO SSOT');
assert(getCrawlerMetaKind('/explore/asia/paradise') === 'explore-category', 'explore category kind tag');
assert(getCrawlerMetaKind('/place/tokyo') === 'tier1-place-base', 'base path kind tag');
assert(getCrawlerMetaKind('/') === 'home', 'home kind tag');
assert(getCrawlerMetaKind('/korea') === 'korea', 'korea kind tag');
assert(getCrawlerMetaKind('/korea/theme/scenic') === 'scenic', 'scenic kind tag');
assert(getCrawlerMetaKind('/korea/theme/courses') === 'courses', 'courses kind tag');
const coursesKo = resolveCrawlerMeta('/korea/theme/courses', 'ko');
assert(coursesKo?.canonicalUrl === 'https://www.gateo.kr/korea/theme/courses', 'courses KO canonical');
assert(coursesKo.title.includes('여행코스'), 'courses KO title');
const coursesEn = resolveCrawlerMeta('/korea/theme/courses', 'en');
assert(coursesEn?.canonicalUrl.includes('/korea/theme/courses?lang=en'), 'courses EN canonical');
assert(getCrawlerMetaKind('/explore') === 'explore', 'explore kind tag');
assert(getCrawlerMetaKind('/blog') === 'blog', 'blog kind tag');
assert(getCrawlerMetaKind('/blog/curation') === 'curation', 'curation kind tag');

const blogKo = resolveCrawlerMeta('/blog', 'ko');
assert(Boolean(blogKo?.title && blogKo.description), 'blog crawler meta resolved');
assert(/여행 블로그/.test(blogKo.keywords), 'blog crawler keywords include 여행 블로그');
assert(blogKo.canonicalUrl === 'https://www.gateo.kr/blog', 'blog canonical URL');

const curationKo = resolveCrawlerMeta('/blog/curation', 'ko');
assert(/큐레이션|낙원/.test(curationKo.title), 'curation crawler title has intent keywords');
assert(curationKo.canonicalUrl === 'https://www.gateo.kr/blog/curation', 'curation canonical URL');

const botReq = googlebotRequest('/place/tokyo/gallery');
assert(isCrawlerRequest(botReq), 'Googlebot detected on gallery');

const humanReq = new Request('https://www.gateo.kr/place/tokyo/gallery', {
  headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0' },
});
assert(!isCrawlerRequest(humanReq), 'Chrome UA not treated as crawler');

const previewReq = new Request('https://www.gateo.kr/place/tokyo/gallery?crawler=1');
assert(isCrawlerRequest(previewReq), 'crawler=1 preview flag works');

assert(isCrawlerRequest(uaRequest('kakaotalk-scrap/1.0')), 'kakaotalk-scrap detected');
assert(isCrawlerRequest(uaRequest('kakaostory')), 'kakaostory detected');
assert(isCrawlerRequest(uaRequest('Mozilla/5.0 (compatible; Daumoa/4.0; +http://tab.search.daum.net/spider)')), 'daumoa detected');
assert(
  isCrawlerRequest(uaRequest('Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)')),
  'slackbot detected',
);

const exploreAsiaParadiseKo = resolveCrawlerMeta('/explore/asia/paradise', 'ko');
assert(/아시아/.test(exploreAsiaParadiseKo.title) && /휴양|호캉스/.test(exploreAsiaParadiseKo.title), 'explore asia paradise KO title');
assert(/휴양지|호캉스/.test(exploreAsiaParadiseKo.keywords), 'explore asia paradise KO keywords');
assert(exploreAsiaParadiseKo.canonicalUrl.endsWith('/explore/asia/paradise'), 'explore asia paradise KO canonical');

const exploreAsiaParadiseEn = resolveCrawlerMeta('/explore/asia/paradise', 'en');
assert(/Asia/i.test(exploreAsiaParadiseEn.title) && /resort|beach/i.test(exploreAsiaParadiseEn.title), 'explore asia paradise EN title');
assert(exploreAsiaParadiseEn.canonicalUrl.includes('/explore/asia/paradise?lang=en'), 'explore asia paradise EN canonical');

for (const path of ['/', '/korea', '/korea/theme/scenic', '/explore', '/explore/asia/paradise', '/blog', '/blog/curation', '/place/tokyo', '/place/tokyo/gallery', '/place/tokyo/wiki']) {
  const req = googlebotRequest(path);
  assert(isCrawlerRequest(req), `Googlebot on ${path}`);
  assert(Boolean(resolveCrawlerMeta(path, 'ko')), `meta resolved for ${path}`);
}

const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const injectedHome = injectCrawlerMetaIntoHtml(indexHtml, homeKo);
assert(injectedHome.includes('<!-- crawler-meta-injected -->'), 'home injection marker present');
assert(injectedHome.includes(`<title>${HOME_KO_INJECTED_TITLE}</title>`), 'home KO crawler title is brand-first');
assert(!injectedHome.includes(`${homeKo.title} | GATEO`), 'home KO does not use suffix title pattern');
const injectedHomeEn = injectCrawlerMetaIntoHtml(indexHtml, homeEn);
assert(injectedHomeEn.includes(`<title>${HOME_EN_INJECTED_TITLE}</title>`), 'home EN crawler title is brand-first');
assert(!injectedHome.includes('id="crawler-place-body"'), 'home crawler keeps hub body (no place article)');
assert(
  injectedHome.includes('여행지 중심으로 탐색하고 계획하고 기록하는 AI 여행 플랫폼'),
  'home crawler still has home body copy',
);

const injectedTokyo = injectCrawlerMetaIntoHtml(indexHtml, tokyoGalleryKo);
const tokyoInjectedTitle = `${tokyoGalleryKo.title} | GATEO`;
assert(injectedTokyo.includes(tokyoInjectedTitle), 'tokyo title injected in head');
assert(
  /<title>[^<]+ \| GATEO<\/title>/.test(injectedTokyo),
  'place crawler title keeps suffix GATEO pattern',
);
assert(
  injectedTokyo.includes(`content="${tokyoGalleryKo.description.replace(/"/g, '&quot;')}"`) ||
    injectedTokyo.includes(tokyoGalleryKo.description.slice(0, 40)),
  'tokyo description injected',
);
assert(injectedTokyo.includes('rel="canonical"'), 'canonical link injected');
assert(injectedTokyo.includes('hreflang="en"'), 'hreflang alternates injected');
assert(
  injectedTokyo.includes('og:image') && !injectedTokyo.includes('content="https://www.gateo.kr/og-image.png"'),
  'tokyo crawler og:image uses slug-specific URL',
);
assert(
  injectedTokyo.includes('application/ld+json') &&
    injectedTokyo.includes('ImageGallery') &&
    injectedTokyo.includes('ImageObject'),
  'tokyo gallery crawler injects ImageGallery JSON-LD',
);
assert(injectedTokyo.includes('<!-- crawler-body-injected -->'), 'tokyo body injection marker present');
assert(injectedTokyo.includes('id="crawler-place-body"'), 'tokyo body article present');
assert(/<h1>[^<]*도쿄[^<]*<\/h1>/.test(injectedTokyo), 'tokyo body h1 includes place name');
assert(injectedTokyo.includes('여행 가이드'), 'tokyo body h1 includes travel-guide wording');
assert(injectedTokyo.includes('/place/tokyo/planner'), 'tokyo body nav includes planner');
assert(injectedTokyo.includes('/place/tokyo/wiki'), 'tokyo body nav includes wiki');
assert(
  !injectedTokyo.includes('여행지 중심으로 탐색하고 계획하고 기록하는 AI 여행 플랫폼'),
  'tokyo body replaces home duplicate copy',
);
assert(injectedTokyo.includes('type="module"'), 'tokyo crawler HTML still loads SPA bundle');

const injectedSantorini = injectCrawlerMetaIntoHtml(indexHtml, santoriniGalleryKo);
assert(injectedSantorini.includes('산토리니'), 'santorini body includes place name');
assert(injectedSantorini.includes('id="crawler-place-body"'), 'santorini body article present');

const tokyoGalleryKoMeta = resolveCrawlerMeta('/place/tokyo/gallery', 'ko');
assert(Boolean(tokyoGalleryKoMeta?.ogImage), 'tokyo gallery meta includes ogImage');
assert(tokyoGalleryKoMeta.ogImage.startsWith('https://images.unsplash.com/'), 'tokyo ogImage is stable unsplash URL');

const injectedScenic = injectCrawlerMetaIntoHtml(indexHtml, scenicKo);
assert(injectedScenic.includes(`${scenicKo.title} | GATEO`), 'scenic title injected in head');
assert(injectedScenic.includes('rel="canonical"'), 'scenic canonical link injected');

const injectedExploreCategory = injectCrawlerMetaIntoHtml(indexHtml, exploreAsiaParadiseKo);
assert(injectedExploreCategory.includes(`${exploreAsiaParadiseKo.title} | GATEO`), 'explore category title injected in head');
assert(injectedExploreCategory.includes('href="https://www.gateo.kr/explore/asia/paradise"'), 'explore category canonical injected');

const injectedExplore = injectCrawlerMetaIntoHtml(indexHtml, exploreKo);
assert(injectedExplore.includes(`${exploreKo.title} | GATEO`), 'explore title injected in head');
assert(injectedExplore.includes('href="https://www.gateo.kr/explore"'), 'explore canonical injected');

const injectedBlog = injectCrawlerMetaIntoHtml(indexHtml, blogKo);
assert(injectedBlog.includes(`${blogKo.title} | GATEO`), 'blog title injected in head');
assert(injectedBlog.includes('href="https://www.gateo.kr/blog"'), 'blog canonical injected');

const injectedCuration = injectCrawlerMetaIntoHtml(indexHtml, curationKo);
assert(injectedCuration.includes(`${curationKo.title} | GATEO`), 'curation title injected in head');
assert(injectedCuration.includes('href="https://www.gateo.kr/blog/curation"'), 'curation canonical injected');

const middlewareSrc = readFileSync(join(root, 'middleware.js'), 'utf8');
assert(middlewareSrc.includes('injectCrawlerMetaIntoHtml'), 'middleware wires HTML injection');
assert(middlewareSrc.includes('isCrawlerRequest'), 'middleware gates on crawler UA');
assert(middlewareSrc.includes('/korea'), 'middleware matcher includes /korea');
assert(middlewareSrc.includes('/korea/theme/scenic'), 'middleware matcher includes scenic hub');
assert(middlewareSrc.includes('/korea/theme/courses'), 'middleware matcher includes courses hub');
assert(middlewareSrc.includes("'/korea/theme'"), 'middleware matcher includes korea theme redirect');
assert(middlewareSrc.includes('/explore/:continent/:category'), 'middleware matcher includes explore category');
assert(middlewareSrc.includes('/blog/curation'), 'middleware matcher includes curation hub');
assert(middlewareSrc.includes('/blog'), 'middleware matcher includes blog hub');
assert(middlewareSrc.includes('/place/:slug'), 'middleware matcher includes tier1 base');
assert(middlewareSrc.includes('/place/:slug/wiki'), 'middleware matcher includes wiki tab');
assert(middlewareSrc.includes('/place/:slug/reviews'), 'middleware matcher includes reviews alias');
assert(middlewareSrc.includes('/place/:slug/video'), 'middleware matcher includes video alias');
assert(middlewareSrc.includes('/place/:slug/events'), 'middleware matcher includes events alias');
assert(middlewareSrc.includes('/blog/e/:editorialSlug'), 'middleware matcher includes editorial logbook');

const parisEditorialKo = resolveCrawlerMeta('/blog/e/paris-travelogue', 'ko');
assert(Boolean(parisEditorialKo?.canonicalUrl), 'paris editorial crawler meta resolved');
assert(parisEditorialKo.canonicalUrl === 'https://www.gateo.kr/blog/e/paris-travelogue', 'paris editorial canonical');
assert(/오르세|paris/i.test(parisEditorialKo.title), 'paris editorial title localized');
assert(parseCrawlerPath('/blog/e/paris-travelogue')?.kind === 'editorial-logbook', 'editorial path parsed');

const botDetectSrc = readFileSync(join(root, 'src/edge/botDetect.js'), 'utf8');
assert(botDetectSrc.includes('kakaotalk-scrap'), 'botDetect includes kakaotalk-scrap');
assert(botDetectSrc.includes('daumoa'), 'botDetect includes daumoa');
assert(botDetectSrc.includes('slackbot'), 'botDetect includes slackbot');

if (failed > 0) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}

console.log(`\nAll crawler meta smoke checks passed (hub + ${EXPECTED_SLUG_COUNT} places + Googlebot + portal bots).`);
