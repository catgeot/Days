/**
 * GAT-219 live probes (read-only). Blocks DB write RPCs; logs blocked POST count.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = __dirname;
const BASE = 'https://www.gateo.kr';
const BLOCK_SUFFIXES = [
  'increment_place_stats',
  'record_place_visit',
  'upsert_search_dictionary',
  'bump_search_dictionary_served',
];

const blocked = { count: 0, paths: [] };

async function installSafeRouting(context) {
  await context.route('**/*', async (route) => {
    const req = route.request();
    const method = req.method().toUpperCase();
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      const url = req.url();
      if (BLOCK_SUFFIXES.some((s) => url.includes(s))) {
        blocked.count += 1;
        blocked.paths.push(`${method} ${new URL(url).pathname}`);
        return route.abort();
      }
    }
    return route.continue();
  });
}

async function clipShot(page, name, width) {
  const height = width === 390 ? 844 : 900;
  await page.setViewportSize({ width, height });
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, clip: { x: 0, y: 0, width, height } });
  return p;
}

async function probeExploreOutside(page, width) {
  const tag = `explore-outside-${width}`;
  await page.goto(`${BASE}/explore?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  const input = page.locator('input[placeholder]:visible').first();
  await input.waitFor({ state: 'visible', timeout: 90_000 });
  await input.fill('로마');
  await page.locator('[data-explore-spot-slug="rome"]').first().waitFor({ timeout: 60_000 });
  await input.click();
  await page.waitForTimeout(300);
  let popVisible = await page.locator('[data-search-popover]').isVisible().catch(() => false);
  if (!popVisible) {
    await input.focus();
    await input.press('ArrowDown').catch(() => {});
    await page.waitForTimeout(400);
    popVisible = await page.locator('[data-search-popover]').isVisible().catch(() => false);
  }
  if (!popVisible) {
    await clipShot(page, `${tag}-no-popover.png`, width);
    return { popoverOpen: false, closedAfterOutsideTap: null };
  }
  const popBox = await page.locator('[data-search-popover]').boundingBox();
  const tapX = Math.max(8, (popBox?.x ?? 20) - 30);
  const tapY = (popBox?.y ?? 200) + 40;
  if (width === 390) await page.touchscreen.tap(tapX, tapY);
  else await page.mouse.click(tapX, tapY);
  await page.waitForTimeout(400);
  const closed = (await page.locator('[data-search-popover]').count()) === 0;
  await clipShot(page, `${tag}-after-outside-tap.png`, width);
  return { popoverOpen: true, closedAfterOutsideTap: closed };
}

async function probeParisToolbar(page, width) {
  const tag = `paris-toolbar-${width}`;
  await page.goto(`${BASE}/place/paris?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.getByRole('button', { name: /파리/ }).first().waitFor({ timeout: 90_000 });
  const metrics = await page.evaluate(() => {
    const slot = document.querySelector('[data-place-overview-menu-slot]');
    const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
    const galleryScroll = document.querySelector('[data-place-gallery-scroll]');
    const imgs = galleryScroll ? galleryScroll.querySelectorAll('img').length : 0;
    return {
      dock: toolbar?.getAttribute('data-floating-dock') ?? null,
      inSlot: Boolean(slot && toolbar && slot.contains(toolbar)),
      galleryImgCount: imgs,
    };
  });
  await clipShot(page, `${tag}.png`, width);
  return metrics;
}

async function probeKhaoPickup(page, width) {
  const tag = `khao-lak-pickup-${width}`;
  await page.goto(`${BASE}/place/khao-lak?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.getByText('카오락').first().waitFor({ timeout: 90_000 });
  const airport = page.locator('[data-local-info-row="airport"]:visible');
  await airport.scrollIntoViewIfNeeded().catch(() => {});
  const rowCount = await airport.locator('[data-airport-pickup-row]').count();
  await clipShot(page, `${tag}.png`, width);
  return { airportVisible: await airport.isVisible().catch(() => false), pickupRowCount: rowCount };
}

async function probeHomeMonthlyBack(page, width) {
  const tag = `home-monthly-back-${width}`;
  if (width !== 390) return { skipped: 'webkit-390-only in nightly assertion' };
  await page.goto(`${BASE}/?home_monthly_switch=1&lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  const entry = page.getByRole('link', { name: /여행지/ }).first();
  await entry.waitFor({ state: 'visible', timeout: 60_000 });
  await entry.click();
  await page.waitForURL(/\/explore/, { timeout: 30_000 });
  const card = page.getByTestId('explore-v2-monthly-section').locator('[data-testid^="explore-v2-monthly-card-"]').first();
  await card.click();
  await page.waitForURL(/\/place\//, { timeout: 60_000 });
  await page.goBack();
  await page.waitForTimeout(800);
  const pathname = new URL(page.url()).pathname;
  await clipShot(page, `${tag}-after-goBack.png`, width);
  return { pathnameAfterBack: pathname, matchesStaleTest: pathname === '/' };
}

async function runViewport(browserType, width) {
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    deviceScaleFactor: 1,
    isMobile: width === 390,
    hasTouch: width === 390,
    locale: 'ko-KR',
  });
  await installSafeRouting(context);
  const page = await context.newPage();
  const engine = browserType.name();
  const results = {
    engine,
    width,
    exploreOutside: await probeExploreOutside(page, width),
    parisToolbar: await probeParisToolbar(page, width),
    khaoPickup: await probeKhaoPickup(page, width),
    homeMonthlyBack: await probeHomeMonthlyBack(page, width),
  };
  await browser.close();
  return results;
}

const version = await fetch(`${BASE}/version.json`).then((r) => r.json());
const runs = [];
for (const [browserType, widths] of [
  [chromium, [390, 1280]],
  [webkit, [390, 1280]],
]) {
  for (const w of widths) {
    runs.push(await runViewport(browserType, w));
  }
}

const payload = {
  liveBuildId: version.buildId,
  liveBuiltAt: version.builtAt,
  nightlySha: '32ab29a7a6df01f2a9d64c70c686007c92397533',
  blockedPostCount: blocked.count,
  blockedPostPaths: blocked.paths,
  runs,
};
fs.writeFileSync(path.join(OUT, 'live-probe-results.json'), JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));