import { test, expect } from '@playwright/test';
import { waitFestivalNearbyAttractionsReady } from '../scripts/lib/festival-nearby-load-more-qa.mjs';
import {
  E2E_SECTION_LAYOUT_FESTIVAL_ID,
  E2E_PALGYEONG_TITLES,
  installFestivalDetailSectionLayoutFixtures,
} from './festival-detail-section-layout-fixture.js';

async function ordinaryRowCounts(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-festival-section="nearAttractions"]');
    if (!root) return { total: 0, visible: 0, hidden: 0 };
    const rows = [...root.querySelectorAll('[data-nearby-attraction-row]')];
    const hidden = rows.filter((row) => row.classList.contains('hidden')).length;
    return {
      total: rows.length,
      visible: rows.length - hidden,
      hidden,
    };
  });
}

async function openLayoutFestival(page) {
  await page.goto(`/korea/?festival=${E2E_SECTION_LAYOUT_FESTIVAL_ID}`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForSelector('#korea-festival-sheet-title', { timeout: 120_000 });
  await waitFestivalNearbyAttractionsReady(page);
}

for (const viewport of [
  { width: 390, height: 844, label: '390x844' },
  { width: 1280, height: 900, label: '1280x900' },
]) {
  test.describe(`Festival detail section layout — ${viewport.label}`, () => {
    test.beforeEach(async ({ context }) => {
      await installFestivalDetailSectionLayoutFixtures(context);
    });

    test('숙소·투어 block precedes 주변 볼거리 when lodging is present', async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openLayoutFestival(page);
      const lodge = page.locator('[data-festival-section="lodging"]');
      const near = page.locator('[data-festival-section="nearAttractions"]');
      await expect(near).toBeVisible({ timeout: 120_000 });
      if ((await lodge.count()) > 0) {
        const nearBox = await near.boundingBox();
        const lodgeBox = await lodge.boundingBox();
        expect(nearBox).toBeTruthy();
        expect(lodgeBox).toBeTruthy();
        expect(nearBox.y).toBeGreaterThan(lodgeBox.y);
      }
    });

    test('주변 볼거리 collapse + named bundle row (12/7 spec)', async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openLayoutFestival(page);

      const moreBtn = page.locator('[data-festival-near-scenic-more]').first();
      await expect(moreBtn).toBeVisible({ timeout: 30_000 });
      await expect(moreBtn).toHaveText(/남은 \d+곳 더보기/);

      const bundleRow = page.locator('[data-nearby-bundle-collapsed][aria-expanded="false"]').first();
      await expect(bundleRow).toBeVisible();
      await expect(bundleRow).toContainText(/곳/);

      const collapsed = await ordinaryRowCounts(page);
      expect(collapsed.visible).toBe(5);
      expect(collapsed.total).toBeGreaterThanOrEqual(7);
      expect(collapsed.hidden).toBe(collapsed.total - 5);

      const bundleAttractionRowsBefore = await page.locator(
        '[data-nearby-representative-group] [data-nearby-attraction-row]',
      ).count();
      expect(bundleAttractionRowsBefore).toBe(0);

      await bundleRow.click();
      const bundleGroup = page.locator('[data-bundle-list-id="hampyeong-palgyeong"]');
      await expect(
        bundleGroup.locator('[data-nearby-attraction-row]').first(),
      ).toBeVisible({ timeout: 15_000 });
      const bundleRowsAfter = await bundleGroup.locator('[data-nearby-attraction-row]').count();
      expect(bundleRowsAfter).toBeGreaterThan(0);

      const titlesInList = await page.evaluate(() => {
        const root = document.querySelector('[data-festival-section="nearAttractions"]');
        if (!root) return [];
        return [...root.querySelectorAll('[data-nearby-attraction-row]')]
          .filter((el) => !el.classList.contains('hidden'))
          .map((el) => el.textContent || '');
      });
      for (const palTitle of E2E_PALGYEONG_TITLES.slice(0, 3)) {
        const matches = titlesInList.filter((text) => text.includes(palTitle));
        expect(matches.length).toBeLessThanOrEqual(1);
      }

      await moreBtn.click();
      await expect(moreBtn).toBeHidden({ timeout: 10_000 });
      const expanded = await ordinaryRowCounts(page);
      expect(expanded.hidden).toBe(0);
      expect(expanded.visible).toBeGreaterThanOrEqual(7);
    });
  });
}