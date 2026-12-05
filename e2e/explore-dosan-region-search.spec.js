import { test, expect } from './fixtures.js';
import { installExploreGeminiMock } from './explore-gemini-mock.js';
import { installExploreDosanRegionSearchMock } from './explore-dosan-region-search-mock.js';

test.use({ ignoreHTTPSErrors: true });

function placeButtons(page) {
  return page.locator('[data-search-popover] ul button');
}

async function placeNames(page) {
  return placeButtons(page).evaluateAll((els) =>
    els.map((el) => el.querySelector('span.font-semibold')?.textContent?.trim() || ''),
  );
}

async function search(page, query, readyName) {
  await page.goto('/explore');
  const input = page.getByRole('textbox', { name: /예: 속초|e\.g\. Sokcho/i }).first();
  await expect(input).toBeVisible({ timeout: 60_000 });
  await input.fill(query);
  const popover = page.locator('[data-search-popover]');
  await expect(popover).toBeVisible({ timeout: 30_000 });
  if (readyName) {
    await expect(popover.getByRole('button', { name: readyName }).first()).toBeVisible({
      timeout: 30_000,
    });
  }
  await expect(popover.getByText('불러오는 중')).toHaveCount(0, { timeout: 30_000 });
  return placeNames(page);
}

test.describe('안동 도산서원·봉정사 검색 순위', () => {
  test.beforeEach(async ({ page }) => {
    await installExploreGeminiMock(page);
    await installExploreDosanRegionSearchMock(page);
  });

  for (const query of ['도산서원', '안동 도산서원', '도산서원 안동']) {
    test(`${query} — 1위는 /place/tour-126200`, async ({ page }) => {
      const names = await search(page, query, '도산서원 [유네스코 세계유산]');
      expect(names[0] || '').toContain('도산서원 [유네스코 세계유산]');
      expect(names.filter((name) => name === '도산서원')).toEqual([]);
      if (query !== '도산서원') {
        expect(names.some((name) => name.includes('대전'))).toBe(false);
      }
      await placeButtons(page).first().click();
      await page.waitForURL(/\/place\/tour-126200$/, { timeout: 60_000 });
      expect(new URL(page.url()).pathname).toBe('/place/tour-126200');
    });
  }

  test('안동 봉정사 — 1위는 /place/tour-126158', async ({ page }) => {
    const names = await search(page, '안동 봉정사', '봉정사 [유네스코 세계유산]');
    expect(names[0] || '').toContain('봉정사 [유네스코 세계유산]');
    expect(names.filter((name) => name === '봉정사')).toEqual([]);
    expect(names.some((name) => name.includes('종로'))).toBe(false);
    await placeButtons(page).first().click();
    await page.waitForURL(/\/place\/tour-126158$/, { timeout: 60_000 });
    expect(new URL(page.url()).pathname).toBe('/place/tour-126158');
  });

  test('대전 도산서원 — 안동 유네스코 행이 1위가 아니다', async ({ page }) => {
    const names = await search(page, '대전 도산서원', '도산서원(대전)');
    expect(names[0] || '').toContain('대전');
    expect(names.some((name) => name.includes('유네스코'))).toBe(false);
    await placeButtons(page).first().click();
    await page.waitForURL(/\/place\/tour-1955818$/, { timeout: 60_000 });
    expect(new URL(page.url()).pathname).toBe('/place/tour-1955818');
  });

  test('안동 — 도시가 1위', async ({ page }) => {
    const names = await search(page, '안동', '안동 Andong');
    expect(names[0] || '').toBe('안동');
    expect(names[0] || '').not.toContain('도산서원');
  });
});
