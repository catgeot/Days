import { test, expect } from './fixtures.js';
import { homeMonthlyEntryLink } from './home-monthly-entry.js';
import fs from 'node:fs';

const DECEMBER_AT = '2026-12-02T03:00:00.000Z';
const CAPTURE_DIR = '/opt/cursor/artifacts/gat193-followup-e2e';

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

async function openMonthlyHome(page, { at = DECEMBER_AT, lang = '' } = {}) {
  await page.addInitScript((iso) => {
    sessionStorage.setItem('gateo_qa', '1');
    localStorage.setItem('gateo_mooni_intro_seen', '1');
    const fixed = new Date(iso).getTime();
    const RealDate = Date;
    // eslint-disable-next-line no-global-assign -- e2e freeze for monthly schedule
    Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed);
        else super(...args);
      }
      static now() {
        return fixed;
      }
    };
  }, at);
  const langQuery = lang ? `&lang=${lang}` : '';
  await page.goto(`/?home_monthly_switch=1${langQuery}`, { waitUntil: 'domcontentloaded' });
  await expect(homeMonthlyEntryLink(page)).toBeVisible({ timeout: 60_000 });
}

async function openExploreDirect(page, { at = DECEMBER_AT } = {}) {
  await page.addInitScript((iso) => {
    sessionStorage.setItem('gateo_qa', '1');
    localStorage.setItem('gateo_mooni_intro_seen', '1');
    const fixed = new Date(iso).getTime();
    const RealDate = Date;
    // eslint-disable-next-line no-global-assign -- e2e freeze for monthly schedule
    Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed);
        else super(...args);
      }
      static now() {
        return fixed;
      }
    };
  }, at);
  await page.goto('/explore', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 60_000 });
}

async function assertExploreAfterPlaceBack(page, { width, monthFragment, lang = 'ko' }) {
  await expect.poll(() => new URL(page.url()).pathname).toBe('/explore');
  const afterBack = new URL(page.url());
  expect(afterBack.searchParams.has('home_monthly_switch')).toBe(false);
  if (lang === 'en') {
    expect(afterBack.searchParams.get('lang')).toBe('en');
  } else if (lang === 'ko') {
    expect(afterBack.searchParams.get('lang')).toBe('ko');
  }
  await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 30_000 });
  if (monthFragment) {
    await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText(monthFragment);
  }
  if (lang === 'en') {
    await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText('destinations');
  } else {
    await expect(page.getByTestId('explore-v2-monthly-heading')).toContainText('여행지');
  }
  await expect(page.getByRole('button', { name: '써머리 닫기' })).toHaveCount(0);
  await expect(page.locator('.place-summary-card')).toHaveCount(0);
  fs.mkdirSync(CAPTURE_DIR, { recursive: true });
  await page.screenshot({
    path: `${CAPTURE_DIR}/explore-after-back-${width}.png`,
    clip: { x: 0, y: 0, width, height: Math.min(844, width === 390 ? 844 : 800) },
  });
}

async function openFirstMonthlyDestination(page, width) {
  const link = page
    .getByTestId('explore-v2-monthly-section')
    .locator('[data-testid^="explore-v2-monthly-card-"]')
    .first();
  if (!new URL(page.url()).pathname.startsWith('/explore')) {
    await homeMonthlyEntryLink(page).click();
    await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
  }
  await expect(link).toBeVisible({ timeout: 60_000 });
  if (width < 1280) await link.tap();
  else await link.click();
  await expect.poll(() => new URL(page.url()).pathname.startsWith('/place/')).toBe(true);
  await expect(page.getByRole('button', { name: /^(뒤로가기|Back)$/i })).toBeVisible({ timeout: 30_000 });
}

test('browser back from a monthly explore pick returns explore at monthly row', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  const height = width < 1280 ? 844 : 800;
  await openMonthlyHome(page);
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
  await homeMonthlyEntryLink(page).click();
  await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
  await openFirstMonthlyDestination(page, width);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await assertExploreAfterPlaceBack(page, { width, monthFragment: '12월', lang: 'ko' });
});

test('browser back keeps Korean explore chrome when home uses lang=ko', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await openMonthlyHome(page, { lang: 'ko' });
  await homeMonthlyEntryLink(page).click();
  await expect(page).toHaveURL(/\/explore.*lang=ko/, { timeout: 30_000 });
  await openFirstMonthlyDestination(page, width);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await assertExploreAfterPlaceBack(page, { width, monthFragment: '12월', lang: 'ko' });
});

test('browser back keeps English explore chrome when home uses lang=en', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await openMonthlyHome(page, { lang: 'en' });
  await homeMonthlyEntryLink(page).click();
  await expect(page).toHaveURL(/\/explore.*lang=en/, { timeout: 30_000 });
  await openFirstMonthlyDestination(page, width);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await assertExploreAfterPlaceBack(page, { width, monthFragment: 'destinations', lang: 'en' });
});

test('browser back keeps explore when place URL drops ?monthly=', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  test.skip(width < 390, 'layout check');
  await page.addInitScript(stripMonthlyQueryOnPlace);
  await openMonthlyHome(page, { at: DECEMBER_AT });
  await openFirstMonthlyDestination(page, width);
  await page.evaluate(() => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has('monthly')) return;
    u.searchParams.delete('monthly');
    window.history.replaceState(null, '', `${u.pathname}${u.search}${u.hash}`);
  });
  await expect.poll(() => new URL(page.url()).search.includes('monthly=')).toBe(false);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await assertExploreAfterPlaceBack(page, { width, monthFragment: '12월' });
});

test('direct explore entry: back from monthly pick stays on explore', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await openExploreDirect(page);
  await openFirstMonthlyDestination(page, width);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await assertExploreAfterPlaceBack(page, { width, monthFragment: '12월', lang: null });
  expect(new URL(page.url()).pathname).toBe('/explore');
});