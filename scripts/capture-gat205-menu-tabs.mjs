/**
 * GAT-205 QA — fullPage captures only.
 * OUT_DIR=/path LABEL=after BASE_URL=http://127.0.0.1:5248 node scripts/capture-gat205-menu-tabs.mjs
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5248';
const OUT_DIR = process.env.OUT_DIR || '/opt/cursor/artifacts/gat205-menu-tabs/after';
const LABEL = process.env.LABEL || 'after';
const SKIP_TAB_SCREENS = process.env.SKIP_TAB_SCREENS === '1';

async function shot(page, filename) {
  const path = join(OUT_DIR, `${LABEL}-${filename}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function newPageForWidth(browser, width) {
  const dpr = width < 1024 ? 2 : 1;
  const ctx = await browser.newContext({
    viewport: { width, height: width >= 1280 ? 900 : 844 },
    deviceScaleFactor: dpr,
  });
  return { page: await ctx.newPage(), context: ctx };
}

async function openPlace(page, slug, lang) {
  await page.goto(`${BASE_URL}/place/${slug}?lang=${lang}`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page.locator('[data-place-gallery-scroll], [data-place-video-scroll-root], [data-place-wiki-scroll-root], [data-place-reviews-scroll-root]').first().waitFor({ timeout: 60_000 });
}

async function clickHeaderTab(page, name) {
  const scope = page.locator('[data-place-header-secondary-tabs]');
  await scope
    .getByRole('button', { name })
    .or(scope.getByRole('link', { name }))
    .first()
    .click();
}

async function galleryStates(browser, slug, width, prefix) {
  const shots = [];
  const { page, context } = await newPageForWidth(browser, width);
  await openPlace(page, slug, 'ko');
  if (width < 1024) {
    const overview = page.locator('[data-place-gallery-mobile-overview]').first();
    if ((await overview.count()) > 0) {
      await overview.waitFor({ state: 'visible', timeout: 60_000 });
    } else {
      await page.locator('[data-place-gallery-scroll] img').first().waitFor({ state: 'visible', timeout: 60_000 });
    }
  } else {
    await page.locator('[data-place-overview-scroll], [data-place-gallery-scroll]').first().waitFor({ timeout: 60_000 });
  }
  shots.push(await shot(page, `${prefix}-${width}-gallery`));

  await page.locator('[data-place-gallery-scroll]').evaluate(async (el) => {
    el.scrollTop = Math.min(el.scrollHeight, 120);
    el.dispatchEvent(new Event('scroll', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.waitForTimeout(400);
  shots.push(await shot(page, `${prefix}-${width}-menu-folded`));

  const more = page.getByTestId('place-floating-more');
  if (await more.isVisible().catch(() => false)) {
    await more.click().catch(() => {});
    await page.waitForTimeout(350);
  }
  shots.push(await shot(page, `${prefix}-${width}-menu-expanded`));
  await context.close();
  return shots;
}

async function tabScreens390(browser, slug, prefix) {
  const shots = [];
  const { page, context } = await newPageForWidth(browser, 390);
  await openPlace(page, slug, 'ko');
  for (const [label, key] of [
    ['여행 스케치', 'wiki'],
    ['유튜브 영상', 'video'],
    ['리뷰', 'reviews'],
  ]) {
    await clickHeaderTab(page, label);
    await page.waitForTimeout(600);
    shots.push(await shot(page, `${prefix}-390-tab-${key}`));
  }
  await context.close();
  return shots;
}

const browser = await chromium.launch();
await mkdir(OUT_DIR, { recursive: true });

async function gongsanseongTopFullPage390(browser) {
  const { page, context } = await newPageForWidth(browser, 390);
  await openPlace(page, 'gongsanseong', 'ko');
  await page.evaluate(() => {
    const el = document.querySelector('[data-place-gallery-scroll]');
    if (el) el.scrollTop = 0;
  });
  await page.waitForTimeout(400);
  const path = await shot(page, 'gongsanseong-390-top-fullpage');
  await context.close();
  return path;
}

const manifest = { label: LABEL, baseURL: BASE_URL, shots: [] };

manifest.shots.push(await gongsanseongTopFullPage390(browser));
manifest.shots.push(...(await galleryStates(browser, 'gongsanseong', 390, 'gongsanseong')));
manifest.shots.push(...(await galleryStates(browser, 'gyeongpo-beach', 390, 'gyeongpo-beach')));
manifest.shots.push(...(await galleryStates(browser, 'chuncheon', 390, 'chuncheon')));
manifest.shots.push(...(await galleryStates(browser, 'chuncheon', 1280, 'chuncheon')));
manifest.shots.push(...(await galleryStates(browser, 'prague', 390, 'prague')));
manifest.shots.push(...(await galleryStates(browser, 'prague', 1280, 'prague')));
if (!SKIP_TAB_SCREENS) {
  manifest.shots.push(...(await tabScreens390(browser, 'chuncheon', 'chuncheon')));
  manifest.shots.push(...(await tabScreens390(browser, 'prague', 'prague')));

  {
    const { page, context } = await newPageForWidth(browser, 390);
    await openPlace(page, 'prague', 'en');
    await page.locator('[data-place-gallery-mobile-overview]').first().waitFor({ timeout: 60_000 });
    manifest.shots.push(await shot(page, 'prague-en-390-gallery'));
    await context.close();
  }
}

await browser.close();
await writeFile(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));