import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.GAT217_PREVIEW_PORT || 5257);
const baseURL = `http://127.0.0.1:${port}`;
const distDir = process.env.GAT217_DIST_DIR || 'dist';

export default defineConfig({
  testDir: './e2e',
  testMatch: /gat217-explore-enter-fallback\.spec\.js/,
  fullyParallel: false,
  retries: 0,
  workers: 1,
  timeout: 180_000,
  reporter: [['list']],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort --outDir ${distDir}`,
    env: {
      ...process.env,
      BROWSER: 'none',
      DEV_SSL: '0',
    },
    url: `${baseURL}/`,
    reuseExistingServer: !!process.env.GAT217_REUSE_PREVIEW,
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
      name: 'gat217',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
});