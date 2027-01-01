import { test, expect } from '@playwright/test';

const DEPART_SHORT_KO = '출발 공항';
const DEPART_FULL_KO = '공항 이름 또는 코드';

async function openHwacheonPlannerFlight(page) {
  await page.goto('/place/hwacheon/planner?lang=ko', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#planner-flight-search')).toBeVisible({ timeout: 90_000 });
  const departInput = page.getByTestId('tripcom-flight-depart-input');
  await expect(departInput).toBeVisible({ timeout: 30_000 });
  await expect(departInput).toHaveValue('', { timeout: 15_000 });
  return departInput;
}

test.describe('GAT-377 domestic flight depart placeholder', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.sessionStorage.setItem('gateo_qa', '1');
      } catch {
        /* ignore */
      }
    });
  });

  test('390 — short depart placeholder fits input width', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('390'), '390 viewport only');
    const departInput = await openHwacheonPlannerFlight(page);
    await expect(departInput).toHaveAttribute('placeholder', DEPART_SHORT_KO);
    const fits = await departInput.evaluate((el, placeholder) => {
      const width = el.clientWidth;
      if (width <= 0) return false;
      const style = window.getComputedStyle(el);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return placeholder.length <= 6;
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      return ctx.measureText(placeholder).width <= width;
    }, DEPART_SHORT_KO);
    expect(fits).toBe(true);
  });

  test('1280 — full depart placeholder unchanged', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), '1280 viewport only');
    const departInput = await openHwacheonPlannerFlight(page);
    await expect(departInput).toHaveAttribute('placeholder', DEPART_FULL_KO);
  });
});