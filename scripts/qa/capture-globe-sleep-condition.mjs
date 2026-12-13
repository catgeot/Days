/**
 * Home globe sleep captures.
 * Chromium --no-sandbox, service worker left enabled.
 * Writes PNG + metrics under qa/globe-sleep-condition-fix/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = join(root, 'qa/globe-sleep-condition-fix');
const baseUrl = process.env.GLOBE_SLEEP_CAPTURE_URL || 'http://127.0.0.1:5173';

const shots = [
  {
    id: 'desktop-1280',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    sample: { x: 80, y: 140, width: 720, height: 520 },
  },
  {
    id: 'mobile-390',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    sample: { x: 16, y: 96, width: 358, height: 380 },
  },
];

function nonBlackRatio(png, sample) {
  const scaleX = png.width / (sample.viewportWidth || png.width);
  const scaleY = png.height / (sample.viewportHeight || png.height);
  const x0 = Math.max(0, Math.floor(sample.x * scaleX));
  const y0 = Math.max(0, Math.floor(sample.y * scaleY));
  const x1 = Math.min(png.width, Math.ceil((sample.x + sample.width) * scaleX));
  const y1 = Math.min(png.height, Math.ceil((sample.y + sample.height) * scaleY));
  let total = 0;
  let lit = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * png.width + x) << 2;
      const r = png.data[i];
      const g = png.data[i + 1];
      const b = png.data[i + 2];
      total += 1;
      if (r > 18 || g > 18 || b > 18) lit += 1;
    }
  }
  return {
    lit,
    total,
    ratio: total ? lit / total : 0,
    box: { x0, y0, x1, y1 },
  };
}

async function readPause(page) {
  return page.evaluate(() => {
    const shell = document.querySelector('[data-globe-sleep]');
    const map = document.querySelector('.gateo-globe-map');
    const state = window.__gateoGlobeApi?.getRenderPauseState?.() ?? null;
    return {
      attr: shell?.getAttribute('data-globe-sleep') ?? null,
      visibility: shell ? getComputedStyle(shell).visibility : null,
      mapOpacity: map ? getComputedStyle(map).opacity : null,
      state,
      path: window.location.pathname,
    };
  });
}

async function shoot(page, spec, name, errors, { save = true } = {}) {
  const file = join(outDir, `${spec.id}-${name}.png`);
  const buffer = await page.screenshot({
    path: save ? file : undefined,
    animations: 'disabled',
  });
  const png = PNG.sync.read(buffer);
  const pixels = nonBlackRatio(png, {
    ...spec.sample,
    viewportWidth: spec.viewport.width,
    viewportHeight: spec.viewport.height,
  });
  const pause = await readPause(page);
  return {
    file,
    image: { width: png.width, height: png.height },
    pixels,
    pause,
    pageErrors: errors.length,
    pageErrorMessages: errors.slice(),
  };
}

async function waitForLitGlobe(page, spec, errors) {
  const deadline = Date.now() + 28000;
  let last = null;
  while (Date.now() < deadline) {
    last = await shoot(page, spec, 'home-wait', errors, { save: false });
    if (last.pixels.ratio >= 0.12 && last.pause.attr === '0') return last;
    await page.waitForTimeout(800);
  }
  return last;
}

async function openSummary(page, spec, errors) {
  await page.goto(`${baseUrl}/?search=${encodeURIComponent('로포텐 제도')}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForSelector('.place-summary-card', { timeout: 30000 });
  await page.waitForFunction(() => {
    const text = document.querySelector('.place-summary-card')?.innerText || '';
    return text.includes('로포텐');
  }, null, { timeout: 20000 });
  const deadline = Date.now() + 28000;
  let last = null;
  while (Date.now() < deadline) {
    last = await readPause(page);
    if (last.attr === '0' && last.mapOpacity !== '0') {
      const probe = await shoot(page, spec, '01-summary-card', errors, { save: false });
      if (probe.pixels.ratio >= 0.08) return probe;
    }
    await page.waitForTimeout(700);
  }
  throw new Error(`${spec.id} summary globe stayed dark: ${JSON.stringify(last)}`);
}

async function runViewport(browser, spec) {
  const errors = [];
  const context = await browser.newContext({
    viewport: spec.viewport,
    deviceScaleFactor: spec.deviceScaleFactor,
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
  });
  const page = await context.newPage();
  page.on('pageerror', (err) => {
    errors.push(String(err?.message || err));
  });

  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.mapboxgl-canvas', { timeout: 30000 });
  await page.waitForFunction(() => typeof window.__gateoGlobeApi?.getMapView === 'function', null, {
    timeout: 30000,
  });
  const home = await waitForLitGlobe(page, spec, errors);
  const homeErrors = errors.length;

  errors.length = 0;
  await openSummary(page, spec, errors);
  const summary = await shoot(page, spec, '01-summary-card', errors);

  errors.length = 0;
  await page.goto(`${baseUrl}/place/lofoten`, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => {
    const state = window.__gateoGlobeApi?.getRenderPauseState?.();
    return state?.paused === true && state?.mapboxSuspended === true && state?.idleSpinArmed === false;
  }, null, { timeout: 30000 });
  await page.waitForTimeout(600);
  const lngBefore = await page.evaluate(() => window.__gateoGlobeApi?.getMapView?.()?.center?.lng ?? null);
  await page.waitForTimeout(900);
  const lngAfter = await page.evaluate(() => window.__gateoGlobeApi?.getMapView?.()?.center?.lng ?? null);
  const place = await shoot(page, spec, '02-place-detail', errors);
  place.spin = { lngBefore, lngAfter, delta: lngBefore != null && lngAfter != null ? Math.abs(lngAfter - lngBefore) : null };

  errors.length = 0;
  const homeButton = page.getByRole('button', { name: '홈으로 이동' });
  if (await homeButton.count()) {
    await homeButton.first().click();
  } else {
    await page.getByRole('button', { name: '뒤로가기' }).first().click();
  }
  await page.waitForFunction(() => window.location.pathname === '/', null, { timeout: 20000 });
  await page.waitForFunction(() => {
    const shell = document.querySelector('[data-globe-sleep]');
    const state = window.__gateoGlobeApi?.getRenderPauseState?.();
    return shell?.getAttribute('data-globe-sleep') === '0' && state?.paused === false && state?.mapboxSuspended === false;
  }, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const back = await shoot(page, spec, '03-home-return', errors);

  await context.close();
  return {
    id: spec.id,
    viewport: spec.viewport,
    deviceScaleFactor: spec.deviceScaleFactor,
    homeLitRatio: home?.pixels?.ratio ?? null,
    homePageErrors: homeErrors,
    summary,
    place,
    back,
  };
}

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

mkdirSync(outDir, { recursive: true });
const results = [];
for (const spec of shots) {
  results.push(await runViewport(browser, spec));
}
await browser.close();

const reportPath = join(outDir, 'capture-metrics.json');
writeFileSync(reportPath, `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
