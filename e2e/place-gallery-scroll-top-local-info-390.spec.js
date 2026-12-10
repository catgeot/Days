/**
 * Place gallery «맨 위로» FAB must not cover local-info body text at 390.
 * Local Vite + mocked REST (no prod writes).
 */
import { test, expect } from './fixtures.js';

function boxesIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

async function blockLiveApis(page) {
  await page.route(/supabase\.co|\/rest\/v1\//i, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.route(/unsplash|pexels|generativelanguage|googleapis.*gemini/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], photos: [] }),
    }),
  );
}

async function openKhaoLakSafetyExpanded(page) {
  await page.goto('/place/khao-lak?lang=ko', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('카오락').first()).toBeVisible({ timeout: 60_000 });

  const factsHeader = page.getByRole('button', { name: /현지 정보/ }).first();
  await expect(factsHeader).toBeVisible({ timeout: 30_000 });
  if ((await factsHeader.getAttribute('aria-expanded')) !== 'true') {
    await factsHeader.click();
  }

  const safety = page.locator('[data-local-info-row="safety"]:visible');
  await expect(safety).toBeVisible({ timeout: 30_000 });
  if ((await safety.getAttribute('data-local-info-open')) !== 'true') {
    await safety.locator('button').first().click();
  }
  await expect(safety.locator('[data-fact-value]:visible')).toBeVisible({ timeout: 15_000 });
  return safety;
}

async function showGalleryScrollToTop(page) {
  const scroll = page.locator('[data-place-gallery-scroll]').first();
  await expect(scroll).toBeVisible({ timeout: 60_000 });
  await scroll.evaluate((el) => {
    el.scrollTop = Math.max(320, el.scrollHeight - el.clientHeight);
  });
  const scrollTopBtn = page.getByRole('button', { name: /맨 위로|scroll gallery to top|back to top/i }).first();
  await expect(scrollTopBtn).toBeVisible({ timeout: 15_000 });
  return { scroll, scrollTopBtn };
}

async function lineBoxesFromFactValue(safety) {
  const value = safety.locator('[data-fact-value]').first();
  await expect(value).toBeVisible();
  return value.evaluate((el) => {
    const boxes = [];
    for (const rect of el.getClientRects()) {
      if (rect.width < 2 || rect.height < 2) continue;
      boxes.push({ x: rect.x, y: rect.y, w: rect.width, h: rect.height });
    }
    return boxes;
  });
}

test.describe('place gallery scroll-to-top vs local-info safety', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveApis(page);
  });

  test('390 — scroll-to-top FAB does not intersect safety body lines (ko)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-place-gallery-scroll-top-390', '390 webkit project');

    const safety = await openKhaoLakSafetyExpanded(page);
    const { scrollTopBtn } = await showGalleryScrollToTop(page);

    await safety.scrollIntoViewIfNeeded();
    await expect(scrollTopBtn).toBeVisible();

    const fabBox = await scrollTopBtn.boundingBox();
    expect(fabBox).toBeTruthy();
    const fab = { x: fabBox.x, y: fabBox.y, w: fabBox.width, h: fabBox.height };
    expect(fab.w).toBeGreaterThanOrEqual(44);
    expect(fab.h).toBeGreaterThanOrEqual(44);

    const lineBoxes = await lineBoxesFromFactValue(safety);
    expect(lineBoxes.length).toBeGreaterThan(0);

    const overlaps = lineBoxes.filter((line) => boxesIntersect(line, fab));
    expect(overlaps, `FAB overlaps ${overlaps.length} text line(s)`).toEqual([]);
  });

  test('390 — en safety lines clear of scroll-to-top FAB', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-place-gallery-scroll-top-390', '390 webkit project');

    await page.goto('/place/khao-lak?lang=en', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/Khao Lak/i).first()).toBeVisible({ timeout: 60_000 });

    const factsHeader = page.getByRole('button', { name: /Local info|현지 정보/i }).first();
    await expect(factsHeader).toBeVisible({ timeout: 30_000 });
    if ((await factsHeader.getAttribute('aria-expanded')) !== 'true') {
      await factsHeader.click();
    }

    const safety = page.locator('[data-local-info-row="safety"]:visible');
    await expect(safety).toBeVisible({ timeout: 30_000 });
    if ((await safety.getAttribute('data-local-info-open')) !== 'true') {
      await safety.locator('button').first().click();
    }

    const { scrollTopBtn } = await showGalleryScrollToTop(page);
    await safety.scrollIntoViewIfNeeded();

    const fabBox = await scrollTopBtn.boundingBox();
    const fab = { x: fabBox.x, y: fabBox.y, w: fabBox.width, h: fabBox.height };
    const lineBoxes = await lineBoxesFromFactValue(safety);
    expect(lineBoxes.length).toBeGreaterThan(0);

    const overlaps = lineBoxes.filter((line) => boxesIntersect(line, fab));
    expect(overlaps).toEqual([]);
  });

  test('1280 — mobile FAB right inset not applied; scroll-to-top still works', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-place-gallery-scroll-top-1280', '1280 chromium project');

    await page.setViewportSize({ width: 1280, height: 800 });
    const safety = await openKhaoLakSafetyExpanded(page);
    const scroll = page.locator('[data-place-gallery-scroll]').first();
    const paddingRight = await scroll.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
    expect(paddingRight).toBeLessThan(24);

    await scroll.evaluate((el) => {
      el.scrollTop = Math.max(320, el.scrollHeight - el.clientHeight);
    });
    const scrollTopBtn = page.getByRole('button', { name: /맨 위로|scroll gallery to top|back to top/i }).first();
    await expect(scrollTopBtn).toBeVisible({ timeout: 15_000 });
    const fabBox = await scrollTopBtn.boundingBox();
    expect(fabBox?.width ?? 0).toBeGreaterThanOrEqual(44);

    await safety.scrollIntoViewIfNeeded();
    const lineBoxes = await lineBoxesFromFactValue(safety);
    expect(lineBoxes.length).toBeGreaterThan(0);
    const fab = {
      x: fabBox.x,
      y: fabBox.y,
      w: fabBox.width,
      h: fabBox.height,
    };
    const overlaps = lineBoxes.filter((line) => boxesIntersect(line, fab));
    expect(overlaps).toEqual([]);
  });
});