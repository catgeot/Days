import { test, expect } from './fixtures.js';

test.use({ ignoreHTTPSErrors: true });

const UNSPLASH_ERROR_RE = /unsplash|api\.unsplash\.com/i;

async function installWorldEventsHubMocks(page) {
  let unsplashApiRequests = 0;

  await page.route(/api\.unsplash\.com/i, (route) => {
    unsplashApiRequests += 1;
    return route.abort('failed');
  });

  await page.route(/upload\.wikimedia\.org/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/jpeg',
      body: Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGmP//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//aAAwDAQACAAMAAAAQn//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8Qf//Z', 'base64'),
    }),
  );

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
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/0' },
      body: '[]',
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
  test('page load: zero api.unsplash.com requests and zero Unsplash console errors; fallback images visible', async ({
    page,
    baseURL,
  }) => {
    expect(baseURL, 'run via npm run test:e2e:world-events-hub-unsplash (local preview)').toMatch(
      /127\.0\.0\.1:5199/,
    );
    await page.addInitScript(() => {
      try {
        sessionStorage.removeItem('gateo-world-event-list-photo-v3-color');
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

    const firstCard = page.getByRole('article').first();
    await expect(firstCard).toBeVisible({ timeout: 30_000 });
    await expect(firstCard.locator('img')).toBeVisible({ timeout: 30_000 });

    await page.waitForTimeout(1500);

    expect(mocks.getUnsplashApiCount(), 'hub load must not call api.unsplash.com').toBe(0);
    expect(consoleErrors, 'Unsplash-related console errors').toEqual([]);
    expect(pageErrors, 'Unsplash-related page errors').toEqual([]);

    const cardCount = await page.getByRole('article').count();
    expect(cardCount).toBeGreaterThan(5);

    const visibleThumbCount = await page.locator('article img[src^="http"]').count();
    expect(visibleThumbCount).toBeGreaterThanOrEqual(Math.min(cardCount, 3));
  });
});