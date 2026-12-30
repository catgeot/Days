import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures.js';
import { getWorldEventsForHubRegion } from '../src/utils/worldEvents.js';
import { pickWorldEventStaticListPhoto } from '../src/utils/worldEventListPhoto.js';

const e2eDir = dirname(fileURLToPath(import.meta.url));
const mockImageBody = readFileSync(join(e2eDir, '../public/favicon.png'));

test.use({ ignoreHTTPSErrors: true });

const UNSPLASH_ERROR_RE = /unsplash|api\.unsplash\.com/i;
const E2E_WIKI_THUMB =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/e2e/world-events-hub-mock.jpg/1280px-world-events-hub-mock.jpg';
const E2E_EVENT_ID = 'hong-kong-winterfest-2026';

const hubEvents = getWorldEventsForHubRegion('all');
const ssotHeroThumbCount = hubEvents.filter((event) => pickWorldEventStaticListPhoto(event)?.url).length;

async function installWorldEventsHubMocks(page) {
  let unsplashApiRequests = 0;

  await page.route(/api\.unsplash\.com/i, (route) => {
    unsplashApiRequests += 1;
    return route.abort('failed');
  });

  const fulfillMockImage = (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: mockImageBody,
    });

  await page.route(/images\.unsplash\.com/i, fulfillMockImage);
  await page.route(/upload\.wikimedia\.org/i, fulfillMockImage);

  await page.route(/\.supabase\.co\/rest\/v1\/event_hero_gallery/i, async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, OPTIONS',
          'access-control-allow-headers': '*',
        },
      });
    }
    const body = JSON.stringify([
      {
        event_id: E2E_EVENT_ID,
        images: [
          {
            url: E2E_WIKI_THUMB,
            source: 'wikimedia',
            captionEn: 'Hong Kong harbour (mock DB Wikimedia only)',
          },
        ],
      },
    ]);
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/1' },
      body,
    });
  });

  return {
    getUnsplashApiCount: () => unsplashApiRequests,
  };
}

function attachConsoleCollectors(page) {
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (UNSPLASH_ERROR_RE.test(text)) consoleErrors.push(text);
  });
  page.on('pageerror', (err) => {
    const text = String(err?.message || err);
    if (UNSPLASH_ERROR_RE.test(text)) pageErrors.push(text);
  });

  return { consoleErrors, pageErrors };
}

test.describe('World events hub — no Unsplash API on load', () => {
  test('page load: zero api.unsplash.com requests; Wikimedia-only DB falls back to SSOT thumbs', async ({
    page,
    baseURL,
  }) => {
    expect(baseURL, 'run via npm run test:e2e:world-events-hub-unsplash (local preview)').toMatch(
      /127\.0\.0\.1:5199/,
    );
    await page.addInitScript(() => {
      try {
        sessionStorage.clear();
        localStorage.clear();
      } catch {
        /* ignore */
      }
      try {
        void caches?.keys?.().then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
      } catch {
        /* ignore */
      }
    });

    const mocks = await installWorldEventsHubMocks(page);
    const { consoleErrors, pageErrors } = attachConsoleCollectors(page);

    await page.goto('/world-events');
    await expect(page.getByRole('heading', { level: 1, name: '세계 행사 일정' })).toBeVisible({
      timeout: 60_000,
    });

    const listThumb = page.locator('img[data-world-event-list-thumb][src]');
    await expect(listThumb.first()).toBeVisible({ timeout: 30_000 });
    await expect(async () => {
      const count = await listThumb.count();
      expect(count).toBe(ssotHeroThumbCount);
    }).toPass({ timeout: 30_000 });

    expect(mocks.getUnsplashApiCount(), 'hub load must not call api.unsplash.com').toBe(0);
    expect(consoleErrors, 'Unsplash-related console errors').toEqual([]);
    expect(pageErrors, 'Unsplash-related page errors').toEqual([]);

    const cardCount = await page.getByRole('article').count();
    expect(cardCount).toBeGreaterThan(5);
    expect(cardCount).toBe(hubEvents.length);

    const photoCardCount = await listThumb.count();
    const iconCardCount = cardCount - photoCardCount;

    // eslint-disable-next-line no-console
    console.log(
      `[world-events-hub e2e] photo cards=${photoCardCount} icon cards=${iconCardCount} ssotHero=${ssotHeroThumbCount}`,
    );

    expect(photoCardCount, 'photo cards should match SSOT heroImage fallbacks').toBe(
      ssotHeroThumbCount,
    );
    expect(iconCardCount, 'icons only when SSOT has no hero URL').toBe(
      hubEvents.length - ssotHeroThumbCount,
    );

    const thumbSrcs = await listThumb.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('src') || ''),
    );
    expect(thumbSrcs.length).toBe(photoCardCount);
    for (const src of thumbSrcs) {
      expect(src, 'list thumbs are SSOT Wikimedia or cached Unsplash').toMatch(
        /upload\.wikimedia\.org|images\.unsplash\.com/i,
      );
    }
    expect(
      thumbSrcs.some((src) => /upload\.wikimedia\.org/i.test(src)),
      'Wikimedia-only DB still paints SSOT thumbs',
    ).toBe(true);

    await page.screenshot({
      path: '/opt/cursor/artifacts/world-events-hub-list-photos.png',
      fullPage: true,
    });
  });
});