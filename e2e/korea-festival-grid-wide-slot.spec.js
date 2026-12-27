import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { test, expect } from './fixtures.js';

const OUT_DIR = '/opt/cursor/artifacts';

const WIDE_THUMB = '/e2e/wide-festival-thumb.png';
const LIST_THUMB = '/e2e/tall-festival-thumb.png';

function isLocalPreviewBase(baseURL) {
  try {
    return new URL(String(baseURL || '').trim()).hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function mockWindowPayload() {
  return {
    ok: true,
    items: [
      {
        contentId: '880001',
        title: 'E2E 가로 히어로 축제',
        addr1: '서울특별시 중구 세종대로',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: WIDE_THUMB,
      },
      {
        contentId: '880002',
        title: 'E2E 옆 카드 A',
        addr1: '서울특별시 종로구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
      {
        contentId: '880003',
        title: 'E2E 옆 카드 B',
        addr1: '서울특별시 용산구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
      {
        contentId: '880004',
        title: 'E2E 리스트 카드',
        addr1: '서울특별시 마포구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
      {
        contentId: '880005',
        title: 'E2E 리스트 카드 B',
        addr1: '서울특별시 서대문구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
      {
        contentId: '880006',
        title: 'E2E 리스트 카드 C',
        addr1: '서울특별시 성동구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
      {
        contentId: '880007',
        title: 'E2E 리스트 카드 D',
        addr1: '서울특별시 광진구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
      {
        contentId: '880008',
        title: 'E2E 리스트 카드 E',
        addr1: '서울특별시 송파구',
        eventStartDate: '20261220',
        eventEndDate: '20270110',
        firstimage: LIST_THUMB,
      },
    ],
  };
}

async function installWideFestivalMocks(page) {
  await page.addInitScript(() => {
    sessionStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    localStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    try {
      sessionStorage.setItem('gateo:festival-hub-list-view:v1', 'grid');
    } catch {
      /* */
    }
  });

  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    let action = '';
    try {
      action = String(route.request().postDataJSON()?.action || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockWindowPayload()),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });
}

async function gridWideLayout(page) {
  return page.evaluate(() => {
    const slot = document.querySelector('[data-festival-grid-wide-slot]');
    const row = document.querySelector('[data-festival-grid-wide-row]');
    if (!slot || !row) return null;
    const slotRect = slot.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(row).columnGap || getComputedStyle(row).gap || '0');
    const colTracks = getComputedStyle(row).gridTemplateColumns
      .split(/\s+/)
      .filter((track) => track && track !== 'none');
    const colCount = colTracks.length;
    const colWidth = colCount > 0 ? parseFloat(colTracks[0]) : 0;
    return {
      rowWidth: rowRect.width,
      slotWidth: slotRect.width,
      colWidth,
      ratio: colWidth > 0 ? slotRect.width / colWidth : 0,
      colCount,
    };
  });
}

async function wideRowCompanionLayout(page) {
  return page.evaluate(() => {
    const row = document.querySelector('[data-festival-grid-wide-row]');
    const companion = document.querySelector('[data-festival-grid-wide-companion]');
    if (!row || !companion) return null;
    const rowRect = row.getBoundingClientRect();
    const companionRect = companion.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(row).columnGap || getComputedStyle(row).gap || '0');
    const colTracks = getComputedStyle(row).gridTemplateColumns
      .split(/\s+/)
      .filter((track) => track && track !== 'none');
    const colCount = colTracks.length;
    const colWidth = colCount > 0 ? parseFloat(colTracks[0]) : 0;
    const cards = companion.querySelectorAll('[data-festival-id]');
    const cardIds = [...cards].map((el) => el.getAttribute('data-festival-id'));
    const companionStyle = getComputedStyle(companion);
    const innerGap = parseFloat(companionStyle.columnGap || companionStyle.gap || '0');
    const cardRects = [...cards].map((el) => el.getBoundingClientRect());
    const firstRowY = cardRects[0]?.top ?? 0;
    const firstRowCards = cardRects.filter((r) => Math.abs(r.top - firstRowY) < 2);
    return {
      colCount,
      colWidth,
      companionWidth: companionRect.width,
      companionColRatio: companionRect.width / colWidth,
      companionCardCount: cards.length,
      firstRowCardCount: firstRowCards.length,
      cardIds,
      innerGap,
      cardsSideBySide:
        firstRowCards.length >= 3 &&
        firstRowCards.every((r, i, arr) => i === 0 || r.left >= arr[i - 1].right - 2),
    };
  });
}

test.describe('Korea festival grid wide slot layout', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(({ baseURL }) => {
    test.skip(
      !isLocalPreviewBase(baseURL),
      'Requires vite preview on 127.0.0.1; skipped on production E2E health.',
    );
  });

  test.beforeAll(() => {
    mkdirSync(OUT_DIR, { recursive: true });
  });

  test('desktop 1280 — wide slot spans two masonry columns (5-col grid)', async ({ page, baseURL }) => {
    await installWideFestivalMocks(page);
    await page.setViewportSize({ width: 1280, height: 900, deviceScaleFactor: 1 });
    await page.goto('/korea/?area=1&city=all');

    await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
    await page.waitForFunction(
      () => {
        const img = document.querySelector('[data-festival-id="880001"] img');
        return Boolean(img && img.naturalWidth > 0);
      },
      null,
      { timeout: 60_000 },
    );
    await expect(page.locator('[data-festival-grid-wide-slot]')).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('[data-festival-grid-card-wide="true"]').first()).toBeVisible({
      timeout: 60_000,
    });

    await page.waitForFunction(
      () => {
        const row = document.querySelector('[data-festival-grid-wide-row]');
        return row && row.getBoundingClientRect().width > 600;
      },
      null,
      { timeout: 30_000 },
    );

    const layout = await gridWideLayout(page);
    expect(layout).not.toBeNull();
    expect(layout.colCount).toBe(5);
    expect(layout.ratio).toBeGreaterThan(1.45);
    expect(layout.ratio).toBeLessThan(2.25);

    await expect(page.locator('[data-festival-grid-wide-companion]')).toBeVisible({
      timeout: 60_000,
    });
    const companions = await wideRowCompanionLayout(page);
    expect(companions).not.toBeNull();
    expect(companions.companionCardCount).toBe(3);
    expect(companions.firstRowCardCount).toBe(3);
    expect(companions.cardIds).toEqual(['880004', '880005', '880006']);
    expect(companions.cardIds.every((id) => id !== '880001')).toBe(true);
    expect(companions.companionColRatio).toBeGreaterThan(2.55);
    expect(companions.companionColRatio).toBeLessThan(3.45);
    expect(companions.cardsSideBySide).toBe(true);

    await page.screenshot({
      path: join(OUT_DIR, 'korea-grid-wide-slot-after-1280.png'),
      clip: { x: 0, y: 0, width: 1280, height: 900 },
    });
  });

  test('mobile 390 — wide slot spans full grid width', async ({ page, baseURL }) => {
    await installWideFestivalMocks(page);
    await page.setViewportSize({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.goto('/korea/?area=1&city=all');

    await page.waitForFunction(
      () => {
        const img = document.querySelector('[data-festival-id="880001"] img');
        return Boolean(img && img.naturalWidth > 0);
      },
      null,
      { timeout: 60_000 },
    );
    await expect(page.locator('[data-festival-grid-wide-slot]')).toBeVisible({
      timeout: 60_000,
    });

    const layout = await page.evaluate(() => {
      const slot = document.querySelector('[data-festival-grid-wide-slot]');
      const row = document.querySelector('[data-festival-grid-wide-row]');
      if (!slot || !row) return null;
      const slotRect = slot.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      return { slotWidth: slotRect.width, rowWidth: rowRect.width };
    });
    expect(layout).not.toBeNull();
    expect(Math.abs(layout.slotWidth - layout.rowWidth)).toBeLessThan(4);

    await page.screenshot({
      path: join(OUT_DIR, 'korea-grid-wide-slot-after-390.png'),
      clip: { x: 0, y: 0, width: 390, height: 844 },
    });
  });
});