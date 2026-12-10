/**
 * 390×844 DPR2 — blog 404 title · explore 다대포 · place hero 비교.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { enrichSearchCandidateScenicMedia } from '../src/pages/Home/lib/koreaLocalScenicLists.js';
import {
  attractionToSuggestion,
  resolveCityAttractionHub,
} from '../src/pages/Home/lib/cityAttractionHubs.js';
import { getPlaceOgImageUrl, isGenericPlaceOgImageUrl } from '../src/pages/Home/lib/placeSeoOg.js';

const OUT = '/opt/cursor/artifacts';
const WIDTH = 390;
const HEIGHT = 844;
const PREVIEW_ORIGIN = 'https://127.0.0.1:4173';

function logResolvedUrls() {
  const hub = resolveCityAttractionHub('saha');
  const attraction = hub.attractions.find((a) => a.name.includes('다대포해수욕장'));
  const sug = attractionToSuggestion(hub, attraction);
  const enriched = enrichSearchCandidateScenicMedia(sug);
  const pool = getPlaceOgImageUrl({ slug: 'saha-dadaepo-beach', ...attraction });
  return {
    attractionThumbnail: attraction.thumbnail,
    attractionContentId: attraction.contentId,
    searchCardThumb: enriched.thumbUrl || enriched.imageUrl || '',
    getPlaceOgImageUrl_pool: pool,
    getPlaceOgImageUrl_isGeneric: isGenericPlaceOgImageUrl(pool),
  };
}

async function screenshotExplore(page, fileName) {
  await page.goto(`${PREVIEW_ORIGIN}/explore?lang=ko`, { waitUntil: 'domcontentloaded' });
  const search = page.getByRole('textbox', { name: /예: 속초|e\.g\. Sokcho/i }).first();
  await search.waitFor({ state: 'visible', timeout: 60_000 });
  await search.fill('다대포');
  await search.press('Enter');
  await page.waitForTimeout(6000);
  const card = page
    .locator('[data-search-result-card][data-search-result-name*="다대포해수욕장"]')
    .first();
  await card.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
  await page.screenshot({
    path: join(OUT, `${fileName}.png`),
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  });
}

async function screenshotPlaceHero(page, fileName) {
  await page.goto(`${PREVIEW_ORIGIN}/place/saha-dadaepo-beach/gallery?lang=ko`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForTimeout(8000);
  const firstTour = page.locator('img[src*="visitkorea.or.kr"]').first();
  await firstTour.waitFor({ state: 'visible', timeout: 45_000 }).catch(() => {});
  const heroSrc = (await firstTour.getAttribute('src')) || '';
  await writeFile(join(OUT, `${fileName}-hero-src.txt`), heroSrc, 'utf8');
  await page.screenshot({
    path: join(OUT, `${fileName}.png`),
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  });
  return heroSrc;
}

async function screenshotBlogNotFound(page, fileName) {
  await page.goto(`${PREVIEW_ORIGIN}/blog/e/not-a-real-slug-qa?lang=ko`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForTimeout(2500);
  const title = await page.evaluate(() => document.title);
  await writeFile(join(OUT, `${fileName}-title.txt`), title, 'utf8');
  await page.screenshot({
    path: join(OUT, `${fileName}.png`),
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const resolved = logResolvedUrls();
  await writeFile(join(OUT, 'dadaepo-resolved-urls.json'), JSON.stringify(resolved, null, 2), 'utf8');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  try {
    await screenshotBlogNotFound(page, 'blog-editorial-not-found-390');
    await screenshotExplore(page, 'explore-dadaepo-after-390');
    const heroSrc = await screenshotPlaceHero(page, 'place-dadaepo-hero-390');
    resolved.previewPlaceHeroSrc = heroSrc;
    await writeFile(join(OUT, 'dadaepo-resolved-urls.json'), JSON.stringify(resolved, null, 2), 'utf8');
  } finally {
    await browser.close();
  }
  console.log('resolved', resolved);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});