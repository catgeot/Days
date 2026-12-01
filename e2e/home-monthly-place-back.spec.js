import { test, expect } from './fixtures.js';
import fs from 'node:fs';

const NOVEMBER_AT = '2026-11-25T03:00:00.000Z';
const DECEMBER_AT = '2026-11-28T12:00:00.000Z';

function keepMonthlyFlagOnHome() {
  const keep = (url) => {
    if (url == null) return url;
    try {
      const next = new URL(String(url), window.location.origin);
      if (next.pathname === '/' && !next.searchParams.has('home_monthly_switch')) {
        next.searchParams.set('home_monthly_switch', '1');
        return `${next.pathname}${next.search}${next.hash}`;
      }
    } catch {
      /* keep the original url */
    }
    return url;
  };
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (state, title, url) => push(state, title, keep(url));
  history.replaceState = (state, title, url) => replace(state, title, keep(url));
}

/** Simulates a canonical /place redirect that drops ?monthly= before Home reads it. */
function stripMonthlyQueryOnPlace() {
  const strip = (url) => {
    if (url == null) return url;
    try {
      const next = new URL(String(url), window.location.origin);
      if (next.pathname.startsWith('/place/') && next.searchParams.has('monthly')) {
        next.searchParams.delete('monthly');
        return `${next.pathname}${next.search}${next.hash}`;
      }
    } catch {
      /* keep */
    }
    return url;
  };
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (state, title, url) => push(state, title, strip(url));
  history.replaceState = (state, title, url) => replace(state, title, strip(url));
}

async function openMonthlyHome(page, { at = NOVEMBER_AT, decemberView = false } = {}) {
  await page.clock.install({ time: new Date(at) });
  await page.addInitScript(() => {
    localStorage.setItem('gateo_qa', '1');
    localStorage.setItem('gateo_mooni_intro_seen', '1');
  });
  await page.addInitScript(keepMonthlyFlagOnHome);
  await page.goto('/?home_monthly_switch=1', { waitUntil: 'domcontentloaded' });
  if (decemberView) {
    const switchLink = page.getByTestId('home-monthly-switch');
    await expect(switchLink).toBeVisible({ timeout: 60_000 });
    await switchLink.click();
    await expect(page.getByTestId('home-watch-card')).toContainText('12월 여행지');
  }
}

async function assertMonthlyHomeAfterPlaceBack(page, { monthKey, monthTitle, width }) {
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
  const cardAfter = page.getByTestId('home-watch-card');
  await expect(cardAfter).toBeVisible({ timeout: 30_000 });
  await expect(cardAfter).toHaveAttribute('data-monthly-placed', '1');
  await expect(cardAfter).toHaveAttribute('data-month-key', monthKey);
  await expect(cardAfter).toContainText(monthTitle);
  await expect(page.getByTestId('home-monthly-scroller')).toBeVisible();
  await expect(page.getByRole('button', { name: '써머리 닫기' })).toHaveCount(0);
  await expect(page.locator('.place-summary-card')).toHaveCount(0);
  await expect(cardAfter).toBeInViewport();
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  await page.screenshot({
    path: `/opt/cursor/artifacts/home-monthly-after-back-${width}.png`,
    fullPage: false,
  });
}

async function openFirstMonthlyDestination(page, width) {
  const link = page.locator('[data-testid="home-watch-slot-destination"] a').first();
  await expect(link).toBeVisible({ timeout: 60_000 });
  if (width < 1280) await link.tap();
  else await link.click();
  await expect.poll(() => new URL(page.url()).pathname.startsWith('/place/')).toBe(true);
  await expect(page.getByRole('button', { name: '뒤로가기' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
}

test('browser back from a monthly card returns the cards, not the place summary', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await openMonthlyHome(page, { decemberView: width >= 1280 });
  const card = page.getByTestId('home-watch-card');
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(card).toHaveAttribute('data-monthly-placed', '1', { timeout: 60_000 });
  const monthKey = width >= 1280 ? '2026-12' : '2026-11';
  const monthTitle = width >= 1280 ? '12월 여행지' : '11월 여행지';
  await expect(card).toHaveAttribute('data-month-key', monthKey);
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();

  const link = page.locator('[data-testid="home-watch-slot-destination"] a').first();
  await expect(link).toHaveAttribute('href', new RegExp(`\\?monthly=${monthKey.replace('-', '\\-')}`));
  await openFirstMonthlyDestination(page, width);
  await page.goBack();
  await assertMonthlyHomeAfterPlaceBack(page, { monthKey, monthTitle, width });
});

test('browser back keeps monthly cards when place URL drops ?monthly=', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  test.skip(width < 390, 'layout check');
  await page.addInitScript(stripMonthlyQueryOnPlace);
  await openMonthlyHome(page, { at: DECEMBER_AT, decemberView: true });
  await expect(page.getByTestId('home-watch-card')).toHaveAttribute('data-month-key', '2026-12');
  await openFirstMonthlyDestination(page, width);
  await expect.poll(() => new URL(page.url()).search.includes('monthly=')).toBe(false);
  await page.goBack();
  await assertMonthlyHomeAfterPlaceBack(page, {
    monthKey: '2026-12',
    monthTitle: '12월 여행지',
    width,
  });
});