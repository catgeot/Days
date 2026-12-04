import { defineConfig, devices } from '@playwright/test';

const port = 5240;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /social-reels-player-order\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 180_000,
  reporter: [['list']],
  webServer: {
    command: `VITE_GATEO_SOCIAL_LINKS=1 VITE_GATEO_SOCIAL_REELS=1 DEV_SSL=0 npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    env: {
      BROWSER: 'none',
      DEV_SSL: '0',
      VITE_GATEO_SOCIAL_LINKS: '1',
      VITE_GATEO_SOCIAL_REELS: '1',
    },
    url: `${baseURL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    trace: 'off',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: '390',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: '1280',
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 844 },
        deviceScaleFactor: 1,
      },
    },
  ],
});