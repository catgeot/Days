import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const OUT = process.env.GAT193_CAPTURE_DIR || '/opt/cursor/artifacts/gat193-followup';
const port = 5281;
const base = `http://127.0.0.1:${port}`;
const WAIT_GLOBE_MS = 9_000;
const DECEMBER = '2026-12-02T03:00:00.000Z';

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

async function runLocaleFlow(browser, { width, height, tag, lang }) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: width === 390 ? 2 : 1,
    hasTouch: width < 1280,
    isMobile: width < 1280,
  });
  await page.clock.install({ time: new Date(DECEMBER) });
  await page.addInitScript(() => {
    try {
      localStorage.setItem('gateo_mooni_intro_seen', '1');
      sessionStorage.setItem('gateo_qa', '1');
    } catch {
      /* ignore */
    }
  });

  const langParam = lang === 'en' ? 'lang=en' : 'lang=ko';
  await page.goto(`${base}/?home_monthly_switch=1&${langParam}`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="home-monthly-entry-link"]:visible').first().waitFor({
    state: 'visible',
    timeout: 90_000,
  });
  await waitGlobe(page);

  await page.locator('[data-testid="home-monthly-entry-link"]:visible').first().click();
  await page.waitForURL(new RegExp(`/explore.*${langParam.replace('=', '=')}`), { timeout: 30_000 });
  await page.waitForSelector('[data-testid="explore-v2-monthly-section"]', { timeout: 45_000 });
  await waitGlobe(page);

  const card = page
    .locator('[data-testid="explore-v2-monthly-section"] [data-testid^="explore-v2-monthly-card-"]')
    .first();
  if (width < 1280) await card.tap();
  else await card.click();
  await page.waitForFunction(() => window.location.pathname.startsWith('/place/'), null, {
    timeout: 60_000,
  });
  await page.waitForTimeout(2000);

  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/explore/, { timeout: 30_000 });
  await page.waitForSelector('[data-testid="explore-v2-monthly-section"]', { timeout: 45_000 });
  await waitGlobe(page);
  const exploreUrl = page.url();
  await shot(page, `04-explore-after-back-${lang}-${tag}.png`, width, height);
  fs.writeFileSync(`${OUT}/04-explore-url-${lang}-${tag}.txt`, exploreUrl);

  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => new URL(window.location.href).pathname === '/', null, {
    timeout: 30_000,
  });
  await waitGlobe(page);
  await shot(page, `05-home-after-second-back-${lang}-${tag}.png`, width, height);

  await page.close();
}

const server = spawn(
  'npx',
  ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  {
    cwd: new URL('..', import.meta.url).pathname,
    env: {
      ...process.env,
      VERCEL_ENV: 'preview',
      BROWSER: 'none',
      DEV_SSL: '0',
      VITE_MAPBOX_TOKEN: process.env.VITE_MAPBOX_TOKEN || 'pk.e2e-placeholder',
    },
    stdio: 'ignore',
  },
);

await new Promise((r) => setTimeout(r, 10_000));

const browser = await chromium.launch();
try {
  for (const lang of ['ko', 'en']) {
    for (const { width, height, tag } of [
      { width: 390, height: 844, tag: '390' },
      { width: 1280, height: 800, tag: '1280' },
    ]) {
      await runLocaleFlow(browser, { width, height, tag, lang });
    }
  }
} finally {
  await browser.close();
  server.kill('SIGTERM');
}