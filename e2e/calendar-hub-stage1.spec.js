import { test, expect } from '@playwright/test';
import { mkdirSync } from 'fs';
import { join } from 'path';

const artifactDir =
  process.env.GATEO_E2E_SCREENSHOT_DIR || '/opt/cursor/artifacts';

async function clipScreenshot(page, filename, width, height = 844) {
  mkdirSync(artifactDir, { recursive: true });
  await page.setViewportSize({ width, height });
  await page.screenshot({
    path: join(artifactDir, filename),
    clip: { x: 0, y: 0, width, height },
  });
}

test.describe('calendar hub stage 1', () => {
  test.describe('mobile touch', () => {
    test.use({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });

    test('390 tap — anniversary accordion and world-event detail link', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-01');
      await expect(page.getByTestId('calendar-hub-tabs')).toBeVisible();
      await page.getByTestId('calendar-day-2027-01-16').tap();
      await expect(page.getByTestId('calendar-day-2027-01-02')).toHaveClass(/ring-amber-400/);
      await expect(page.getByTestId('calendar-item-list')).toBeVisible();
      await page.getByTestId('anniversary-detail-open-ann-01').tap();
      await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
      await page.getByTestId('anniversary-section-historical').tap();
      await expect(page.getByTestId('anniversary-place-link')).toBeVisible();

      await page.getByTestId('calendar-hub-tabs').getByRole('link', {
        name: '세계의 행사',
      }).tap();
      await page.getByTestId('calendar-day-2027-01-01').tap();
      const detailLink = page.getByTestId('world-event-link-vienna-staatsoper-season-2026').first();
      await expect(detailLink).toBeVisible();
      await detailLink.tap();
      await expect(page).toHaveURL(/\/world-events\//, { timeout: 30_000 });
    });
  });

  test('390 — tabs, month navigation, anniversary detail', async ({ page }) => {
    await page.goto('/calendar?month=2027-01');
    await expect(page.getByTestId('calendar-hub-tabs')).toBeVisible();
    await page.getByTestId('calendar-day-2027-01-16').click();
    await expect(page.getByTestId('calendar-item-list')).toBeVisible();
    await page.getByTestId('anniversary-detail-open-ann-01').click();
    await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
    await page.getByTestId('anniversary-section-historical').click();
    await expect(page.getByTestId('anniversary-place-link')).toBeVisible();

    await page.getByTestId('calendar-hub-tabs').getByRole('link', {
      name: '세계의 행사',
    }).click();
    await expect(page.getByTestId('calendar-month-label')).toContainText('1');

    await clipScreenshot(page, 'calendar-hub-390.png', 390);
  });

  test('1280 — layout and world-events tab', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/calendar?tab=world-events&month=2027-01');
    await expect(page.getByTestId('calendar-month-grid')).toBeVisible();
    await page.getByTestId('calendar-day-2027-01-01').click();
    await clipScreenshot(page, 'calendar-hub-1280.png', 1280, 800);
  });

  test('English — anniversary labels', async ({ page }) => {
    await page.goto('/calendar?lang=en&month=2027-01');
    await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
    await page.getByTestId('calendar-day-2027-01-16').click();
    await page.getByTestId('anniversary-detail-open-ann-01').click();
    await expect(page.getByTestId('anniversary-section-historical')).toContainText(
      'Historical background',
    );
    await expect(page.getByTestId('anniversary-place-link')).toContainText('travel spot');
  });
});