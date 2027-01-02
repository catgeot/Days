import { test } from './fixtures.js';
import {
  assertHomeDesktopChatClearsTrustBar,
  assertPageScrollEndPadNotStacked,
  assertTrustLinkBarScrollClearance,
} from './trust-link-bar-scroll-clearance.js';
import { installReadOnlyGuard } from './readOnlyGuard.js';
import { mkdirSync } from 'fs';
import { join } from 'path';

const artifactDir =
  process.env.GATEO_E2E_SCREENSHOT_DIR || '/opt/cursor/artifacts';

async function clipAfterScroll(page, filename, width) {
  mkdirSync(artifactDir, { recursive: true });
  await page.screenshot({
    path: join(artifactDir, filename),
    clip: { x: 0, y: 0, width, height: 844 },
  });
}

test.describe('GAT-394 trust link bar scroll clearance', () => {
  test.beforeEach(async ({ context }) => {
    await installReadOnlyGuard(context, []);
  });

  test.describe('390×844', () => {
    test.use({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    });

    test('korea hub list', async ({ page }) => {
      await page.goto('/korea');
      await assertTrustLinkBarScrollClearance(page, { label: '390 /korea' });
      await clipAfterScroll(page, 'trust-bar-clearance-korea-390-after.png', 390);
    });

    test('about page', async ({ page }) => {
      await page.goto('/about');
      await assertTrustLinkBarScrollClearance(page, { label: '390 /about' });
      await clipAfterScroll(page, 'trust-bar-clearance-about-390-after.png', 390);
    });

    test('calendar hub', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-01');
      await assertTrustLinkBarScrollClearance(page, { label: '390 /calendar' });
      await clipAfterScroll(page, 'trust-bar-clearance-calendar-390-after.png', 390);
    });

    test('world events hub list pad not stacked', async ({ page }) => {
      await page.goto('/world-events');
      await assertPageScrollEndPadNotStacked(page, { label: '390 /world-events list' });
      await clipAfterScroll(page, 'trust-bar-clearance-world-events-390-after.png', 390);
    });
  });

  test.describe('1280×800', () => {
    test.use({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });

    test('korea hub desktop', async ({ page }) => {
      await page.goto('/korea');
      await assertTrustLinkBarScrollClearance(page, { label: '1280 /korea' });
      await clipAfterScroll(page, 'trust-bar-clearance-korea-1280-after.png', 1280);
    });

    test('world event detail', async ({ page }) => {
      await page.goto('/world-events/vienna-staatsoper-season-2026');
      await assertTrustLinkBarScrollClearance(page, { label: '1280 world event detail' });
      await clipAfterScroll(page, 'trust-bar-clearance-world-event-1280-after.png', 1280);
    });

    test('world events hub list pad not stacked', async ({ page }) => {
      await page.goto('/world-events');
      await assertPageScrollEndPadNotStacked(page, { label: '1280 /world-events list' });
      await clipAfterScroll(page, 'trust-bar-clearance-world-events-1280-after.png', 1280);
    });

    test('home desktop AI chat clears trust bar', async ({ page }) => {
      await page.goto('/');
      await assertHomeDesktopChatClearsTrustBar(page, { label: '1280 / home chat' });
      await page.screenshot({
        path: join(artifactDir, 'trust-bar-clearance-home-1280-after.png'),
        clip: { x: 0, y: 0, width: 1280, height: 800 },
      });
    });
  });
});