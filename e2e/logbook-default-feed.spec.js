import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import { stitchPngHorizontal } from './lib/stitchPngHorizontal.mjs';

// Auth storage key is `sb-<host>-auth-token`. This config's Vite uses example.supabase.co.
process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
import {
  OWNER_ID,
  REPORT_ID,
  installLogbookReportRoutes,
  mockAuthSession,
  seedAuthSession,
} from './fixtures/logbook-owner-edit-mocks.js';

const OUT_DIR = '/opt/cursor/artifacts/logbook-default-feed';
const GAT324_DIR = '/opt/cursor/artifacts/gat324';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC',
  'base64',
);

async function stubReviewPhotos(page) {
  await page.route('**/*images.unsplash.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: TINY_PNG,
    }),
  );
}

async function installGtagProbe(page) {
  await page.addInitScript(() => {
    window.__GATEO_GTAG_CALLS__ = [];
  });
}

async function wrapGtagForProbe(page) {
  await page.evaluate(() => {
    const calls = window.__GATEO_GTAG_CALLS__;
    if (!Array.isArray(calls)) return;
    const native = window.gtag;
    window.gtag = (...args) => {
      calls.push(args);
      if (typeof native === 'function') native(...args);
    };
  });
}

function gaEvents(page, name) {
  return page.evaluate((eventName) => {
    const calls = Array.isArray(window.__GATEO_GTAG_CALLS__) ? window.__GATEO_GTAG_CALLS__ : [];
    return calls
      .filter((args) => args[0] === 'event' && (!eventName || args[1] === eventName))
      .map((args) => ({ name: args[1], params: args[2] }));
  }, name);
}

async function openLoggedInBlog(page) {
  await installGtagProbe(page);
  await seedAuthSession(page, OWNER_ID);
  await installLogbookReportRoutes(page, OWNER_ID);
  await stubReviewPhotos(page);
  await page.goto('/blog', { waitUntil: 'domcontentloaded' });
  await wrapGtagForProbe(page);
}

function shotName(page, name) {
  const width = page.viewportSize()?.width ?? 0;
  return `${width}-${name}.png`;
}

async function shot(page, name, outDir = OUT_DIR) {
  const viewport = page.viewportSize();
  const width = viewport?.width ?? 390;
  const height = viewport?.height ?? 844;
  await page.screenshot({
    path: join(outDir, shotName(page, name)),
    clip: { x: 0, y: 0, width, height: Math.min(height, 520) },
  });
}

/** @param {import('@playwright/test').Page} page */
async function assertLogbookDashboardHeader(page, { mode }) {
  await expect(page.getByTestId('logbook-dashboard-sailboat-icon')).toBeVisible();
  if (mode === 'public') {
    await expect(page.getByTestId('logbook-dashboard-heading')).toHaveText('공개 로그북');
  } else {
    await expect(page.getByTestId('logbook-dashboard-heading')).toHaveText('내 로그북');
    await expect(page.getByTestId('logbook-dashboard-subtitle')).toContainText(/여행 기록|개가 있어요/);
  }
}

/** @param {import('@playwright/test').Page} page */
async function assertTabToolbarLayout(page) {
  const layout = await page.evaluate(() => {
    const tabs = document.querySelector('[data-testid="logbook-dashboard-tabs"]');
    const write = document.querySelector('[data-testid="logbook-write-cta"]');
    const tabButtons = tabs ? [...tabs.querySelectorAll('button')] : [];
    const tabTops = tabButtons.map((b) => b.getBoundingClientRect().top);
    const tabTopSpread = tabTops.length ? Math.max(...tabTops) - Math.min(...tabTops) : 0;
    const mineBtn = tabButtons.find((b) => /내 기록/.test(b.textContent || ''));
    const mineRect = mineBtn?.getBoundingClientRect();
    const writeRect = write?.getBoundingClientRect();
    let overlapsMineWrite = false;
    if (mineRect && writeRect) {
      overlapsMineWrite = !(
        mineRect.right <= writeRect.left
        || writeRect.right <= mineRect.left
        || mineRect.bottom <= writeRect.top
        || writeRect.bottom <= mineRect.top
      );
    }
    return { tabTopSpread, overlapsMineWrite, tabCount: tabButtons.length };
  });
  expect(layout.tabCount).toBe(2);
  expect(layout.tabTopSpread).toBeLessThanOrEqual(2);
  expect(layout.overlapsMineWrite).toBe(false);
}

test.beforeAll(async () => {
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(GAT324_DIR, { recursive: true });
});

