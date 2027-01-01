import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import { installLogbookReportRoutes } from './fixtures/logbook-owner-edit-mocks.js';

process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';

const OUT_DIR = '/opt/cursor/artifacts/login-flow';
const VIEW_BLOCK = /increment_place_stats|record_place_visit|persist_place_gallery|increment_report_view|page_view|\/views(?:\?|$)|rpc\/increment/i;

async function ensureOutDir() {
  await mkdir(OUT_DIR, { recursive: true });
}

/** @param {import('@playwright/test').Page} page */
async function shot(page, name) {
  const viewport = page.viewportSize() || { width: 390, height: 844 };
  await page.screenshot({
    path: join(OUT_DIR, `${name}.png`),
    clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
  });
}

/** @param {import('@playwright/test').Page} page */
async function blockViewTraffic(page) {
  await page.route(VIEW_BLOCK, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '0',
    });
  });
}

/** @param {import('@playwright/test').Page} page */
async function mockGuestAuth(page) {
  await installLogbookReportRoutes(page, null);
  await page.route('**/auth/v1/token**', async (route) => {
    const url = route.request().url();
    if (url.includes('grant_type=password')) {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'invalid_grant',
          error_description: 'Invalid login credentials',
          code: 'invalid_credentials',
          msg: 'Invalid login credentials',
        }),
      });
      return;
    }
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'mocked' }),
    });
  });
  await page.route('**/auth/v1/recover**', async (route) => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'over_email_send_rate_limit',
        msg: 'email rate limit exceeded',
        message: 'email rate limit exceeded',
      }),
    });
  });
}

test.describe('login flow 390', () => {
  test.beforeAll(async () => {
    await ensureOutDir();
  });

  test('guest write gate X returns to logbook without looping', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockViewTraffic(page);
    await mockGuestAuth(page);

    const dialogs = [];
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.accept();
    });

    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('logbook-write-cta')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('logbook-write-cta').click();
    await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });
    expect(dialogs.some((text) => text.includes('로그인이 필요합니다'))).toBeTruthy();
    await shot(page, 'gate-login');

    const alertsBeforeClose = dialogs.length;
    await page.getByTitle('이전으로 돌아가기').click();
    await expect(page).toHaveURL(/\/blog\/?$/, { timeout: 15_000 });
    await expect(page.getByTestId('logbook-write-cta')).toBeVisible();
    expect(dialogs.length).toBe(alertsBeforeClose);
    await shot(page, 'gate-x-back-logbook');
  });

  test('guest write gate browser back returns to logbook', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockViewTraffic(page);
    await mockGuestAuth(page);
    page.on('dialog', (dialog) => dialog.accept());

    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('logbook-write-cta').click();
    await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });
    await page.goBack();
    await expect(page).toHaveURL(/\/blog/, { timeout: 15_000 });
    await expect(page.getByTestId('logbook-write-cta')).toBeVisible();
    await expect(page).not.toHaveURL(/\/auth\/login/);
  });

  test('login invalid credentials stay Korean', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockViewTraffic(page);
    await mockGuestAuth(page);

    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#auth-login-email').fill('guest@example.com');
    await page.locator('#auth-login-password').fill('wrong-password');
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page.getByText('이메일 또는 비밀번호가 올바르지 않아요')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Invalid login credentials')).toHaveCount(0);
    await shot(page, 'login-korean-error');
  });

  test('empty login shows Korean field hints instead of native bubbles', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockViewTraffic(page);
    await mockGuestAuth(page);

    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page.locator('#auth-login-email-error')).toHaveText('이메일을 입력해 주세요.');
    await expect(page.locator('#auth-login-email')).toHaveAttribute('aria-describedby', 'auth-login-email-error');
    await shot(page, 'login-field-hints');

    await page.goto('/auth/signup', { waitUntil: 'domcontentloaded' });
    await page.locator('#auth-signup-email').fill('bad-email');
    await page.locator('#auth-signup-password').fill('short');
    await page.getByRole('button', { name: '회원가입 하기' }).click();
    await expect(page.locator('#auth-signup-email-error')).toHaveText('이메일 형식이 올바르지 않아요.');
    await expect(page.locator('#auth-signup-password-error')).toHaveText('비밀번호는 8자 이상이어야 해요.');
    await shot(page, 'signup-field-hints');
  });

  test('forgot password title is Korean and rate limit stays Korean', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockViewTraffic(page);
    await mockGuestAuth(page);

    await page.goto('/auth/forgot-password', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: '비밀번호 재설정' })).toBeVisible();
    await expect(page.getByText('Reset Password')).toHaveCount(0);
    await page.locator('#auth-forgot-email').fill('guest@example.com');
    await page.getByRole('button', { name: '링크 보내기' }).click();
    await expect(page.getByText('메일 발송이 잠시 제한되었어요. 잠시 뒤 다시 시도해 주세요.')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('email rate limit exceeded')).toHaveCount(0);
  });

  test('expired password link shows notice and resend', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockViewTraffic(page);
    await mockGuestAuth(page);

    await page.goto('/auth/update-password#error=access_denied&error_code=otp_expired', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByText('비밀번호를 바꾸려면 메일 링크로 다시 확인해 주세요.')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('메일 링크가 만료되었거나 이미 사용되었어요. 메일을 다시 받아 주세요.')).toBeVisible();
    await expect(page.getByRole('link', { name: '메일 다시 받기' })).toBeVisible();
    await shot(page, 'password-expired');
    await page.getByRole('link', { name: '메일 다시 받기' }).click();
    await expect(page).toHaveURL(/\/auth\/forgot-password/);
  });
});

