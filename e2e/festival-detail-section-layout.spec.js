import { test, expect } from '@playwright/test';
import {
  waitFestivalNearbyAttractionsReady,
} from '../scripts/lib/festival-nearby-load-more-qa.mjs';
import {
  E2E_NEARBY_APPEND_FESTIVAL_ID,
  installFestivalNearbyLoadMoreAppendFixtures,
} from './festival-nearby-load-more-append-fixture.js';

async function nearbyRowCounts(page) {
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

async function sectionOrderOk(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return false;
  const lodge = dialog.querySelector('[data-festival-section="lodging"]');
  const near = dialog.querySelector('[data-festival-section="nearAttractions"]');
  if (!lodge || !near) return true;
  const ly = lodge.getBoundingClientRect().top;
  const ny = near.getBoundingClientRect().top;
  return ly < ny;
  });
}

for (const viewport of [
  { width: 390, height: 844, label: '390x844' },
  { width: 1280, height: 900, label: '1280x900' },
]) {
  test.describe(`Festival detail section layout — ${viewport.label}`, () => {
    test.beforeEach(async ({ context }) => {
      await installFestivalNearbyLoadMoreAppendFixtures(context);
    });

    test('숙소·투어 block precedes 주변 볼거리 when lodging is present', async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`/korea/?festival=${E2E_NEARBY_APPEND_FESTIVAL_ID}`, {
        waitUntil: 'domcontentloaded',
        timeout: 120_000,
      });
      await page.waitForSelector('#korea-festival-sheet-title', { timeout: 120_000 });
      await waitFestivalNearbyAttractionsReady(page);
      const lodge = page.locator('[data-festival-section="lodging"]');
      const near = page.locator('[data-festival-section="nearAttractions"]');
      await expect(near).toBeVisible({ timeout: 120_000 });
      if ((await lodge.count()) > 0) {
        const nearBox = await near.boundingBox();
        const lodgeBox = await lodge.boundingBox();
        expect(nearBox).toBeTruthy();
        expect(lodgeBox).toBeTruthy();
        expect(nearBox.y).toBeGreaterThan(lodgeBox.y);
      } else {
        expect(await sectionOrderOk(page)).toBe(true);
      }
    });

    test('주변 볼거리 collapse: 5 visible, hidden rows stay in DOM, expand in place', async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`/korea/?festival=${E2E_NEARBY_APPEND_FESTIVAL_ID}`, {
        waitUntil: 'domcontentloaded',
        timeout: 120_000,
      });
      await page.waitForSelector('#korea-festival-sheet-title', { timeout: 120_000 });
      await waitFestivalNearbyAttractionsReady(page);

      const expandBtn = page.locator('[data-festival-nearby-sights-expand]').first();
      await expect(expandBtn).toBeVisible({ timeout: 30_000 });
      await expect(expandBtn).toContainText(/모두 보기/);

      const collapsed = await nearbyRowCounts(page);
      expect(collapsed.visible).toBe(5);
      expect(collapsed.total).toBeGreaterThan(5);
      expect(collapsed.hidden).toBe(collapsed.total - 5);

      await expandBtn.click();
      await expect(expandBtn).toBeHidden({ timeout: 10_000 });

      const expanded = await nearbyRowCounts(page);
      expect(expanded.visible).toBeGreaterThan(5);
      expect(expanded.hidden).toBe(0);
    });
  });
}