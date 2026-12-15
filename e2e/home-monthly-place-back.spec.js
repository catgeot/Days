import { test, expect } from './fixtures.js';
import { homeMonthlyEntryLink } from './home-monthly-entry.js';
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
    sessionStorage.setItem('gateo_qa', '1');
    localStorage.setItem('gateo_mooni_intro_seen', '1');
  });
  await page.addInitScript(keepMonthlyFlagOnHome);
  await page.goto('/?home_monthly_switch=1', { waitUntil: 'domcontentloaded' });
  await expect(homeMonthlyEntryLink(page)).toBeVisible({ timeout: 60_000 });
}

async function assertMonthlyHomeAfterPlaceBack(page, { monthTitle, width }) {
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
  await expect(homeMonthlyEntryLink(page)).toBeVisible({ timeout: 30_000 });
  await expect(homeMonthlyEntryLink(page)).toHaveText(monthTitle);
  await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '써머리 닫기' })).toHaveCount(0);
  await expect(page.locator('.place-summary-card')).toHaveCount(0);
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  await page.screenshot({
    path: `/opt/cursor/artifacts/home-monthly-after-back-${width}.png`,
    fullPage: false,
  });
}

async function openFirstMonthlyDestination(page, width) {
  await homeMonthlyEntryLink(page).click();
  await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
  const link = page.getByTestId('explore-v2-monthly-section').locator('[data-testid^="explore-v2-monthly-card-"]').first();
  await expect(link).toBeVisible({ timeout: 45_000 });
  if (width < 1280) await link.tap();
  else await link.click();
  await expect.poll(() => new URL(page.url()).pathname.startsWith('/place/')).toBe(true);
  await expect(page.getByRole('button', { name: '뒤로가기' })).toBeVisible({ timeout: 30_000 });
}

test('browser back from a monthly explore pick returns home with the entry link', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await openMonthlyHome(page, { at: NOVEMBER_AT });
  const monthTitle = '11월 여행지';
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
  await openFirstMonthlyDestination(page, width);
  await page.goBack();
  await assertMonthlyHomeAfterPlaceBack(page, { monthTitle, width });
});

test('browser back keeps the entry link when place URL drops ?monthly=', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  test.skip(width < 390, 'layout check');
  await page.addInitScript(stripMonthlyQueryOnPlace);
  await openMonthlyHome(page, { at: DECEMBER_AT });
  await openFirstMonthlyDestination(page, width);
  await expect.poll(() => new URL(page.url()).search.includes('monthly=')).toBe(false);
  await page.goBack();
  await assertMonthlyHomeAfterPlaceBack(page, {
    monthTitle: '12월 여행지',
    width,
  });
});