/**
 * GAT-205 홈 말풍선 QA 증거 캡처 (커밋 제외)
 * OUT_DIR=... BASE_URL=... node scripts/capture-gat205-home-hint-evidence.mjs
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5248';
const OUT_DIR = process.env.OUT_DIR || '/opt/cursor/artifacts/gat205-menu-tabs/after';
const LABEL = process.env.LABEL || 'after';
const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';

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

async function openPlace(page, slug) {
  await page.goto(`${BASE_URL}/place/${slug}?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page
    .locator(
      '[data-place-gallery-scroll], [data-place-gallery-mobile-overview], [data-testid="place-floating-toolbar"]',
    )
    .first()
    .waitFor({ state: 'visible', timeout: 60_000 });
  await page.getByTestId('place-floating-toolbar-home-hint').waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(350);
}

const browser = await chromium.launch();
await mkdir(OUT_DIR, { recursive: true });
const shots = [];

{
  const { page, context } = await newContext(browser, 390);
  await openPlace(page, 'gongsanseong');
  await page.evaluate(() => {
    const el = document.querySelector('[data-place-gallery-scroll]');
    if (el) el.scrollTop = 0;
  });
  await page.waitForTimeout(300);
  shots.push(await shot(page, 'gongsanseong-390-top-fullpage'));
  await context.close();
}

for (const width of [390, 1280]) {
  const { page, context } = await newContext(browser, width);
  await openPlace(page, 'prague');
  if (width < 1024) {
    shots.push(await shot(page, `prague-${width}-menu-expanded`));
    await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
      el.scrollTop = Math.min(el.scrollHeight, 120);
      el.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    await page.waitForTimeout(400);
    const more = page.getByTestId('place-floating-more');
    if (await more.isVisible().catch(() => false)) {
      await more.click().catch(() => {});
      await page.waitForTimeout(350);
    }
    shots.push(await shot(page, `prague-${width}-menu-folded`));
  } else {
    await page.locator('[data-place-gallery-scroll], [data-place-overview-scroll]').first().waitFor({
      timeout: 60_000,
    });
    shots.push(await shot(page, `prague-${width}-gallery`));
  }
  await context.close();
}

{
  const { page, context } = await newContext(browser, 390);
  await openPlace(page, 'gyeongpo-beach');
  shots.push(await shot(page, 'gyeongpo-beach-390-gallery'));
  await context.close();
}

await browser.close();
const manifest = { label: LABEL, baseURL: BASE_URL, evidence: 'home-hint', shots };
await writeFile(join(OUT_DIR, 'manifest-home-hint-evidence.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));