test.describe('logbook default explore feed', () => {
  test('logged-in /blog opens the explore feed and mine is one history step', async ({ page }) => {
    await openLoggedInBlog(page);

    await expect.poll(() => new URL(page.url()).pathname).toBe('/blog');
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe(null);
    await expect(page.getByRole('heading', { name: '공개 로그북' })).toBeVisible({ timeout: 30_000 });
    await assertLogbookDashboardHeader(page, { mode: 'public' });
    await assertTabToolbarLayout(page);

    const hubToggle = page.getByTestId('logbook-official-review-hub-toggle');
    await expect(hubToggle).toBeVisible({ timeout: 30_000 });
    await expect(hubToggle).toHaveAttribute('aria-expanded', 'false');

    const feed = page.getByRole('button', { name: '탐험 피드' });
    const mine = page.getByRole('button', { name: '내 기록' });
    await expect(feed).toBeVisible();
    await expect(mine).toBeVisible();
    await expect(feed).toHaveClass(/text-blue-600/);
    await expect(mine).toHaveClass(/text-gray-500/);

    const tabLabels = await page
      .locator('div.bg-gray-100.p-1.rounded-lg')
      .filter({ has: feed })
      .locator('button')
      .allInnerTexts();
    expect(tabLabels.map((label) => label.replace(/\s+/g, ' ').trim())).toEqual(['탐험 피드', '내 기록']);

    await expect(page.getByTestId('logbook-official-review-hub-card-photo').first()).toBeVisible();

    const writeCta = page.getByTestId('logbook-write-cta');
    await expect(writeCta).toBeVisible();
    await expect(writeCta).toHaveClass(/border-gray-200/);
    await expect(writeCta).toHaveClass(/bg-white/);
    await expect(writeCta).not.toHaveClass(/from-blue-600/);
    await expect(page.getByRole('button', { name: '달력' })).toHaveCount(0);
    await expect(page.getByTestId('logbook-calendar-toggle')).toHaveCount(0);
    const writeBox = await writeCta.boundingBox();
    expect(writeBox?.height ?? 0).totoBeGreaterThanOrEqual(40);

    expect(await gaEvents(page, 'logbook_tab_select')).toEqual([]);
    expect(await gaEvents(page, 'logbook_write_click')).toEqual([]);

    await shot(page, 'feed');

    if (page.viewportSize()?.width === 390) {
      const visibility = await page.evaluate(() => {
        const title = document.querySelector('[data-testid="logbook-official-review-hub-toggle"]');
        const photo = document.querySelector('[data-testid="logbook-official-review-hub-card-photo"]');
        const overlap = (el) => {
          if (!(el instanceof Element)) return null;
          const rect = el.getBoundingClientRect();
          const visibleW = Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0);
          const visibleH = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
          return {
            width: rect.width,
            height: rect.height,
            visibleW,
            visibleH,
          };
        };
        return { title: overlap(title), photo: overlap(photo) };
      });
      expect(visibility.title?.width ?? 0).toBeGreaterThan(0);
      expect(visibility.title?.height ?? 0).toBeGreaterThan(0);
      expect(visibility.title?.visibleW ?? 0).toBeGreaterThan(0);
      expect(visibility.title?.visibleH ?? 0).toBeGreaterThan(0);
      expect(visibility.photo?.width ?? 0).toBeGreaterThan(0);
      expect(visibility.photo?.height ?? 0).toBeGreaterThan(0);
      expect(visibility.photo?.visibleW ?? 0).toBeGreaterThan(0);
      expect(visibility.photo?.visibleH ?? 0).toBeGreaterThan(0);
    }

    await mine.click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
    await expect(mine).toHaveClass(/text-blue-600/);
    await expect(page.getByTestId('logbook-official-review-hub')).toHaveCount(0);
    await expect(page.getByTestId('logbook-calendar-toggle')).toBeVisible();
    await assertLogbookDashboardHeader(page, { mode: 'mine' });
    await assertTabToolbarLayout(page);
    await shot(page, 'mine');

    await page.goBack();
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe(null);
    await expect(page.getByRole('button', { name: '탐험 피드' })).toHaveClass(/text-blue-600/);
    await expect(page.getByTestId('logbook-official-review-hub-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('logbook-calendar-toggle')).toHaveCount(0);
  });

  test('flag off sidebar login does not return to tab=mine', async ({ page }) => {
    await installLogbookReportRoutes(page, null);
    await stubReviewPhotos(page);
    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('logbook-write-cta')).toBeVisible({ timeout: 30_000 });
    if ((page.viewportSize()?.width ?? 0) < 1024) return;

    await page.getByRole('button', { name: '로그인 / 회원가입' }).click();
    await expect(page).toHaveURL(/\/auth\/login/);
    const from = await page.evaluate(() => history.state?.usr?.from ?? null);
    expect(from).not.toBe('/blog?tab=mine');
  });

  test('GA4 logbook_tab_select and logbook_write_click fire once per click, not on load', async ({ page }) => {
    await openLoggedInBlog(page);
    await expect(page.getByTestId('logbook-official-review-hub-toggle')).toBeVisible({ timeout: 30_000 });

    const writeCta = page.getByTestId('logbook-write-cta');
    const feed = page.getByRole('button', { name: '탐험 피드' });
    const mine = page.getByRole('button', { name: '내 기록' });

    expect(await gaEvents(page, 'logbook_tab_select')).toEqual([]);
    expect(await gaEvents(page, 'logbook_write_click')).toEqual([]);

    await mine.click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
    expect(await gaEvents(page, 'logbook_tab_select')).toEqual([
      { name: 'logbook_tab_select', params: { tab: 'mine', logged_in: true } },
    ]);

    await feed.click();
    expect(await gaEvents(page, 'logbook_tab_select')).toEqual([
      { name: 'logbook_tab_select', params: { tab: 'mine', logged_in: true } },
      { name: 'logbook_tab_select', params: { tab: 'public', logged_in: true } },
    ]);

    await writeCta.click();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/blog/write');
    expect(await gaEvents(page, 'logbook_write_click')).toEqual([
      { name: 'logbook_write_click', params: { tab: 'public' } },
    ]);
  });

  test('mine list shows owner pen name instead of traveler fallback', async ({ page }) => {
    await openLoggedInBlog(page);
    await page.getByRole('button', { name: '내 기록' }).click();
    const main = page.locator('[data-logbook-main-scroll]');
    await expect(main.getByText('E2E 작성자')).toBeVisible({ timeout: 30_000 });
    await expect(main.getByText('여행자')).toHaveCount(0);
  });

  test('owner detail back lands on tab=mine', async ({ page }) => {
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
    await page.goto(`/blog/${REPORT_ID}?lang=ko`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: '메롱' })).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-logbook-detail-back]').click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
  });
});

