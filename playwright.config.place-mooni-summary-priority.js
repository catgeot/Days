import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLACE_MOONI_SUMMARY_PORT) || 5201;

export default defineConfig({
  testDir: './e2e',
  testMatch: /place-gallery-mooni-summary-(priority|fold)\.spec\.js/,
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'line',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    ignoreHTTPSErrors: true,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `BROWSER=none DEV_SSL=0 VITE_GATEO_FLOATING_TOOLBAR=1 VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=e2e-anon-placeholder npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});