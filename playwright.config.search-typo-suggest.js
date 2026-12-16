import { defineConfig, devices } from '@playwright/test';

const port = 5241;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /explore-search-typo-suggest\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 120_000,
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    env: {
      ...process.env,
      BROWSER: 'none',
      DEV_SSL: '0',
      VITE_GATEO_SEARCH_TYPO_SUGGEST: '1',
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-placeholder',
      VITE_MAPBOX_TOKEN: '',
    },
    url: `${baseURL}/explore`,
    reuseExistingServer: false,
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
      name: 'chromium-search-typo',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
