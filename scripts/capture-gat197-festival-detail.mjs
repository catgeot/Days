/**
 * GAT-197 artifact captures — local preview or BASE_URL.
 *   BASE_URL=http://127.0.0.1:4173 node scripts/capture-gat197-festival-detail.mjs
 */
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.env.GAT197_OUT || '/opt/cursor/artifacts/gat197-festival-detail';
const baseUrl = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const festivals = [
  { id: '507599', slug: '507599' },
  { id: '637693', slug: '637693' },
];

const viewports = [
  { tag: '390', width: 390, height: 844, browser: webkit },
  { tag: '1280', width: 1280, height: 800, browser: chromium },
];

mkdirSync(outDir, { recursive: true });

async function dismissHints(page) {
  const loc = page.getByRole('button', { name: /위치|location|확인/i }).first();
  if (await loc.isVisible().catch(() => false)) await loc.click().catch(() => {});
}

async function openFestival(page, id) {
  await page.goto(`${baseUrl}/korea?festival=${id}&qa=1`, { waitUntil: 'domcontentloaded' });
  await dismissHints(page);
  const sheet = page.locator('[role="dialog"][aria-labelledby="korea-festival-sheet-title"]');
  await sheet.waitFor({ state: 'visible', timeout: 120_000 });
  return sheet;
}

async function shot(page, name) {
  const path = join(outDir, name);
  await page.screenshot({ path, clip: { x: 0, y: 0, width: page.viewportSize().width, height: page.viewportSize().height } });
  return path;
}

async function overviewCapture(page, sheet, prefix) {
  const overview = sheet.locator('[data-festival-detail-overview]');
  await overview.scrollIntoViewIfNeeded({ timeout: 60_000 });
  await shot(page, `${prefix}-overview.png`);
  const metrics = await page.evaluate(() => {
    const overviewEl = document.querySelector('[data-festival-detail-overview]');
    const body = overviewEl?.querySelector('[data-festival-overview-body]');
    return {
      hasClamp: Boolean(body?.classList.contains('line-clamp-3')),
      toggleCount: overviewEl?.querySelectorAll('button').length ?? 0,
    };
  });
  return metrics;
}

async function nearbyHeaderText(page) {
  return page.evaluate(() => {
    const h = document.querySelector('[data-nearby-heading]');
    const section = document.querySelector('[data-festival-section="nearAttractions"]');
    const bands = [...(section?.querySelectorAll('[data-nearby-group-title]') || [])].map((el) =>
      el.textContent?.trim(),
    );
    const chips = [...(section?.querySelectorAll('[data-nearby-distance-band]') || [])].map((el) =>
      el.textContent?.replace(/\s+/g, ' ').trim(),
    );
    return { heading: h?.textContent?.replace(/\s+/g, ' ').trim() || '', bands, chips };
  });
}

async function nearbyCaptures(page, sheet, prefix) {
  const section = page.locator('[data-festival-section="nearAttractions"]');
  await section.scrollIntoViewIfNeeded({ timeout: 90_000 });
  await section.locator('.animate-spin').waitFor({ state: 'detached', timeout: 90_000 }).catch(() => {});
  const beforeMore = await nearbyHeaderText(page);
  await shot(page, `${prefix}-nearby-before-more.png`);
  const more = section.locator('[data-festival-near-scenic-more]:not([disabled])').first();
  if (await more.count()) {
    await more.dispatchEvent('click');
    await page.waitForTimeout(400);
  }
  const afterOne = await nearbyHeaderText(page);
  await shot(page, `${prefix}-nearby-after-more.png`);
  let guard = 0;
  while ((await more.count()) && guard < 12) {
    await more.dispatchEvent('click');
    await page.waitForTimeout(300);
    guard += 1;
  }
  const afterAll = await nearbyHeaderText(page);
  await shot(page, `${prefix}-nearby-after-all.png`);
  return { beforeMore, afterOne, afterAll };
}

async function galleryPosterCaptures(page, sheet, prefix) {
  const scroller = sheet.locator('[data-festival-hero-thumbs-scroller]');
  await scroller.waitFor({ state: 'visible', timeout: 60_000 });
  const count = await scroller.locator('button[role="option"]').count();
  const posterShots = [];
  for (let i = Math.max(0, count - 3); i < count; i += 1) {
    await scroller.locator('button[role="option"]').nth(i).click();
    await page.waitForTimeout(200);
    const expand = sheet.getByRole('button', { name: /사진 확대보기|expand/i });
    if (await expand.isVisible().catch(() => false)) {
      await expand.click();
      const lightbox = page.getByRole('dialog', { name: /사진 확대보기|Photo/i });
      await lightbox.waitFor({ state: 'visible', timeout: 15_000 });
      const caption = await lightbox.locator('[data-festival-lightbox-caption]').textContent().catch(() => '');
      const file = `${prefix}-poster-${i + 1}.png`;
      await shot(page, file);
      posterShots.push({ index: i + 1, file, caption: (caption || '').trim() });
      await page.keyboard.press('Escape');
    }
  }
  return posterShots;
}

/** @type {Record<string, unknown>} */
const report = { baseUrl, captures: [] };

for (const vp of viewports) {
  const browser = await vp.browser.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    isMobile: vp.tag === '390',
    hasTouch: vp.tag === '390',
  });
  const page = await context.newPage();
  for (const fest of festivals) {
    const sheet = await openFestival(page, fest.id);
    const prefix = `${fest.slug}-after-${vp.tag}`;
    const overview = await overviewCapture(page, sheet, prefix);
    const nearby = await nearbyCaptures(page, sheet, prefix);
    const posters = await galleryPosterCaptures(page, sheet, prefix);
    report.captures.push({ festival: fest.id, viewport: vp.tag, overview, nearby, posters });
  }
  await browser.close();
}

console.log(JSON.stringify(report, null, 2));