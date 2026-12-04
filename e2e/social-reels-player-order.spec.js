import { test, expect } from './fixtures.js';

async function clip(page, path, width) {
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width, height: 844 },
  });
}

async function waitForCardThumbnails(page, campaignIds) {
  for (const id of campaignIds) {
    const shell = page.locator(`[data-testid="social-card-shell"][data-campaign="${id}"]`).first();
    await shell.scrollIntoViewIfNeeded();
    const img = shell.locator('img').first();
    await expect(img).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(
        async () =>
          img.evaluate((node) => node.complete && node.naturalWidth > 0 && node.naturalHeight > 0),
        { timeout: 20_000 },
      )
      .toBe(true);
  }
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1200);
}

test.describe('Social reels player order (mock / preview)', () => {
  test('player order, place CTA navigation, and loaded thumbnails', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    const slug = testInfo.project.name;

    await page.goto('/social?social_links=1&lang=ko', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-testid="social-hero"]')).toHaveAttribute('data-campaign', 'reel-17', {
      timeout: 60_000,
    });
    await waitForCardThumbnails(page, ['reel-17', 'reel-16', 'reel-08', 'reel-14']);
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-cards-after.png`, width);

    await page.locator('[data-testid="social-reels-open"]').click();
    const player = page.locator('[data-testid="social-reel-player"]');
    await expect(player).toBeVisible({ timeout: 15_000 });
    await expect(player).toHaveAttribute('data-campaign', 'reel-17');
    await expect(page.locator('[data-testid="social-reel-place-name"]')).toHaveText('순천만습지');
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-player-open-after.png`, width);
    await page.locator('[data-testid="social-reel-close"]').click();
    await expect(player).toBeHidden();

    await page
      .locator('[data-testid="social-hero"] [data-testid="social-card-place-cta"]')
      .click();
    await expect(page).toHaveURL(/\/place\/suncheon-bay-wetland/, { timeout: 30_000 });
    await expect(player).toBeHidden();
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-hero-place-cta-after.png`, width);

    await page.goto('/social?social_links=1&lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-testid="social-hero"]')).toHaveAttribute('data-campaign', 'reel-17');
    await page.locator('[data-testid="social-hero"] h2').click();
    await expect(player).toBeVisible();
    await expect(player).toHaveAttribute('data-campaign', 'reel-17');
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-player-hero-after.png`, width);
    await page.locator('[data-testid="social-reel-close"]').click();
    await expect(player).toBeHidden();

    const listCard = page.locator('[data-testid="social-card-shell"][data-campaign="reel-16"]');
    await listCard.scrollIntoViewIfNeeded();
    await page
      .locator('[data-testid="social-card-shell"][data-campaign="reel-16"] [data-testid="social-card-place-cta"]')
      .click();
    await expect(page).toHaveURL(/\/place\/saha-dadaepo-beach/, { timeout: 30_000 });
    await expect(player).toBeHidden();
  });
});