import { test, expect } from './fixtures.js';

const VIEWPORT = { width: 390, height: 844 };

function mockVideoRows(prefix, count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i}`,
    title: `${prefix}-title-${i}`,
    ai_context: { tags: [], timeline: [] },
  }));
}

async function installPlaceVideoMocks(page) {
  await page.route(/\.supabase\.co\//i, async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/v1/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'not logged in' }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  await page.route('**/rest/v1/place_videos**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/vnd.pgrst.object+json',
      body: JSON.stringify({ videos: mockVideoRows('sapa', 3) }),
    });
  });

  await page.route('**/functions/v1/fetch-place-videos**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, videos: [], nextPageToken: null }),
    });
  });

  await page.route('**/functions/v1/pexels-proxy**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ photos: [] }),
    });
  });

  await page.route(/youtube\.com\/embed\//i, async (route) => {
    const html = `<!DOCTYPE html><html><body><script>
      const origin = new URL('${route.request().url()}').searchParams.get('origin') || '*';
      window.addEventListener('message', (event) => {
        let data;
        try { data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch { return; }
        if (data && data.func === 'pauseVideo') {
          event.source.postMessage(JSON.stringify({ event: 'infoDelivery', info: { playerState: 2 } }), origin);
        }
      });
    </script></body></html>`;
    await route.fulfill({ status: 200, contentType: 'text/html', body: html });
  });
}

async function clickSecondaryNavItem(page, name) {
  const tab = page
    .getByRole('link', { name, exact: true })
    .or(page.getByRole('button', { name, exact: true }))
    .locator('visible=true')
    .first();
  await tab.click();
}

test.describe('Place YouTube tab pause on secondary nav', () => {
  test.use({ viewport: VIEWPORT });

  test('leaving the video tab unmounts the player and returning stays paused', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('gateo.locale', 'ko');
    });
    await installPlaceVideoMocks(page);
    await page.goto('/place/sapa/video', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: '사파' }).first()).toBeVisible();
    await expect(page.getByText('관련 영상을 불러오는 중...')).toHaveCount(0);

    const scrollRoot = page.locator('[data-place-video-scroll-root]');
    await scrollRoot.click({ position: { x: 120, y: 320 } });
    await expect(scrollRoot).toHaveAttribute('data-place-youtube-playing', 'true');
    await expect(page.locator('iframe[title="YouTube video player"]')).toHaveCount(1);

    await clickSecondaryNavItem(page, '리뷰');
    await expect(page).toHaveURL(/\/place\/sapa\/reviews/);
    await expect(scrollRoot).toHaveAttribute('data-place-youtube-playing', 'false', { timeout: 5000 });
    await expect(page.locator('iframe[title="YouTube video player"]')).toHaveCount(0);

    await page.getByRole('button', { name: '유튜브 영상' }).click();
    await expect(page).toHaveURL(/\/place\/sapa\/video/);
    await expect(scrollRoot).toHaveAttribute('data-place-youtube-playing', 'false');
    await expect(page.locator('iframe[title="YouTube video player"]')).toHaveCount(0);
  });
});