import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';
import { GATEO_SITEMAP_ANCHOR } from '../src/pages/Home/lib/homeSitemapMenuArrivals.js';
import { OWNER_ID, seedAuthSession, installLogbookReportRoutes } from './fixtures/logbook-owner-edit-mocks.js';

const MENU_ARTIFACT_DIR = '/opt/cursor/artifacts';

const VIEW_BLOCK =
  /increment_place_stats|record_place_visit|persist_place_gallery|increment_report_view|page_view|\/views(?:\?|$)|rpc\/increment/i;

async function blockAuthMailAndWrites(page) {
  await page.route(VIEW_BLOCK, async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '0' });
  });
  await page.route('**/auth/v1/signup**', async (route) => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'blocked-e2e-signup' }),
    });
  });
}

async function expectSignupForm(page) {
  await expect(page).toHaveURL(/\/auth\/signup(?:\?|$)/, { timeout: 15_000 });
  await expect(page.locator('#auth-signup-email')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('auth-mode-tabs')).toBeVisible();
}

async function waitGlobe(page) {
  await expect(page.locator('.mapboxgl-canvas, canvas').first()).toBeVisible({ timeout: 120_000 });
}

function shortcutColumn(page) {
  const width = page.viewportSize()?.width ?? 390;
  const testId = width <= 600 ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function expandSitemapMenu(page) {
  const column = shortcutColumn(page);
  const expand = column.getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
  await expect(expand).toBeVisible({ timeout: 60_000 });
  await expand.click();
  await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  return column;
}

const MENU_HREFS = [
  { name: /^한국의 명승$/, href: /\/korea\/theme\/scenic/ },
  { name: /^여행 코스$/, href: /\/korea\/theme\/courses/ },
  { name: /^기행문$/, href: /\/blog\?type=travelogue/ },
];

for (const viewport of [
  { width: 390, height: 844, tag: '390', needle: '390' },
  { width: 1280, height: 900, tag: '1280', needle: '1280' },
]) {
  test.describe(`GAT-370 sitemap menu canonical hrefs (${viewport.tag})`, () => {
    test(`menu links expose canonical paths (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      const column = await expandSitemapMenu(page);
      await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
      for (const row of MENU_HREFS.slice(0, 2)) {
        const link = column.getByTestId('home-sitemap-group-panel-festival').getByRole('link', { name: row.name });
        await expect(link).toHaveAttribute('href', row.href);
      }
      await column.getByTestId('home-sitemap-group-toggle-record').click();
      const travelogue = column.getByRole('link', { name: MENU_HREFS[2].name });
      await expect(travelogue).toHaveAttribute('href', MENU_HREFS[2].href);
      const signUp = column.getByTestId('home-sitemap-menu-sign-up');
      await expect(signUp).toHaveAttribute('href', '/auth/signup');
    });
  });
}

async function festivalCalendarLink(column, label) {
  const panel = column.getByTestId('home-sitemap-group-panel-festival');
  await expect(panel).toBeVisible();
  return panel.getByRole('link', { name: label });
}

async function captureGuestMenu(page, tag) {
  mkdirSync(MENU_ARTIFACT_DIR, { recursive: true });
  const viewport = page.viewportSize() || { width: 390, height: 844 };
  await page.screenshot({
    path: join(MENU_ARTIFACT_DIR, `calendar-menu-guest-${tag}.png`),
    clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
  });
}

test.describe('GAT-370 sitemap calendar in festival group', () => {
  for (const viewport of [
    { width: 390, height: 844, tag: '390', needle: '390' },
    { width: 1280, height: 900, tag: '1280', needle: '1280' },
  ]) {
    test(`guest ko — 달력 in festival group, not logbook (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      const column = await expandSitemapMenu(page);
      const calendar = await festivalCalendarLink(column, /^달력$/);
      await expect(calendar).toBeVisible();
      await expect(calendar).toHaveAttribute('href', '/calendar');
      await captureGuestMenu(page, viewport.tag);
      await calendar.click();
      await expect(page).toHaveURL(/\/calendar(?:\?|$)/, { timeout: 30_000 });
      await expect(page.getByTestId('calendar-hub-tabs')).toBeVisible({ timeout: 30_000 });

      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      const columnAgain = await expandSitemapMenu(page);
      await columnAgain.getByTestId('home-sitemap-group-toggle-record').click();
      await expect(columnAgain.getByTestId('home-sitemap-group-panel-record')).toBeVisible();
      await expect(columnAgain.getByTestId('home-sitemap-group-panel-record').getByRole('link', { name: /^달력$/ })).toHaveCount(0);
    });

    test(`guest en — Calendar in festival group (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/?lang=en', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      const column = await expandSitemapMenu(page);
      const calendar = await festivalCalendarLink(column, /^Calendar$/);
      await expect(calendar).toBeVisible();
      await expect(calendar).toHaveAttribute('href', '/calendar');
      await column.getByTestId('home-sitemap-group-toggle-record').click();
      await expect(column.getByTestId('home-sitemap-group-panel-record').getByRole('link', { name: /^Calendar$/ })).toHaveCount(0);
    });

    test(`logged-in — calendar stays in festival group (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await seedAuthSession(page, OWNER_ID);
      await installLogbookReportRoutes(page, OWNER_ID);
      await page.setViewportSize(viewport);
      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      const column = await expandSitemapMenu(page);
      await expect(await festivalCalendarLink(column, /^달력$/)).toBeVisible();
      await column.getByTestId('home-sitemap-group-toggle-record').click();
      await expect(column.getByTestId('home-sitemap-group-panel-record').getByRole('link', { name: /^달력$/ })).toHaveCount(0);
    });
  }
});

test.describe('GAT-370 legacy URL redirects', () => {
  for (const viewport of [
    { width: 390, height: 844, needle: '390' },
    { width: 1280, height: 900, needle: '1280' },
  ]) {
    test(`korea?tab=scenic → scenic theme (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/korea?tab=scenic&lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/korea\/theme\/scenic/, { timeout: 30_000 });
    });

    test(`korea?tab=courses → courses theme (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/korea?tab=courses&lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/korea\/theme\/courses/, { timeout: 30_000 });
    });

    test(`/reviews → travelogue blog (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/reviews?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/blog\?type=travelogue/, { timeout: 30_000 });
    });

    test(`/login?mode=signup → auth signup (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/login?mode=signup&lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/auth\/signup/, { timeout: 30_000 });
    });
  }

  test('korea scenic sitemap hash still resolves (not regressed)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/korea#${GATEO_SITEMAP_ANCHOR.KOREA_SCENIC}`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/korea\/theme\/scenic/, { timeout: 30_000 });
  });
});

