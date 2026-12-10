/**
 * Real-network patrol measure — Seoul festival grid blanks @+8s; London/Sokcho first photo sanity.
 *
 * Usage:
 *   PATROL_MEASURE_BASE_URL=https://… PATROL_MEASURE_HEAD_URL=https://… \
 *     node scripts/measure-festival-list-real-network.mjs
 *
 * Falls back to single PLAYWRIGHT_BASE_URL when only HEAD is available (BASE column omitted).
 */
import { chromium } from 'playwright';

const RUNS = 3;
const VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '1280', width: 1280, height: 900 },
];

const baseUrl = (process.env.PATROL_MEASURE_BASE_URL || '').replace(/\/$/, '');
const headUrl = (
  process.env.PATROL_MEASURE_HEAD_URL ||
  process.env.PLAYWRIGHT_BASE_URL ||
  'http://127.0.0.1:4173'
).replace(/\/$/, '');

function countVisibleBlankFestivalCards(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-festival-list-scroll]');
    const grid = document.querySelector('[data-festival-grid]');
    if (!root || !grid) return { visible: 0, blank: 0 };
    const rootRect = root.getBoundingClientRect();
    const cards = [...grid.querySelectorAll('[data-festival-grid-card]')];
    const visible = cards.filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    const blank = visible.filter((card) => {
      const photo = card.querySelector('[data-festival-photo]');
      const decoded =
        photo?.getAttribute('data-festival-photo-loaded') === 'true' &&
        photo.naturalWidth > 0;
      const fallback = card.querySelector('[data-festival-grid-thumb-fallback]');
      const title = card.querySelector('p');
      const hasTitle = Boolean(title && String(title.textContent || '').trim());
      return hasTitle && !decoded && !fallback;
    });
    return { visible: visible.length, blank: blank.length };
  });
}

async function firstGalleryPhotoDecoded(page) {
  return page.evaluate(() => {
    const img = document.querySelector(
      '[data-place-gallery-scroll] img[alt^="place-img"]',
    );
    if (!img) return { found: false, decoded: false };
    return {
      found: true,
      decoded: img.complete && img.naturalWidth > 0,
    };
  });
}

async function measureFestivalBlanks(browser, origin, viewport) {
  const page = await browser.newPage({
    viewport: { width: viewport.width, height: viewport.height, deviceScaleFactor: 1 },
    ignoreHTTPSErrors: true,
  });
  try {
    await page.goto(`${origin}/korea/?region=1&time=fullPeriod`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    await page.waitForSelector('[data-festival-grid]', { timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(8_000);
    return countVisibleBlankFestivalCards(page);
  } finally {
    await page.close();
  }
}

async function measurePlaceFirstPhoto(browser, origin, slug) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844, deviceScaleFactor: 1 },
    ignoreHTTPSErrors: true,
  });
  try {
    await page.goto(`${origin}/place/${slug}?lang=ko`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    await page.waitForSelector('[data-place-gallery-scroll]', { timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(8_000);
    return firstGalleryPhotoDecoded(page);
  } finally {
    await page.close();
  }
}

async function runLabel(browser, label, origin) {
  const festival = {};
  for (const vp of VIEWPORTS) {
    const blanks = [];
    for (let i = 0; i < RUNS; i += 1) {
      const r = await measureFestivalBlanks(browser, origin, vp);
      blanks.push(r.blank);
    }
    festival[vp.label] = blanks;
  }
  const london = await measurePlaceFirstPhoto(browser, origin, 'london');
  const sokcho = await measurePlaceFirstPhoto(browser, origin, 'sokcho');
  return { label, origin, festival, london, sokcho };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const results = [];
    if (baseUrl) results.push(await runLabel(browser, 'BASE', baseUrl));
    results.push(await runLabel(browser, baseUrl ? 'HEAD' : 'SINGLE', headUrl));

    console.log(JSON.stringify({ runs: RUNS, results }, null, 2));

    console.log('\n| viewport | BASE blanks @+8s (3 runs) | HEAD blanks @+8s (3 runs) |');
    console.log('|----------|---------------------------|---------------------------|');
    for (const vp of VIEWPORTS) {
      const baseRow = results.find((r) => r.label === 'BASE');
      const headRow = results.find((r) => r.label === 'HEAD' || r.label === 'SINGLE');
      const baseVals = baseRow ? baseRow.festival[vp.label].join(', ') : '—';
      const headVals = headRow ? headRow.festival[vp.label].join(', ') : '—';
      console.log(`| ${vp.label} | ${baseVals} | ${headVals} |`);
    }

    const baseRow = results.find((r) => r.label === 'BASE');
    const headRow = results.find((r) => r.label === 'HEAD' || r.label === 'SINGLE');
    if (baseRow && headRow) {
      for (const [place, key] of [
        ['London first photo @+8s', 'london'],
        ['Sokcho first photo @+8s', 'sokcho'],
      ]) {
        const b = baseRow[key].decoded;
        const h = headRow[key].decoded;
        console.log(`${place}: BASE decoded=${b} HEAD decoded=${h}${b === h ? ' (match)' : ' (DIFF)'}`);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});