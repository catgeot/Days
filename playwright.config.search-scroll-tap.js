import { defineConfig, devices } from '@playwright/test';

const port = 5247;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /search-scroll-tap\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: {
    command: [
      'BROWSER=none',
      'DEV_SSL=0',
      'VITE_SUPABASE_URL=https://example.supabase.co',
      'VITE_SUPABASE_ANON_KEY=e2e-anon-placeholder',
      'VITE_MAPBOX_TOKEN=pk.e2e-search-scroll-tap',
      `npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    ].join(' '),
    url: `${baseURL}/explore`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    trace: 'off',
    screenshot: 'only-on-failure',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: 'chromium-search-scroll-390',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'chromium-search-scroll-1280',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        hasTouch: true,
      },
    },
  ],
});
