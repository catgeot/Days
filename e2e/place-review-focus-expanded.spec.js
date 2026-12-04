/**
 * Targeted review entry starts expanded; plain browse stays collapsed (@mocked).
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { installNormalGateoTraffic } from './normalTrafficInit.js';

const ARTIFACTS_DIR = '/opt/cursor/artifacts';
const __dir = dirname(fileURLToPath(import.meta.url));
const REVIEW_ROWS = JSON.parse(
  readFileSync(join(__dir, 'fixtures/place-review-focus-expanded.json'), 'utf8'),
);
const FOCUS_ID = 'e2e-bangkok-family-focus';

test.use({
  ignoreHTTPSErrors: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});

function fulfillPlaceReviews(route, rows = REVIEW_ROWS) {
  const url = new URL(route.request().url());
  if (!url.pathname.includes('/rest/v1/place_reviews')) return route.continue();
  const slugParam = url.searchParams.get('place_slug');
  const slug = slugParam ? slugParam.replace(/^eq\./, '') : '';
  const filtered = rows.filter((row) => row.place_slug === slug);
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(filtered),
  });
}

async function captureViewport(page, filename, width, height) {
  if (!existsSync(ARTIFACTS_DIR)) mkdirSync(ARTIFACTS_DIR, { recursive: true });
  await page.screenshot({
    path: join(ARTIFACTS_DIR, filename),
    clip: { x: 0, y: 0, width, height },
  });
}

async function waitForReviewList(page) {
  await expect(page.getByTestId('place-card-route-loading')).toBeHidden({ timeout: 60_000 });
  const card = page.locator(`[data-review-id="${FOCUS_ID}"]`);
  await expect(card).toBeVisible({ timeout: 60_000 });
  return card;
}

test.describe('Place review focus expanded body @mocked', () => {
  test.beforeEach(async ({ context, page }) => {
    await installNormalGateoTraffic(page);
    await context.route('**/rest/v1/place_reviews**', (route) => fulfillPlaceReviews(route));
  });

  test('?review= deep link — focused card expanded (no 더보기)', async ({ page }) => {
    await page.goto(`/place/bangkok/reviews?review=${FOCUS_ID}&lang=ko`, {
      waitUntil: 'domcontentloaded',
    });
    const card = await waitForReviewList(page);
    await expect(card).toHaveClass(/place-review-focus-current/);
    const toggle = card.locator('[data-review-expand-toggle]');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toContainText('접기');
    await expect(toggle).not.toContainText('더보기');

    await captureViewport(page, 'bangkok-review-deeplink-expanded-390.png', 390, 844);
    await page.setViewportSize({ width: 1280, height: 800 });
    await captureViewport(page, 'bangkok-review-deeplink-expanded-1280.png', 1280, 800);
  });

  test('plain browse — same review collapsed (더보기)', async ({ page }) => {
    await page.goto('/place/bangkok/reviews?lang=ko', { waitUntil: 'domcontentloaded' });
    const card = await waitForReviewList(page);
    await expect(card).not.toHaveClass(/place-review-focus-current/);
    const toggle = card.locator('[data-review-expand-toggle]');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toContainText('더보기');

    await captureViewport(page, 'bangkok-review-browse-collapsed-390.png', 390, 844);
    await page.setViewportSize({ width: 1280, height: 800 });
    await captureViewport(page, 'bangkok-review-browse-collapsed-1280.png', 1280, 800);
  });
});