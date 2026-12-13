/**
 * Place floating toolbar FAB — gutter-free QA captures + metrics (390 DPR2, 1280).
 * Preview: VITE_GATEO_FLOATING_TOOLBAR=1 on PLACE_QA_PORT (default 4173).
 */
import { chromium, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installExploreTourapiMock } from '../e2e/explore-tourapi-mock.js';

const outDir =
  process.env.PLACE_FAB_QA_OUT || '/opt/cursor/artifacts/place-floating-fab-qa';
const port = Number(process.env.PLACE_QA_PORT) || 4173;
const base = process.env.PLACE_QA_BASE || `https://127.0.0.1:${port}`;

const TOOLBAR_TEST_IDS = [
  'place-floating-share',
  'place-floating-logbook',
  'place-floating-locate',
  'place-floating-home',
  'place-floating-more',
];

fs.mkdirSync(outDir, { recursive: true });

function intersectArea(a, b) {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right <= left || bottom <= top) return 0;
  return (right - left) * (bottom - top);
}

async function collectMetrics(page, { bodySelector, chipSelector, scrollSelector } = {}) {
  return page.evaluate(
    ({ toolbarIds, bodySelector, chipSelector, scrollSelector, vw }) => {
      const buttons = toolbarIds
        .map((id) => document.querySelector(`[data-testid="${id}"]`))
        .filter((el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
      const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
      const toolbarBox = toolbar?.getBoundingClientRect();

      const targets = [
        ...document.querySelectorAll('[data-place-reviews-stats-summary]'),
        ...document.querySelectorAll('[data-place-reviews-stats-summary] *'),
        ...document.querySelectorAll('[data-place-reviews-scroll-chrome] a, [data-place-reviews-scroll-chrome] button'),
        ...document.querySelectorAll('[data-place-wiki-scroll-chrome] a, [data-place-wiki-scroll-chrome] button'),
        ...document.querySelectorAll('[data-place-reviews-mobile-header] *'),
        ...document.querySelectorAll('[data-place-reviews-scroll-root] .flex.bg-gray-100.rounded'),
        ...document.querySelectorAll('[data-place-reviews-scroll-root] [data-review-id] .text-indigo-800'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] h3'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] p'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] [data-place-reviews-stats-summary]'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] [data-place-reviews-stats-summary] *'),
      ];

      const intersectArea = (a, b) => {
        const left = Math.max(a.left, b.left);
        const top = Math.max(a.top, b.top);
        const right = Math.min(a.right, b.right);
        const bottom = Math.min(a.bottom, b.bottom);
        if (right <= left || bottom <= top) return 0;
        return (right - left) * (bottom - top);
      };

      let maxOverlapPx = 0;
      for (const btn of buttons) {
        const ar = btn.getBoundingClientRect();
        for (const t of targets) {
          if (!t) continue;
          const tr = t.getBoundingClientRect();
          if (tr.width === 0 && tr.height === 0) continue;
          maxOverlapPx = Math.max(maxOverlapPx, intersectArea(ar, tr));
        }
      }

      let bodyMarginLeft = null;
      let bodyMarginRight = null;
      const pickBodyEl = () => {
        if (!bodySelector) return null;
        const nodes = document.querySelectorAll(bodySelector);
        for (const node of nodes) {
          const r = node.getBoundingClientRect();
          if (r.width > 40 && r.height > 40) return node;
        }
        return nodes[0] || null;
      };
      const bodyEl = pickBodyEl();
      if (bodyEl) {
        const br = bodyEl.getBoundingClientRect();
        const cs = getComputedStyle(bodyEl);
        const padL = Number.parseFloat(cs.paddingLeft) || 0;
        const padR = Number.parseFloat(cs.paddingRight) || 0;
        const marginL = Number.parseFloat(cs.marginLeft) || 0;
        const marginR = Number.parseFloat(cs.marginRight) || 0;
        bodyMarginLeft = Math.round(br.left + padL + marginL);
        bodyMarginRight = Math.round(vw - br.right + padR + marginR);
      }

      let scrollTopPx = null;
      if (scrollSelector) {
        const scrollEl = document.querySelector(scrollSelector);
        if (scrollEl) scrollTopPx = Math.round(scrollEl.scrollTop);
      }

      let photoChipFullyVisible = null;
      if (chipSelector) {
        const chip = [...document.querySelectorAll(chipSelector)].find((el) =>
          /사진 보기|View photos|Gallery/i.test(el.textContent || ''),
        );
        if (chip) {
          const cr = chip.getBoundingClientRect();
          photoChipFullyVisible = cr.left >= 0 && cr.right <= vw && cr.width > 0;
        }
      }

      const moreEl = document.querySelector('[data-testid="place-floating-more"]');
      const moreBackgroundColor = moreEl ? getComputedStyle(moreEl).backgroundColor : null;

      return {
        dock: toolbar?.getAttribute('data-floating-dock') ?? null,
        folded: toolbar?.getAttribute('data-floating-folded') ?? null,
        visibleToolbarButtons: buttons.length,
        toolbarTop: toolbarBox ? Math.round(toolbarBox.top) : null,
        toolbarRight: toolbarBox ? Math.round(vw - toolbarBox.right) : null,
        moreBackgroundColor,
        maxOverlapPx: Math.round(maxOverlapPx),
        bodyMarginLeftPx: bodyMarginLeft,
        bodyMarginRightPx: bodyMarginRight,
        photoChipFullyVisible,
        scrollTopPx,
        pageErrors: window.__placeFabPageErrors?.length ?? 0,
      };
    },
    {
      toolbarIds: TOOLBAR_TEST_IDS,
      bodySelector,
      chipSelector,
      scrollSelector,
      vw: page.viewportSize()?.width ?? 390,
    },
  );
}

