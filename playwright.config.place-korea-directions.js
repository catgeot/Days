import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.KR_DIRECTIONS_PREVIEW_PORT) || 4182;
const localBase = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: ['place-korea-directions.spec.js'],
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 60_000 },
  reporter: process.env.CI ? [['line']] : [['list']],
  ...(process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1'
    ? {}
    : {
        webServer: {
          command: `mkdir -p dist && npx vite build && DEV_SSL=0 BROWSER=none npx vite preview --host 127.0.0.1 --port ${port} --strictPort --outDir dist`,
          url: `${localBase}/`,
          reuseExistingServer: !process.env.CI,
          timeout: 300_000,
        },
      }),
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || localBase,
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium-place-korea-directions',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});