import { test, expect } from './fixtures.js';
import { homeMonthlyEntryLink } from './home-monthly-entry.js';
import { assertHomeMapboxFooterGeometry } from './home-mapbox-footer-geometry.js';

const DECEMBER_AT = '2026-12-02T03:00:00.000Z';

async function openHomeMonthlyEntry(page, path = '/?home_monthly_switch=1', time = DECEMBER_AT) {
  await page.clock.install({ time: new Date(time) });
  await page.addInitScript(() => {
    try {
      localStorage.setItem('gateo_mooni_intro_seen', '1');
    } catch {
      /* ignore */
    }
  });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(9000);
}

async function box(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  });
}

test.describe('home monthly entry link (GAT-193)', () => {
  test('monthly flag shows top entry link, hides bottom monthly row', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    await openHomeMonthlyEntry(page);

    await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
    await expect(page.getByTestId('home-monthly-switch')).toHaveCount(0);
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);

    const entry = homeMonthlyEntryLink(page);
    await expect(entry).toBeVisible();
    await expect(entry).toHaveText('12월 여행지');
    await expect(entry).toHaveAttribute('aria-label', '12월 여행지로 이동');
    const entryBox = await box(entry);
    expect(entryBox.height).totoBeGreaterThanOrEqual(40);

    const about = page.locator('[data-testid="home-about-row"]:visible').first();
    await expect(about).toBeVisible();
    await expect(page.getByTestId('mooni-fab-open')).toBeVisible();

    const social = page.locator('[data-testid="home-social-entry-link"]:visible').first();
    if (await social.count()) {
      const socialBox = await box(social);
      expect(entryBox.top).toBeGreaterThan(socialBox.bottom - 2);
      expect(Math.abs(entryBox.left - socialBox.left)).toBeLessThan(4);
    }

    await assertHomeMapboxFooterGeometry(page, { width });
  });

  test('entry opens explore monthly list', async ({ page }) => {
    await openHomeMonthlyEntry(page);
    await homeMonthlyEntryLink(page).click();
    await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
    await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText('12월');
  });

  test('English month label on entry', async ({ page }) => {
    await openHomeMonthlyEntry(page, '/?home_monthly_switch=1&lang=en', DECEMBER_AT);
    await expect(homeMonthlyEntryLink(page)).toHaveText('December picks');
    await expect(homeMonthlyEntryLink(page)).toHaveAttribute(
      'aria-label',
      'Go to December picks',
    );
    await homeMonthlyEntryLink(page).click();
    await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText('destinations');
  });
});