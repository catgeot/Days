import { defineConfig, devices } from '@playwright/test';

const port = 5225;
const baseURL = `http://127.0.0.1:${port}`;
const sharedViteEnv =
  'BROWSER=none DEV_SSL=0 VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=e2e-anon-key VITE_GATEO_LOGBOOK_REVIEW_HUB=1 VITE_GATEO_LOGBOOK_REVIEW_FILTER=1 VITE_GATEO_LOGBOOK_REVIEW_FILTER_E2E=1 VITE_GATEO_LOGBOOK_MY_RECORDS=1';

export default defineConfig({
  testDir: './e2e',
  testMatch: /ib04-copy-screenshots\.spec\.js/,
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  reporter: [['list']],
  webServer: {
    command: `${sharedViteEnv} npx vite --host 127.0.0.1 --port ${port}`,
    url: `${baseURL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: {
    baseURL,
    trace: 'off',
    screenshot: 'off',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ...devices['Desktop Chrome'],
  },
});