async function waitPlaceReady(page) {
  await page.locator('[data-place-chrome-hit]').waitFor({ timeout: 90_000 });
  await page.getByTestId('place-floating-toolbar').waitFor({ state: 'visible', timeout: 60_000 });
}

async function scrollRoot(page, selector, amount = 120) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    let pad = el.querySelector('[data-place-fab-scroll-pad]');
    if (!pad) {
      pad = document.createElement('div');
      pad.setAttribute('data-place-fab-scroll-pad', '1');
      pad.style.height = '2400px';
      pad.style.width = '1px';
      pad.style.pointerEvents = 'none';
      pad.style.flexShrink = '0';
      el.appendChild(pad);
    }
  }, selector);
  await page.waitForTimeout(400);
  const root = page.locator(selector).first();
  await root.hover({ timeout: 15_000 });
  await page.mouse.wheel(0, amount);
  await page
    .waitForFunction(
      ({ sel, minTop }) => {
        const el = document.querySelector(sel);
        if (!el || el.scrollTop < minTop) return false;
        return (
          document
            .querySelector('[data-testid="place-floating-toolbar"]')
            ?.getAttribute('data-floating-folded') === 'true'
        );
      },
      { sel: selector, minTop: 48 },
      { timeout: 8_000 },
    )
    .catch(() => {});
  await page.waitForTimeout(300);
}

const iPhone13 = devices['iPhone 13'];

const browser = await chromium.launch();
const pageErrors = [];
const rows = [];

async function makePage(viewport, deviceScaleFactor, { geolocation } = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    ignoreHTTPSErrors: true,
    userAgent: iPhone13.userAgent,
    isMobile: viewport.width < 768,
    hasTouch: viewport.width < 768,
    geolocation,
    permissions: geolocation ? ['geolocation'] : undefined,
  });
  await installExploreTourapiMock(context);
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__placeFabPageErrors = [];
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
    page.evaluate((msg) => window.__placeFabPageErrors.push(msg), String(err)).catch(() => {});
  });
  return { page, context };
}

async function collectGalleryRowChromeMetrics(page) {
  return page.evaluate(() => {
    const chrome = (el) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { borderColor: cs.borderColor, backgroundColor: cs.backgroundColor };
    };
    const modeLink = document.querySelector('[data-place-onpage-mode-link]');
    const moreFoldOpen = document.querySelector('[data-place-more-fold="open"]');
    const moreHeader = moreFoldOpen?.querySelector(':scope > button');
    const collapsedLocal = document.querySelector('[data-local-info-open="false"]');
    const expandedLocal = document.querySelector('[data-local-info-open="true"]');
    return {
      moreFoldHeader: chrome(moreHeader),
      modeLink: chrome(modeLink),
      localInfoCollapsed: chrome(collapsedLocal),
      localInfoExpanded: chrome(expandedLocal),
    };
  });
}

async function expandLocalInfoSection(page) {
  const header = page.getByRole('button', { name: /현지 정보/ }).first();
  await header.waitFor({ state: 'visible', timeout: 60_000 });
  if ((await header.getAttribute('aria-expanded')) !== 'true') {
    await header.click();
  }
  await page.waitForFunction(
    () => document.querySelectorAll('[data-local-info-row]').length > 0,
    { timeout: 90_000 },
  );
  await page.waitForTimeout(300);
}

