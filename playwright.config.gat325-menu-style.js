import { defineConfig, devices } from '@playwright/test';

const port = 5248;
const baseURL = `http://127.0.0.1:${port}`;

const buildEnv = {
  BROWSER: 'none',
  DEV_SSL: '0',
  VITE_GATEO_SITEMAP_MENU: '1',
  VITE_GATEO_SOCIAL_LINKS: '1',
  VITE_MAPBOX_TOKEN: process.env.VITE_MAPBOX_TOKEN || 'pk.e2e-gat325-menu-style',
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://example.supabase.co',
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'e2e-anon-placeholder',
};

export default defineConfig({
  testDir: './e2e',
  testMatch: /gat325-menu-style\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 180_000,
  reporter: process.env.CI ? [['line']] : [['list']],
  webServer: {
    command: `mkdir -p dist && VITE_GATEO_SITEMAP_MENU=1 VITE_GATEO_SOCIAL_LINKS=1 npm run build && npx vite preview --host 127.0.0.1 --port ${port} --strictPort --outDir dist`,
    env: buildEnv,
    url: `${baseURL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    trace: 'off',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: 'webkit-gat325-390-ko',
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        locale: 'ko-KR',
      },
    },
    {
      name: 'webkit-gat325-360-ko',
      use: {
        browserName: 'webkit',
        viewport: { width: 360, height: 740 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        locale: 'ko-KR',
      },
    },
    {
      name: 'chromium-gat325-1280-ko',
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        locale: 'ko-KR',
      },
    },
    {
      name: 'chromium-gat325-1440-ko',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        locale: 'ko-KR',
      },
    },
  ],
});