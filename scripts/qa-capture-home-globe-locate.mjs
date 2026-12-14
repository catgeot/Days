/**
 * Home globe — my location vs marker summary (390 DPR2).
 */
import { chromium, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installExploreTourapiMock } from '../e2e/explore-tourapi-mock.js';

const outDir = process.env.HOME_GLOBE_QA_OUT || '/opt/cursor/artifacts/home-globe-locate-qa';
const port = Number(process.env.PLACE_QA_PORT) || 4173;
const base = process.env.PLACE_QA_BASE || `http://127.0.0.1:${port}`;
const SEOUL = { latitude: 37.5665, longitude: 126.978 };
const iPhone13 = devices['iPhone 13'];

fs.mkdirSync(outDir, { recursive: true });

async function metricsFor(page) {
  const globeShell = page.locator('[data-testid="home-globe-shell"]');
  await globeShell.waitFor({ state: 'visible', timeout: 90_000 });
  return page.evaluate(() => {
    const shell = document.querySelector('[data-testid="home-globe-shell"]');
    const canvas = shell?.querySelector('canvas');
    const shellRect = shell?.getBoundingClientRect();
    const canvasRect = canvas?.getBoundingClientRect();
    const mapCenter = window.__gateoGlobeLastFlyArrival || null;
    return {
      shell: shellRect
        ? {
            left: Math.round(shellRect.left),
            top: Math.round(shellRect.top),
            width: Math.round(shellRect.width),
            height: Math.round(shellRect.height),
          }
        : null,
      canvas: canvasRect
        ? {
            left: Math.round(canvasRect.left),
            top: Math.round(canvasRect.top),
            width: Math.round(canvasRect.width),
            height: Math.round(canvasRect.height),
          }
        : null,
      mapCenter,
    };
  });
}

async function runCase({ id, afterReady }) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    userAgent: iPhone13.userAgent,
    isMobile: true,
    hasTouch: true,
    geolocation: SEOUL,
    permissions: ['geolocation'],
    ignoreHTTPSErrors: true,
  });
  await installExploreTourapiMock(context);
  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.removeItem('korea-festival-loc-success');
    } catch {
      /* private mode */
    }
  });
  await page.goto(`${base}/?lang=ko`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="home-globe-shell"]').waitFor({ state: 'visible', timeout: 90_000 });
  await page.waitForTimeout(1500);
  await afterReady(page);
  await page.waitForTimeout(800);
  const metrics = await metricsFor(page);
  const title = await page
    .locator('[data-testid="place-card-summary"] h2, [data-testid="place-summary-title"]')
    .first()
    .textContent()
    .catch(() => null);
  const file = path.join(outDir, `${id}.png`);
  await page.screenshot({
    path: file,
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
  await browser.close();
  return { id, screenshot: file, title: title?.trim() ?? null, ...metrics };
}

const rows = [];
rows.push(
  await runCase({
    id: '390-home-locate-summary',
    afterReady: async (page) => {
      await page.getByRole('button', { name: '현재 위치로 이동' }).click();
      await page.locator('.place-summary-card').waitFor({ state: 'visible', timeout: 60_000 });
    },
  }),
);

const JEJU = { lat: 33.4996, lng: 126.5312, name: '제주' };

rows.push(
  await runCase({
    id: '390-home-marker-summary-jeju',
    afterReady: async (page) => {
      await page.waitForFunction(() => typeof window.__gateoGlobeApi?.flyToAndPin === 'function');
      await page.evaluate(({ lat, lng, name }) => {
        window.__gateoGlobeApi.flyToAndPin(lat, lng, name, 'travel', { placeCardOffset: false });
      }, JEJU);
      await page.waitForTimeout(1200);
      const canvas = page.locator('.mapboxgl-canvas');
      const box = await canvas.boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      }
      await page.locator('.place-summary-card').waitFor({ state: 'visible', timeout: 90_000 });
    },
  }),
);

const resultPath = path.join(outDir, 'result.json');
fs.writeFileSync(resultPath, JSON.stringify({ generatedAt: new Date().toISOString(), base, rows }, null, 2));
console.log(JSON.stringify({ resultPath, rows: rows.map((r) => r.id) }, null, 2));