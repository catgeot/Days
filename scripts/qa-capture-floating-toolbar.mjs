import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installExploreTourapiMock } from '../e2e/explore-tourapi-mock.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'qa', 'nightly-48494550051');
const port = Number(process.env.PLACE_HEADER_LOCALE_ON_PORT) || 4183;
const base = `http://127.0.0.1:${port}`;

fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
await installExploreTourapiMock(page.context());

async function readyParis() {
  await page.goto(`${base}/place/paris?lang=ko`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /파리/ }).first().waitFor({ timeout: 60_000 });
}

await page.setViewportSize({ width: 1280, height: 900 });
await readyParis();
const toolbar1280 = page.getByTestId('place-floating-toolbar');
await toolbar1280.waitFor({ state: 'visible', timeout: 60_000 });
const box1280 = await toolbar1280.boundingBox();
await page.screenshot({
  path: path.join(outDir, 'toolbar-1280-after.png'),
  clip: { x: 0, y: 0, width: 1280, height: 120 },
});

await page.setViewportSize({ width: 390, height: 844 });
await readyParis();
await page.getByRole('button', { name: /여행 플래너|Planner/i }).first().click();
await page.waitForURL(/\/planner/, { timeout: 30_000 });
const scrollRoot = page.locator('[data-planner-scroll-root]').first();
await scrollRoot.waitFor({ state: 'attached', timeout: 60_000 });
await page.getByTestId('place-floating-share').waitFor({ state: 'visible', timeout: 60_000 });
await scrollRoot.evaluate((el) => {
  const pad = document.createElement('div');
  pad.setAttribute('data-e2e-scroll-pad', '1');
  pad.style.height = '2400px';
  pad.style.width = '1px';
  pad.style.pointerEvents = 'none';
  el.appendChild(pad);
});
await scrollRoot.hover();
await page.mouse.wheel(0, 120);
await page.getByTestId('place-floating-share').waitFor({ state: 'hidden', timeout: 10_000 });
await page.screenshot({
  path: path.join(outDir, 'toolbar-390-planner-collapsed-after.png'),
  fullPage: false,
});

const summary = {
  toolbarTopPx1280: box1280?.y ?? null,
  shareHiddenAfterPlannerScroll: !(await page.getByTestId('place-floating-share').isVisible()),
};
fs.writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary));

await browser.close();