import { defineConfig, devices } from '@playwright/test';

const pickerFlag = process.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER === '1' ? '1' : '';
const port = 5202;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /explore-monthly-picker(-placement)?\.spec\.js/,
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 45_000 },
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: {
    command: `BROWSER=none DEV_SSL=0 VITE_GATEO_EXPLORE_MONTHLY_PICKER=${pickerFlag} npx vite --host 127.0.0.1 --port ${port}`,
    url: `${baseURL}/explore`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: {
    baseURL,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: process.env.CI ? 'off' : 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});