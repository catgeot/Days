/**
 * GAT-371 — ☰ 통합 메뉴 (홈 외): 열기·뒤로가기 닫기·MOONi 화면 제외.
 * Projects: webkit 390×844 · chromium 1280×900 (playwright.config.gat371-off-home-sitemap-menu.js).
 */
import { test, expect } from './fixtures.js';
import { dismissMooniHintIfPresent } from './helpers.js';

async function visibleSitemapMenuTrigger(page) {
  return page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first();
}

async function openOffHomeSitemapMenu(page) {
  const trigger = await visibleSitemapMenuTrigger(page);
  await expect(trigger).toBeVisible({ timeout: 60_000 });
  await trigger.click();
  await expect(page.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
}

async function closeOffHomeSitemapMenuWithBack(page) {
  await page.goBack();
  await expect(page.getByTestId('home-sitemap-menu')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('GAT-371 off-home sitemap menu', () => {
  test('/blog — trigger opens menu, back closes', async ({ page }) => {
    await page.goto('/blog?lang=ko', { waitUntil: 'domcontentloaded' });
    await openOffHomeSitemapMenu(page);
    await closeOffHomeSitemapMenuWithBack(page);
  });

  test('/social — trigger opens menu, back closes', async ({ page }) => {
    await page.goto('/social?lang=ko', { waitUntil: 'domcontentloaded' });
    await openOffHomeSitemapMenu(page);
    await closeOffHomeSitemapMenuWithBack(page);
  });

  test('place okinawa — trigger opens menu, back closes', async ({ page }) => {
    await page.goto('/place/okinawa?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /오키나와/ }).first()).toBeVisible({
      timeout: 90_000,
    });
    await openOffHomeSitemapMenu(page);
    await closeOffHomeSitemapMenuWithBack(page);
  });

  test('/korea — trigger opens menu, back closes', async ({ page }) => {
    await page.goto('/korea?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /한국의 축제/ })).toBeVisible({
      timeout: 60_000,
    });
    await openOffHomeSitemapMenu(page);
    await closeOffHomeSitemapMenuWithBack(page);
  });

  test('MOONi chat — no sitemap trigger', async ({ page }) => {
    await page.goto('/place/eiffel-tower?lang=ko', {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    await dismissMooniHintIfPresent(page);
    const mooniBtn = page.locator('.place-header-mooni-btn').first();
    await expect(mooniBtn).toBeVisible({ timeout: 60_000 });
    await mooniBtn.click();
    await expect(page.getByTestId('mooni-chat-close')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-testid="gateo-sitemap-menu-trigger"]')).toHaveCount(0);
  });
});