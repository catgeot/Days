import { test, expect } from './fixtures.js';

/** @param {number} y @param {number} m @param {number} d */
function instantAtKst(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d, 0 - 9));
}

const DEC_JAN_KST = instantAtKst(2026, 12, 2);

const monthlySection = (page) => page.getByTestId('explore-v2-monthly-section');
const monthlyPreviewSection = (page) => page.getByTestId('explore-v2-monthly-preview-section');
const monthlyPicker = (page) => page.getByTestId('explore-v2-monthly-picker');

async function openExplore(page, viewport, search = '') {
  await page.setViewportSize(viewport);
  const suffix = search ? (search.startsWith('?') ? search : `?${search}`) : '';
  await page.goto(`/explore${suffix}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
}

test.describe('Explore monthly picker @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER === '1',
      'legacy path requires picker env flag off',
    );
    await page.clock.install({ time: DEC_JAN_KST });
  });

  test('no picker UI; dual sections when preview window open', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    await expect(monthlySection(page)).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPicker(page)).toHaveCount(0);
    await expect(monthlyPreviewSection(page)).toBeVisible();
    await expect(monthlySection(page).getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
  });

  test('query monthly_picker=1 enables picker without env', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 }, 'monthly_picker=1');
    await expect(monthlyPicker(page)).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPreviewSection(page)).toHaveCount(0);
    await expect(monthlySection(page).getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
  });
});

test.describe('Explore monthly picker @flagOn', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER !== '1',
      'requires VITE_GATEO_EXPLORE_MONTHLY_PICKER=1',
    );
    await page.clock.install({ time: DEC_JAN_KST });
  });

  test('month list and selection swaps cards in place', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPreviewSection(page)).toHaveCount(0);
    await expect(monthlyPicker(page)).toBeVisible();
    await expect(section.getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
    await expect(section.getByTestId('explore-v2-monthly-card-okinawa')).toHaveCount(0);

    const scrollBefore = await page.locator('.modal-scroll-area').first().evaluate((el) => el.scrollTop);
    await page.getByTestId('explore-v2-monthly-picker-2027-01').click();
    await expect(section.getByTestId('explore-v2-monthly-card-okinawa')).toBeVisible({ timeout: 15_000 });
    await expect(section.getByTestId('explore-v2-monthly-card-sapporo')).toHaveCount(0);

    const scrollAfter = await page.locator('.modal-scroll-area').first().evaluate((el) => el.scrollTop);
    expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThan(3);
  });

});