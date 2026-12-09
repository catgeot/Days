/**
 * Targeted review entry starts expanded; plain browse stays collapsed (@mocked).
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { installNormalGateoTraffic } from './normalTrafficInit.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const SCREENSHOT_DIR =
  process.env.PLACE_REVIEW_FOCUS_EXPANDED_SCREENSHOT_DIR ||
  process.env.GATEO_E2E_SCREENSHOT_DIR ||
  join(process.cwd(), 'test-results', 'place-review-focus-expanded');
const REVIEW_ROWS = JSON.parse(
  readFileSync(join(__dir, 'fixtures/place-review-focus-expanded.json'), 'utf8'),
);
const FOCUS_ID = 'e2e-bangkok-family-focus';
const SCROLL_TOLERANCE_PX = 25;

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
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: join(SCREENSHOT_DIR, filename),
    clip: { x: 0, y: 0, width, height },
  });
}

async function waitForReviewList(page) {
  await expect(page.getByTestId('place-card-route-loading')).toBeHidden({ timeout: 60_000 });
  const card = page.locator(`[data-review-id="${FOCUS_ID}"]`);
  await expect(card).toBeVisible({ timeout: 60_000 });
  return card;
}

async function reviewOrder(page) {
  return page.locator('[data-place-reviews-scroll-root] [data-review-id]').evaluateAll((nodes) => (
    nodes.map((node) => node.getAttribute('data-review-id'))
  ));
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

  test('?review= — first wheel keeps pinned order; first 접기 click collapses @mocked', async ({ page }) => {
    await page.goto(`/place/bangkok/reviews?review=${FOCUS_ID}&lang=ko`, {
      waitUntil: 'domcontentloaded',
    });
    const card = await waitForReviewList(page);
    const root = page.locator('[data-place-reviews-scroll-root]');
    await expect.poll(async () => (await reviewOrder(page))[0], { timeout: 15_000 }).toBe(FOCUS_ID);

    await root.evaluate((el) => {
      el.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
    });
    await expect.poll(async () => (await reviewOrder(page))[0]).toBe(FOCUS_ID);

    const toggle = card.locator('[data-review-expand-toggle]');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await reviewOrder(page))[0]).toBe(FOCUS_ID);

    await captureViewport(page, 'bangkok-review-first-interaction-order-390.png', 390, 844);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/place/bangkok/reviews?review=${FOCUS_ID}&lang=ko`, {
      waitUntil: 'domcontentloaded',
    });
    await waitForReviewList(page);
    await expect.poll(async () => (await reviewOrder(page))[0], { timeout: 15_000 }).toBe(FOCUS_ID);
    const wideCard = page.locator(`[data-review-id="${FOCUS_ID}"]`);
    const wideRoot = page.locator('[data-place-reviews-scroll-root]');
    await wideRoot.evaluate((el) => {
      el.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
    });
    await expect.poll(async () => (await reviewOrder(page))[0]).toBe(FOCUS_ID);
    const wideToggle = wideCard.locator('[data-review-expand-toggle]');
    await wideToggle.click();
    await expect(wideToggle).toHaveAttribute('aria-expanded', 'false');
    await captureViewport(page, 'bangkok-review-first-interaction-order-1280.png', 1280, 800);
  });

  test('focused collapse → scroll → re-expand keeps scrollY within tolerance', async ({ page }) => {
    await page.goto(`/place/bangkok/reviews?review=${FOCUS_ID}&lang=ko`, {
      waitUntil: 'domcontentloaded',
    });
    const card = await waitForReviewList(page);
    const root = page.locator('[data-place-reviews-scroll-root]');
    await expect(root).toBeVisible();
    const toggle = card.locator('[data-review-expand-toggle]');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    const scrollTarget = await root.evaluate((el) => {
      const target = Math.min(Math.max(0, el.scrollHeight - el.clientHeight), 220);
      el.scrollTop = target;
      return el.scrollTop;
    });
    expect(scrollTarget).toBeGreaterThan(80);

    const beforeReExpand = await root.evaluate((el) => el.scrollTop);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(async () => root.evaluate((el) => el.scrollTop), { timeout: 5_000 }).toBeTruthy();

    const afterReExpand = await root.evaluate((el) => el.scrollTop);
    expect(Math.abs(afterReExpand - beforeReExpand)).toBeLessThanOrEqual(SCROLL_TOLERANCE_PX);

    await page.setViewportSize({ width: 390, height: 844 });
    await captureViewport(page, 'bangkok-review-reexpand-scroll-preserved-390.png', 390, 844);
  });
});