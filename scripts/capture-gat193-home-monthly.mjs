import fs from 'node:fs';
import { chromium } from 'playwright';

const OUT = process.env.GAT193_CAPTURE_DIR || '/opt/cursor/artifacts/gat193-home-monthly';
const suffix = process.env.GAT193_CAPTURE_SUFFIX || 'after';
const port = 5277;
const base = `http://127.0.0.1:${port}`;
const WAIT_GLOBE_MS = 9_000;

async function waitGlobe(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(WAIT_GLOBE_MS);
}

async function shot(page, name, width, height) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({
    path: `${OUT}/${name}`,
    clip: { x: 0, y: 0, width, height },
  });
}

const server = await import('node:child_process').then(({ spawn }) => {
  const child = spawn(
    'npx',
    [
      'vite',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
    ],
    {
      cwd: new URL('..', import.meta.url).pathname,
      env: {
        ...process.env,
        BROWSER: 'none',
        DEV_SSL: '0',
        VITE_MAPBOX_TOKEN: process.env.VITE_MAPBOX_TOKEN || 'pk.e2e-placeholder',
      },
      stdio: 'ignore',
    },
  );
  return child;
});

await new Promise((r) => setTimeout(r, 8_000));

const browser = await chromium.launch();
try {
  for (const { width, height, tag } of [
    { width: 390, height: 844, tag: '390' },
    { width: 1280, height: 800, tag: '1280' },
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
  await page.clock.install({ time: new Date('2026-12-02T03:00:00.000Z') });
    await page.goto(`${base}/?home_monthly_switch=1`, { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await shot(page, `home-${suffix}-${tag}.png`, width, height);

    await page.locator('[data-testid="home-monthly-entry-link"]:visible').first().click();
    await page.waitForURL(/\/explore/, { timeout: 30_000 });
    await page.waitForSelector('[data-testid="explore-v2-monthly-section"]', { timeout: 45_000 });
    await waitGlobe(page);
    await shot(page, `explore-monthly-${suffix}-click-${tag}.png`, width, height);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill('SIGTERM');
}