test.describe('GAT-324 logbook header captures', () => {
  test('feed and mine compare screenshots', async ({ page, browserName }, testInfo) => {
    const width = page.viewportSize()?.width ?? 390;
    const tag = `${width}-${browserName}`;
    const isGat324 = testInfo.project.name === 'webkit-logbook-default-feed-360'
      || testInfo.project.name === 'webkit-logbook-default-feed-390'
      || testInfo.project.name === 'chromium-logbook-default-feed-1280';
    if (!isGat324) return;

    await openLoggedInBlog(page);
    await assertLogbookDashboardHeader(page, { mode: 'public' });
    await assertTabToolbarLayout(page);
    const feedPath = join(GAT324_DIR, `${tag}-ko-feed.png`);
    await page.screenshot({
      path: feedPath,
      clip: { x: 0, y: 0, width, height: Math.min(page.viewportSize()?.height ?? 844, 520) },
    });

    await page.getByRole('button', { name: '내 기록' }).click();
    await assertLogbookDashboardHeader(page, { mode: 'mine' });
    await assertTabToolbarLayout(page);
    const minePath = join(GAT324_DIR, `${tag}-ko-mine.png`);
    await page.screenshot({
      path: minePath,
      clip: { x: 0, y: 0, width, height: Math.min(page.viewportSize()?.height ?? 844, 520) },
    });
    stitchPngHorizontal([feedPath, minePath], join(GAT324_DIR, `${tag}-ko-compare.png`));
  });

  test('390 english mine header', async ({ page, browserName }, testInfo) => {
    if (testInfo.project.name !== 'webkit-logbook-default-feed-390') return;
    await openLoggedInBlog(page);
    await page.goto('/blog?lang=en', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('logbook-dashboard-heading')).toHaveText('Public LogBook', { timeout: 30_000 });
    await page.getByRole('button', { name: 'My entries' }).click();
    await expect(page.getByTestId('logbook-dashboard-heading')).toHaveText('My LogBook');
    await page.screenshot({
      path: join(GAT324_DIR, '390-webkit-en-mine.png'),
      clip: { x: 0, y: 0, width: 390, height: 520 },
    });
  });
});

