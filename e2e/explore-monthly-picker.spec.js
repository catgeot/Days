import { test, expect } from './fixtures.js';
import {
  EXPLORE_MONTHLY_PICKER_FIXTURE_NOW,
  instantAtKst,
} from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const TWO_MONTH_FIXTURE = EXPLORE_MONTHLY_PICKER_FIXTURE_NOW;
const ONE_MONTH_KST = instantAtKst(2027, 1, 15, 12);

const monthlySection = (page) => page.getByTestId('explore-v2-monthly-section');
const monthlyPreviewSection = (page) => page.getByTestId('explore-v2-monthly-preview-section');
const monthlyPicker = (page) => page.getByTestId('explore-v2-monthly-picker');
const monthlyPickerPill = (page) => page.getByTestId('explore-v2-monthly-picker-pill');
const monthlyScrollArea = (page) => page.locator('.modal-scroll-area').first();

async function openExplore(page, viewport, search = '') {
  await page.setViewportSize(viewport);
  const suffix = search ? (search.startsWith('?') ? search : `?${search}`) : '';
  await page.goto(`/explore${suffix}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
}

function overlaps(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function boundingBox(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      left: Math.round(r.left),
      right: Math.round(r.right),
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      width: Math.round(r.width),
      height: Math.round(r.height),
    };
  });
}

function mooniFabShell(page) {
  return page.getByTestId('mooni-fab-open').locator('xpath=ancestor::*[contains(@class,"fixed")][1]');
}

test.describe('Explore monthly picker @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER === '1',
      'legacy path requires picker env flag off',
    );
    await page.clock.install({ time: TWO_MONTH_FIXTURE });
  });

  test('no picker UI; dual sections when preview window open', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    await expect(monthlySection(page)).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPicker(page)).toHaveCount(0);
    await expect(monthlyPreviewSection(page)).toBeVisible();
    await expect(monthlySection(page).getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
  });

  test('query monthly_picker=1 enables two-month picker at Dec fixture', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 }, 'monthly_picker=1');
    const section = monthlySection(page);
    await expect(monthlyPicker(page)).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPreviewSection(page)).toHaveCount(0);
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText('12월의 여행지');
    await expect(section.getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
    await expect(monthlyPicker(page)).toContainText('12월');
    await expect(monthlyPicker(page)).toContainText('1월 미리 보기');
  });

  test('query flag off: no floating month pill', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    await expect(monthlySection(page)).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPickerPill(page)).toHaveCount(0);
  });

  test('floating pill does not overlap MOONi FAB (query)', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 }, 'monthly_picker=1');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await section.scrollIntoViewIfNeeded();
    await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('mooni-fab-open')).toBeVisible({ timeout: 15_000 });
    const pillBox = await boundingBox(monthlyPickerPill(page));
    const mooniBox = await boundingBox(mooniFabShell(page));
    expect(overlaps(pillBox, mooniBox)).toBe(false);
    expect(pillBox.bottom).toBeLessThanOrEqual(mooniBox.top - 8);
    expect(pillBox.height).toBeGreaterThanOrEqual(44);
  });

  test('floating pill does not overlap MOONi FAB at 360x780 (query)', async ({ page }) => {
    await openExplore(page, { width: 360, height: 780 }, 'monthly_picker=1');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await section.scrollIntoViewIfNeeded();
    await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('mooni-fab-open')).toBeVisible({ timeout: 15_000 });
    const pillBox = await boundingBox(monthlyPickerPill(page));
    const mooniBox = await boundingBox(mooniFabShell(page));
    expect(overlaps(pillBox, mooniBox)).toBe(false);
    expect(pillBox.bottom).toBeLessThanOrEqual(mooniBox.top - 8);
  });

  test('floating pill with query: in view, below hidden, select updates section', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 }, 'monthly_picker=1');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await section.scrollIntoViewIfNeeded();
    await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-label')).toContainText('12월');

    await monthlyScrollArea(page).evaluate((el) => {
      const section = el.querySelector('[data-testid="explore-v2-monthly-section"]');
      if (!section) return;
      for (let i = 0; i < 60; i += 1) {
        const secRect = section.getBoundingClientRect();
        const rootRect = el.getBoundingClientRect();
        if (secRect.bottom < rootRect.top + 8) break;
        el.scrollBy({ top: 180 });
      }
    });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-host')).toHaveAttribute(
      'aria-hidden',
      'true',
      { timeout: 15_000 },
    );

    await monthlyScrollArea(page).evaluate((el) => {
      el.scrollTop = 0;
    });
    await section.scrollIntoViewIfNeeded();
    await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
    await monthlyPickerPill(page).click();
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-menu')).toBeVisible();
    await page.getByTestId('explore-v2-monthly-picker-pill-option-2027-01').click();
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText('1월의 여행지 미리 보기');
    await expect(section.getByTestId('explore-v2-monthly-card-okinawa')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-label')).toContainText('1월');
  });
});

test.describe('Explore monthly picker @flagOn', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER !== '1',
      'requires VITE_GATEO_EXPLORE_MONTHLY_PICKER=1',
    );
  });

  test('two months: 12월 default and 1월 tap swaps cards', async ({ page }) => {
    await page.clock.install({ time: TWO_MONTH_FIXTURE });
    await openExplore(page, { width: 390, height: 844 });
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPreviewSection(page)).toHaveCount(0);
    await expect(monthlyPicker(page)).toBeVisible();
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText('12월의 여행지');
    await expect(section.getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
    await expect(section.getByTestId('explore-v2-monthly-card-okinawa')).toHaveCount(0);

    const scrollBefore = await page.locator('.modal-scroll-area').first().evaluate((el) => el.scrollTop);
    await page.getByTestId('explore-v2-monthly-picker-2027-01').click();
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText('1월의 여행지 미리 보기');
    await expect(section.getByTestId('explore-v2-monthly-card-okinawa')).toBeVisible({ timeout: 15_000 });
    await expect(section.getByTestId('explore-v2-monthly-card-sapporo')).toHaveCount(0);

    const scrollAfter = await page.locator('.modal-scroll-area').first().evaluate((el) => el.scrollTop);
    expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThan(3);
  });

  test('single month: no picker row (Jan 2027)', async ({ page }) => {
    await page.clock.install({ time: ONE_MONTH_KST });
    await openExplore(page, { width: 390, height: 844 });
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPicker(page)).toHaveCount(0);
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText('1월의 여행지');
    await expect(section.getByTestId('explore-v2-monthly-card-okinawa')).toBeVisible();
  });
});