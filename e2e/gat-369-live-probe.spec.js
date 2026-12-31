import { test, expect } from '@playwright/test';

const BLOCKED = [
  '**/functions/v1/rpc-increment**',
  '**/functions/v1/record_place_visit**',
  '**/functions/v1/persist_place_gallery**',
  '**/functions/v1/increment_place_stats**',
  '**/functions/v1/page_view**',
  '**/functions/v1/gemini-proxy**',
  '**/functions/v1/update-place-toolkit**',
];

async function blockNoisyRoutes(page) {
  for (const pattern of BLOCKED) {
    await page.route(pattern, (route) => route.abort());
  }
}

test.describe('GAT-369 live probe', () => {
  test('제주·경주 허브 축제 카운트(기간 필터 vs 데이터)', async ({ page }) => {
    await blockNoisyRoutes(page);
    await page.goto('https://www.gateo.kr/korea?lang=ko', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000);

    const sidoLocator = page.locator('button').filter({ hasText: /^(전국|서울|부산|제주|경북)/ });
    const chipTexts = (await sidoLocator.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());

    const jejuChip = page.getByRole('button', { name: /제주\s*\d*/ }).first();
    const jejuVisible = await jejuChip.isVisible().catch(() => false);
    const jejuText = jejuVisible ? (await jejuChip.innerText()).replace(/\s+/g, ' ') : '(시·도 칩 미표시)';
    const jejuMatch = jejuText.match(/(\d+)/);
    const jejuCount = jejuVisible && jejuMatch ? Number(jejuMatch[1]) : null;

    const gyeongbuk = page.getByRole('button', { name: /경북\s*\d*/ }).first();
    await expect(gyeongbuk).toBeVisible({ timeout: 60_000 });
    await gyeongbuk.click();
    await page.waitForTimeout(2000);

    const cityButtons = page.locator('button').filter({ hasText: /경주|포항|안동/ });
    const cityChipTexts = (await cityButtons.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    const gyeongjuChip = page.getByRole('button', { name: /경주\s*\d*/ }).first();
    const gyeongjuVisible = await gyeongjuChip.isVisible().catch(() => false);
    const gyeongjuText = gyeongjuVisible
      ? (await gyeongjuChip.innerText()).replace(/\s+/g, ' ')
      : '(시·군 칩 미표시)';
    const gyeongjuMatch = gyeongjuText.match(/(\d+)/);
    const gyeongjuCount = gyeongjuVisible && gyeongjuMatch ? Number(gyeongjuMatch[1]) : null;

    const probe = {
      jejuCount,
      gyeongjuCount,
      jejuText,
      gyeongjuText,
      jejuVisible,
      gyeongjuVisible,
      sidoChips: chipTexts,
      cityChips: cityChipTexts,
    };
    await page.evaluate((payload) => {
      globalThis.__gat369FestivalProbe = payload;
    }, probe);

    expect(chipTexts.length).toBeGreaterThan(0);
    test.info().attach('gat369-festival-probe', {
      body: JSON.stringify(probe, null, 2),
      contentType: 'application/json',
    });
  });
});