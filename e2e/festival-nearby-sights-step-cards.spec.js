import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  installFestivalNearbySightsStepFixtures,
} from './festival-nearby-sights-step-fixture.js';
import {
  clickNearScenicMore,
  openFestivalNearbyStep,
} from './festival-nearby-sights-step-helpers.js';
import {
  assertNearbyMoreButtonBeforeBundles,
  assertNoOrphanNearbyDistanceLabels,
  expandNearbySightsFully,
} from './festival-nearby-layout-assertions.js';

const OUT = '/opt/cursor/artifacts/festival-nearby-sights-step';
mkdirSync(OUT, { recursive: true });

test.describe('주변 볼거리 — 카드 모드 390 @nearbyCardsE2e', () => {
  test('원주 접기·전체 펼침 스크린샷', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    const row = await installFestivalNearbySightsStepFixtures(context, 'wonju');
    await openFestivalNearbyStep(page, row.id);
    await assertNoOrphanNearbyDistanceLabels(page);
    await assertNearbyMoreButtonBeforeBundles(page);
    const section = page.locator('[data-festival-section="nearAttractions"]');
    await section.screenshot({ path: join(OUT, 'wonju-card390-collapsed.png') });
    await expandNearbySightsFully(page);
    await section.screenshot({ path: join(OUT, 'wonju-card390-expanded.png') });
    await context.close();
  });

  for (const variant of ['wonju', 'hwacheon', 'donghae', 'hampyeong']) {
    test(`${variant} 더보기 레이아웃(번들 위·거리 라벨)`, async ({ browser }) => {
      const context = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      const page = await context.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      const row = await installFestivalNearbySightsStepFixtures(context, variant);
      await openFestivalNearbyStep(page, row.id);
      await assertNoOrphanNearbyDistanceLabels(page);
      await assertNearbyMoreButtonBeforeBundles(page);
      await expandNearbySightsFully(page);
      await context.close();
    });
  }

  for (const variant of ['hwacheon', 'hampyeong']) {
    test(`${variant} 더보기를 끝까지 탭`, async ({ browser }) => {
      const context = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      const page = await context.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      const row = await installFestivalNearbySightsStepFixtures(context, variant);
      await openFestivalNearbyStep(page, row.id);
      const total = await page.evaluate(() => {
        const sheet = document.querySelector('[role="dialog"]');
        if (!sheet?.dataset?.nearbyRestJson) return 0;
        return JSON.parse(sheet.dataset.nearbyRestJson).length;
      });
      expect(total).toBeGreaterThan(5);
      expect(
        await page.locator('[data-festival-section="nearAttractions"] [data-nearby-cards-section]').count(),
      ).toBeGreaterThan(0);
      let visible = Number(
        await page.evaluate(
          () => document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || '5',
        ),
      );
      expect(visible).toBe(5);
      let guard = 0;
      while (visible < total && guard < 8) {
        const more = page.locator('[data-festival-near-scenic-more]');
        if ((await more.count()) === 0) break;
        const prev = visible;
        await clickNearScenicMore(page);
        await page.waitForFunction(
          (p) =>
            Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0) > p,
          prev,
          { timeout: 20_000 },
        );
        visible = Number(
          await page.evaluate(
            () => document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || '0',
          ),
        );
        guard += 1;
      }
      expect(visible).toBe(total);
      if (total < 8) {
        await expect(page.locator('[data-festival-near-scenic-more]')).toHaveCount(0);
      }
      const section = page.locator('[data-festival-section="nearAttractions"]');
      await section.screenshot({ path: join(OUT, `${variant}-card390-expanded.png`) });
      await context.close();
    });
  }
});