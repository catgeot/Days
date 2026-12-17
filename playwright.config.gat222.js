import { defineConfig, devices } from '@playwright/test';

const port = 5252;
const baseURL = `http://127.0.0.1:${port}`;

const viteEnv = {
  BROWSER: 'none',
  DEV_SSL: '0',
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://example.supabase.co',
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'e2e-anon-placeholder',
};

export default defineConfig({
  testDir: './e2e',
  testMatch: /gat222-editorial-travelogue-back-body-clearance\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 45_000 },
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    env: viteEnv,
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
    deviceScaleFactor: 1,
  },
  projects: [{ name: 'chromium-gat222', use: { ...devices['Desktop Chrome'] } }],
});