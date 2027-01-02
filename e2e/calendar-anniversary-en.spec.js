import { test, expect } from '@playwright/test';
import { mkdirSync } from 'fs';
import { join } from 'path';

const artifactDir =
  process.env.GATEO_E2E_SCREENSHOT_DIR || '/opt/cursor/artifacts';

const VIEW_BLOCK =
  /increment_place_stats|record_place_visit|persist_place_gallery|increment_report_view|page_view|\/views(?:\?|$)|rpc\/increment|gemini-proxy|update-place-toolkit/i;

async function blockWriteRpcs(context) {
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (VIEW_BLOCK.test(url)) {
      return route.abort();
    }
    return route.continue();
  });
}

const HANGUL = /[\uAC00-\uD7A3\u3131-\u318E]/;

test.describe('calendar anniversary English summary', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });

  test.beforeEach(async ({ context }) => {
    await blockWriteRpcs(context);
  });

  test('390 en — expanded detail shows English summary, not Korean body', async ({
    page,
  }) => {
    await page.goto('/calendar?lang=en&month=2027-01');
    await page.getByTestId('calendar-day-2027-01-16').tap();
    await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
    const historical = page.getByTestId('anniversary-section-historical');
    if ((await historical.getAttribute('aria-expanded')) !== 'true') {
      await historical.tap();
    }

    const body = page.getByTestId('anniversary-section-historical-body');
    await expect(body).toBeVisible();
    const text = (await body.innerText()).trim();
    expect(text.length).toBeGreaterThan(0);
    expect(text).toMatch(/Jan Palach|Prague|1969/i);
    expect(text).not.toMatch(HANGUL);

    await expect(
      page.getByTestId('anniversary-section-meaning'),
    ).toHaveCount(0);
    await expect(page.getByTestId('anniversary-section-korea')).toHaveCount(0);

    mkdirSync(artifactDir, { recursive: true });
    await page.screenshot({
      path: join(artifactDir, 'calendar-anniversary-en-390-expanded.png'),
      clip: { x: 0, y: 0, width: 390, height: 844 },
    });
  });
});