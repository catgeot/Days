import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import {
  OWNER_ID,
  installLogbookReportRoutes,
  seedAuthSession,
} from './fixtures/logbook-owner-edit-mocks.js';

const OUT_DIR = '/opt/cursor/artifacts/ib-04';

const TRAVELOGUE_ROWS = [
  {
    id: 'e2e-ib04-tr-1',
    title: '로마 기행',
    content: '본문',
    date: '2026-02-01',
    location: '로마',
    is_public: true,
    is_deleted: false,
    is_editorial: true,
    status: 'published',
    slug: 'e2e-ib04-tr-1',
  },
];

async function clipShot(page, filename) {
  const viewport = page.viewportSize() ?? { width: 390, height: 844 };
  await page.screenshot({
    path: join(OUT_DIR, filename),
    clip: { x: 0, y: 0, width: viewport.width, height: Math.min(viewport.height, 700) },
  });
}

test.describe('IB-04 copy screenshots @mocked', () => {
  test.beforeAll(async () => {
    await mkdir(OUT_DIR, { recursive: true });
  });

  for (const viewport of [
    { width: 390, height: 844, tag: '390' },
    { width: 1280, height: 900, tag: '1280' },
  ]) {
    test(`travelogue title ${viewport.tag}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route('**/rest/v1/reports**', (route) => {
        if (route.request().method() !== 'GET') {
          return route.fulfill({ status: 405, contentType: 'application/json', body: '{}' });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(TRAVELOGUE_ROWS),
        });
      });
      await page.goto('/blog?type=travelogue&lang=ko&logbook_review_hub=1', {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByRole('heading', { name: /^기행문/ })).toBeVisible({ timeout: 60_000 });
      await clipShot(page, `${viewport.tag}-blog-travelogue-title.png`);
    });

    test(`write labels ${viewport.tag}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await seedAuthSession(page, OWNER_ID);
      await installLogbookReportRoutes(page, OWNER_ID);
      await page.goto('/blog/write?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: '기록 남기기' })).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText('여행 날짜')).toBeVisible();
      await clipShot(page, `${viewport.tag}-blog-write-mock-login.png`);
    });
  }
});