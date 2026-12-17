/**
 * GAT-222 live captures — /blog/e/new-york-travelogue (prod read, writes blocked).
 * Output: /opt/cursor/artifacts/gat222-live-ny/
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const SLUG = 'new-york-travelogue';
const outDir = process.env.CAPTURE_OUT_DIR || '/opt/cursor/artifacts/gat222-live-ny';
const port = Number(process.env.CAPTURE_PORT || 5262);
const baseURL = `http://127.0.0.1:${port}`;

const BLOCKED_WRITE_RPC = new Set([
  'increment_place_stats',
  'record_place_visit',
  'increment_report_view',
  'upsert_search_dictionary',
  'bump_search_dictionary_served',
]);

mkdirSync(outDir, { recursive: true });

async function startPreview() {
  const proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: new URL('..', import.meta.url).pathname,
    env: {
      ...process.env,
      BROWSER: 'none',
      DEV_SSL: '0',
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${baseURL}/`);
      if (res.ok) return proc;
    } catch {
      /* wait */
    }
    await sleep(500);
  }
  proc.kill();
  throw new Error('preview server did not start');
}

async function installWriteBlock(page, blocked) {
  await page.route(/\.supabase\.co\//i, async (route) => {
    const req = route.request();
    const method = (req.method() || 'GET').toUpperCase();
    const url = req.url();
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return;
    }
    if (/\/functions\/v1\/gemini-proxy/i.test(url) && method === 'POST') {
      blocked.push(`BLOCKED POST gemini-proxy`);
      await route.fulfill({ status: 403, contentType: 'application/json', body: '{}' });
      return;
    }
    if (method === 'POST') {
      let rpc = '';
      try {
        const parsed = new URL(url);
        const m = parsed.pathname.match(/\/rpc\/([^/]+)/);
        rpc = m ? m[1] : parsed.pathname;
      } catch {
        rpc = url;
      }
      blocked.push(`BLOCKED POST ${rpc}`);
      if (BLOCKED_WRITE_RPC.has(rpc)) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '1' });
        return;
      }
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"blocked"}' });
      return;
    }
    await route.continue();
  });
}

async function scrollTo(page, y) {
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(120);
}

async function clipShot(page, name, width, height, dpr = 1) {
  const h = height ?? (width === 390 ? 844 : 740);
  await page.setViewportSize({ width, height: h });
  if (dpr !== 1) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(300);
  const path = join(outDir, name);
  await page.screenshot({
    path,
    deviceScaleFactor: dpr,
    clip: { x: 0, y: 0, width, height: h },
  });
  return path;
}

async function captureViewport(browser, { tag, width, height, dpr }) {
  const blocked = [];
  const context = await browser.newContext({
    viewport: { width, height: height ?? (width === 390 ? 844 : 740) },
    deviceScaleFactor: dpr === 2 ? 2 : 1,
    locale: 'ko-KR',
  });
  const page = await context.newPage();
  await installWriteBlock(page, blocked);
  await page.goto(`${baseURL}/blog/e/${SLUG}?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.locator('.logbook-body').waitFor({ timeout: 120_000 });
  await page.getByRole('heading').first().waitFor({ timeout: 60_000 });

  const maxY = await page.evaluate(
    () => Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight),
  );

  const shots = [];
  const scrollStops = tag === '1280' ? [300] : [0, 300, 450, maxY];
  for (const y of scrollStops) {
    await scrollTo(page, y);
    const label = y === maxY ? 'bottom' : y;
    shots.push(await clipShot(page, `${tag}-scroll-${label}.png`, width, height, dpr));
  }

  if (tag !== '1280') {
    await scrollTo(page, 0);
    await scrollTo(page, 300);
    await scrollTo(page, 240);
    shots.push(await clipShot(page, `${tag}-scroll-300-then-up-60.png`, width, height, dpr));
  }

  await context.close();
  return { tag, blockedCount: blocked.length, blocked, shots };
}

const preview = await startPreview();
let manifest;
let loadError = null;

try {
  if (!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_ANON_KEY) {
    throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing — live article not loaded');
  }

  const browser = await chromium.launch();
  const runs = [];
  runs.push(await captureViewport(browser, { tag: '390', width: 390, height: 844, dpr: 2 }));
  runs.push(await captureViewport(browser, { tag: '360', width: 360, height: 740, dpr: 1 }));
  runs.push(await captureViewport(browser, { tag: '1280', width: 1280, height: 720, dpr: 1 }));
  await browser.close();

  const shot128 = join(outDir, '1280-scroll-300.png');
  const blocked128 = runs.find((r) => r.tag === '1280')?.blockedCount ?? 0;

  manifest = {
    slug: SLUG,
    baseURL,
    supabase: 'live read (route continue on GET)',
    runs,
    shot1280: shot128,
    blocked1280: blocked128.length,
  };
} catch (err) {
  loadError = err?.message || String(err);
  manifest = { slug: SLUG, error: loadError };
}

preview.kill();
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
if (loadError) {
  console.error('CAPTURE_FAILED', loadError);
  process.exit(1);
}
console.log('CAPTURE_OK', outDir);