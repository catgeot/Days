// GAT-206 — /explore 모바일·데스크톱 상단: X + 검색바 한 줄 (테마/대륙 토글 없음)
import { test, expect } from './fixtures.js';

test.use({ ignoreHTTPSErrors: true });

async function openExplore(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.locator('.modal-scroll-area').first()).toBeVisible({ timeout: 45_000 });
}

test.describe('explore topbar — close + search one row', () => {
  test('390 — X and search share top row; close touch target ≥44px', async ({ page }) => {
    await openExplore(page, 390, 844);

    await expect(page.getByRole('button', { name: /대륙별|테마별/ })).toHaveCount(0);

    const header = page.getByTestId('explore-header-mobile');
    const close = header.getByTestId('explore-header-close');
    const searchForm = header.locator('[data-search-bar-anchor] form');
    await expect(close).toBeVisible();
    await expect(searchForm).toBeVisible();

    const closeBox = await close.boundingBox();
    const searchBox = await searchForm.boundingBox();
    expect(closeBox).toBeTruthy();
    expect(searchBox).toBeTruthy();
    expect(Math.abs(closeBox.y - searchBox.y)).toBeLessThanOrEqual(4);
    expect(closeBox.width).toBeGreaterThanOrEqual(44);
    expect(closeBox.height).toBeGreaterThanOrEqual(44);
    expect(searchBox.x).toBeGreaterThan(closeBox.x + closeBox.width - 4);
  });

  test('390 — focus search does not overlap close', async ({ page }) => {
    await openExplore(page, 390, 844);
    const header = page.getByTestId('explore-header-mobile');
    const close = header.getByTestId('explore-header-close');
    const input = header.locator('[data-search-bar-anchor] input');
    await input.click();
    await expect(input).toBeFocused();

    const closeBox = await close.boundingBox();
    const inputBox = await input.boundingBox();
    expect(closeBox).toBeTruthy();
    expect(inputBox).toBeTruthy();
    const overlapX = Math.min(closeBox.x + closeBox.width, inputBox.x + inputBox.width) - Math.max(closeBox.x, inputBox.x);
    expect(overlapX).toBeLessThanOrEqual(2);
  });

  test('1280 — desktop header keeps horizontal close + search (main layout unchanged)', async ({ page }) => {
    await openExplore(page, 1280, 800);
    const header = page.getByTestId('explore-header-desktop');
    const close = header.getByTestId('explore-header-close');
    const searchForm = header.locator('[data-search-bar-anchor] form');
    await expect(close).toBeVisible();
    await expect(searchForm).toBeVisible();

    const closeBox = await close.boundingBox();
    const searchBox = await searchForm.boundingBox();
    expect(closeBox).toBeTruthy();
    expect(searchBox).toBeTruthy();
    expect(searchBox.x).toBeGreaterThan(closeBox.x + closeBox.width - 4);
    const rowOverlap =
      searchBox.y < closeBox.y + closeBox.height
      && searchBox.y + searchBox.height > closeBox.y;
    expect(rowOverlap).toBe(true);
  });
});