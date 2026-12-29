import { defineConfig, devices } from '@playwright/test';

const port = 5224;
const myRecordsPort = 5225;
const baseURL = `http://127.0.0.1:${port}`;
const myRecordsURL = `http://127.0.0.1:${myRecordsPort}`;
const sharedViteEnv = 'BROWSER=none DEV_SSL=0 VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=e2e-anon-key VITE_GATEO_LOGBOOK_REVIEW_HUB=1 VITE_GATEO_LOGBOOK_REVIEW_FILTER=1 VITE_GATEO_LOGBOOK_REVIEW_FILTER_E2E=1';

export default defineConfig({
  testDir: './e2e',
  testMatch: /logbook-default-feed\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 120_000,
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: [
    {
      command: `${sharedViteEnv} VITE_GATEO_LOGBOOK_MY_RECORDS= npx vite --host 127.0.0.1 --port ${port}`,
      url: `${baseURL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `${sharedViteEnv} VITE_GATEO_LOGBOOK_MY_RECORDS=1 npx vite --host 127.0.0.1 --port ${myRecordsPort}`,
      url: `${myRecordsURL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
  use: {
    baseURL,
    trace: 'off',
    screenshot: 'off',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: 'chromium-logbook-default-feed-360',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 800 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'chromium-logbook-default-feed-390',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'chromium-logbook-default-feed-1280',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'webkit-logbook-default-feed-360',
      use: {
        ...devices['iPhone 12'],
        viewport: { width: 360, height: 800 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'webkit-logbook-default-feed-390',
      use: {
        ...devices['iPhone 12'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      },
    },
  ],
});
