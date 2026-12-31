import { test, expect } from '@playwright/test';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';

test.beforeEach(async ({ context }) => {
  await installExploreTourapiMock(context);
});

const PLACES = [
  { path: '/place/paris', koTitle: /파리/, enTitle: /Paris/i },
  {
    path: '/place/tour-127635',
    koTitle: /한라산|백록담|화구벽|국립공원|127635/,
    enTitle: /Hallasan|Baekrokdam|National Park|127635/i,
  },
];

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
];

function boxesOverlap(a, b, tolerance = 1) {
  return !(
    a.x + a.width <= b.x + tolerance ||
    b.x + b.width <= a.x + tolerance ||
    a.y + a.height <= b.y + tolerance ||
    b.y + b.height <= a.y + tolerance
  );
}

async function collectChromeBoxes(page, locale, { includeHome = true } = {}) {
  const bookmark =
    locale === 'mobile'
      ? page.getByTestId('place-header-bookmark').locator('button').first()
      : page.getByTestId('place-header-bookmark-desktop').locator('button').first();

  const placeChromeRow = page.locator('[data-place-chrome-hit]');

  const targets = {
    back: placeChromeRow.getByRole('button', { name: /뒤로가기|^Back$/i }),
    bookmark,
    mooni: page.locator('.place-header-mooni-btn').first(),
    planner: page.getByRole('button', { name: /플래너|Planner|갤러리|Gallery/i }).first(),
  };
  if (includeHome) {
    targets.home = placeChromeRow.getByTestId('place-header-home');
  }

  const boxes = {};
  for (const [key, locator] of Object.entries(targets)) {
    await expect(locator).toBeVisible({ timeout: 60_000 });
    const box = await locator.boundingBox();
    expect(box, `${key} bounding box`).toBeTruthy();
    boxes[key] = box;
  }
  return boxes;
}

function assertNoPairwiseOverlap(boxes) {
  const names = Object.keys(boxes);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = names[i];
      const b = names[j];
      expect(
        boxesOverlap(boxes[a], boxes[b]),
        `overlap ${a} vs ${b}: ${JSON.stringify(boxes[a])} / ${JSON.stringify(boxes[b])}`,
      ).toBe(false);
    }
  }
}

for (const place of PLACES) {
  for (const viewport of VIEWPORTS) {
    for (const lang of ['ko', 'en']) {
      test(`${place.path} @${viewport.width} lang=${lang} — header chrome icons do not overlap`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${place.path}?lang=${lang}`, { waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId('place-header-locale-toggle')).toHaveCount(0);
        if (lang === 'ko') {
          await expect(page.getByRole('button', { name: place.koTitle }).first()).toBeVisible({
            timeout: 60_000,
          });
        } else {
          const titlePattern = place.path.includes('paris') ? place.enTitle : place.koTitle;
          await expect(page.getByRole('button', { name: titlePattern }).first()).toBeVisible({
            timeout: 60_000,
          });
        }
        const bookmarkMode = viewport.width < 1024 ? 'mobile' : 'desktop';
        const boxes = await collectChromeBoxes(page, bookmarkMode);
        assertNoPairwiseOverlap(boxes);
      });
    }
  }
}

test.describe('@floating-toolbar-on', () => {
  for (const place of PLACES) {
    for (const viewport of VIEWPORTS) {
      test(`${place.path} @${viewport.width} — toolbar does not overlap MOONi`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${place.path}?lang=ko`, { waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId('place-floating-toolbar')).toBeVisible({ timeout: 60_000 });
        const bookmarkMode = viewport.width < 1024 ? 'mobile' : 'desktop';
        const boxes = await collectChromeBoxes(page, bookmarkMode, { includeHome: false });
        const toolbar = await page.getByTestId('place-floating-toolbar').boundingBox();
        expect(toolbar).toBeTruthy();
        for (const [key, box] of Object.entries(boxes)) {
          expect(
            boxesOverlap(toolbar, box),
            `toolbar overlaps ${key}`,
          ).toBe(false);
        }
      });
    }
  }
});
