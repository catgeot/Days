import { defineConfig, devices } from '@playwright/test';

const portOff = Number(process.env.PLACE_HEADER_LOCALE_PORT) || 4182;
const portOn = Number(process.env.PLACE_HEADER_LOCALE_ON_PORT) || 4183;
const baseOff = `http://127.0.0.1:${portOff}`;
const baseOn = `http://127.0.0.1:${portOn}`;

const sharedServerEnv = {
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://example.supabase.co',
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'e2e-anon-placeholder',
  VITE_MAPBOX_TOKEN: process.env.VITE_MAPBOX_TOKEN || 'pk.e2e-place-header-locale-placeholder',
  VITE_GATEO_SITEMAP_MENU: '1',
};

export default defineConfig({
  testDir: './e2e',
  testMatch: [
    'place-header-locale-toggle.spec.js',
    'place-header-chrome-overlap.spec.js',
    'place-floating-toolbar.spec.js',
  ],
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 45_000 },
  reporter: [['list']],
  ...(process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1'
    ? {}
    : {
        webServer: [
          {
            command: `DEV_SSL=0 BROWSER=none npx vite --host 127.0.0.1 --port ${portOff} --strictPort`,
            url: `${baseOff}/`,
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
            env: {
              BROWSER: 'none',
              DEV_SSL: '0',
              VITE_GATEO_FLOATING_TOOLBAR: '',
              ...sharedServerEnv,
            },
          },
          {
            command: `DEV_SSL=0 BROWSER=none npx vite --host 127.0.0.1 --port ${portOn} --strictPort`,
            url: `${baseOn}/`,
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
            env: {
              BROWSER: 'none',
              DEV_SSL: '0',
              VITE_GATEO_FLOATING_TOOLBAR: '1',
              ...sharedServerEnv,
            },
          },
        ],
      }),
  use: {
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: 'chromium-place-header-off',
      grepInvert: /@floating-toolbar-on/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL || baseOff,
      },
    },
    {
      name: 'chromium-place-header-on',
      grep: /@floating-toolbar-on/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL_ON || baseOn,
      },
    },
  ],
});