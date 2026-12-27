/**
 * 외교부 공식 입국·여행경보 블록 — mock country_entry_info + 390 캡처
 */
import { mkdirSync } from 'node:fs';
import { test, expect } from './fixtures.js';

const artifactDir = '/opt/cursor/artifacts';

const CN_ROW = {
  country_iso2: 'CN',
  gnrl_pspt_visa_cn: '30일(한시적 일방조치~28.12.31까지)',
  visa_status: 'exempt',
  visa_listed: true,
  alarm_listed: true,
  alarms: [{ lvl: 2, region_ty: '전체', remark: '여행자제 안내' }],
  synced_at: '2026-12-27T03:00:00.000Z',
};

function toolkitRow(placeId) {
  return {
    place_id: placeId,
    toolkit_updated_at: '2026-12-01T00:00:00.000Z',
    essential_guide: {
      categories: {
        visa: { advice: '중국 입국 시 여권과 왕복 항공권을 준비하세요.' },
        airport_transfer: { advice: '공항철도 또는 택시' },
        safety: { advice: '치안' },
      },
    },
  };
}

async function installRoutes(page, { iso2, row }) {
  await page.route('**/rest/v1/country_entry_info**', async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const url = decodeURIComponent(route.request().url());
    if (url.includes(`country_iso2=eq.${iso2}`)) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(row),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
  });
  await page.route('**/rest/v1/place_toolkit**', async (route) => {
    const url = decodeURIComponent(route.request().url());
    const placeId = /shanghai/i.test(url) ? 'shanghai' : 'shanghai';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([toolkitRow(placeId)]),
    });
  });
}

async function shot(page, name) {
  mkdirSync(artifactDir, { recursive: true });
  const viewport = page.viewportSize();
  await page.screenshot({
    path: `${artifactDir}/${name}.png`,
    clip: { x: 0, y: 0, width: 390, height: Math.min(viewport?.height || 844, 844) },
    animations: 'disabled',
  });
}

test.describe('MOFA official entry info', () => {
  test('장소 갤러리 입국 + 플래너 비자 카드에 공식 블록 표시 (ko)', async ({ page }) => {
    await installRoutes(page, { iso2: 'CN', row: CN_ROW });
    await page.goto('/place/shanghai/gallery?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const info = page.locator('[data-local-info="gallery"]').filter({ visible: true });
    await expect(info).toBeVisible({ timeout: 60_000 });
    await info.getByRole('button', { name: /입국/ }).click();
    const official = info.locator('[data-official-entry-info]');
    await expect(official).toBeVisible({ timeout: 30_000 });
    await expect(official).toContainText('사증면제: 30일');
    await expect(official).toContainText('여행경보');
    await shot(page, 'mofa-entry-gallery-shanghai-390');

    await page.goto('/place/shanghai/planner?lang=ko#planner-prep-visa', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    await expect(page.locator('[data-official-entry-info]')).toHaveCount(1);
    const visaOfficial = page.locator('[data-official-entry-info]').first();
    await expect(visaOfficial).toBeVisible({ timeout: 60_000 });
    await expect(visaOfficial).toContainText('외교부 공공데이터');
    await visaOfficial.scrollIntoViewIfNeeded();
    await shot(page, 'mofa-entry-planner-visa-shanghai-390');
  });

  test('영어 화면에서는 공식 블록 숨김', async ({ page }) => {
    await installRoutes(page, { iso2: 'CN', row: CN_ROW });
    await page.goto('/place/shanghai/gallery?lang=en', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const info = page.locator('[data-local-info="gallery"]').filter({ visible: true });
    await expect(info).toBeVisible({ timeout: 60_000 });
    await info.getByRole('button', { name: /Entry|입국/i }).click();
    await expect(info.locator('[data-official-entry-info]')).toHaveCount(0);
  });
});