async function collapseAllLocalInfoRows(page) {
  for (let i = 0; i < 12; i += 1) {
    const open = page.locator('[data-local-info-open="true"] button').first();
    if ((await open.count()) === 0) break;
    await open.click();
    await page.waitForTimeout(180);
  }
}

async function collectLocateBubbleMetrics(page) {
  return page.evaluate(() => {
    const bubble = document.querySelector('[data-testid="place-floating-toolbar-bubble"]');
    if (!bubble) return null;
    const cs = getComputedStyle(bubble);
    const rect = bubble.getBoundingClientRect();
    const lineHeight = Number.parseFloat(cs.lineHeight) || 0;
    const height = rect.height;
    const lineCount = lineHeight > 0 ? Math.round((height / lineHeight) * 10) / 10 : null;
    return {
      bbox: {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        right: Math.round(rect.right),
        bottom: Math.round(rect.bottom),
        width: Math.round(rect.width),
        height: Math.round(height),
      },
      lineHeightPx: Math.round(lineHeight * 10) / 10,
      lineCountEstimate: lineCount,
      whiteSpace: cs.whiteSpace,
      backgroundColor: cs.backgroundColor,
      fontSize: cs.fontSize,
      text: bubble.textContent?.trim() ?? '',
    };
  });
}

async function captureCase({
  id,
  viewport,
  url,
  afterScroll,
  scrollSelector,
  bodySelector,
  chipSelector,
  deviceScaleFactor = 1,
  beforeGoto,
  afterReady,
  extraMetrics,
  geolocation,
}) {
  const { page, context } = await makePage(viewport, deviceScaleFactor, { geolocation });
  try {
    if (beforeGoto) await beforeGoto(page);
    await page.goto(`${base}${url}`, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page);
    if (bodySelector?.includes('data-review-id')) {
      await page.locator('[data-review-id]').first().waitFor({ state: 'visible', timeout: 60_000 });
    }
    if (bodySelector?.includes('place-wiki-scroll-root')) {
      await page.locator('[data-place-wiki-scroll-root] .max-w-3xl').first().waitFor({ timeout: 60_000 });
    }
    if (afterReady) await afterReady(page);
    if (afterScroll && scrollSelector) await scrollRoot(page, scrollSelector);
    const metrics = await collectMetrics(page, {
      bodySelector,
      chipSelector,
      scrollSelector,
    });
    let rowBorders = null;
    if (extraMetrics === 'galleryRowChrome') {
      rowBorders = await collectGalleryRowChromeMetrics(page);
    }
    let locateBubble = null;
    if (extraMetrics === 'locateBubble') {
      locateBubble = await collectLocateBubbleMetrics(page);
    }
    const file = path.join(outDir, `${id}.png`);
    await page.screenshot({
      path: file,
      clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
    });
    rows.push({
      id,
      url,
      viewport: `${viewport.width}x${viewport.height}`,
      dpr: deviceScaleFactor,
      afterScroll: Boolean(afterScroll),
      screenshot: file,
      ...metrics,
      ...(rowBorders || {}),
      ...(locateBubble ? { locateBubble } : {}),
    });
  } finally {
    await context.close();
  }
}

