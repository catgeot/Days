/**
 * GAT-219 fix-b live probes for issues 2·3·4 (blocks write RPCs).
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
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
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
  await page.goto(`${BASE}/explore?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  const input = page.locator('input[placeholder]:visible').first();
  await input.waitFor({ state: 'visible', timeout: 90_000 });
  for (let i = 0; i < 3; i += 1) {
    await input.fill('파리');
    if ((await input.inputValue()) === '로마') break;
  }
  await page.locator('[data-explore-spot-slug="paris"]').first().waitFor({ timeout: 60_000 }).catch(() => {});
  await input.click();
  await page.waitForTimeout(300);
  const popBefore = await page.locator('[data-search-popover]').isVisible().catch(() => false);
  await clipShot(page, `02-explore-before-outside-${width}.png`, width);
  if (!popBefore) {
    return { popoverVisible: false, closedAfterOutsideTap: null };
  }
  const outside = await page.evaluate(() => {
    const inputEl = [...document.querySelectorAll('input[placeholder]')].find(
      (el) => el.getBoundingClientRect().width > 0,
    );
    const rect = inputEl.getBoundingClientRect();
    return [rect.x + rect.width * 0.72, Math.max(10, rect.y - 18)];
  });
  if (width === 390) await page.touchscreen.tap(outside[0], outside[1]);
  else await page.mouse.click(outside[0], outside[1]);
  await page.waitForTimeout(500);
  const closed = (await page.locator('[data-search-popover]').count()) === 0;
  await clipShot(page, `02-explore-after-outside-${width}.png`, width);
  return { popoverVisible: true, closedAfterOutsideTap: closed, outside };
}

async function probeFestivalRegionScroll(page) {
  await page.goto(`${BASE}/korea/?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.getByRole('heading', { name: /한국의 축제/ }).waitFor({ timeout: 90_000 });
  const close = page.getByRole('button', { name: /^닫기$/ }).first();
  try {
    await close.waitFor({ state: 'visible', timeout: 2500 });
    await close.click();
  } catch {
    /* */
  }
  await page.getByRole('button', { name: /지역 대분류/ }).click();
  await page.getByRole('button', { name: /^광주/ }).first().click();
  await page.locator('main [data-festival-id]').first().waitFor({ timeout: 60_000 });
  const main = page.locator('main');
  await main.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(400);
  const scrollBefore = await main.evaluate((el) => el.scrollTop);
  await page.getByRole('button', { name: /지역 대분류/ }).click();
  await page.getByRole('button', { name: /^대구/ }).first().click();
  await page.waitForTimeout(800);
  const scrollAfter = await main.evaluate((el) => el.scrollTop);
  const firstCard = page.locator('main [data-festival-id]').first();
  const inViewport = await firstCard.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const visible = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    return { ratio: visible / Math.max(1, r.height), rect: { top: r.top, bottom: r.bottom } };
  });
  await clipShot(page, '03-festival-after-region-switch-390.png', 390);
  return { scrollBefore, scrollAfter, inViewport };
}

async function elementFromPointAt(page, x, y) {
  return page.evaluate(
    ({ x: px, y: py }) => {
      const el = document.elementFromPoint(px, py);
      if (!el) return null;
      return {
        tag: el.tagName,
        role: el.getAttribute('role'),
        testid: el.getAttribute('data-testid'),
        text: (el.textContent || '').slice(0, 40),
        className: String(el.className || '').slice(0, 80),
      };
    },
    { x, y },
  );
}

async function probeReviewDeeplinkTab(page, slug, reviewId) {
  await page.goto(`${BASE}/place/${slug}/reviews?review=${reviewId}&lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.getByTestId('place-card-route-loading').waitFor({ state: 'hidden', timeout: 90_000 }).catch(() => {});
  const tab = page
    .getByRole('link', { name: '리뷰' })
    .or(page.getByRole('button', { name: '리뷰' }))
    .first();
  await tab.waitFor({ state: 'visible', timeout: 60_000 });
  const box = await tab.boundingBox();
  const center = box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
  const hit = center ? await elementFromPointAt(page, center.x, center.y) : null;
  await clipShot(page, `04-review-deeplink-before-tab-${slug}-390.png`, 390);
  if (center) {
    await page.touchscreen.tap(center.x, center.y);
  }
  await page.waitForTimeout(2000);
  const url = page.url();
  await clipShot(page, `04-review-deeplink-after-tab-${slug}-390.png`, 390);
  return { box, hit, urlAfterTap: url, onReviews: /\/reviews/.test(url) };
}

async function runWebkit390() {
  const browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
  });
  await installSafeRouting(context);
  const page = await context.newPage();
  const results = {};
  results.explore = await probeExploreOutside(page, 390);
  results.festival = await probeFestivalRegionScroll(page);
  results.reviewRome = await probeReviewDeeplinkTab(page, 'rome', 'e2e-rome-walk');
  await browser.close();
  return results;
}

const version = await fetch(`${BASE}/version.json`).then((r) => r.json());
const webkit390 = await runWebkit390();
const summary = {
  buildId: version.buildId,
  builtAt: version.builtAt,
  blockedPosts: { ...blocked },
  webkit390,
  capturedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(OUT, 'live-fix-b-results.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));