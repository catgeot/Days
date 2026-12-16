/**
 * GAT-218 — collapsed red … FAB aligns with header core tab chips (right end).
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';

const ARTIFACTS = '/opt/cursor/artifacts/gat218-floating-more-tabs-row';
const PLACE_PATH = '/place/yap?lang=ko';
const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';

const WRITE_RPC = /increment_place_stats|record_place_visit/;

async function blockSupabaseWrites(page) {
  await page.route(/\.supabase\.co\//i, async (route) => {
    const method = (route.request().method() || 'GET').toUpperCase();
    const url = route.request().url();
    if (method === 'POST' && WRITE_RPC.test(url)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return;
    }
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      await route.continue();
      return;
    }
    if (method === 'POST') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return;
    }
    await route.continue();
  });
}

async function preparePlace(page) {
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
  }, HOME_HINT_KEY);
  await installExploreTourapiMock(page.context());
  await blockSupabaseWrites(page);
  await page.goto(PLACE_PATH, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.waitForFunction(() => {
    const pick = (sel) =>
      [...document.querySelectorAll(sel)].find((el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width >= 40 && r.height >= 40 && s.display !== 'none' && s.visibility !== 'hidden';
      });
    return Boolean(pick('[data-place-gallery-scroll]') || pick('[data-place-overview-scroll]'));
  }, { timeout: 60_000 });
  await expect(page.getByTestId('place-floating-toolbar')).toBeVisible({ timeout: 60_000 });
}

function scrollGalleryOrOverview(page) {
  return page.evaluate(() => {
    const root =
      [...document.querySelectorAll('[data-place-overview-scroll]')].find((el) => {
        const r = el.getBoundingClientRect();
        return r.width >= 40 && r.height >= 40;
      }) || document.querySelector('[data-place-gallery-scroll]');
    if (!root) return false;
    root.scrollTop = 120;
    root.dispatchEvent(new Event('scroll', { bubbles: true }));
    return true;
  });
}

async function layoutMetrics(page) {
  return page.evaluate(() => {
    const intersect = (a, b) => {
      const left = Math.max(a.left, b.left);
      const top = Math.max(a.top, b.top);
      const right = Math.min(a.right, b.right);
      const bottom = Math.min(a.bottom, b.bottom);
      if (right <= left || bottom <= top) return 0;
      return (right - left) * (bottom - top);
    };
    const more = document.querySelector('[data-testid="place-floating-more"]');
    const tabRow = document.querySelector('[data-place-core-tabs-row]');
    const entry = [...document.querySelectorAll('[data-local-info-row="entry"]')].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8;
    });
    const moreR = more?.getBoundingClientRect();
    const tabR = tabRow?.getBoundingClientRect();
    if (!moreR || !tabR || moreR.width < 1) return { ok: false };
    const moreMidY = (moreR.top + moreR.bottom) / 2;
    const rowMidY = (tabR.top + tabR.bottom) / 2;
    const yDelta = Math.abs(moreMidY - rowMidY);
    const yAligned = yDelta <= Math.max(6, tabR.height * 0.35);
    const onRowBand = moreMidY >= tabR.top - 4 && moreMidY <= tabR.bottom + 4;
    const rightInset = tabR.right - moreR.right;
    const leftOfViewport = moreR.left >= 4;
    const rightOfViewport = moreR.right <= window.innerWidth - 4;
    let entryOverlapPx = 0;
    if (entry) {
      const er = entry.getBoundingClientRect();
      const chevronZone = {
        left: er.right - 44,
        top: er.top,
        right: er.right,
        bottom: er.bottom,
      };
      entryOverlapPx = Math.round(intersect(moreR, chevronZone));
    }
    const tabs = [...tabRow.querySelectorAll('button, a')].filter((el) => {
      if (el.closest('[data-testid="place-floating-toolbar"]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    let tabOverlapPx = 0;
    for (const tab of tabs) {
      tabOverlapPx = Math.max(tabOverlapPx, intersect(moreR, tab.getBoundingClientRect()));
    }
    return {
      ok: true,
      yAligned: yAligned && onRowBand,
      yDelta: Math.round(yDelta * 10) / 10,
      rightInset: Math.round(rightInset),
      leftOfViewport,
      rightOfViewport,
      entryOverlapPx,
      tabOverlapPx,
      dock: document.querySelector('[data-testid="place-floating-toolbar"]')?.getAttribute('data-floating-dock'),
    };
  });
}

async function clipShot(page, fileName) {
  const out = path.join(ARTIFACTS, fileName);
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: page.viewportSize().width, height: page.viewportSize().height } });
}

test.describe('GAT-218 floating more · tab row', () => {
  for (const viewport of [
    { tag: '390', width: 390, height: 844 },
    { tag: '1280', width: 1280, height: 900 },
  ]) {
    test(`${viewport.tag} yap — collapsed … aligns on tab row, entry chevron clear`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await preparePlace(page);
      await expect(page.getByTestId('place-floating-share')).toBeVisible();
      await clipShot(page, `${viewport.tag}-before-scroll.png`);

      const scrolled = await scrollGalleryOrOverview(page);
      expect(scrolled).toBe(true);
      await expect(page.getByTestId('place-floating-more')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-dock', 'fab');

      const metrics = await layoutMetrics(page);
      expect(metrics.ok).toBe(true);
      expect(metrics.yAligned).toBe(true);
      expect(metrics.leftOfViewport).toBe(true);
      expect(metrics.rightOfViewport).toBe(true);
      expect(metrics.tabOverlapPx).toBe(0);
      expect(metrics.entryOverlapPx).toBe(0);
      expect(metrics.rightInset).toBeGreaterThanOrEqual(-2);
      expect(metrics.rightInset).toBeLessThanOrEqual(20);

      await clipShot(page, `${viewport.tag}-after-scroll-more.png`);

      await page.getByTestId('place-floating-more').click();
      await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
      await clipShot(page, `${viewport.tag}-menu-open.png`);
    });
  }
});