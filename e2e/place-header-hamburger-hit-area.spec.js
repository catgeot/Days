/**
 * Place header ☰ — 44×44 box and horizontal hit extent must not be clipped (GAT-378 #1278 follow-up).
 */
import { test, expect } from './fixtures.js';

const PLACE_PAGES = [
  {
    path: '/place/hwacheon?lang=ko',
    ready: /화천|Hwacheon/i,
  },
  {
    path: '/place/yosemite?lang=ko',
    ready: /요세미티|Yosemite/i,
  },
  {
    path: '/place/sri-jayawardenapura?lang=ko',
    ready: /스리랑카|Sri Jayawarden/i,
  },
];

async function measureMenuTriggerHitArea(page) {
  return page.evaluate(() => {
    const buttons = [...document.querySelectorAll('[data-testid="gateo-sitemap-menu-trigger"]')];
    const btn = buttons.find((el) => {
      if (!(el instanceof HTMLElement)) return false;
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return (
        style.display !== 'none'
        && style.visibility !== 'hidden'
        && rect.width >= 8
        && rect.height >= 8
      );
    });
    if (!btn || !(btn instanceof HTMLElement)) return null;

    const rect = btn.getBoundingClientRect();
    const cy = rect.top + rect.height / 2;
    const cx = rect.left + rect.width / 2;
    let hitLeft = null;
    let hitRight = null;
    for (let x = rect.left; x <= rect.right + 0.01; x += 0.5) {
      const hit = document.elementFromPoint(x, cy);
      if (hit === btn || btn.contains(hit)) {
        if (hitLeft === null) hitLeft = x;
        hitRight = x;
      }
    }

    let clipConflict = null;
    let node = btn.parentElement;
    while (node) {
      const style = window.getComputedStyle(node);
      if (style.overflow === 'hidden' || style.overflowX === 'hidden') {
        const pr = node.getBoundingClientRect();
        if (rect.right > pr.right + 0.6 || rect.left < pr.left - 0.6) {
          clipConflict = {
            tag: node.tagName,
            testId: node.getAttribute('data-testid'),
            overflow: style.overflow,
            overflowX: style.overflowX,
          };
          break;
        }
      }
      node = node.parentElement;
    }

    return {
      box: { width: rect.width, height: rect.height, left: rect.left, right: rect.right },
      hitWidth: hitLeft != null && hitRight != null ? hitRight - hitLeft + 0.5 : 0,
      centerHit: (() => {
        const top = document.elementFromPoint(cx, cy);
        return top === btn || btn.contains(top);
      })(),
      clipConflict,
    };
  });
}

for (const viewport of [
  { width: 390, height: 844, needle: '390' },
  { width: 1280, height: 900, needle: '1280' },
]) {
  test.describe(`place header hamburger hit area (${viewport.needle})`, () => {
    for (const row of PLACE_PAGES) {
      test(`${row.path} — ☰ 44×44 not clipped (${viewport.needle})`, async ({ page }, testInfo) => {
        test.skip(!testInfo.project.name.includes(viewport.needle));
        await page.setViewportSize(viewport);
        await page.goto(row.path, { waitUntil: 'domcontentloaded', timeout: 120_000 });
        if (row.ready) {
          await expect(page.getByText(row.ready).first()).toBeVisible({ timeout: 90_000 });
        }
        await expect(
          page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first(),
        ).toBeVisible({ timeout: 90_000 });

        const metrics = await measureMenuTriggerHitArea(page);
        expect(metrics, 'visible menu trigger').toBeTruthy();
        expect(metrics.box.width).totoBeGreaterThanOrEqual(40);
        expect(metrics.box.width).toBeLessThanOrEqual(46);
        expect(metrics.box.height).totoBeGreaterThanOrEqual(40);
        expect(metrics.box.height).toBeLessThanOrEqual(46);
        expect(metrics.hitWidth).toBeGreaterThanOrEqual(43.5);
        expect(metrics.centerHit, 'center point must hit the trigger').toBe(true);
        expect(metrics.clipConflict, JSON.stringify(metrics.clipConflict)).toBeNull();
      });
    }
  });
}