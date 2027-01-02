/**
 * GAT-404 — touch-min 40px QA captures (390 + 1280).
 * PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/gat-404-touch-min-screenshots.spec.js
 */
import { test } from '@playwright/test';
import path from 'node:path';

const OUT_DIR = process.env.GAT404_SCREENSHOT_DIR || '/opt/cursor/artifacts/gat-404-touch-40';

const PAGES = [
  { id: 'home', path: '/' },
  { id: 'place-okinawa', path: '/place/okinawa' },
  { id: 'explore', path: '/explore' },
];

const VIEWPORTS = [
  { id: '390', width: 390, height: 844 },
  { id: '1280', width: 1280, height: 800 },
];

for (const viewport of VIEWPORTS) {
  for (const pageRow of PAGES) {
    test(`${viewport.id} — ${pageRow.id}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(pageRow.path, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      const clipWidth = viewport.width === 390 ? 390 : viewport.width;
      const file = path.join(OUT_DIR, `gat-404-${pageRow.id}-${viewport.id}.png`);
      await page.screenshot({
        path: file,
        clip: { x: 0, y: 0, width: clipWidth, height: viewport.height },
      });
    });
  }
}