test.describe('signup consent notices', () => {
  test.beforeAll(async () => {
    await ensureOutDir();
  });

  test('login and signup show consent lines and open terms and privacy tabs', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width || 390;
    await blockViewTraffic(page);
    await mockGuestAuth(page);

    await page.goto('/auth/signup', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('auth-consent-email')).toContainText(
      '가입하면 이용약관에 동의하고 개인정보처리방침을 확인한 것으로 봐요.',
    );
    await expect(page.getByTestId('auth-consent-age')).toHaveText('GATEO 회원 가입은 만 14세 이상만 할 수 있어요.');
    await expect(page.getByTestId('auth-consent-social')).toContainText(
      'Google 또는 Kakao로 계속하면 이용약관에 동의하고 개인정보처리방침을 확인한 것으로 봐요.',
    );
    await page.getByTestId('auth-consent-email').scrollIntoViewIfNeeded();
    await shot(page, `signup-consent-${width}`);

    await page.locator('#auth-signup-email').fill('keep@example.com');
    await page.getByTestId('auth-consent-email').getByTestId('auth-consent-terms').click();
    await expect(page.getByRole('heading', { name: 'Terms of Service (이용약관)' })).toBeVisible();
    await shot(page, `signup-modal-terms-${width}`);
    await page.locator('h2').locator('xpath=following-sibling::button').click();
    await expect(page.getByRole('heading', { name: 'Terms of Service (이용약관)' })).toHaveCount(0);
    await expect(page.locator('#auth-signup-email')).toHaveValue('keep@example.com');

    await page.getByTestId('auth-consent-email').getByTestId('auth-consent-privacy').click();
    await expect(page.getByRole('heading', { name: '개인정보처리방침' })).toBeVisible();
    await expect(page.getByText('최종 업데이트: 2027-01-01')).toBeVisible();
    await expect(
      page.getByText(
        'GATEO는 방문 통계를 확인하고 서비스를 개선하기 위해 Google Analytics(GA4)와 Vercel Analytics를 사용합니다.',
      ),
    ).toBeVisible();
    await shot(page, `signup-modal-privacy-${width}`);
    await page.locator('h2').locator('xpath=following-sibling::button').click();

    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('auth-consent-email')).toHaveCount(0);
    await expect(page.getByTestId('auth-consent-social')).toContainText(
      'Google 또는 Kakao로 계속하면 이용약관에 동의하고 개인정보처리방침을 확인한 것으로 봐요.',
    );
    await expect(page.getByTestId('auth-consent-age')).toHaveText('GATEO 회원 가입은 만 14세 이상만 할 수 있어요.');
    await page.getByTestId('auth-consent-social').scrollIntoViewIfNeeded();
    await shot(page, `login-consent-${width}`);

    await page.getByTestId('auth-consent-social').getByTestId('auth-consent-terms').click();
    await expect(page.getByRole('heading', { name: 'Terms of Service (이용약관)' })).toBeVisible();
    await shot(page, `login-modal-terms-${width}`);
    await page.locator('h2').locator('xpath=following-sibling::button').click();

    await page.getByTestId('auth-consent-social').getByTestId('auth-consent-privacy').click();
    await expect(page.getByRole('heading', { name: '개인정보처리방침' })).toBeVisible();
    await shot(page, `login-modal-privacy-${width}`);
  });
});

