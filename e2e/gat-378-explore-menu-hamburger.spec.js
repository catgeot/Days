/**
 * GAT-378 — /explore 시트 ☰ · when=feb · 오프홈 메뉴 44×44.
 * Projects: webkit 390×844 · chromium 1280×900 (playwright.config.gat-378-explore-menu-hamburger.js).
 */
import { test, expect } from './fixtures.js';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

async function measureVisibleMenuTrigger(page) {
  return page.evaluate(() => {
    const buttons = [...document.querySelectorAll('[data-testid="gateo-sitemap-menu-trigger"]')];
    const btn = buttons.find((el) => {
      if (!(el instanceof HTMLElement)) return false;
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return (
        style.display !== 'none'
        && style.visibility !== 'hidden'
        && rect.width >= 8
        && rect.height >= 8
      );
    });
    if (!btn || !(btn instanceof HTMLElement)) return null;
    const rect = btn.getBoundingClientRect();
    const svg = btn.querySelector('svg');
    const svgRect = svg?.getBoundingClientRect();
    const titleRow = (() => {
      const parent = btn.parentElement;
      if (
        parent instanceof HTMLElement
        && parent.classList.contains('inline-flex')
        && parent.classList.contains('h-9')
      ) {
        return parent.parentElement;
      }
      return parent;
    })();
    const titleRowRect = titleRow?.getBoundingClientRect();
    const pageHeader =
      document.querySelector('[data-place-sticky-header]')
      ?? document.querySelector('header');
    const pageHeaderRect = pageHeader?.getBoundingClientRect();
    return {
      button: { width: rect.width, height: rect.height },
      icon: svgRect ? { width: svgRect.width, height: svgRect.height } : null,
      headerHeight: titleRowRect?.height ?? null,
      pageHeaderHeight: pageHeaderRect?.height ?? null,
    };
  });
}

/** main e50310e9 (#1272 직전) — page header `[data-place-sticky-header]` / `header` outer height */
const PRE_1272_PAGE_HEADER_HEIGHT_PX = {
  '/place/hwacheon?lang=ko': { 390: 88.5, 1280: 188.5 },
  '/korea?lang=ko': { 390: 193, 1280: 187.75 },
};

function expectNear(actual, expected, tolerance = 1) {
  expect(actual).toBeGreaterThanOrEqual(expected - tolerance);
  expect(actual).toBeLessThanOrEqual(expected + tolerance);
}

const OFF_HOME_PAGES = [
  {
    path: '/place/hwacheon?lang=ko',
    ready: /화천|Hwacheon/i,
    maxHeaderHeight: 88,
  },
  { path: '/blog?lang=ko', ready: null, maxHeaderHeight: 56, maxHeaderHeightDesktop: 84 },
  { path: '/korea?lang=ko', ready: /한국의 축제/, maxHeaderHeight: 56 },
  { path: '/social?lang=ko', ready: null, maxHeaderHeight: 56 },
];

for (const viewport of [
  { width: 390, height: 844, needle: '390' },
  { width: 1280, height: 900, needle: '1280' },
]) {
  test.describe(`GAT-378 explore sheet menu (${viewport.needle})`, () => {
    test(`explore header ☰ opens sitemap menu (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
      const header = page.getByTestId(
        viewport.width <= 600 ? 'explore-header-mobile' : 'explore-header-desktop',
      );
      await expect(header).toBeVisible({ timeout: 45_000 });
      const trigger = header.locator('[data-testid="gateo-sitemap-menu-trigger"]');
      await expect(trigger).toBeVisible();
      await trigger.click();
      await expect(page.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
    });
  });

  test.describe(`GAT-378 explore when=feb (${viewport.needle})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
    });

    test(`when=feb selects February (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/explore?when=feb&lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
      const picker = page.getByTestId('explore-v2-monthly-picker');
      await expect(picker).toBeVisible({ timeout: 45_000 });
      await expect(picker.getByTestId('explore-v2-monthly-picker-2027-02')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText('2월');
    });
  });

  for (const row of OFF_HOME_PAGES) {
    test.describe(`GAT-378 off-home ☰ touch target (${viewport.needle})`, () => {
      test(`${row.path} — trigger 44×44, icon 16px, header height cap (${viewport.needle})`, async ({
        page,
      }, testInfo) => {
        test.skip(!testInfo.project.name.includes(viewport.needle));
        await page.setViewportSize(viewport);
        await page.goto(row.path, { waitUntil: 'domcontentloaded', timeout: 120_000 });
        if (row.ready) {
          await expect(page.getByText(row.ready).first()).toBeVisible({ timeout: 90_000 });
        }
        await expect(
          page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first(),
        ).toBeVisible({ timeout: 90_000 });
        const metrics = await measureVisibleMenuTrigger(page);
        expect(metrics).toBeTruthy();
        expect(metrics.button.width).totoBeGreaterThanOrEqual(40);
        expect(metrics.button.width).toBeLessThanOrEqual(46);
        expect(metrics.button.height).totoBeGreaterThanOrEqual(40);
        expect(metrics.button.height).toBeLessThanOrEqual(46);
        expect(metrics.icon?.width).toBeGreaterThanOrEqual(15);
        expect(metrics.icon?.width).toBeLessThanOrEqual(17);
        expect(metrics.icon?.height).toBeGreaterThanOrEqual(15);
        expect(metrics.icon?.height).toBeLessThanOrEqual(17);
        const pre1272 = PRE_1272_PAGE_HEADER_HEIGHT_PX[row.path];
        if (metrics.headerHeight != null) {
          const maxHeader =
            viewport.width <= 600
              ? row.maxHeaderHeight
              : row.maxHeaderHeightDesktop ?? row.maxHeaderHeight;
          expect(metrics.headerHeight).toBeLessThanOrEqual(maxHeader);
          const minTitleRow = pre1272 ? 34 : 40;
          expect(metrics.headerHeight).toBeGreaterThanOrEqual(minTitleRow);
        }
        if (pre1272 && metrics.pageHeaderHeight != null) {
          const expected = pre1272[viewport.needle];
          expect(typeof expected).toBe('number');
          expectNear(metrics.pageHeaderHeight, expected);
        }
      });
    });
  }
}