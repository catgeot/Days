/**
 * GAT-218 — 장소 카드 core 탭 줄·입국 안내 치환 클리어 + ☰ 상단 공유·홈·EN 빠른 줄 (플로팅 세로 툴바 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';
import { expectPlaceSitemapMenuWithoutFloatingToolbar } from './helpers.js';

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
  await expectPlaceSitemapMenuWithoutFloatingToolbar(page);
}

async function openPlaceSitemapMenu(page) {
  const trigger = page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await trigger.click();
  await expect(page.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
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

async function coreTabRowLayoutMetrics(page) {
  return page.evaluate(() => {
    const intersect = (a, b) => {
      const left = Math.max(a.left, b.left);
      const top = Math.max(a.top, b.top);
      const right = Math.min(a.right, b.right);
      const bottom = Math.min(a.bottom, b.bottom);
      if (right <= left || bottom <= top) return 0;
      return (right - left) * (bottom - top);
    };
    const tabRow = document.querySelector('[data-place-core-tabs-row]');
    const entry = [...document.querySelectorAll('[data-local-info-row="entry"]')].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8;
    });
    const tabR = tabRow?.getBoundingClientRect();
    if (!tabR || tabR.width < 1) return { ok: false };

    const floatingControls = [
      ...document.querySelectorAll(
        '[data-testid="place-floating-share"], [data-testid="place-floating-more"], [data-testid="place-floating-toolbar"]',
      ),
    ].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });

    const menuTrigger = [...document.querySelectorAll('[data-testid="gateo-sitemap-menu-trigger"]')].find(
      (el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
      },
    );
    const menuR = menuTrigger?.getBoundingClientRect();

    let entryOverlapPx = 0;
    if (entry) {
      const er = entry.getBoundingClientRect();
      const chevronZone = {
        left: er.right - 44,
        top: er.top,
        right: er.right,
        bottom: er.bottom,
      };
      for (const control of floatingControls) {
        entryOverlapPx = Math.max(entryOverlapPx, intersect(control.getBoundingClientRect(), chevronZone));
      }
    }

    const tabs = [...tabRow.querySelectorAll('button, a')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    let tabOverlapPx = 0;
    for (const control of floatingControls) {
      const cr = control.getBoundingClientRect();
      for (const tab of tabs) {
        tabOverlapPx = Math.max(tabOverlapPx, intersect(cr, tab.getBoundingClientRect()));
      }
    }

    return {
      ok: true,
      tabCount: tabs.length,
      floatingControlCount: floatingControls.length,
      leftOfViewport: menuR ? menuR.left >= 4 : true,
      rightOfViewport: menuR ? menuR.right <= window.innerWidth - 4 : true,
      entryOverlapPx: Math.round(entryOverlapPx),
      tabOverlapPx: Math.round(tabOverlapPx),
      menuTriggerVisible: Boolean(menuR && menuR.width > 0),
    };
  });
}

async function clipShot(page, fileName) {
  const out = path.join(ARTIFACTS, fileName);
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({
    path: out,
    clip: { x: 0, y: 0, width: page.viewportSize().width, height: page.viewportSize().height },
  });
}

test.describe('GAT-218 sitemap menu · core tab row', () => {
  for (const viewport of [
    { tag: '390', width: 390, height: 844 },
    { tag: '1280', width: 1280, height: 900 },
  ]) {
    test(`${viewport.tag} yap — no floating toolbar, ☰ quick row, tab row clear`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await preparePlace(page);
      await clipShot(page, `${viewport.tag}-before-scroll.png`);

      let metrics = await coreTabRowLayoutMetrics(page);
      expect(metrics.ok).toBe(true);
      expect(metrics.tabCount).toBeGreaterThanOrEqual(3);
      expect(metrics.floatingControlCount).toBe(0);
      expect(metrics.menuTriggerVisible).toBe(true);
      expect(metrics.leftOfViewport).toBe(true);
      expect(metrics.rightOfViewport).toBe(true);
      expect(metrics.tabOverlapPx).toBe(0);
      expect(metrics.entryOverlapPx).toBe(0);

      const scrolled = await scrollGalleryOrOverview(page);
      expect(scrolled).toBe(true);
      await expectPlaceSitemapMenuWithoutFloatingToolbar(page);

      metrics = await coreTabRowLayoutMetrics(page);
      expect(metrics.ok).toBe(true);
      expect(metrics.floatingControlCount).toBe(0);
      expect(metrics.tabOverlapPx).toBe(0);
      expect(metrics.entryOverlapPx).toBe(0);

      await clipShot(page, `${viewport.tag}-after-scroll.png`);

      await openPlaceSitemapMenu(page);
      await expect(page.getByTestId('home-sitemap-menu-place-quick-row')).toBeVisible();
      await expect(page.getByTestId('home-sitemap-menu-place-share')).toBeVisible();
      await expect(page.getByTestId('home-sitemap-menu-place-home')).toBeVisible();
      await expect(page.getByTestId('home-sitemap-menu-place-locale')).toBeVisible();
      await clipShot(page, `${viewport.tag}-menu-open.png`);
    });
  }
});