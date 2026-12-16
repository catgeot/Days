/**
 * GAT-205 QA captures — full-page scroll height, 390 DPR2 + 1280.
 * Usage: OUT_DIR=/path LABEL=after node scripts/capture-gat205-menu-tabs.mjs
 * Needs vite on BASE_URL (playwright.config.gat205-menu-tabs.js env).
 */
import { chromium, devices } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5248';
const OUT_DIR = process.env.OUT_DIR || '/opt/cursor/artifacts/gat205-menu-tabs/after';
const LABEL = process.env.LABEL || 'after';

async function fullPageShot(page, name) {
  const path = join(OUT_DIR, `${LABEL}-${name}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function viewportShot(page, name, width, height = 844) {
  await page.setViewportSize({ width, height });
  const path = join(OUT_DIR, `${LABEL}-${name}-${width}.png`);
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width, height: Math.min(height, 8440) },
  });
  return path;
}

async function galleryMenuStates(page, slug, lang, prefix) {
  const q = lang === 'en' ? 'en' : 'ko';
  await page.goto(`${BASE_URL}/place/${slug}?lang=${q}`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page.locator('[data-place-gallery-scroll]').first().waitFor({ timeout: 60_000 });
  await page.locator('[data-place-gallery-mobile-overview]').first().waitFor({ timeout: 60_000 });
  const shots = [];
  shots.push(await fullPageShot(page, `${prefix}-gallery-expanded`));
  shots.push(await viewportShot(page, `${prefix}-gallery-expanded`, 390));
  shots.push(await viewportShot(page, `${prefix}-gallery-expanded`, 1280, 900));

  const collapsed = await page
    .locator('[data-place-gallery-scroll]')
    .evaluate(async (el) => {
      for (let i = 0; i < 8; i += 1) {
        el.scrollTop += 80;
        el.dispatchEvent(new Event('scroll', { bubbles: true }));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      return el.scrollTop;
    });
  const more = page.getByTestId('place-floating-more');
  if (await more.isVisible().catch(() => false)) {
    shots.push(await viewportShot(page, `${prefix}-gallery-collapsed`, 390));
    shots.push(await viewportShot(page, `${prefix}-gallery-collapsed`, 1280, 900));
  } else {
    shots.push(
      `skip-collapsed-${prefix}-scrollTop-${collapsed}`,
    );
  }

  if (process.env.SKIP_TAB_SHOTS !== '1') {
    for (const [tab, file] of [
      ['여행 스케치', 'wiki'],
      ['유튜브 영상', 'video'],
      ['리뷰', 'reviews'],
    ]) {
      await page
        .locator('[data-place-header-secondary-tabs]')
        .getByRole('button', { name: tab })
        .or(page.locator('[data-place-header-secondary-tabs]').getByRole('link', { name: tab }))
        .first()
        .click();
      await page.waitForTimeout(800);
      shots.push(await viewportShot(page, `${prefix}-tab-${file}`, 390));
    }
  }
  return shots;
}

const browser = await chromium.launch();
const context = await browser.newContext({
  locale: 'ko-KR',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
await mkdir(OUT_DIR, { recursive: true });

const manifest = { label: LABEL, baseURL: BASE_URL, shots: [] };
manifest.shots.push(...(await galleryMenuStates(page, 'chuncheon', 'ko', 'chuncheon')));
manifest.shots.push(...(await galleryMenuStates(page, 'prague', 'ko', 'prague')));

await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE_URL}/place/prague?lang=en`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-place-gallery-scroll]').first().waitFor({ timeout: 60_000 });
manifest.shots.push(await viewportShot(page, 'prague-en-gallery', 390));

await writeFile(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
await browser.close();
console.log(JSON.stringify(manifest, null, 2));