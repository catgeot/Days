import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { waitFestivalNearbyAttractionsReady } from '../scripts/lib/festival-nearby-load-more-qa.mjs';
import {
  E2E_NEARBY_SIGHTS_FIXTURES,
  installFestivalNearbySightsStepFixtures,
} from './festival-nearby-sights-step-fixture.js';

const OUT = '/opt/cursor/artifacts/festival-nearby-sights-step';
mkdirSync(OUT, { recursive: true });

async function openFestival(page, festivalId) {
  await page.goto(`/korea/?festival=${festivalId}`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForSelector('#korea-festival-sheet-title', { timeout: 120_000 });
  await waitFestivalNearbyAttractionsReady(page);
}

async function shotSection(page, fileName, viewport) {
  await page.setViewportSize(viewport);
  const section = page.locator('[data-festival-section="nearAttractions"]');
  await expect(section).toBeVisible({ timeout: 120_000 });
  await section.screenshot({ path: join(OUT, fileName) });
}

/** 카드 모드(기본)에서 더보기 버튼이 하단 FAB에 가리지 않도록 스크롤 */
async function scrollNearScenicMoreIntoView(page) {
  await page.evaluate(() => {
    const btn = document.querySelector('[data-festival-near-scenic-more]');
    const content = document.querySelector('[data-festival-sheet-content]');
    const dialog = document.querySelector('[role="dialog"].overflow-y-auto');
    const md = window.matchMedia('(min-width: 768px)').matches;
    let scroller = dialog;
    if (md && content) {
      const oy = getComputedStyle(content).overflowY;
      if (oy === 'auto' || oy === 'scroll') scroller = content;
    }
    if (!btn || !scroller) return;
    const floaters = [...document.querySelectorAll('button.fixed')].filter((el) => {
      const label = `${el.getAttribute('aria-label') || ''} ${el.textContent || ''}`;
      return /무니|mooni|맨 위로|scroll/i.test(label);
    });
    const fabTop =
      floaters
        .map((el) => el.getBoundingClientRect().top)
        .filter((y) => y > 0)
        .sort((a, b) => a - b)[0] ?? window.innerHeight - 8;
    const rect = btn.getBoundingClientRect();
    if (rect.bottom > fabTop - 12 || rect.top < scroller.getBoundingClientRect().top + 48) {
      const scRect = scroller.getBoundingClientRect();
      const delta = rect.bottom - (fabTop - 12);
      scroller.scrollTop += delta;
      const after = btn.getBoundingClientRect();
      if (after.top < scRect.top + 48) {
        scroller.scrollTop -= scRect.top + 48 - after.top;
      }
    }
  });
  await page.waitForTimeout(200);
}

async function clickNearScenicMore(page) {
  const more = page.locator('[data-festival-near-scenic-more]').first();
  await scrollNearScenicMoreIntoView(page);
  await expect(more).toBeVisible();
  await more.click();
}

const VIEWPORTS = [
  { width: 390, height: 844, suffix: '390' },
  { width: 1280, height: 900, suffix: '1280' },
];

for (const viewport of VIEWPORTS) {
  test.describe(`주변 볼거리 stepped 더보기 — ${viewport.suffix}`, () => {
    test('동해: 짧은 목록이면 더보기 없음(죽은 버튼 방지)', async ({ page, context }) => {
      const row = await installFestivalNearbySightsStepFixtures(context, 'donghae');
      await openFestival(page, row.id);
      const restCount = await page.evaluate(() => {
        const sheet = document.querySelector('[role="dialog"]');
        if (!sheet?.dataset?.nearbyRestJson) return 0;
        return JSON.parse(sheet.dataset.nearbyRestJson).length;
      });
      const more = page.locator('[data-festival-near-scenic-more]');
      if (restCount < 8) {
        await expect(more).toHaveCount(0);
      } else if (await more.count()) {
        const visibleBefore = Number(
          await page.evaluate(
            () => document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || '0',
          ),
        );
        await clickNearScenicMore(page);
        await page.waitForFunction(
          () => {
            const btn = document.querySelector('[data-festival-near-scenic-more]');
            const visible = Number(
              document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || '0',
            );
            return !btn || visible > 5;
          },
          undefined,
          { timeout: 15_000 },
        );
      }
      await shotSection(page, `donghae-near-${viewport.suffix}.png`, viewport);
    });

    test('원주: 팔경 번들 버튼 affordance + 남은 N곳 더보기', async ({ page, context }) => {
      const row = await installFestivalNearbySightsStepFixtures(context, 'wonju');
      await openFestival(page, row.id);
      const bundle = page.locator('[data-nearby-bundle-collapsed]').first();
      await expect(bundle).toBeVisible();
      await expect(bundle).toHaveAttribute('aria-expanded', 'false');
      await expect(bundle).toHaveAttribute('aria-controls', /nearby-bundle-panel-wonju-palgyeong/);
      await expect(
        page.locator('#nearby-bundle-panel-wonju-palgyeong, [id="nearby-bundle-panel-wonju-palgyeong"]'),
      ).toHaveCount(1);
      await expect(bundle).toContainText(/원주.*6곳|원주8경.*6곳/);
      const initialVisible = await page.evaluate(
        () => Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0),
      );
      expect(initialVisible).toBe(5);
      const more = page.locator('[data-festival-near-scenic-more]').first();
      await expect(more).toBeVisible();
      await expect(more).toHaveText(/남은 \d+곳 더보기/);
      await shotSection(page, `wonju-near-before-${viewport.suffix}.png`, viewport);
      const visibleBefore = initialVisible;
      await clickNearScenicMore(page);
      await page.waitForFunction(
        (prev) =>
          Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0) > prev,
        visibleBefore,
        { timeout: 15_000 },
      );
      await shotSection(page, `wonju-near-after-${viewport.suffix}.png`, viewport);
    });

    test('화천: 구경 번들 헤더가 버튼', async ({ page, context }) => {
      const row = await installFestivalNearbySightsStepFixtures(context, 'hwacheon');
      await openFestival(page, row.id);
      const bundle = page.locator('[data-nearby-bundle-collapsed]').first();
      await expect(bundle).toBeVisible();
      await expect(bundle).toContainText(/화천.*8곳|화천9경.*8곳/);
      await expect(page.locator('[data-festival-near-scenic-more]').first()).toHaveText(
        /남은 \d+곳 더보기/,
      );
      await shotSection(page, `hwacheon-near-${viewport.suffix}.png`, viewport);
    });

    test('함평: 번들 + 10칸 더보기', async ({ page, context }) => {
      const row = await installFestivalNearbySightsStepFixtures(context, 'hampyeong');
      await openFestival(page, row.id);
      await expect(page.locator('[data-nearby-bundle-collapsed]').first()).toContainText(/함평.*\d+곳/);
      const more = page.locator('[data-festival-near-scenic-more]').first();
      await expect(more).toHaveText(/남은 \d+곳 더보기/);
      await shotSection(page, `hampyeong-near-before-${viewport.suffix}.png`, viewport);
      const visibleBefore = await page.evaluate(
        () => Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0),
      );
      await clickNearScenicMore(page);
      await page.waitForFunction(
        (prev) =>
          Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0) > prev,
        visibleBefore,
        { timeout: 15_000 },
      );
      await shotSection(page, `hampyeong-near-after-${viewport.suffix}.png`, viewport);
    });
  });
}

