import { test, expect } from './fixtures.js';

test.use({ ignoreHTTPSErrors: true });

test.describe('World events hub ended section', () => {
  test('one «종료된 행사» heading above first ended card', async ({ page }) => {
    await page.goto('/world-events');
    await expect(page.getByRole('heading', { level: 1, name: '세계 행사 일정' })).toBeVisible({
      timeout: 60_000,
    });

    const endedHeading = page.locator('[data-world-events-ended-section]');
    await expect(endedHeading).toHaveCount(1);
    await expect(endedHeading.getByRole('heading', { level: 2, name: '종료된 행사' })).toBeVisible();

    const fringe = page.getByRole('article').filter({ hasText: '에든버러 프린지' });
    await expect(fringe.first()).toBeVisible({ timeout: 60_000 });

    const headingBox = await endedHeading.boundingBox();
    const fringeBox = await fringe.first().boundingBox();
    assertBoxes(headingBox, fringeBox);
    expect(headingBox.y).toBeLessThan(fringeBox.y);

    await expect(fringe.first()).toContainText('종료된 행사');
    await expect(fringe.first()).toContainText('다음 시즌 미정');
    await expect(fringe.first()).toContainText('2026');
  });
});

/** @param {import('playwright').BoundingBox | null} headingBox @param {import('playwright').BoundingBox | null} fringeBox */
function assertBoxes(headingBox, fringeBox) {
  expect(headingBox).not.toBeNull();
  expect(fringeBox).not.toBeNull();
}