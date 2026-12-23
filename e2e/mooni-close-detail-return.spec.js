/**
 * T-60 #1 compass then close returns home; T-61 chat detail close restores MOONi.
 * npx playwright test --config=playwright.config.mooni-close-detail-return.js
 */
import { test, expect } from './fixtures.js';
import { buildGeminiProxyMockBody } from './gemini-proxy-mock-response.js';
import { dismissMooniHintIfPresent } from './helpers.js';

const PLACE_SLUG = 'eiffel-tower';
const LINK_SLUG = 'louvre-museum';
const MOCK_MARKER = 'E2E-MOONI-DETAIL-RETURN-9f3c';

async function openPlaceMooni(page, slug = PLACE_SLUG) {
  await page.goto(`/place/${slug}?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await dismissMooniHintIfPresent(page);
  const mooniBtn = page.locator('.place-header-mooni-btn').first();
  await expect(mooniBtn).toBeVisible({ timeout: 60_000 });
  await mooniBtn.click();
  await expect(page.getByTestId('mooni-chat-close')).toBeVisible({ timeout: 60_000 });
}

test.describe('MOONi close and detail return', () => {
  test.setTimeout(180_000);

  test('T-60 #1 — compass then chat close returns home globe', async ({ page }) => {
    await openPlaceMooni(page);
    const compass = page.getByRole('button', {
      name: /선택한 여행지 해제하고 일반 탐색으로 돌아가기|Clear selected destination and return to general exploration/i,
    }).first();
    await expect(compass).toBeVisible({ timeout: 30_000 });
    await compass.click();
    await expect(page).toHaveURL(/\/(\?.*)?$/, { timeout: 30_000 });
    await expect(page.getByTestId('mooni-chat-close')).toBeVisible();

    await page.getByTestId('mooni-chat-close').click();
    await expect(page.getByTestId('mooni-chat-close')).toBeHidden({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/(\?.*)?$/);
    await expect(page.locator('.mapboxgl-canvas, .mapboxgl-map').first()).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByRole('button', { name: /써머리 닫기|Close summary/i })).toHaveCount(0);
  });

  test('direct place close still returns home', async ({ page }) => {
    await page.goto(`/place/${PLACE_SLUG}?lang=ko`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    const close = page.getByRole('button', { name: /뒤로가기|Back/i }).first();
    await expect(close).toBeVisible({ timeout: 60_000 });
    await close.click();
    await expect(page).toHaveURL(/\/(\?.*)?$/, { timeout: 30_000 });
    await expect(page.locator('.mapboxgl-canvas, .mapboxgl-map').first()).toBeVisible({
      timeout: 60_000,
    });
  });

  test('T-61 — chat place link close restores MOONi scroll', async ({ page, context }) => {
    await context.route(/\/functions\/v1\/gemini-proxy/i, async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      const longBody = Array.from(
        { length: 18 },
        (_, i) =>
          `문단 ${i + 1}: 에펠탑에서 세느강을 따라 걸으면 광장과 전망이 이어지고, 근처 명소를 자세히 안내합니다.`,
      ).join('\n\n');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          buildGeminiProxyMockBody(
            `${MOCK_MARKER}\n\n${longBody}\n\n근처 명소는 [루브르 박물관](https://www.gateo.kr/place/${LINK_SLUG}) 입니다.`,
          ),
        ),
      });
    });

    await openPlaceMooni(page);
    const input = page.getByRole('textbox', {
      name: /메시지 입력|직접 입력|Type a message|Type directly/i,
    });
    await expect(input).toBeVisible({ timeout: 30_000 });
    await input.fill('근처 명소 알려줘');
    const chatForm = input.locator('xpath=ancestor::form[1]');
    const sendButton = chatForm.getByRole('button', { name: /전송|Send/i });
    if (await sendButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await sendButton.click();
    } else {
      await chatForm.locator('button[type="submit"]').click();
    }
    await expect(page.getByText(MOCK_MARKER)).toBeVisible({ timeout: 90_000 });

    const scroll = page.getByTestId('mooni-message-scroll');
    await expect
      .poll(async () => scroll.evaluate((el) => el.scrollHeight - el.clientHeight), {
        timeout: 15_000,
      })
      .toBeGreaterThanOrEqual(300);
    await scroll.evaluate((el) => {
      el.scrollTop = Math.max(320, el.scrollHeight - el.clientHeight - 24);
    });
    const savedScroll = await scroll.evaluate((el) => el.scrollTop);
    expect(savedScroll).toBeGreaterThanOrEqual(300);

    const detailLink = page.getByRole('link', { name: /루브르 박물관/ });
    await expect(detailLink).toBeVisible({ timeout: 30_000 });
    await detailLink.click();
    await expect(page).toHaveURL(new RegExp(`/place/${LINK_SLUG}`), { timeout: 60_000 });
    await expect(page.getByTestId('mooni-chat-close')).toHaveCount(0);

    const close = page.getByRole('button', { name: /뒤로가기|Back/i }).first();
    await expect(close).toBeVisible({ timeout: 60_000 });
    await close.click();

    await expect(page).toHaveURL(new RegExp(`/place/${PLACE_SLUG}`), { timeout: 60_000 });
    await expect(page.getByTestId('mooni-chat-close')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(MOCK_MARKER)).toBeVisible({ timeout: 30_000 });
    // Auto-scroll to the last question runs ~100ms after messages paint.
    await page.waitForTimeout(800);
    const restored = await page.getByTestId('mooni-message-scroll').evaluate((el) => el.scrollTop);
    expect(restored).toBeGreaterThanOrEqual(300);
    expect(restored).toBeGreaterThanOrEqual(Math.max(0, savedScroll - 24));
  });
});