test.describe('주변 볼거리 10칸 스텝 — 390', () => {
  test('목록이 5칸씩(최대 10) 펼쳐지고 버튼 문구·노출이 갱신된다', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const row = await installFestivalNearbySightsStepFixtures(context, 'step25');
    await openFestival(page, row.id);
    const total = await page.evaluate(() => {
      const sheet = document.querySelector('[role="dialog"]');
      if (!sheet?.dataset?.nearbyRestJson) return 0;
      return JSON.parse(sheet.dataset.nearbyRestJson).length;
    });
    expect(total).toBeGreaterThanOrEqual(10);
    const more = page.locator('[data-festival-near-scenic-more]').first();
    let visible = 5;
    let clicks = 0;
    while (visible < total && clicks < 6 && (await more.count())) {
      const remaining = total - visible;
      const expectedReveal = Math.min(10, remaining);
      await scrollNearScenicMoreIntoView(page);
      await expect(more).toHaveText(new RegExp(`남은 ${expectedReveal}곳 더보기`));
      await clickNearScenicMore(page);
      await page.waitForFunction(
        (prev) =>
          Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0) > prev,
        visible,
        { timeout: 15_000 },
      );
      visible = await page.evaluate(
        () => Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0),
      );
      clicks += 1;
    }
    expect(visible).toBeGreaterThanOrEqual(Math.min(total, 10));
    if (total < 8) {
      await expect(page.locator('[data-festival-near-scenic-more]')).toHaveCount(0);
    }
  });

  for (const variant of ['hwacheon', 'hampyeong']) {
    test(`카드 모드 390: ${variant} 더보기를 끝까지 탭`, async ({ browser }) => {
      const context = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      const page = await context.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      const row = await installFestivalNearbySightsStepFixtures(context, variant);
      await openFestival(page, row.id);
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