import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import { THEMES } from '../src/pages/Home/components/SearchDiscovery/constants.js';

const OUT_DIR = '/opt/cursor/artifacts/ib-06';

const THEME_CHIP_IDS = THEMES.map((t) => t.id);

async function clipViewport(page, filename) {
  const viewport = page.viewportSize() ?? { width: 390, height: 844 };
  await page.screenshot({
    path: join(OUT_DIR, filename),
    clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
  });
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

async function openSitemapExploreLink(page, linkName) {
  await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
  await waitGlobe(page);
  const column = await expandSitemapMenu(page);
  await column.getByTestId('home-sitemap-group-toggle-find').click();
  const link = column.getByRole('link', { name: linkName });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await expect(page.locator('.modal-scroll-area').first()).toBeVisible({ timeout: 45_000 });
}

async function assertInExploreFirstScreen(page, locator) {
  await expect(locator).toBeVisible({ timeout: 45_000 });
  await expect
    .poll(
      async () =>
        locator.evaluate((el) => {
          const header =
            document.querySelector('[data-testid="explore-header-desktop"]')
            ?? document.querySelector('[data-testid="explore-header-mobile"]');
          const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
          const rect = el.getBoundingClientRect();
          const vh = window.innerHeight;
          return rect.top >= headerBottom - 8 && rect.top < vh * 0.92 && rect.height > 0;
        }),
      { timeout: 45_000 },
    )
    .toBe(true);
}

test.describe('IB-06 explore style chips @mocked', () => {
  test.beforeAll(async () => {
    await mkdir(OUT_DIR, { recursive: true });
  });

  for (const viewport of [
    { width: 390, height: 844, tag: '390', projectNeedle: '390' },
    { width: 1280, height: 900, tag: '1280', projectNeedle: '1280' },
  ]) {
    test(`sitemap 스타일별 여행지 — 제목·칩 첫 화면 (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.projectNeedle));
      await page.setViewportSize(viewport);
      await openSitemapExploreLink(page, /^스타일별 여행지$/);
      await expect(page).toHaveURL(/\/explore#gateo-sitemap-explore-themes/);
      const heading = page.getByTestId('explore-style-picks-heading');
      await expect(heading).toHaveText('스타일별 여행지');
      await assertInExploreFirstScreen(page, heading);
      const chipRow = page.locator('[data-explore-theme-chips]');
      await assertInExploreFirstScreen(page, chipRow);
      await clipViewport(page, `style-picks-menu-${viewport.tag}.png`);
    });

    test(`sitemap 월별 여행지 — 월별 블록 첫 화면 (${viewport.tag})`, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.includes(viewport.projectNeedle));
      await page.setViewportSize(viewport);
      await openSitemapExploreLink(page, /^월별 여행지$/);
      await expect(page).toHaveURL(/\/explore#gateo-sitemap-explore-monthly/);
      const monthly = page.getByTestId('explore-v2-monthly-section');
      await assertInExploreFirstScreen(page, monthly);
      await clipViewport(page, `monthly-picks-menu-${viewport.tag}.png`);
    });
  }

  test('sitemap 스타일별 — 칩 클릭 시 패널 scrollTop 유지 (390)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('390'));
    await page.setViewportSize({ width: 390, height: 844 });
    await openSitemapExploreLink(page, /^스타일별 여행지$/);
    const scrollArea = page.locator('.modal-scroll-area').first();
    await expect(scrollArea).toBeVisible({ timeout: 45_000 });
    const chipRow = page.locator('[data-explore-theme-chips]');
    await assertInExploreFirstScreen(page, chipRow);

    const paradiseChip = chipRow.getByRole('button', { name: '휴양' });
    await expect(paradiseChip).toBeVisible();

    const snapshot = await scrollArea.evaluate((root) => {
      const chips = document.querySelector('[data-explore-theme-chips]');
      return {
        scrollTop: root.scrollTop,
        chipTop: chips instanceof HTMLElement ? chips.getBoundingClientRect().top : null,
      };
    });

    await paradiseChip.click();
    await expect(page).toHaveURL(/\/explore\/paradise(\/|$|\?)/);

    await expect
      .poll(
        async () => {
          const top = await chipRow.evaluate((el) => el.getBoundingClientRect().top);
          return Math.abs(top - snapshot.chipTop);
        },
        { timeout: 15_000 },
      )
      .toBeLessThanOrEqual(4);
  });

  test('sitemap 스타일별 — 칩 클릭 시 패널 scrollTop 유지 (1280)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'));
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSitemapExploreLink(page, /^스타일별 여행지$/);
    const scrollArea = page.locator('.modal-scroll-area').first();
    const chipRow = page.locator('[data-explore-theme-chips]');
    const paradiseChip = chipRow.getByRole('button', { name: '휴양' });
    await expect(paradiseChip).toBeVisible({ timeout: 45_000 });

    const chipTopBefore = await chipRow.evaluate((el) => el.getBoundingClientRect().top);
    await paradiseChip.click();
    await expect(page).toHaveURL(/\/explore\/paradise(\/|$|\?)/);

    await expect
      .poll(
        async () => {
          const top = await chipRow.evaluate((el) => el.getBoundingClientRect().top);
          return Math.abs(top - chipTopBefore);
        },
        { timeout: 15_000 },
      )
      .toBeLessThanOrEqual(4);
  });

  test('7 theme chips keep ids and /explore routes (390)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('390'));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.modal-scroll-area').first()).toBeVisible({ timeout: 45_000 });

    const chips = page.locator('[data-explore-theme-chips] button');
    await expect(chips).toHaveCount(THEME_CHIP_IDS.length);

    for (let i = 0; i < THEME_CHIP_IDS.length; i += 1) {
      const id = THEME_CHIP_IDS[i];
      const chip = chips.nth(i);
      await chip.click();
      const expectedPath = id === 'all' ? '/explore' : `/explore/${id}`;
      await expect(page).toHaveURL(new RegExp(`${expectedPath.replace('/', '\\/')}(\\?|$|#|/)`));
    }
  });

  test('/explore/paradise — monthly then style chips (1280)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/explore/paradise?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.modal-scroll-area').first()).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('explore-style-picks-heading')).toBeVisible();
    await expect(page.locator('[data-explore-theme-chips]')).toBeVisible();

    const order = await page.evaluate(() => {
      const monthly = document.querySelector('[data-testid="explore-v2-monthly-section"]');
      const style = document.getElementById('gateo-sitemap-explore-themes');
      if (!monthly || !style) return null;
      const pos = monthly.compareDocumentPosition(style);
      return (pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(order).toBe(true);
    await clipViewport(page, 'explore-paradise-1280.png');
  });
});