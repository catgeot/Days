import { defineConfig, devices } from '@playwright/test';

/** List-mode nearby UI (`VITE_GATEO_NEARBY_CARDS=0`) — row collapse assertions need `[data-nearby-attraction-row]`. */
const LIST_BASE = 'http://127.0.0.1:5194';
/** Card-mode nearby UI (production default). */
const CARDS_BASE = 'http://127.0.0.1:5195';

const LIST_SPECS =
  /korea-festival-region-chip-scroll\.spec\.js|festival-nearby-load-more-append\.spec\.js|festival-detail-section-layout\.spec\.js|festival-nearby-sights-step\.spec\.js/;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  use: {
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  },
  webServer: [
    {
      command:
        'BROWSER=none DEV_SSL=0 VITE_GATEO_NEARBY_CARDS=0 npx vite --host 127.0.0.1 --port 5194',
      url: `${LIST_BASE}/korea/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'BROWSER=none DEV_SSL=0 npx vite --host 127.0.0.1 --port 5195',
      url: `${CARDS_BASE}/korea/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
  projects: [
    {
      name: 'webkit',
      testMatch: LIST_SPECS,
      use: {
        ...devices['iPhone 13'],
        baseURL: LIST_BASE,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'chromium',
      testMatch: LIST_SPECS,
      use: {
        browserName: 'chromium',
        baseURL: LIST_BASE,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'chromium-nearby-cards',
      testMatch: /festival-nearby-sights-step-cards\.spec\.js/,
      use: {
        browserName: 'chromium',
        baseURL: CARDS_BASE,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});