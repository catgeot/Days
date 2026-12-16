/**
 * GAT-205 QA after3 — 프라하·경포·공산성 (커밋 제외)
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5248';
const OUT_DIR = process.env.OUT_DIR || '/opt/cursor/artifacts/gat205-menu-tabs/after3';
const LABEL = process.env.LABEL || 'after3';
const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';
const DELAYED_OVERVIEW =
  '경포해변은 강릉 동해안을 대표하는 백사장으로 넓은 해변과 소나무 숲이 어우러진 휴양지입니다.';
const PRAGUE_MOONI_KO =
  '체코 프라하는 천년의 역사를 품은 도시로, 블타바 강과 구시가가 여행자를 맞이합니다.';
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

async function seedPragueMooni(page) {
  const keys = ['프라하', '체코 프라하', 'Prague'];
  await page.route(/phdjnbfitvmrguqzverm/i, (route) => route.abort());
  await page.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });
  await page.addInitScript(
    ({ summary, storageKeys }) => {
      const stamp = { savedAt: Date.now() };
      for (const key of storageKeys) {
        localStorage.setItem(
          `days_place_chat_intro:${encodeURIComponent(key)}`,
          JSON.stringify({ summary, ...stamp }),
        );
      }
    },
    { summary: PRAGUE_MOONI_KO, storageKeys: keys },
  );
  await page.route(/\/rest\/v1\/place_chat_intro/i, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const accept = String(route.request().headers().accept || '');
    if (accept.includes('application/vnd.pgrst.object')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/vnd.pgrst.object+json',
        body: JSON.stringify({ summary: PRAGUE_MOONI_KO }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ destination_key: 'mock-prague', summary: PRAGUE_MOONI_KO }]),
    });
  });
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

for (const width of [390, 1280]) {
  const { page, context } = await newContext(browser, width);
  await seedPragueMooni(page);
  await page.goto(`${BASE_URL}/place/prague?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  const scrollSel =
    width < 1024 ? '[data-place-gallery-scroll]' : '[data-place-overview-scroll]';
  await page.locator(scrollSel).first().waitFor({ state: 'visible', timeout: 60_000 });
  const leadSel =
    width < 1024
      ? '[data-place-gallery-mobile-overview] [data-place-gallery-overview-lead]'
      : '[data-place-overview-scroll] p';
  await page.locator(leadSel).first().waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(400);
  shots.push(
    await shot(page, width < 1024 ? 'prague-390-fullpage' : 'prague-1280-gallery'),
  );
  await context.close();
}

{
  const { page, context } = await newContext(browser, 390);
  await armDelayedGyeongpoOverview(page);
  await page.goto(`${BASE_URL}/place/gyeongpo-beach?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page.getByTestId('place-gallery-overview-skeleton').waitFor({ state: 'visible', timeout: 60_000 });
  shots.push(await shot(page, 'gyeongpo-beach-390-overview-loading'));
  await page.locator('[data-place-gallery-overview-lead]').first().waitFor({ state: 'visible', timeout: 90_000 });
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
  await page.evaluate(() => {
    const el = document.querySelector('[data-place-gallery-scroll]');
    if (el) el.scrollTop = 0;
  });
  await page.waitForTimeout(350);
  shots.push(await shot(page, 'gongsanseong-390-top-fullpage'));
  await context.close();
}

await browser.close();
const manifest = { label: LABEL, baseURL: BASE_URL, shots };
await writeFile(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));