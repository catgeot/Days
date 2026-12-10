import { expect } from '@playwright/test';
import { waitFestivalNearbyAttractionsReady } from '../scripts/lib/festival-nearby-load-more-qa.mjs';

export async function openFestivalNearbyStep(page, festivalId) {
  await page.goto(`/korea/?festival=${festivalId}`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForSelector('#korea-festival-sheet-title', { timeout: 120_000 });
  await waitFestivalNearbyAttractionsReady(page);
}

/** 카드 모드에서 더보기 버튼이 하단 FAB에 가리지 않도록 스크롤 */
export async function scrollNearScenicMoreIntoView(page) {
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

export async function clickNearScenicMore(page) {
  const more = page.locator('[data-festival-near-scenic-more]').first();
  await scrollNearScenicMoreIntoView(page);
  await expect(more).toBeVisible();
  await more.click();
}