import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures.js';

const screenshotDir =
  process.env.PLAYWRIGHT_SCREENSHOT_DIR ||
  path.join('test-results', 'social-reels-player-order');

function screenshotPath(slug, name) {
  fs.mkdirSync(screenshotDir, { recursive: true });
  return path.join(screenshotDir, `social-reels-${slug}-${name}.png`);
}

async function clip(page, filePath, width) {
  await page.screenshot({
    path: filePath,
    clip: { x: 0, y: 0, width, height: 844 },
  });
}

async function waitForCardThumbnails(page, campaignIds) {
  for (const id of campaignIds) {
    const shell = page.locator(`[data-testid="social-card-shell"][data-campaign="${id}"]`).first();
    await shell.scrollIntoViewIfNeeded();
    const img = shell.locator('img').first();
    const fallback = shell.locator('[data-testid="social-photo-fallback"]').first();
    await expect
      .poll(
        async () => {
          if (await img.isVisible().catch(() => false)) return 'img';
          if (await fallback.isVisible().catch(() => false)) return 'fallback';
          return '';
        },
        { timeout: 60_000 },
      )
      .not.toBe('');
    if (await img.isVisible().catch(() => false)) {
      await expect
        .poll(
          async () =>
            img.evaluate((node) => node.complete && node.naturalWidth > 0 && node.naturalHeight > 0),
          { timeout: 20_000 },
        )
        .toBe(true);
    }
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
    await expect(page.locator('[data-testid="social-hero"]')).toHaveAttribute('data-campaign', 'reel-20', {
      timeout: 60_000,
    });
    await expect(page.locator('[data-testid="social-hero"] h2')).toHaveText('공주 공산성');
    await waitForCardThumbnails(page, ['reel-20', 'fest-507599', 'reel-19', 'reel-18', 'reel-17', 'reel-16']);
    await clip(page, screenshotPath(slug, 'cards-after'), width);

    await page.locator('[data-testid="social-reels-open"]').click();
    const player = page.locator('[data-testid="social-reel-player"]');
    await expect(player).toBeVisible({ timeout: 15_000 });
    await expect(player).toHaveAttribute('data-campaign', 'reel-20');
    await expect(page.locator('[data-testid="social-reel-place-name"]')).toHaveText('공주 공산성');
    await clip(page, screenshotPath(slug, 'player-open-after'), width);
    await page.locator('[data-testid="social-reel-close"]').click();
    await expect(player).toBeHidden();

    await page
      .locator('[data-testid="social-hero"] [data-testid="social-card-place-cta"]')
      .click();
    await expect(page).toHaveURL(/\/place\/gongsanseong/, { timeout: 30_000 });
    await expect(player).toBeHidden();
    await clip(page, screenshotPath(slug, 'hero-place-cta-after'), width);

    await page.goto('/social?social_links=1&lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-testid="social-hero"]')).toHaveAttribute('data-campaign', 'reel-20');
    await page.locator('[data-testid="social-reels-open"]').click();
    await expect(player).toBeVisible();
    await expect(player).toHaveAttribute('data-campaign', 'reel-20');
    await clip(page, screenshotPath(slug, 'player-hero-after'), width);
    await page.locator('[data-testid="social-reel-close"]').click();
    await expect(player).toBeHidden();

    const festCard = page.locator('[data-testid="social-card"][data-campaign="fest-507599"]').first();
    await festCard.scrollIntoViewIfNeeded();
    await festCard.click();
    await expect(page).toHaveURL(/\/korea\?festival=507599/, { timeout: 30_000 });
    await expect(player).toBeHidden();

    await page.goto('/social?social_links=1&lang=ko', { waitUntil: 'domcontentloaded' });
    const listCard = page.locator('[data-testid="social-card-shell"][data-campaign="reel-16"]');
    await listCard.scrollIntoViewIfNeeded();
    await page
      .locator('[data-testid="social-card-shell"][data-campaign="reel-16"] [data-testid="social-card-place-cta"]')
      .click();
    await expect(page).toHaveURL(/\/place\/saha-dadaepo-beach/, { timeout: 30_000 });
    await expect(player).toBeHidden();
  });
});