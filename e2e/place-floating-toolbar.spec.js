import { test, expect } from '@playwright/test';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';

test.beforeEach(async ({ context }) => {
  await installExploreTourapiMock(context);
});

const PARIS = '/place/paris?lang=ko';

async function waitPlaceReady(page) {
  await expect(page.getByRole('button', { name: /파리/ }).first()).toBeVisible({ timeout: 60_000 });
}

test.describe('@floating-toolbar-on', () => {
  test('390 — single toolbar under measured header', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page);
    await expect(page.getByRole('toolbar')).toHaveCount(1);
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    const box = await toolbar.boundingBox();
    expect(box).toBeTruthy();
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.x).toBeGreaterThanOrEqual(390 - box.width - 16);
    const chromeBottom = await page.evaluate(() => {
      const chrome = document.querySelector('[data-place-chrome-hit]');
      return chrome ? chrome.getBoundingClientRect().bottom : 0;
    });
    expect(box.y).toBeGreaterThanOrEqual(chromeBottom - 2);
  });

  test('1280 — toolbar row at header band, not collapsed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page);
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
    const box = await toolbar.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(28);
    expect(box.y).toBeLessThanOrEqual(48);
  });

  test('390 — gallery scroll collapses to more only without changing scrollTop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    const scrollBefore = await page.evaluate(() => {
      const el = document.querySelector('[data-place-gallery-scroll]');
      if (!el) return { top: 0, before: 0 };
      const before = el.scrollTop;
      el.scrollTop = before + 80;
      return { top: el.scrollTop, before };
    });
    expect(scrollBefore.top).toBe(scrollBefore.before + 80);
    await expect(page.getByTestId('place-floating-share')).toBeHidden({ timeout: 10_000 });
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
    await page.getByTestId('place-floating-more').click();
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
  });

  test('locate shows distance bubble with mocked geolocation', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 37.5665, longitude: 126.978 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page);
    await page.getByTestId('place-floating-locate').click();
    const bubble = page.getByTestId('place-floating-toolbar-bubble');
    await expect(bubble).toBeVisible({ timeout: 15_000 });
    await expect(bubble).toContainText(/km|거리/i);
  });

  test('header globe home button absent', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page);
    await expect(page.getByRole('button', { name: '홈으로 이동' })).toHaveCount(0);
  });
});