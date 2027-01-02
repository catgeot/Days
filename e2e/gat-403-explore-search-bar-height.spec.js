// GAT-403 — /explore 검색바 40px · placeholder 한 줄 말줄임
import { test, expect } from './fixtures.js';
import path from 'node:path';

test.use({ ignoreHTTPSErrors: true });

const artifactDir = process.env.GAT403_ARTIFACT_DIR || '/opt/cursor/artifacts';

const exploreScrollArea = (page) => page.locator('.modal-scroll-area').first();

async function openExplore(page, width, height, lang = 'ko') {
  await page.setViewportSize({ width, height });
  await page.goto(`/explore?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(exploreScrollArea(page)).toBeVisible({ timeout: 45_000 });
}

async function assertSearchBarHeightAndSingleLine(page, headerTestId) {
  const header = page.getByTestId(headerTestId);
  const searchForm = header.locator('[data-search-bar-anchor] form');
  const input = header.getByTestId('explore-search-input');
  const hint = header.getByTestId('explore-search-hint');

  await expect(searchForm).toBeVisible();
  const searchBox = await searchForm.boundingBox();
  expect(searchBox).toBeTruthy();
  expect(searchBox.height).toBeGreaterThanOrEqual(39);
  expect(searchBox.height).toBeLessThanOrEqual(41);

  await expect(input).toBeVisible();
  expect(await input.getAttribute('type')).toBe('text');

  const hintMetrics = await hint.evaluate((el) => {
    const inputEl = el.parentElement?.querySelector('[data-testid="explore-search-input"]');
    const style = getComputedStyle(el);
    const fontSize = parseFloat(style.fontSize) || 16;
    const lineHeight =
      Number.isFinite(parseFloat(style.lineHeight)) && style.lineHeight !== 'normal'
        ? parseFloat(style.lineHeight)
        : fontSize * 1.25;
    return {
      hintScrollHeight: el.scrollHeight,
      inputScrollHeight: inputEl?.scrollHeight ?? 0,
      lineHeight,
      whiteSpace: style.whiteSpace,
      overflow: style.overflow,
      textOverflow: style.textOverflow,
    };
  });
  expect(hintMetrics.whiteSpace).toBe('nowrap');
  expect(hintMetrics.overflow).toBe('hidden');
  expect(hintMetrics.textOverflow).toBe('ellipsis');
  expect(hintMetrics.hintScrollHeight).toBeLessThanOrEqual(hintMetrics.lineHeight * 1.25);
  expect(hintMetrics.inputScrollHeight).toBeLessThan(hintMetrics.lineHeight * 2);
}

async function clipSearchBarScreenshot(page, headerTestId, filename, viewportWidth) {
  const header = page.getByTestId(headerTestId);
  const searchForm = header.locator('[data-search-bar-anchor] form');
  await expect(searchForm).toBeVisible();
  const box = await searchForm.boundingBox();
  expect(box).toBeTruthy();
  const out = path.join(artifactDir, filename);
  await page.screenshot({
    path: out,
    clip: {
      x: 0,
      y: Math.max(0, Math.floor(box.y - 4)),
      width: viewportWidth,
      height: Math.min(844, Math.ceil(box.height + 8)),
    },
  });
}

test.describe('GAT-403 explore search bar height', () => {
  test('390 — search bar 40px and placeholder single line', async ({ page }) => {
    await openExplore(page, 390, 844);
    await assertSearchBarHeightAndSingleLine(page, 'explore-header-mobile');
    await clipSearchBarScreenshot(page, 'explore-header-mobile', 'gat403-explore-search-390.png', 390);
  });

  test('1280 — search bar 40px and placeholder single line', async ({ page }) => {
    await openExplore(page, 1280, 800);
    await assertSearchBarHeightAndSingleLine(page, 'explore-header-desktop');
    await clipSearchBarScreenshot(page, 'explore-header-desktop', 'gat403-explore-search-1280.png', 1280);
  });
});