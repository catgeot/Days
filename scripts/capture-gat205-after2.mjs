/**
 * GAT-205 QA after2 — 경포 개요 로딩/도착 + 공산성 390 + 경포 1280 (커밋 제외)
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5248';
const OUT_DIR = process.env.OUT_DIR || '/opt/cursor/artifacts/gat205-menu-tabs/after2';
const LABEL = process.env.LABEL || 'after2';
const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';
const DELAYED_OVERVIEW =
  '경포해변은 강릉 동해안을 대표하는 백사장으로 넓은 해변과 소나무 숲이 어우러진 휴양지입니다.';
const TOUR_DELAY_MS = 10_000;

async function shot(page, filename) {
  const path = join(OUT_DIR, `${LABEL}-${filename}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function newContext(browser, width) {
  const ctx = await browser.newContext({
    viewport: { width, height: width >= 1280 ? 900 : 844 },
    deviceScaleFactor: width < 1024 ? 2 : 1,
  });
  await ctx.addInitScript((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* private */
    }
  }, HOME_HINT_KEY);
  return { page: await ctx.newPage(), context: ctx };
}

async function armDelayedGyeongpoOverview(page) {
  await page.addInitScript(
    ({ overview, waitMs }) => {
      globalThis.__GAT205_TEST_OVERVIEW__ = { delayMs: waitMs, text: overview };
    },
    { overview: DELAYED_OVERVIEW, waitMs: TOUR_DELAY_MS },
  );
}

const browser = await chromium.launch();
await mkdir(OUT_DIR, { recursive: true });
const shots = [];
const metrics = {};

{
  const { page, context } = await newContext(browser, 390);
  await armDelayedGyeongpoOverview(page);
  await page.goto(`${BASE_URL}/place/gyeongpo-beach?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page.getByTestId('place-gallery-overview-skeleton').waitFor({ state: 'visible', timeout: 60_000 });
  await page.getByTestId('place-floating-toolbar-home-hint').waitFor({ state: 'visible', timeout: 15_000 });
  const scenicInGallery = page.locator(
    '[data-place-gallery-scroll] [data-place-gallery-mobile-overview] + [data-testid="place-scenic-gateway"]',
  );
  metrics.scenicTopLoading = await scenicInGallery.evaluate((el) => (
    Math.round(el.getBoundingClientRect().top)
  ));
  shots.push(await shot(page, 'gyeongpo-beach-390-overview-loading'));
  await page.locator('[data-place-gallery-overview-lead]').first().waitFor({ state: 'visible', timeout: 90_000 });
  metrics.scenicTopLoaded = await scenicInGallery.evaluate((el) => (
    Math.round(el.getBoundingClientRect().top)
  ));
  metrics.scenicShiftPx = Math.abs(metrics.scenicTopLoaded - metrics.scenicTopLoading);
  shots.push(await shot(page, 'gyeongpo-beach-390-overview-loaded'));
  await context.close();
}

{
  const { page, context } = await newContext(browser, 390);
  await page.goto(`${BASE_URL}/place/gongsanseong?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page.locator('[data-place-gallery-scroll]').first().waitFor({ state: 'visible', timeout: 60_000 });
  await page.getByTestId('place-floating-toolbar-home-hint').waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {});
  await page.evaluate(() => {
    const el = document.querySelector('[data-place-gallery-scroll]');
    if (el) el.scrollTop = 0;
  });
  await page.waitForTimeout(350);
  shots.push(await shot(page, 'gongsanseong-390-top-fullpage'));
  await context.close();
}

{
  const { page, context } = await newContext(browser, 1280);
  await page.goto(`${BASE_URL}/place/gyeongpo-beach?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page.locator('[data-testid="place-floating-toolbar"]').waitFor({ state: 'visible', timeout: 60_000 });
  await page.getByTestId('place-floating-toolbar-home-hint').waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {});
  shots.push(await shot(page, 'gyeongpo-beach-1280-gallery'));
  await context.close();
}

await browser.close();
const manifest = { label: LABEL, baseURL: BASE_URL, shots, metrics };
await writeFile(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));