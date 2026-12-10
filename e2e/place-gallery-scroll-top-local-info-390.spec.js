/**
 * Place gallery scroll-to-top FAB must not cover local-info text/links; photo grid width unchanged at 390.
 * Local Vite + mocked REST (no prod writes).
 */
import { test, expect } from './fixtures.js';

function boxesIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const SCROLL_TOP_BTN = /맨 위로|scroll gallery to top|^top$/i;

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

async function openKhaoLakSafetyExpanded(page, lang) {
  await page.goto(`/place/khao-lak?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  const title = lang === 'en' ? /Khao Lak/i : /카오락/;
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 60_000 });

  const factsHeader = page.getByRole('button', { name: lang === 'en' ? /Local info/i : /현지 정보/ }).first();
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
  const scrollTopBtn = page.getByRole('button', { name: SCROLL_TOP_BTN }).first();
  await expect(scrollTopBtn).toBeVisible({ timeout: 15_000 });
  return { scroll, scrollTopBtn };
}

/** Body, source links, checked-at lines inside the safety row. */
async function lineBoxesInSafetySection(safety) {
  await expect(safety).toBeVisible();
  return safety.evaluate((root) => {
    const boxes = [];
    const selectors = '[data-fact-value], [data-fact-source], [data-fact-checked-at], a';
    for (const el of root.querySelectorAll(selectors)) {
      for (const rect of el.getClientRects()) {
        if (rect.width < 2 || rect.height < 2) continue;
        boxes.push({ x: rect.x, y: rect.y, w: rect.width, h: rect.height });
      }
    }
    return boxes;
  });
}

function fabMetrics(box) {
  expect(box).toBeTruthy();
  const fab = { x: box.x, y: box.y, w: box.width, h: box.height };
  expect(fab.w).toBeGreaterThanOrEqual(44);
  expect(fab.h).toBeGreaterThanOrEqual(44);
  return fab;
}

async function expectSafetyClearOfFab(page, safety) {
  const { scrollTopBtn } = await showGalleryScrollToTop(page);
  await safety.scrollIntoViewIfNeeded();
  await expect(scrollTopBtn).toBeVisible();
  const fab = fabMetrics(await scrollTopBtn.boundingBox());
  const lineBoxes = await lineBoxesInSafetySection(safety);
  expect(lineBoxes.length).toBeGreaterThan(0);
  const overlaps = lineBoxes.filter((line) => boxesIntersect(line, fab));
  expect(overlaps, `FAB overlaps ${overlaps.length} text/link line(s)`).toEqual([]);
}

test.describe('place gallery scroll-to-top vs local-info safety', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveApis(page);
  });

  test('390 — ko safety text and source lines clear of FAB; photo grid full width', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-place-gallery-scroll-top-390', '390 webkit project');

    const safety = await openKhaoLakSafetyExpanded(page, 'ko');
    await expectSafetyClearOfFab(page, safety);

    const scroll = page.locator('[data-place-gallery-scroll]').first();
    const scrollPaddingRight = await scroll.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
    expect(scrollPaddingRight).toBeLessThan(8);

    await expect.poll(async () => page.locator('[data-place-gallery-photo-grid]').count()).toBeGreaterThan(0);
    const metrics = await page.evaluate(() => {
      const scrollEl = document.querySelector('[data-place-gallery-scroll]');
      const gridEl = document.querySelector('[data-place-gallery-photo-grid]');
      if (!scrollEl || !gridEl) return null;
      const gridRect = gridEl.getBoundingClientRect();
      const expected = scrollEl.clientWidth - 48;
      return {
        gridWidth: gridRect.width,
        expectedWidth: expected,
        scrollPaddingRight: parseFloat(getComputedStyle(scrollEl).paddingRight),
      };
    });
    expect(metrics).toBeTruthy();
    expect(metrics.scrollPaddingRight).toBeLessThan(8);
    expect(Math.abs(metrics.gridWidth - metrics.expectedWidth)).toBeLessThan(2);
  });

  test('1280 — en safety text and 0404 source line clear of FAB', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-place-gallery-scroll-top-1280', '1280 chromium project');

    await page.setViewportSize({ width: 1280, height: 800 });
    const safety = await openKhaoLakSafetyExpanded(page, 'en');
    await expectSafetyClearOfFab(page, safety);

    await expect(safety.locator('[data-fact-source]').first()).toBeVisible();
    await expect(safety.locator('[data-fact-source] a').first()).toBeVisible();
  });
});