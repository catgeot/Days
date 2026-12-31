import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const TOOLKIT_ROWS = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'fixtures/gat-372-planner-overseas-arrival-toolkit.json'),
    'utf8',
  ),
);

const PARTNER_HOST =
  /myrealtrip\.com|myrealt\.rip|klook\.com|trip\.com|getyourguide\.com|12go\.asia|airalo\.|holafly\.|tiqets\.|bounce\.com|bikesbooking\.|directferries\./i;

async function stubPlannerToolkit(page) {
  await page.route('**/*', (route) => {
    const url = route.request().url();
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      return route.continue();
    }
    if (PARTNER_HOST.test(host) || /gemini-proxy|generativelanguage\.googleapis/i.test(url)) {
      return route.abort();
    }
    return route.continue();
  });

  await page.route('https://example.supabase.co/**', async (route) => {
    const rawUrl = decodeURIComponent(route.request().url());
    if (rawUrl.includes('place_toolkit')) {
      const slug = Object.keys(TOOLKIT_ROWS).find((key) => rawUrl.includes(key));
      const row = slug ? TOOLKIT_ROWS[slug] : null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(row ? [row] : []),
      });
      return;
    }
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
}

async function openPlannerWithTimeline(page, slug) {
  await page.goto(`/place/${slug}/planner?lang=ko`, { waitUntil: 'domcontentloaded' });
  await expect(
    page.locator('[data-planner-scroll-root]').getByRole('tab', { name: /필수/ }).first(),
  ).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText('상세 여정 플래너')).toBeVisible({ timeout: 30_000 });
}

test.describe('GAT-372 domestic overseas arrival line @mocked', () => {
  test.beforeEach(async ({ page }) => {
    await stubPlannerToolkit(page);
    await page.addInitScript(() => {
      try {
        window.sessionStorage.setItem('gateo_qa', '1');
      } catch {
        /* ignore */
      }
    });
  });

  test('화천 — ICN 한 줄이 첫 STEP 위에 표시 (390)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('390'), '390 viewport only');
    await openPlannerWithTimeline(page, 'hwacheon');

    const line = page.getByTestId('planner-overseas-arrival-line');
    await expect(line).toBeVisible();
    await expect(line).toContainText('해외에서 도착하는 경우');
    await expect(line).toContainText('ICN');

    const timeline = page.locator('[data-testid="planner-overseas-arrival-line"]');
    const firstStep = page.getByText('STEP 1', { exact: false }).first();
    const lineBox = await timeline.boundingBox();
    const stepBox = await firstStep.boundingBox();
    assertBoxes(lineBox, stepBox);
  });

  test('후쿠오카 — 해외 장소는 한 줄 없음 (1280)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), '1280 viewport only');
    await openPlannerWithTimeline(page, 'fukuoka');
    await expect(page.getByTestId('planner-overseas-arrival-line')).toHaveCount(0);
  });
});

function assertBoxes(lineBox, stepBox) {
  if (!lineBox || !stepBox) throw new Error('missing bounding boxes for overseas arrival line vs STEP 1');
  if (lineBox.y >= stepBox.y) {
    throw new Error('overseas arrival line must appear above the first timeline step');
  }
}