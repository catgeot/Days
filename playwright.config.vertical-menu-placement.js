import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.VERTICAL_MENU_E2E_PORT) || 4190;
const baseURL = `http://127.0.0.1:${port}`;

const bakeEnv = {
  BROWSER: 'none',
  DEV_SSL: '0',
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://example.supabase.co',
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'e2e-anon-placeholder',
  VITE_GATEO_FLOATING_TOOLBAR: '1',
  VITE_GATEO_SITEMAP_MENU: '1',
  VITE_MAPBOX_TOKEN: process.env.VITE_MAPBOX_TOKEN || 'pk.e2e-vertical-menu-placement-placeholder',
};

export default defineConfig({
  testDir: './e2e',
  testMatch: ['vertical-menu-placement.spec.js'],
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 60_000 },
  reporter: [['line']],
  ...(process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1'
    ? {}
    : {
        webServer: {
          command: `mkdir -p dist && VITE_GATEO_SITEMAP_MENU=1 VITE_GATEO_FLOATING_TOOLBAR=1 npm run build && npx vite preview --host 127.0.0.1 --port ${port} --strictPort --outDir dist`,
          env: bakeEnv,
          url: `${baseURL}/`,
          reuseExistingServer: !process.env.CI,
          timeout: 600_000,
        },
      }),
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.PLAYWRIGHT_BASE_URL || baseURL,
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
});