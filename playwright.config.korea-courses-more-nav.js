import { defineConfig, devices } from '@playwright/test';

const port = process.env.KOREA_COURSES_MORE_NAV_PORT || '5188';
const localBase = `http://127.0.0.1:${port}`;
const baseURL = process.env.PLAYWRIGHT_BASE_URL || process.env.SMOKE_SITE_URL || localBase;

export default defineConfig({
  testDir: './e2e',
  testMatch: /korea-courses-more-nav\.spec\.js/,
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 45_000 },
  reporter: [['list']],
  webServer: process.env.PLAYWRIGHT_BASE_URL || process.env.SMOKE_SITE_URL
    ? undefined
    : {
        command: `BROWSER=none DEV_SSL=0 npx vite --host 127.0.0.1 --port ${port} --strictPort`,
        url: `${localBase}/korea/`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
  use: {
    baseURL,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'chromium-korea-courses-more-nav',
      use: {
        ...devices['Desktop Chrome'],
        deviceScaleFactor: 1,
      },
    },
  ],
});
