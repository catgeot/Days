// 국내 장소 현지 정보 — 입국·공항→시내 숨김 / 해외 유지 (mock place_toolkit)
import { test, expect } from '@playwright/test';

function toolkitRow(placeId, name, categories, timelineTitle) {
  return {
    place_id: placeId,
    toolkit_updated_at: '2026-12-01T00:00:00.000Z',
    essential_guide: {
      journey_timeline: [{ step: 1, title: timelineTitle, duration: '하루' }],
      categories,
    },
  };
}

const overseasGuide = (name) => ({
  visa: { advice: `${name} E2E 입국` },
  airport_transfer: { advice: `${name} E2E 공항→시내` },
  accommodation: { advice: `${name} E2E 머물 지역` },
  safety: { advice: `${name} E2E 치안` },
});

const domesticGuide = (name) => ({
  visa: { advice: `${name} E2E 입국(숨김)` },
  airport_transfer: { advice: `${name} E2E 공항(숨김)` },
  accommodation: { advice: `${name} E2E 머물 지역` },
  itinerary: { advice: `${name} E2E 동선` },
  safety: { advice: `${name} E2E 치안` },
});

async function mockToolkit(page, rows) {
  await page.route('**/rest/v1/place_toolkit**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(rows),
    });
  });
}

test.describe('domestic vs overseas local-info entry/airport rows', () => {
  test('화천·서울: 입국·공항→시내 없음', async ({ page }) => {
    await mockToolkit(page, [
      toolkitRow('hwacheon', '화천', domesticGuide('화천'), '화천 E2E 1일차'),
      toolkitRow('seoul', '서울', domesticGuide('서울'), '서울 E2E 1일차'),
    ]);
    for (const slug of ['hwacheon', 'seoul']) {
      await page.goto(`/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded' });
      const gallery = page.locator('[data-local-info="gallery"]:visible');
      await expect(gallery).toBeVisible({ timeout: 60_000 });
      await expect(page.locator('[data-local-info-row="entry"]:visible')).toHaveCount(0);
      await expect(page.locator('[data-local-info-row="airport"]:visible')).toHaveCount(0);
      await expect(gallery).toContainText('머물 지역');
      await expect(gallery).toContainText('치안');
    }
  });

  test('교토·하노이: 입국·공항→시내 유지 (ko)', async ({ page }) => {
    await mockToolkit(page, [
      toolkitRow('kyoto', '교토', overseasGuide('교토'), '교토 E2E 1일차'),
      toolkitRow('hanoi', '하노이', overseasGuide('하노이'), '하노이 E2E 1일차'),
    ]);
    for (const slug of ['kyoto', 'hanoi']) {
      await page.goto(`/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded' });
      const gallery = page.locator('[data-local-info="gallery"]:visible');
      await expect(gallery).toBeVisible({ timeout: 60_000 });
      await expect(page.locator('[data-local-info-row="entry"]:visible')).toContainText('입국');
      await expect(page.locator('[data-local-info-row="airport"]:visible')).toContainText('공항');
    }
  });

  test('seoul en: Entry and airport rows stay hidden', async ({ page }) => {
    await mockToolkit(page, [
      toolkitRow('seoul', 'Seoul', domesticGuide('Seoul'), 'Seoul day 1'),
    ]);
    await page.goto('/place/seoul?lang=en', { waitUntil: 'domcontentloaded' });
    const gallery = page.locator('[data-local-info="gallery"]:visible');
    await expect(gallery).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-local-info-row="entry"]:visible')).toHaveCount(0);
    await expect(page.locator('[data-local-info-row="airport"]:visible')).toHaveCount(0);
    await expect(gallery.getByRole('heading', { name: /Local info/i })).toBeVisible();
  });
});