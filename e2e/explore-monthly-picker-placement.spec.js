import { test, expect } from './fixtures.js';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const TWO_MONTH_FIXTURE = EXPLORE_MONTHLY_PICKER_FIXTURE_NOW;

const monthlySection = (page) => page.getByTestId('explore-v2-monthly-section');
const monthlyPickerPill = (page) => page.getByTestId('explore-v2-monthly-picker-pill');
const monthlyPickerPillHost = (page) => page.getByTestId('explore-v2-monthly-picker-pill-host');
const monthlyScrollArea = (page) => page.locator('.modal-scroll-area').first();
const scrollToTop = (page) => page.getByTestId('explore-scroll-to-top');

async function openExplore(page, viewport, search = 'monthly_picker=1') {
  await page.clock.install({ time: TWO_MONTH_FIXTURE });
  await page.setViewportSize(viewport);
  const suffix = search.startsWith('?') ? search : `?${search}`;
  await page.goto(`/explore${suffix}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.evaluate(() => {
    document.querySelector('[data-cloud-preview-work-log]')?.remove();
  });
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

async function dismissPreviewChrome(page) {
  await page.evaluate(() => {
    document.querySelector('[data-cloud-preview-work-log]')?.remove();
  });
}

async function showPillInSection(page) {
  const section = monthlySection(page);
  await expect(section).toBeVisible({ timeout: 45_000 });
  await section.scrollIntoViewIfNeeded();
  await monthlyScrollArea(page).evaluate((el) => {
    el.scrollTop = Math.max(320, el.scrollTop);
  });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="explore-scroll-to-top"]');
    return el && !el.classList.contains('pointer-events-none');
  });
  await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(350);
  await dismissPreviewChrome(page);
}

async function assertExplorePillPlacement(page, viewportLabel) {
  await showPillInSection(page);
  const pillBox = await boundingBox(monthlyPickerPill(page));
  const hostBox = await boundingBox(monthlyPickerPillHost(page));
  const scrollBox = await boundingBox(scrollToTop(page));
  expect(Math.abs(hostBox.bottom - scrollBox.bottom), `${viewportLabel} host bottom align`).toBeLessThanOrEqual(
    2,
  );
  expect(Math.abs(pillBox.bottom - scrollBox.bottom), `${viewportLabel} bottom align`).toBeLessThanOrEqual(2);
  expect(overlaps(pillBox, scrollBox), `${viewportLabel} no overlap scroll-top`).toBe(false);
  expect(pillBox.height).toBeGreaterThanOrEqual(44);

  const exploreModalOpen = (await page.locator('[class*="z-[200]"]').count()) > 0;
  const tabBar = page.getByTestId('home-category-bar');
  if (!exploreModalOpen && (await tabBar.count()) > 0) {
    const tabBox = await boundingBox(tabBar);
    if (tabBox.height > 0 && tabBox.top > 0) {
      expect(pillBox.bottom).toBeLessThanOrEqual(tabBox.top);
    }
  }

  const firstCard = monthlySection(page).locator('[data-testid^="explore-v2-monthly-card-"]').first();
  if ((await firstCard.count()) > 0) {
    const cardBox = await boundingBox(firstCard);
    const blocked = overlaps(pillBox, cardBox);
    if (blocked) {
      const overlapH = Math.min(pillBox.bottom, cardBox.bottom) - Math.max(pillBox.top, cardBox.top);
      expect(overlapH, `${viewportLabel} card overlap height`).toBeLessThanOrEqual(Math.round(pillBox.height * 0.85));
    }
  }
}

test.describe('Explore monthly picker pill placement @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER === '1',
      'query flag path requires env off',
    );
  });

  test('390x844 pill aligns with scroll-to-top', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    await assertExplorePillPlacement(page, '390x844');
  });

  test('360x800 pill aligns with scroll-to-top', async ({ page }) => {
    await openExplore(page, { width: 360, height: 800 });
    await assertExplorePillPlacement(page, '360x800');
  });

  test('1280x800 pill aligns with scroll-to-top', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 800 });
    await assertExplorePillPlacement(page, '1280x800');
  });

  test('menu open 390x844 does not overlap scroll-to-top', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    await showPillInSection(page);
    await dismissPreviewChrome(page);
    await monthlyPickerPill(page).click({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-menu')).toBeVisible();
    const pillBox = await boundingBox(monthlyPickerPill(page));
    const scrollBox = await boundingBox(scrollToTop(page));
    expect(Math.abs(pillBox.bottom - scrollBox.bottom)).toBeLessThanOrEqual(2);
    expect(overlaps(pillBox, scrollBox)).toBe(false);
  });
});