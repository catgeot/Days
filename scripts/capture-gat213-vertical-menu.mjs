/**
 * GAT-213 — /place 세로 메뉴 캡처·겹침 측정.
 * DEV server: VITE_GATEO_FLOATING_TOOLBAR=1 VITE_GATEO_PLACE_ONEPAGE=1
 * BASE_URL=http://127.0.0.1:5173 node scripts/capture-gat213-vertical-menu.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT_DIR = process.env.OUT_DIR || '/opt/cursor/artifacts/gat213-vertical-menu';

const PLACES = [
  { slug: 'saipan', label: 'saipan' },
  { slug: 'cape-verde', label: 'cape-verde' },
];

const VIEWPORTS = [
  { name: '390', width: 390, height: 844, deviceScaleFactor: 2 },
  { name: '1280', width: 1280, height: 800, deviceScaleFactor: 1 },
];

function intersectArea(a, b) {
  if (!a || !b) return 0;
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right <= left || bottom <= top) return 0;
  return (right - left) * (bottom - top);
}

async function measure(page) {
  return page.evaluate(() => {
    const area = (a, b) => {
      if (!a || !b || a.width < 1 || a.height < 1 || b.width < 1 || b.height < 1) return 0;
      const left = Math.max(a.left, b.left);
      const top = Math.max(a.top, b.top);
      const right = Math.min(a.right, b.right);
      const bottom = Math.min(a.bottom, b.bottom);
      if (right <= left || bottom <= top) return 0;
      return (right - left) * (bottom - top);
    };
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const visibleBlock = [...document.querySelectorAll('[data-place-overview-prose-block]')].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 20;
    });
    const prose = [...(visibleBlock ? visibleBlock.querySelectorAll('p') : [])].map(box).filter(Boolean);
    const bodyText = [...document.querySelectorAll('p, li')].filter((el) => {
      if (!visibleBlock || visibleBlock.contains(el)) return false;
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < window.innerHeight;
    }).map(box).filter(Boolean);
    const controls = [...document.querySelectorAll(
      '[data-testid="place-floating-share"], [data-testid="place-floating-logbook"], [data-testid="place-floating-locate"], [data-testid="place-floating-home"], [data-testid="place-floating-locale"], [data-testid="place-floating-more"]',
    )].map(box).filter(Boolean);
    let overviewOverlapPx = 0;
    let bodyTextOverlapPx = 0;
    for (const text of prose) {
      for (const control of controls) overviewOverlapPx = Math.max(overviewOverlapPx, area(text, control));
    }
    for (const text of bodyText) {
      for (const control of controls) bodyTextOverlapPx = Math.max(bodyTextOverlapPx, area(text, control));
    }
    const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
    const block = [...document.querySelectorAll('[data-place-overview-prose-block]')].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 20;
    });
    const firstP = block?.querySelector('p');
    const up = [...document.querySelectorAll('button')].find((el) => el.getAttribute('aria-label') === '갤러리 맨 위로');
    const chips = document.querySelector('[data-place-mobile-related-chips]')
      || [...document.querySelectorAll('div')].find((el) => {
        const s = getComputedStyle(el);
        return s.position === 'fixed' && el.className.includes('bottom-0') && el.querySelector('button');
      });
    const upBox = box(up);
    const chipsBox = box(chips);
    const toolbarBox = box(toolbar);
    const pairs = [
      ['fabUp', toolbarBox, upBox],
      ['fabChips', toolbarBox, chipsBox],
      ['upChips', upBox, chipsBox],
    ];
    const chromeOverlapPx = {};
    for (const [name, a, b] of pairs) chromeOverlapPx[name] = Math.round(area(a, b));
    const tabs = [...document.querySelectorAll('[data-place-core-tabs-row] button, [data-place-core-tabs-row] a')]
      .filter((el) => el.getBoundingClientRect().width > 0 && !el.closest('[data-testid="place-floating-toolbar"]'));
    const tabClip = tabs.map((el) => {
      const label = el.querySelector('span') || el;
      return {
        text: (el.innerText || '').replace(/\s+/g, ' ').trim(),
        clipped: label.scrollWidth > label.clientWidth + 1,
        minSide: Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height),
      };
    });
    const hit = controls.map((c) => ({ w: Math.round(c.width), h: Math.round(c.height) }));
    const sampleBtn = document.querySelector(
      '[data-testid="place-floating-share"], [data-testid="place-floating-more"]',
    );
    const buttonBackground = sampleBtn ? getComputedStyle(sampleBtn).backgroundColor : null;
    const dock = toolbar?.getAttribute('data-floating-dock') || null;
    const folded = toolbar?.getAttribute('data-floating-folded') || null;
    const moreInTabs = Boolean(document.querySelector('[data-place-core-tabs-row] [data-testid="place-floating-more"]'));
    return {
      dock,
      folded,
      buttonBackground,
      overviewOverlapPx: Math.round(overviewOverlapPx),
      bodyTextOverlapPx: Math.round(bodyTextOverlapPx),
      proseCount: prose.length,
      controlCount: controls.length,
      chromeOverlapPx,
      tabClip,
      hit,
      moreInTabs,
      blockHeight: block ? Math.round(block.getBoundingClientRect().height) : 0,
      proseWidth: firstP ? Math.round(firstP.getBoundingClientRect().width) : 0,
      toolbarBox: toolbarBox
        ? { x: Math.round(toolbarBox.left), y: Math.round(toolbarBox.top), w: Math.round(toolbarBox.width), h: Math.round(toolbarBox.height) }
        : null,
    };
  });
}

async function shot(page, file) {
  await page.screenshot({ path: `${OUT_DIR}/${file}`, fullPage: false });
}

async function openPlace(page, slug) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('gateo.floatingToolbar.homeHintShown.v1', '1');
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${BASE_URL}/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.waitForFunction(() => (
    [...document.querySelectorAll('[data-place-overview-prose-block]')]
      .some((el) => el.getBoundingClientRect().height > 40)
  ), { timeout: 60_000 });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="place-floating-toolbar"]');
    return el && el.getAttribute('data-floating-dock') === 'overview';
  }, { timeout: 20_000 });
  await page.evaluate(() => document.fonts?.ready);
  let last = '';
  let stable = 0;
  const started = Date.now();
  while (Date.now() - started < 12_000) {
    const snap = await page.evaluate(() => {
      const block = [...document.querySelectorAll('[data-place-overview-prose-block]')]
        .find((el) => el.getBoundingClientRect().height > 40);
      return {
        text: (block?.innerText || '').replace(/\s+/g, ' ').trim(),
        height: block ? Math.round(block.getBoundingClientRect().height) : 0,
      };
    });
    const key = `${snap.height}|${snap.text}`;
    if (snap.text.length > 40 && key === last) {
      stable += 1;
      if (stable >= 4) break;
    } else {
      stable = 0;
      last = key;
    }
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => {
    const overview = document.querySelector('[data-place-overview-scroll]');
    const gallery = document.querySelector('[data-place-gallery-scroll]');
    if (overview) overview.scrollTop = 0;
    if (gallery) gallery.scrollTop = 0;
  });
  await page.waitForTimeout(200);
}

async function scrollToFab(page, width) {
  await page.evaluate((wide) => {
    const overview = document.querySelector('[data-place-overview-scroll]');
    const gallery = document.querySelector('[data-place-gallery-scroll]');
    if (wide && overview && overview.getBoundingClientRect().height > 40) {
      overview.scrollTop = 420;
    }
    if (gallery) gallery.scrollTop = 420;
  }, width >= 1024);
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="place-floating-toolbar"]');
    return el && el.getAttribute('data-floating-dock') === 'fab' && el.getAttribute('data-floating-folded') === 'true';
  }, { timeout: 10_000 });
  await page.waitForTimeout(250);
}

async function expandFab(page) {
  await page.evaluate(() => {
    document.querySelector('[data-testid="place-floating-more"]')?.click();
  });
  await page.waitForFunction(() => {
    const share = document.querySelector('[data-testid="place-floating-share"]');
    const el = document.querySelector('[data-testid="place-floating-toolbar"]');
    return share && el && el.getAttribute('data-floating-dock') === 'fab' && el.getAttribute('data-floating-folded') === 'false';
  }, { timeout: 10_000 });
  await page.waitForTimeout(200);
}

async function run() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const report = { baseUrl: BASE_URL, places: {} };
  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.deviceScaleFactor,
        locale: 'ko-KR',
      });
      for (const place of PLACES) {
        const page = await context.newPage();
        await openPlace(page, place.slug);
        const key = `${place.label}-${vp.name}`;
        const top = await measure(page);
        await shot(page, `${key}-a-top.png`);
        await scrollToFab(page, vp.width);
        const fab = await measure(page);
        await shot(page, `${key}-b-fab.png`);
        await expandFab(page);
        const open = await measure(page);
        await shot(page, `${key}-c-open.png`);
        report.places[key] = {
          a: top,
          b: fab,
          c: open,
          layoutJump: {
            blockHeightDelta: fab.blockHeight - top.blockHeight,
            proseWidthDelta: fab.proseWidth - top.proseWidth,
          },
        };
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  await writeFile(`${OUT_DIR}/measure.json`, `${JSON.stringify(report, null, 2)}\n`);
  const failures = [];
  for (const [key, row] of Object.entries(report.places)) {
    for (const state of ['a', 'b', 'c']) {
      const m = row[state];
      if (m.overviewOverlapPx !== 0) failures.push(`${key} ${state} overviewOverlap=${m.overviewOverlapPx}`);
      if (m.moreInTabs) failures.push(`${key} ${state} more button is in the tab row`);
      if (m.tabClip.some((tab) => tab.clipped)) failures.push(`${key} ${state} tab clipped ${JSON.stringify(m.tabClip)}`);
      if (m.hit.some((h) => h.w < 44 || h.h < 44)) failures.push(`${key} ${state} hit < 44 ${JSON.stringify(m.hit)}`);
      for (const [name, px] of Object.entries(m.chromeOverlapPx)) {
        if (px > 0) failures.push(`${key} ${state} ${name}=${px}`);
      }
    }
    if (row.layoutJump.proseWidthDelta !== 0) {
      failures.push(`${key} prose width jump ${JSON.stringify(row.layoutJump)}`);
    }
    if (Math.abs(row.layoutJump.blockHeightDelta) > 1) {
      failures.push(`${key} block height jump ${JSON.stringify(row.layoutJump)}`);
    }
    if (row.a.dock !== 'overview' || row.b.dock !== 'fab' || row.b.folded !== 'true' || row.c.folded !== 'false') {
      failures.push(`${key} dock a=${row.a.dock} b=${row.b.dock}/${row.b.folded} c=${row.c.dock}/${row.c.folded}`);
    }
  }
  console.log(JSON.stringify({ out: OUT_DIR, failures }, null, 2));
  if (failures.length) process.exit(1);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
