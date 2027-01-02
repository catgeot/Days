import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import {
  OWNER_ID,
  mockAuthSession,
  seedAuthSession,
} from './fixtures/logbook-owner-edit-mocks.js';

process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';

const OUT_DIR = '/opt/cursor/artifacts/password-toggle';
const SAMPLE_PASSWORD = 'visible-secret-12';

async function ensureOutDir() {
  await mkdir(OUT_DIR, { recursive: true });
}

/** @param {import('@playwright/test').Page} page */
async function loginScreenshot(page, tag) {
  const viewport = page.viewportSize();
  const width = viewport?.width ?? 360;
  const height = viewport?.height ?? 740;
  await page.screenshot({
    path: join(OUT_DIR, `login-${width}x${height}-${tag}.png`),
    clip: { x: 0, y: 0, width, height },
  });
}

/** @param {import('@playwright/test').Locator} input */
function passwordFieldToggle(input) {
  const container = input.locator('xpath=ancestor::div[contains(@class,"relative")][1]');
  const toggle = container.getByRole('button');
  return { toggle };
}

/** @param {import('@playwright/test').Locator} toggle */
async function assertToggleMinSize(toggle) {
  const box = await toggle.boundingBox();
  expect(box).not.toBeNull();
  expect(box.width).totoBeGreaterThanOrEqual(40);
  expect(box.height).totoBeGreaterThanOrEqual(40);
}

async function assertPasswordToggleCycle(input) {
  const { toggle: toggleHidden } = passwordFieldToggle(input);
  await assertToggleMinSize(toggleHidden);

  await expect(toggleHidden).toHaveAttribute('aria-label', '비밀번호 보기');
  await expect(toggleHidden).toHaveAttribute('aria-pressed', 'false');
  await expect(input).toHaveAttribute('type', 'password');

  await input.fill(SAMPLE_PASSWORD);
  await passwordFieldToggle(input).toggle.click();

  const { toggle: toggleVisible } = passwordFieldToggle(input);
  await expect(toggleVisible).toHaveAttribute('aria-label', '비밀번호 숨기기');
  await expect(toggleVisible).toHaveAttribute('aria-pressed', 'true');
  await expect(input).toHaveAttribute('type', 'text');
  await expect(input).toHaveValue(SAMPLE_PASSWORD);

  await passwordFieldToggle(input).toggle.click();
  const { toggle: toggleAgain } = passwordFieldToggle(input);
  await expect(toggleAgain).toHaveAttribute('aria-label', '비밀번호 보기');
  await expect(toggleAgain).toHaveAttribute('aria-pressed', 'false');
  await expect(input).toHaveAttribute('type', 'password');
}

/** @param {import('@playwright/test').Page} page */
async function installSubmitCounter(page) {
  await page.evaluate(() => {
    window.__PW_SUBMIT_COUNT__ = 0;
    const form = document.querySelector('form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        window.__PW_SUBMIT_COUNT__ += 1;
      });
    }
  });
}

test.describe('password visibility toggle', () => {
  test.beforeAll(async () => {
    await ensureOutDir();
  });

  test('login @360x740', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });

    const passwordInput = page.locator('input[autocomplete="current-password"]');
    const { toggle } = passwordFieldToggle(passwordInput);

    await loginScreenshot(page, 'hidden');
    await assertPasswordToggleCycle(passwordInput);

    await toggle.click();
    await loginScreenshot(page, 'visible');

    await installSubmitCounter(page);
    await toggle.click();
    await toggle.click();
    await expect.poll(async () => page.evaluate(() => window.__PW_SUBMIT_COUNT__ ?? 0)).toBe(0);
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('login @1280x800', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });

    const passwordInput = page.locator('input[autocomplete="current-password"]');
    const { toggle } = passwordFieldToggle(passwordInput);

    await loginScreenshot(page, 'hidden');
    await assertPasswordToggleCycle(passwordInput);
    await toggle.click();
    await loginScreenshot(page, 'visible');
  });

  test('update-password — both fields toggle without submit', async ({ page }) => {
    await seedAuthSession(page, OWNER_ID);
    await page.route('**/auth/v1/**', (route) => {
      const req = route.request();
      const url = req.url();
      if (req.method() === 'GET' && url.includes('/user')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockAuthSession(OWNER_ID)),
        });
      }
      if (req.method() === 'PUT' && url.includes('/user')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      if (req.method() === 'POST' && url.includes('grant_type=refresh_token')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockAuthSession(OWNER_ID)),
        });
      }
      return route.fallback();
    });

    await page.goto('/auth/update-password', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/auth\/update-password/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: '새 비밀번호' })).toBeVisible({ timeout: 15_000 });

    const newInput = page.locator('input[autocomplete="new-password"]').first();
    const confirmInput = page.locator('input[autocomplete="new-password"]').nth(1);

    await assertPasswordToggleCycle(newInput);
    await assertPasswordToggleCycle(confirmInput);

    await installSubmitCounter(page);
    const { toggle } = passwordFieldToggle(newInput);
    await toggle.click();
    await toggle.click();
    await expect.poll(async () => page.evaluate(() => window.__PW_SUBMIT_COUNT__ ?? 0)).toBe(0);
  });
});