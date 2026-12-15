import { defineConfig, devices } from '@playwright/test';

const port = 5291;
export default defineConfig({
  testDir: './e2e',
  testMatch: /gat193-capture\.spec\.js/,
  timeout: 180000,
  workers: 1,
  webServer: {
    command: `BROWSER=none DEV_SSL=0 VITE_GATEO_PLACE_ONEPAGE=1 VITE_MAPBOX_TOKEN=${process.env.VITE_MAPBOX_TOKEN || 'pk.e2e-placeholder'} VITE_SUPABASE_URL=${process.env.VITE_SUPABASE_URL || 'https://example.supabase.co'} VITE_SUPABASE_ANON_KEY=${process.env.VITE_SUPABASE_ANON_KEY || 'e2e-anon-placeholder'} npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'off' },
  projects: [
    { name: '390', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
    { name: '1280', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  ],
});