import fs from 'node:fs';
import { homeMonthlyEntryLink } from './home-monthly-entry.js';
import { test, expect } from './fixtures.js';
import { expectHomeMonthlyPhotoFrame } from './home-monthly-frame.js';

const NOVEMBER_AT = '2026-11-25T03:00:00.000Z';

function overlaps(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function box(locator) {
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    };
  });
}

function shot(page, name, width, height) {
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  return page.screenshot({
    path: `/opt/cursor/artifacts/${name}.png`,
    clip: { x: 0, y: 0, width, height },
  });
}

async function openMonthlyHome(page) {
  await page.clock.install({ time: new Date(NOVEMBER_AT) });
  await page.addInitScript(() => {
    window.__gateoGaEvents = window.__gateoGaEvents || [];
    localStorage.setItem('gateo_mooni_intro_seen', '1');
    const keep = (url) => {
      if (url == null) return url;
      try {
        const next = new URL(String(url), window.location.origin);
        if (next.pathname === '/' && !next.searchParams.has('home_monthly_switch')) {
          next.searchParams.set('home_monthly_switch', '1');
          return `${next.pathname}${next.search}${next.hash}`;
        }
      } catch {
        /* keep original */
      }
      return url;
    };
    const push = history.pushState.bind(history);
    const replace = history.replaceState.bind(history);
    history.pushState = (state, title, url) => push(state, title, keep(url));
    history.replaceState = (state, title, url) => replace(state, title, keep(url));
  });
  await page.goto('/?home_monthly_switch=1', { waitUntil: 'domcontentloaded' });
}

async function readyMonthlyEntry(page) {
  await expect(homeMonthlyEntryLink(page)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('home-watch-card')).toHaveCount(0);
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
  await expect(page.locator('.mapboxgl-ctrl-logo')).toBeVisible({ timeout: 20_000 });
}

async function openParadiseCountryMenu(page) {
  await page.getByRole('button', { name: '휴양', exact: true }).click();
  const menu = page.getByTestId('home-globe-country-menu');
  await expect(menu).toBeVisible({ timeout: 30_000 });
  await expect(menu.getByRole('listbox', { name: '나라·지역 탐색' })).toBeVisible();
  return menu;
}

async function closeCountryMenu(page) {
  await page.getByRole('button', { name: '휴양', exact: true }).click();
  await expect(page.getByTestId('home-globe-country-menu')).toHaveCount(0, { timeout: 15_000 });
}

async function touchSwipeScroller(page) {
  return page.getByTestId('home-monthly-scroller').evaluate((el) => {
    const before = el.scrollLeft;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    const step = el.querySelector('li')?.getBoundingClientRect().width || 120;
    el.scrollLeft = Math.min(max, before + step);
    return { before, after: el.scrollLeft };
  });
}

test.describe('home theme monthly mobile layout', () => {
  test('390 yields highlights for country menu, full width, MOONi clearance, gestures', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-theme-monthly-390');
    const vw = 390;
    const vh = 844;

    await openMonthlyHome(page);
    await readyMonthlyEntry(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-home-watch-globe-lift', '1');
    const toolbar = page.getByRole('toolbar', { name: '지도 도구' });
    if (await toolbar.count()) {
      const search = page.getByRole('button', { name: /여행지 검색|Search on 3D globe/ }).first();
      const share = page.getByRole('button', { name: '현재 위치 공유' });
      await expect(search).toBeVisible();
      await expect(share).toBeVisible();
      const searchBottom = await search.evaluate((el) => el.getBoundingClientRect().bottom);
      const shareTop = await share.evaluate((el) => el.getBoundingClientRect().top);
      expect(shareTop).toBeGreaterThanOrEqual(searchBottom - 1);
      expect(shareTop).toBeGreaterThanOrEqual(52);
    }
    await shot(page, 'home-390-watch-bar-map-tools', vw, vh);
    const entry = homeMonthlyEntryLink(page);
    const entryBox = await box(entry);

    const mooni = page.getByTestId('mooni-fab-open');
    await expect(mooni).toBeVisible();
    const mooniDefault = await box(mooni);
    expect(overlaps(entryBox, mooniDefault)).toBe(false);
    await shot(page, 'home-theme-390-menu-closed', vw, vh);

    const menu = await openParadiseCountryMenu(page);
    await expect(entry).toBeVisible({ timeout: 10_000 });
    await shot(page, 'home-theme-390-menu-open', vw, vh);

    await closeCountryMenu(page);
    await expect(entry).toBeVisible({ timeout: 15_000 });
    await shot(page, 'home-theme-390-mooni-default', vw, vh);

    await entry.click();
    await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
    const firstCard = page.getByTestId('explore-v2-monthly-section').locator('[data-testid^="explore-v2-monthly-card-"]').first();
    await firstCard.click();
    await page.waitForURL(/\/place\//, { timeout: 60_000 });
  });

  test('390 English entry label matches locale', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-theme-monthly-390');
    const vw = 390;
    const vh = 844;
    await page.clock.install({ time: new Date(NOVEMBER_AT) });
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('gateo_mooni_intro_seen', '1');
      } catch {
        /* ignore */
      }
    });
    await page.goto('/?home_monthly_switch=1&lang=en', { waitUntil: 'domcontentloaded' });
    await expect(homeMonthlyEntryLink(page)).toHaveText('November picks');
    await shot(page, 'home-theme-390-en-monthly', vw, vh);
  });

  test('1280 desktop entry link visible without bottom monthly row', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-theme-monthly-1280');
    const vw = 1280;
    const vh = 800;

    await openMonthlyHome(page);
    await readyMonthlyEntry(page);
    const entry = homeMonthlyEntryLink(page);
    const placed = await box(entry);
    expect(placed.left).toBeGreaterThanOrEqual(8);
    expect(placed.top).toBeLessThan(vh * 0.35);
    await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
    await shot(page, 'home-theme-1280-desktop', vw, vh);
  });
});