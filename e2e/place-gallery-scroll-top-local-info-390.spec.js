/**
 * Place gallery scroll-to-top FAB — end-of-scroll clearance, main card padding, grid width.
 * Local Vite + mocked REST (no prod writes).
 */
import { test, expect } from './fixtures.js';

const MAIN_FACT_TOPIC_PAD_PX = 14;
const SCROLL_TOP_BTN = /맨 위로|scroll gallery to top|^top$/i;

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

async function openKhaoLakSafetyExpanded(page, lang) {
  await page.goto(`/place/khao-lak?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  const title = lang === 'en' ? /Khao Lak/i : /카오락/;
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 60_000 });

  const gallery = page.locator('[data-local-info="gallery"]:visible');
  await expect(gallery.getByRole('heading', { name: lang === 'en' ? /Local info/i : /현지 정보/ })).toBeVisible({
    timeout: 30_000,
  });

  const safety = page.locator('[data-local-info-row="safety"]:visible');
  await expect(safety).toBeVisible({ timeout: 30_000 });
  if ((await safety.getAttribute('data-local-info-open')) !== 'true') {
    await safety.locator('button').first().click();
  }
  await expect(safety).toHaveAttribute('data-local-info-open', 'true');
  await expect(safety.locator('[data-fact-value]:visible')).toBeVisible({ timeout: 15_000 });
  return safety;
}

async function scrollGalleryToEnd(page) {
  const scroll = page.locator('[data-place-gallery-scroll]').first();
  await expect(scroll).toBeVisible({ timeout: 60_000 });
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight - el.clientHeight;
  });
  const scrollTopBtn = page.getByRole('button', { name: SCROLL_TOP_BTN }).first();
  await expect(scrollTopBtn).toBeVisible({ timeout: 15_000 });
  return { scroll, scrollTopBtn };
}

async function lineBoxesInSafetySection(safety) {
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
  expect(fab.w).totoBeGreaterThanOrEqual(40);
  expect(fab.h).totoBeGreaterThanOrEqual(40);
  return fab;
}

async function expectMainSafetyCardPadding(safety) {
  const pads = await safety.evaluate((root) => {
    const panel = root.querySelector(':scope > div[id]');
    const header = root.querySelector('button');
    if (!panel || !header) return null;
    return {
      panelLeft: parseFloat(getComputedStyle(panel).paddingLeft),
      panelRight: parseFloat(getComputedStyle(panel).paddingRight),
      headerLeft: parseFloat(getComputedStyle(header).paddingLeft),
      headerRight: parseFloat(getComputedStyle(header).paddingRight),
      rowPr: parseFloat(getComputedStyle(root).paddingRight),
    };
  });
  expect(pads).toBeTruthy();
  expect(pads.panelLeft).toBe(MAIN_FACT_TOPIC_PAD_PX);
  expect(pads.panelRight).toBe(MAIN_FACT_TOPIC_PAD_PX);
  expect(pads.headerLeft).toBe(MAIN_FACT_TOPIC_PAD_PX);
  expect(pads.headerRight).toBe(MAIN_FACT_TOPIC_PAD_PX);
  expect(pads.rowPr).toBe(0);
}

async function expectSafetyCardWidthMatchesMain(safety) {
  const layout = await safety.evaluate((row) => {
    const facts = row.closest('[data-local-info="gallery"]');
    const topicPanel = row.parentElement;
    if (!facts || !topicPanel) return null;
    const rowRect = row.getBoundingClientRect();
    const topicRect = topicPanel.getBoundingClientRect();
    return {
      topicWidth: topicRect.width,
      rowWidth: rowRect.width,
      rowPr: parseFloat(getComputedStyle(row).paddingRight),
      rowPl: parseFloat(getComputedStyle(row).paddingLeft),
      factsPr: parseFloat(getComputedStyle(facts).paddingRight),
    };
  });
  expect(layout).toBeTruthy();
  expect(layout.rowPr).toBe(0);
  expect(layout.rowPl).toBe(0);
  expect(layout.factsPr).toBe(0);
  expect(Math.abs(layout.rowWidth - layout.topicWidth)).toBeLessThanOrEqual(4);
}

async function expectPhotoGridWidthUnchanged(scroll) {
  await expect.poll(async () => scroll.locator('[data-place-gallery-photo-grid]').count()).toBeGreaterThan(0);
  const metrics = await scroll.evaluate((scrollEl) => {
    const gridEl = document.querySelector('[data-place-gallery-photo-grid]');
    if (!gridEl) return null;
    return {
      gridWidth: gridEl.getBoundingClientRect().width,
      expectedWidth: scrollEl.clientWidth - 48,
    };
  });
  expect(metrics).toBeTruthy();
  expect(Math.abs(metrics.gridWidth - metrics.expectedWidth)).toBeLessThan(2);
}

async function expectEndOfScrollSafetyClearOfFab(page, safety) {
  const { scrollTopBtn } = await scrollGalleryToEnd(page);
  const fab = fabMetrics(await scrollTopBtn.boundingBox());
  const lineBoxes = await lineBoxesInSafetySection(safety);
  expect(lineBoxes.length).toBeGreaterThan(0);
  const overlaps = lineBoxes.filter((line) => boxesIntersect(line, fab));
  expect(overlaps, `FAB overlaps ${overlaps.length} line(s) at scroll end`).toEqual([]);
}

test.describe('place gallery scroll-to-top vs local-info safety', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveApis(page);
  });

  test('390 — ko end-of-scroll source lines clear; main card padding; grid width', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-place-gallery-scroll-top-390', '390 webkit project');

    const safety = await openKhaoLakSafetyExpanded(page, 'ko');
    await expectMainSafetyCardPadding(safety);
    await expectSafetyCardWidthMatchesMain(safety);
    const { scroll } = await scrollGalleryToEnd(page);
    await expectEndOfScrollSafetyClearOfFab(page, safety);
    await expectPhotoGridWidthUnchanged(scroll);
    await expect(page.locator('[data-place-gallery-scroll-top-spacer]')).toBeAttached();
  });

  test('1280 — en end-of-scroll source (1280574) clear; main card padding; grid width', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-place-gallery-scroll-top-1280', '1280 chromium project');

    await page.setViewportSize({ width: 1280, height: 800 });
    const safety = await openKhaoLakSafetyExpanded(page, 'en');
    await expectMainSafetyCardPadding(safety);
    await expectSafetyCardWidthMatchesMain(safety);

    const sourceLink = safety.locator('[data-fact-source] a[href*="1280574"]').first();
    await expect(sourceLink).toBeVisible({ timeout: 15_000 });

    const { scroll } = await scrollGalleryToEnd(page);
    await expectEndOfScrollSafetyClearOfFab(page, safety);
    await expectPhotoGridWidthUnchanged(scroll);

    const spacerHeight = await page.locator('[data-place-gallery-scroll-top-spacer]').evaluate((el) => (
      parseFloat(getComputedStyle(el).height)
    ));
    expect(spacerHeight).toBeCloseTo(96, 0);
  });
});