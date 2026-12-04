import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLACE_REVIEW_CARDS_PORT) || 5198;
const localBase = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: ['place-review-cards.spec.js'],
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 45_000 },
  reporter: [['list']],
  ...(process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1'
    ? {}
    : {
        webServer: {
          command: `BROWSER=none DEV_SSL=0 VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=e2e-anon-placeholder VITE_GATEO_PLACE_REVIEW_CARDS=1 VITE_GATEO_PLACE_TRAVELOGUE_CARD=1 VITE_GATEO_PLACE_DESKTOP_LEFT_INFO=1 npx vite --host 127.0.0.1 --port ${port} --strictPort`,
          url: `${localBase}/`,
          reuseExistingServer: !process.env.CI,
          timeout: 240_000,
        },
      }),
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || localBase,
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: 'chromium-place-review-cards',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
