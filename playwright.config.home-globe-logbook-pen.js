import { defineConfig } from '@playwright/test';

const port = 5244;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /home-globe-logbook-pen\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 180_000,
  reporter: [['list']],
  webServer: {
    command: `VITE_GATEO_SOCIAL_LINKS=1 VITE_GATEO_SOCIAL_REELS=1 VITE_MAPBOX_TOKEN=pk.e2e-home-pen-placeholder VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=e2e-anon-placeholder DEV_SSL=0 npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    env: {
      BROWSER: 'none',
      DEV_SSL: '0',
      VITE_GATEO_SOCIAL_LINKS: '1',
      VITE_GATEO_SOCIAL_REELS: '1',
      VITE_MAPBOX_TOKEN: 'pk.e2e-home-pen-placeholder',
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-placeholder',
    },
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
  ],
});
