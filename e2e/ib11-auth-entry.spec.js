import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';

process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
import {
  OWNER_ID,
  seedAuthSession,
  installLogbookReportRoutes,
} from './fixtures/logbook-owner-edit-mocks.js';

const OUT_DIR = '/opt/cursor/artifacts/ib11';
const VIEW_BLOCK = /increment_place_stats|record_place_visit|persist_place_gallery|increment_report_view|page_view|\/views(?:\?|$)|rpc\/increment/i;

async function ensureOutDir() {
  await mkdir(OUT_DIR, { recursive: true });
}

function langTag(lang) {
  return lang === 'en' ? 'en' : 'ko';
}

function widthTag(page) {
  return String(page.viewportSize()?.width ?? 390);
}

async function shot(page, name) {
  const viewport = page.viewportSize() || { width: 390, height: 844 };
  await page.screenshot({
    path: join(OUT_DIR, `${widthTag(page)}-${name}.png`),
    clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
  });
}

async function blockAuthMailAndWrites(page) {
  await page.route(VIEW_BLOCK, async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '0' });
  });
  await page.route('**/auth/v1/signup**', async (route) => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'blocked-e2e-signup' }),
    });
  });
  await page.route('**/auth/v1/recover**', async (route) => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'blocked-e2e-recover' }),
    });
  });
  await page.route('**/auth/v1/otp**', async (route) => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'blocked-e2e-otp' }),
    });
  });
}

