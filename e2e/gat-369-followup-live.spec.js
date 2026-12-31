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

const SITE = (process.env.GAT369_LIVE_SITE || 'https://www.gateo.kr').replace(/\/$/, '');
const expectFixed = process.env.GAT369_EXPECT_FIXED === '1';

async function blockNoisyRoutes(page) {
  for (const pattern of BLOCKED) {
    await page.route(pattern, (route) => route.abort());
  }
}

async function openHwacheonPlanner(page) {
  await blockNoisyRoutes(page);
  await page.goto(`${SITE}/place/hwacheon/planner?lang=ko`, {
    waitUntil: 'domcontentloaded',
  });
  const openPlanner = page.getByRole('button', { name: /전체 플래너 열기/i });
  if (await openPlanner.isVisible().catch(() => false)) {
    await openPlanner.click();
  }
  await page.locator('[data-planner-scroll-root]').first().waitFor({ state: 'visible', timeout: 90_000 });
}

test.describe('GAT-369 follow-up live', () => {
  test('화천 플래너 — ICN 힌트·공항 픽업 부제', async ({ page }) => {
    await openHwacheonPlanner(page);
    const root = page.locator('[data-planner-scroll-root]').first();
    const body = (await root.innerText()).replace(/\s+/g, ' ');

    const pickupLink = page.getByRole('link', { name: /공항 픽업/i }).first();
    await expect(pickupLink).toBeVisible({ timeout: 60_000 });
    const pickupText = (await pickupLink.innerText()).replace(/\s+/g, ' ');

    if (expectFixed) {
      expect(body).not.toMatch(/화천.*도착 공항 코드\(ICN\)/);
      expect(body).toMatch(/관문|육상/);
      expect(pickupText).toMatch(/\(ICN\)|인천/);
      const banner = page.locator('#planner-rental-pickup');
      if (await banner.isVisible().catch(() => false)) {
        expect((await banner.innerText()).replace(/\s+/g, ' ')).toMatch(/ICN|인천/);
      }
    } else {
      expect(body).toMatch(/화천 도착 공항 코드\(ICN\)/);
      expect(pickupText).not.toMatch(/\(ICN\)/);
    }
  });

  test('후쿠오카 플래너 — 국내 관문 문구 없음', async ({ page }) => {
    await blockNoisyRoutes(page);
    await page.goto(`${SITE}/place/fukuoka/planner?lang=ko`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(4000);
    const root = page.locator('[data-planner-scroll-root]').first();
    if (!(await root.isVisible().catch(() => false))) return;
    const text = (await root.innerText()).replace(/\s+/g, ' ');
    expect(text).not.toMatch(/관문 공항에 도착한 뒤 육상·국내 교통/);
  });
});