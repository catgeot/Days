import { test, expect } from './fixtures.js';

async function clip(page, path, width) {
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width, height: 844 },
  });
}

test.describe('Social reels player order (mock / preview)', () => {
  test('open button and hero card start at newest shipped reel', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    const slug = testInfo.project.name;

    await page.goto('/social?social_links=1&lang=ko', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-testid="social-hero"]')).toHaveAttribute('data-campaign', 'reel-17', {
      timeout: 60_000,
    });
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-cards-after.png`, width);

    await page.locator('[data-testid="social-reels-open"]').click();
    const player = page.locator('[data-testid="social-reel-player"]');
    await expect(player).toBeVisible({ timeout: 15_000 });
    await expect(player).toHaveAttribute('data-campaign', 'reel-17');
    await expect(page.locator('[data-testid="social-reel-place-name"]')).toHaveText('순천만습지');
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-player-open-after.png`, width);

    await page.locator('[data-testid="social-reel-close"]').click();
    await expect(player).toBeHidden();

    await page.locator('[data-testid="social-hero"]').click();
    await expect(player).toBeVisible();
    await expect(player).toHaveAttribute('data-campaign', 'reel-17');
    await clip(page, `/opt/cursor/artifacts/social-reels-${slug}-player-hero-after.png`, width);
  });
});