test.describe('GAT-370 explore when query', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  });

  for (const viewport of [
    { width: 390, height: 844, needle: '390' },
    { width: 1280, height: 900, needle: '1280' },
  ]) {
    test(`when=jan selects January in monthly picker (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/explore?when=jan&lang=ko', { waitUntil: 'domcontentloaded' });
      const picker = page.getByTestId('explore-v2-monthly-picker');
      await expect(picker).toBeVisible({ timeout: 45_000 });
      await expect(picker.getByTestId('explore-v2-monthly-picker-2027-01')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText('1월');
    });
  }
});

test.describe('GAT-370 sitemap menu signup navigation', () => {
  for (const viewport of [
    { width: 390, height: 844, tag: '390', needle: '390' },
    { width: 1280, height: 900, tag: '1280', needle: '1280' },
  ]) {
    test(`home menu signup — direct /auth/signup and form (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await blockAuthMailAndWrites(page);
      await page.setViewportSize(viewport);
      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      const column = await expandSitemapMenu(page);
      await column.getByTestId('home-sitemap-menu-sign-up').click();
      await expectSignupForm(page);
    });

    test(`off-home place menu signup — no home detour, form visible (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await blockAuthMailAndWrites(page);
      await page.setViewportSize(viewport);
      await page.goto('/place/hwacheon?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('button', { name: /화천/ }).first()).toBeVisible({
        timeout: 90_000,
      });
      const trigger = page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first();
      await expect(trigger).toBeVisible({ timeout: 60_000 });
      await trigger.click();
      await expect(page.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
      const paths = [];
      page.on('framenavigated', () => {
        paths.push(new URL(page.url()).pathname);
      });
      await page.getByTestId('home-sitemap-menu-sign-up').click();
      await expectSignupForm(page);
      expect(paths).not.toContain('/');
    });
  }
});

test.describe('GAT-370 logo panel history', () => {
  for (const viewport of [
    { width: 390, height: 844, needle: '390' },
    { width: 1280, height: 900, needle: '1280' },
  ]) {
    test(`browser back closes logo panel without leaving home (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      await page.getByRole('button', { name: /메뉴 열기|Open menu/i }).first().click();
      const shell = page.getByTestId('logo-panel-shell');
      await expect(shell).toBeVisible({ timeout: 15_000 });
      await page.goBack();
      await expect(shell).not.toBeVisible({ timeout: 15_000 });
      expect(new URL(page.url()).pathname).toBe('/');
    });

    test(`Escape closes logo panel without leaving home (${viewport.needle})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.needle));
      await page.setViewportSize(viewport);
      await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
      await waitGlobe(page);
      await page.getByRole('button', { name: /메뉴 열기|Open menu/i }).first().click();
      const shell = page.getByTestId('logo-panel-shell');
      await expect(shell).toBeVisible({ timeout: 15_000 });
      await page.keyboard.press('Escape');
      await expect(shell).not.toBeVisible({ timeout: 15_000 });
      expect(new URL(page.url()).pathname).toBe('/');
    });
  }
});