const cases = [
  {
    id: '390-hong-kong-reviews-scrolled',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/hong-kong/reviews?lang=ko',
    afterScroll: true,
    scrollSelector: '[data-place-reviews-scroll-root]',
    bodySelector: '[data-place-reviews-scroll-root] [data-review-id]',
    chipSelector: '[data-place-reviews-scroll-chrome] a, [data-place-reviews-scroll-chrome] button',
  },
  {
    id: '390-fez-reviews-entry',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/fez/reviews?lang=ko',
    scrollSelector: '[data-place-reviews-scroll-root]',
    bodySelector: '[data-place-reviews-scroll-root] [data-review-id]',
    chipSelector: '[data-place-reviews-scroll-chrome] a',
  },
  {
    id: '390-fez-reviews-scrolled',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/fez/reviews?lang=ko',
    afterScroll: true,
    scrollSelector: '[data-place-reviews-scroll-root]',
    bodySelector: '[data-place-reviews-scroll-root] [data-review-id]',
    chipSelector: '[data-place-reviews-scroll-chrome] a',
  },
  {
    id: '390-ishigaki-wiki-entry',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/ishigaki/wiki?lang=ko',
    bodySelector: '[data-place-wiki-scroll-root] .max-w-3xl',
    chipSelector: '[data-place-wiki-scroll-chrome] a',
    scrollSelector: '[data-place-wiki-scroll-root]',
  },
  {
    id: '390-ishigaki-wiki-scrolled',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/ishigaki/wiki?lang=ko',
    afterScroll: true,
    scrollSelector: '[data-place-wiki-scroll-root]',
    bodySelector: '[data-place-wiki-scroll-root] .max-w-3xl',
    chipSelector: '[data-place-wiki-scroll-chrome] a',
  },
  {
    id: '390-gallery-home-scrolled-more',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/fez?lang=ko',
    afterScroll: true,
    scrollSelector: '[data-place-gallery-scroll]',
    bodySelector: '[data-place-gallery-scroll] .px-4, [data-place-gallery-scroll] [data-overview-toolbar-inset]',
    chipSelector: null,
  },
  {
    id: '1280-fez-reviews-entry',
    viewport: { width: 1280, height: 800 },
    dpr: 1,
    url: '/place/fez/reviews?lang=ko',
    bodySelector: '.hidden.lg\\:block + [data-place-reviews-scroll-root], [data-review-id]',
    chipSelector: null,
  },
  {
    id: '390-cape-verde-local-info-all-collapsed',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/cape-verde?lang=ko',
    bodySelector: '[data-local-info="gallery"]',
    chipSelector: null,
    extraMetrics: 'galleryRowChrome',
    beforeGoto: async (page) => {
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem('gateo.place.more.cape-verde', '0');
        } catch {
          /* private mode */
        }
      });
    },
    afterReady: async (page) => {
      await expandLocalInfoSection(page);
      await collapseAllLocalInfoRows(page);
      const section = page.locator('[data-local-info="gallery"]').first();
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
    },
  },
  {
    id: '390-cape-verde-entry-expanded',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/cape-verde?lang=ko',
    bodySelector: '[data-local-info-row="entry"]',
    chipSelector: null,
    extraMetrics: 'galleryRowChrome',
    beforeGoto: async (page) => {
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem('gateo.place.more.cape-verde', '0');
        } catch {
          /* private mode */
        }
      });
    },
    afterReady: async (page) => {
      await expandLocalInfoSection(page);
      await collapseAllLocalInfoRows(page);
      const entry = page.locator('[data-local-info-row="entry"]').first();
      await entry.waitFor({ state: 'visible', timeout: 60_000 });
      const entryBtn = entry.locator('button').first();
      if ((await entry.getAttribute('data-local-info-open')) !== 'true') {
        await entryBtn.click();
      }
      await entry.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
    },
  },
  {
    id: '390-cape-verde-more-expanded',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/cape-verde?lang=ko',
    bodySelector: '[data-place-gallery-scroll] [data-place-more-fold]',
    chipSelector: null,
    extraMetrics: 'galleryRowChrome',
    beforeGoto: async (page) => {
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem('gateo.place.more.cape-verde', '1');
        } catch {
          /* private mode */
        }
      });
    },
    afterReady: async (page) => {
      await page.locator('[data-place-gallery-scroll]').first().waitFor({ state: 'visible', timeout: 60_000 });
      await page.waitForFunction(
        () => document.querySelector('[data-place-more-fold="open"]'),
        { timeout: 15_000 },
      );
      const fold = page.getByTestId('place-more-fold');
      await fold.scrollIntoViewIfNeeded({ timeout: 60_000 });
      await fold.waitFor({ state: 'visible', timeout: 30_000 });
      await page.waitForTimeout(400);
    },
  },
  {
    id: '390-seychelles-locate-bubble',
    viewport: { width: 390, height: 844 },
    dpr: 2,
    url: '/place/seychelles?lang=ko',
    geolocation: { latitude: 37.5665, longitude: 126.978 },
    extraMetrics: 'locateBubble',
    beforeGoto: async (page) => {
      await page.addInitScript(() => {
        try {
          localStorage.removeItem('korea-festival-loc-success');
        } catch {
          /* private mode */
        }
      });
    },
    afterReady: async (page) => {
      await page.getByTestId('place-floating-locate').click();
      await page.getByTestId('place-floating-toolbar-bubble').waitFor({ state: 'visible', timeout: 15_000 });
      await page.waitForTimeout(400);
    },
  },
];

for (const c of cases) {
  await captureCase({
    ...c,
    deviceScaleFactor: c.dpr ?? 1,
    geolocation: c.geolocation,
  });
}

const result = {
  generatedAt: new Date().toISOString(),
  base,
  outDir,
  pageErrors: pageErrors.length,
  rows,
};

const resultPath = path.join(outDir, 'result.json');
fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ resultPath, pageErrors: pageErrors.length, rowCount: rows.length }, null, 2));

await browser.close();