function shortcutColumn(page) {
  const width = page.viewportSize()?.width ?? 390;
  const testId = width <= 600 ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function waitGlobe(page) {
  await expect(page.locator('.mapboxgl-canvas, canvas').first()).toBeVisible({ timeout: 120_000 });
}

async function gotoHome(page, lang = 'ko', { loggedIn = false } = {}) {
  await blockAuthMailAndWrites(page);
  if (loggedIn) {
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
  } else {
    await installLogbookReportRoutes(page, null);
  }
  const qs = lang === 'en' ? '/?lang=en' : '/';
  await page.goto(qs, { waitUntil: 'domcontentloaded' });
  await waitGlobe(page);
}

async function expandSitemapMenu(page) {
  const column = shortcutColumn(page);
  const expand = column.getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
  await expect(expand).toBeVisible({ timeout: 60_000 });
  await expand.click();
  await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  return column;
}

function copy(lang) {
  if (lang === 'en') {
    return {
      signIn: 'Sign in',
      signUp: 'Sign up',
      myGroup: /My|Account|내 정보/i,
    };
  }
  return {
    signIn: '로그인',
    signUp: '회원가입',
    myGroup: /내 정보/,
  };
}

test.describe('IB-11 auth entry', () => {
  test.beforeAll(async () => {
    await ensureOutDir();
  });

  for (const lang of ['ko', 'en']) {
    test(`guest home, menu, logo panel, auth tabs (${lang})`, async ({ page }) => {
      const labels = copy(lang);
      await gotoHome(page, lang);
      const width = page.viewportSize()?.width ?? 390;

      if (width >= 768) {
        await expect(page.getByTestId('home-bottom-login')).toBeVisible({ timeout: 30_000 });
        await expect(page.getByTestId('home-bottom-signup')).toBeVisible();
        await shot(page, `${langTag(lang)}-guest-home-bottom`);
      } else {
        await expect(page.getByTestId('home-bottom-login')).toBeHidden();
        await expect(page.getByTestId('home-bottom-signup')).toBeHidden();
        await shot(page, `${langTag(lang)}-guest-home`);
      }

      const column = await expandSitemapMenu(page);
      const menu = column.getByTestId('home-sitemap-menu');
      const authRow = menu.getByTestId('home-sitemap-menu-auth');
      await expect(authRow).toBeVisible();
      const menuBox = await menu.boundingBox();
      expect(menuBox).toBeTruthy();
      expect(menuBox.width).toBeLessThanOrEqual(195.5);

      const signInLink = authRow.getByRole('link', { name: labels.signIn, exact: true });
      const signUpLink = authRow.getByRole('link', { name: labels.signUp, exact: true });
      await expect(signInLink).toBeVisible();
      await expect(signUpLink).toBeVisible();
      const signInBox = await signInLink.boundingBox();
      const signUpBox = await signUpLink.boundingBox();
      expect(signInBox).toBeTruthy();
      expect(signUpBox).toBeTruthy();
      expect(Math.abs(signInBox.y - signUpBox.y)).toBeLessThan(4);
      expect(signInBox.x + signInBox.width).toBeLessThanOrEqual(signUpBox.x + 1);

      await column.getByTestId('home-sitemap-group-toggle-my').click();
      const myPanel = column.getByTestId('home-sitemap-group-panel-my');
      await expect(myPanel).toBeVisible();
      await expect(myPanel.getByRole('link', { name: labels.signIn, exact: true })).toHaveCount(0);
      await shot(page, `${langTag(lang)}-guest-menu`);

      await signInLink.click();
      await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });

      await gotoHome(page, lang);
      const columnAgain = await expandSitemapMenu(page);
      await columnAgain.getByTestId('home-sitemap-menu-sign-up').click();
      await expect(page).toHaveURL(/\/auth\/signup/, { timeout: 15_000 });

      await gotoHome(page, lang);
      await page.getByRole('button', { name: /메뉴 열기|Open menu/i }).click();
      await expect(page.getByTestId('logo-panel-guest-sign-in-card')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('logo-panel-guest-sign-up')).toBeVisible();
      await shot(page, `${langTag(lang)}-guest-logo-panel`);
      await page.getByTestId('logo-panel-guest-sign-up').click();
      await expect(page).toHaveURL(/\/auth\/signup/, { timeout: 15_000 });
      await expect(page.getByTestId('auth-mode-tabs')).toBeVisible();
      await expect(page.getByTestId('auth-consent-email')).toContainText(
        lang === 'en'
          ? 'By signing up, you agree to the Terms of Service and acknowledge the Privacy Policy.'
          : '가입하면 이용약관에 동의하고 개인정보처리방침을 확인한 것으로 봐요.',
      );
      await expect(page.getByTestId('auth-consent-age')).toBeVisible();
      await shot(page, `${langTag(lang)}-signup-tabs`);

      await page.getByTestId('auth-mode-tab-login').click();
      await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });
      await expect(page.getByTestId('auth-mode-tab-login')).toHaveAttribute('aria-selected', 'true');
      await shot(page, `${langTag(lang)}-login-tabs`);

      await page.getByTestId('auth-mode-tab-signup').click();
      await expect(page).toHaveURL(/\/auth\/signup/);
      await page.getByTestId('auth-mode-tab-login').click();
      await expect(page).toHaveURL(/\/auth\/login/);
      await page.goBack();
      await expect(page).not.toHaveURL(/\/auth\/(login|signup)/, { timeout: 15_000 });
    });
  }

  for (const lang of ['ko', 'en']) {
    test(`logged-in menu hides guest auth row (${lang})`, async ({ page }) => {
      await gotoHome(page, lang, { loggedIn: true });
      const width = page.viewportSize()?.width ?? 390;
      if (width >= 768) {
        await expect(page.getByTestId('home-bottom-signup')).toBeHidden();
        await expect(page.getByTestId('home-bottom-login')).toBeHidden();
      }
      const column = await expandSitemapMenu(page);
      await expect(column.getByTestId('home-sitemap-menu-auth')).toHaveCount(0);
      await column.getByTestId('home-sitemap-group-toggle-my').click();
      await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();
      await expect(column.getByRole('button', { name: /로그아웃|Sign out/i })).toBeVisible();
      await shot(page, `${langTag(lang)}-logged-in-menu`);
    });
  }

  test('short 390x667 menu auth row does not cover accordion items', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 390) !== 390, 'short-height check is 390 only');
    await page.setViewportSize({ width: 390, height: 667 });
    await gotoHome(page, 'en');
    const column = await expandSitemapMenu(page);
    const menu = column.getByTestId('home-sitemap-menu');
    const authRow = menu.getByTestId('home-sitemap-menu-auth');
    await expect(authRow).toBeVisible();
    const festivalItem = column.getByTestId('home-sitemap-group-panel-festival').locator('a,button').first();
    await expect(festivalItem).toBeVisible();
    const overlap = await page.evaluate(() => {
      const auth = document.querySelector('[data-testid="home-sitemap-menu-auth"]');
      const item = document.querySelector('[data-testid="home-sitemap-group-panel-festival"] a, [data-testid="home-sitemap-group-panel-festival"] button');
      if (!auth || !item) return true;
      const a = auth.getBoundingClientRect();
      const b = item.getBoundingClientRect();
      return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    });
    expect(overlap).toBe(false);
    const menuBox = await menu.boundingBox();
    expect(menuBox.width).toBeLessThanOrEqual(195.5);
    await shot(page, 'en-guest-menu-667');
  });

  test('PC bottom signup goes to signup and login still returns from', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 390) < 768, 'PC bottom is md+ only');
    await gotoHome(page, 'ko');
    await page.getByTestId('home-bottom-signup').click();
    await expect(page).toHaveURL(/\/auth\/signup/, { timeout: 15_000 });
    await page.getByTitle('이전으로 돌아가기').click();
    await expect(page).toHaveURL(/\/?(\?.*)?$/, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/\/auth\//);
  });
});
