import { defineConfig } from '@playwright/test';

const flagOn = process.env.VITE_GATEO_SHARE_TO_FRIEND === '1';
const port = flagOn ? 5245 : 5244;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /share-to-friend\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 300_000,
  expect: { timeout: 60_000 },
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: {
    command: `DEV_SSL=0 npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    env: {
      ...process.env,
      BROWSER: 'none',
      DEV_SSL: '0',
      VITE_GATEO_SHARE_TO_FRIEND: flagOn ? '1' : '',
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'e2e-anon-placeholder',
    },
    url: `${baseURL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: '390',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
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