test.describe('logbook my records flag on', () => {
  test.use({ baseURL: 'http://127.0.0.1:5225' });

  test('feed has no tab row, chips stay, and 내 기록 opens the list', async ({ page }) => {
    await openLoggedInBlog(page);

    await expect(page.getByTestId('logbook-official-review-hub-toggle')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: '탐험 피드', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('logbook-write-cta')).toHaveCount(0);
    await expect(page.getByTestId('logbook-feed-branch-review')).toBeVisible();
    await expect(page.getByTestId('logbook-feed-branch-travelogue')).toBeVisible();
    await expect(page.getByTestId('logbook-dashboard-curation-link')).toBeVisible();
    await expect(page.getByTestId('logbook-dashboard-curation-link')).toHaveAttribute('href', '/blog/curation');
    await expect(page.getByRole('button', { name: '달력' })).toHaveCount(0);
    await expect(page.getByTestId('logbook-calendar-toggle')).toHaveCount(0);

    await page.evaluate(() => {
      const el = document.querySelector('[data-logbook-main-scroll]');
      const child = el?.firstElementChild;
      if (child instanceof HTMLElement) child.style.minHeight = '2400px';
      if (el instanceof HTMLElement) el.scrollTop = 360;
    });
    const before = await page.evaluate(() => {
      const el = document.querySelector('[data-logbook-main-scroll]');
      return el instanceof HTMLElement ? el.scrollTop : 0;
    });
    expect(before).toBeGreaterThan(300);

    await page.evaluate(() => {
      document.querySelector('[data-testid="logbook-my-records-cta"]')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      );
    });
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
    const myRecordsCta = page.getByTestId('logbook-my-records-cta');
    await expect(myRecordsCta).toHaveAttribute('aria-pressed', 'true');
    await expect(myRecordsCta).toHaveClass(/bg-blue-600/);
    await expect(myRecordsCta).toHaveClass(/text-white/);
    await expect(page.getByRole('heading', { name: '메롱' }).or(page.getByText('메롱'))).toBeVisible();
    await expect(page.getByTestId('logbook-my-records-write')).toBeVisible();
    await expect(page.getByTestId('logbook-calendar-toggle')).toBeVisible();
    await shot(page, 'my-records-selected');
    await expect(page.getByTestId('logbook-my-records-write')).toHaveText(/기록 남기기/);
    await expect(page.getByTestId('logbook-official-review-hub')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '탐험 피드', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('logbook-view-explore-feed')).toHaveText('탐험 피드 보기');
    if (before > 0) {
      await expect.poll(() => page.evaluate(() => {
        const el = document.querySelector('[data-logbook-main-scroll]');
        return el instanceof HTMLElement ? el.scrollTop : 0;
      })).toBeGreaterThan(300);
    }

    await page.getByTestId('logbook-my-records-write').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/blog/write');

    await page.goto('/blog?tab=mine', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('메롱')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('logbook-view-explore-feed').click();
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe(null);
    await expect(page.getByTestId('logbook-official-review-hub-toggle')).toBeVisible();
    await expect(page.getByTestId('logbook-view-explore-feed')).toHaveCount(0);
    await expect(page.getByTestId('logbook-calendar-toggle')).toHaveCount(0);
  });

  test('calendar stays on my records and closes when leaving that tab', async ({ page }) => {
    await openLoggedInBlog(page);
    await expect(page.getByTestId('logbook-official-review-hub-toggle')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('logbook-calendar-toggle')).toHaveCount(0);

    await page.getByTestId('logbook-my-records-cta').click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
    const calendarToggle = page.getByTestId('logbook-calendar-toggle');
    await expect(calendarToggle).toBeVisible();
    await calendarToggle.click();
    await expect(calendarToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('logbook-calendar-card')).toBeVisible();

    await page.getByTestId('logbook-view-explore-feed').click();
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe(null);
    await expect(page.getByTestId('logbook-calendar-toggle')).toHaveCount(0);
    await expect(page.getByTestId('logbook-calendar-card')).toHaveCount(0);
    await expect(page.getByTestId('logbook-dashboard-curation-link')).toBeVisible();
    await expect(page.getByTestId('logbook-dashboard-curation-link')).toHaveAttribute('href', '/blog/curation');
  });

  test('zero records stays on the list and does not open write', async ({ page }) => {
    await installGtagProbe(page);
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
    await page.route('**/rest/v1/reports**', (route) => {
      const url = new URL(route.request().url());
      if (route.request().method() === 'GET' && !url.searchParams.get('id') && url.searchParams.get('user_id')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fallback();
    });
    await page.goto('/blog?tab=mine', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('아직 남긴 기록이 없어요')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('기록된 여정이 없어요.')).toHaveCount(0);
    await expect(page.getByTestId('logbook-my-records-write')).toBeVisible();
    await expect(page.getByTestId('logbook-my-records-login')).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).pathname).toBe('/blog');
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe('mine');
    await shot(page, 'empty-my-records');
    await page.waitForTimeout(1000);
    await expect.poll(() => new URL(page.url()).pathname).toBe('/blog');
  });

  test('logged-out tab=mine shows a login notice and returns after mock login', async ({ page }) => {
    const dialogs = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      return dialog.dismiss();
    });
    await installLogbookReportRoutes(page, OWNER_ID);
    await page.route('**/auth/v1/token**', (route) => {
      const url = route.request().url();
      if (route.request().method() === 'POST' && url.includes('grant_type=password')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockAuthSession(OWNER_ID)),
        });
      }
      return route.fallback();
    });
    await page.goto('/blog?tab=mine', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('logbook-my-records-login')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('로그인하면 내 기록을 볼 수 있어요')).toHaveCount(1);
    await expect(page.getByText('로그인 후 내가 남긴 기록 목록으로 돌아옵니다.')).toHaveCount(0);
    await shot(page, 'logged-out-mine-guide');
    await expect(page.getByTestId('logbook-official-review-hub')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '탐험 피드', exact: true })).toHaveCount(0);
    await expect(page.getByText('메롱')).toHaveCount(0);

    await page.getByTestId('logbook-my-records-login-button').click();
    await expect(page).toHaveURL(/\/auth\/login/);
    const from = await page.evaluate(() => history.state?.usr?.from ?? null);
    expect(from).toBe('/blog?tab=mine');
    const stashed = await page.evaluate(() => sessionStorage.getItem('gateo:auth-oauth-post-login'));
    expect(JSON.parse(stashed).path).toBe('/blog?tab=mine');

    await page.getByPlaceholder('name@example.com').fill('e2e@example.com');
    await page.getByPlaceholder('••••••••').fill('e2e-password');
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/, { timeout: 30_000 });
    await expect(page.getByTestId('logbook-my-records-login')).toHaveCount(0);
    await expect(page.getByText('메롱')).toBeVisible();
    expect(dialogs).toEqual([]);
  });

  test('detail back and save land on my records', async ({ page }) => {
    const dialogs = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      return dialog.dismiss();
    });
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
    await page.goto('/blog?tab=mine', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('메롱')).toBeVisible({ timeout: 30_000 });
    await page.getByText('메롱').click();
    await expect(page).toHaveURL(new RegExp(`/blog/${REPORT_ID}`));
    await page.locator('[data-logbook-detail-back]').click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
    await expect(page.getByTestId('logbook-my-records-write')).toBeVisible();
    await expect(page.getByTestId('logbook-official-review-hub')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '탐험 피드', exact: true })).toHaveCount(0);

    await page.goto('/blog/write', { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('이번 여정을 한 문장으로 정의한다면?').fill('목업 저장 기록');
    await page.getByRole('button', { name: 'GATEO에 저장' }).click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/, { timeout: 30_000 });
    await expect.poll(() => new URL(page.url()).pathname).toBe('/blog');
    await expect(page.getByTestId('logbook-my-records-write')).toBeVisible();
    await expect(page.getByTestId('logbook-view-explore-feed')).toBeVisible();
    expect(dialogs).toEqual([]);
  });

  test('1280 sidebar entry and login return to my records', async ({ page }) => {
    await installLogbookReportRoutes(page, null);
    if ((page.viewportSize()?.width ?? 0) < 1024) {
      await page.goto('/blog', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('logbook-my-records-cta')).toBeVisible({ timeout: 30_000 });
      return;
    }
    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('logbook-sidebar-my-records')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('logbook-sidebar-my-records').click();
    await expect(page).toHaveURL(/[?&]tab=mine(?:&|$)/);
    await expect(page.getByTestId('logbook-my-records-login')).toBeVisible();

    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('logbook-sidebar-my-records-login').click();
    await expect(page).toHaveURL(/\/auth\/login/);
    const from = await page.evaluate(() => history.state?.usr?.from ?? null);
    expect(from).toBe('/blog?tab=mine');
    const stashed = await page.evaluate(() => sessionStorage.getItem('gateo:auth-oauth-post-login'));
    expect(JSON.parse(stashed).path).toBe('/blog?tab=mine');
  });
});
