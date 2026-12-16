// Explore full-screen — theme chips only (no theme/continent header toggle).
import { test, expect } from './fixtures.js';

test.use({ ignoreHTTPSErrors: true });

async function openExplore(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.locator('.modal-scroll-area').first()).toBeVisible({ timeout: 45_000 });
}

test.describe('explore header — theme-only layout', () => {
  test('390 — close + search; no continent toggle; curation intact', async ({ page }) => {
    await openExplore(page, 390, 844);
    await expect(page.getByRole('button', { name: /대륙별|테마별/ })).toHaveCount(0);
    await expect(page.locator('[data-explore-theme-chips] button').first()).toBeVisible();
    await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 45_000 });
    const close = page.locator('.modal-scroll-area').getByRole('button').first();
    await expect(close).toBeVisible();
    await expect(page.locator('input[placeholder]:visible').first()).toBeVisible();
  });

  test('1280 — desktop header without region/theme mode switch', async ({ page }) => {
    await openExplore(page, 1280, 800);
    await expect(page.getByRole('button', { name: /대륙별|By region/i })).toHaveCount(0);
    await expect(page.locator('[data-explore-theme-chips]')).toBeVisible();
    await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 45_000 });
  });

  test('/explore/asia still filters — theme chip row (continent view removed from UI)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/explore/asia?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.getByRole('button', { name: /대륙별/ })).toHaveCount(0);
    await expect(page.locator('[data-explore-theme-chips]')).toBeVisible();
    await expect(page.locator('.modal-scroll-area').getByRole('button', { name: /전체|all/i }).first()).toBeVisible();
  });
});