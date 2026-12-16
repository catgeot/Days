/**
 * Gallery gutter + tab-embedded toolbar QA — 390 DPR2 / 1280, overlap px metrics.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { installExploreTourapiMock } from '../e2e/explore-tourapi-mock.js';

const OUT_DIR = process.env.GALLERY_GUTTER_QA_OUT || '/opt/cursor/artifacts/place-gallery-gutter-qa';
const LABEL = process.env.GALLERY_GUTTER_QA_LABEL || 'after';
const BASE = process.env.PLACE_QA_BASE || 'https://127.0.0.1:4173';

const PROSE_SELECTOR =
  '[data-place-gallery-mobile-overview] p, [data-place-overview-scroll] p, [data-place-gallery-scroll] section[data-local-info] p, [data-local-info-row] p';

const CASES = [
  { slug: 'saipan', lang: 'ko' },
  { slug: 'prague', lang: 'ko' },
  { slug: 'gyeongpo-beach', lang: 'ko' },
];

const SCROLLS = [
  { id: 'top', amount: 0 },
  { id: 'overview-mid', amount: 220 },
  { id: 'local-info', selector: '[data-local-info="gallery"], [data-place-local-info-section]' },
];

async function metrics(page, vw) {
  return page.evaluate(
    ({ proseSelector, vw: viewportWidth }) => {
      const intersectArea = (a, b) => {
        const left = Math.max(a.left, b.left);
        const top = Math.max(a.top, b.top);
        const right = Math.min(a.right, b.right);
        const bottom = Math.min(a.bottom, b.bottom);
        if (right <= left || bottom <= top) return 0;
        return (right - left) * (bottom - top);
      };
      const controls = [...document.querySelectorAll('[data-testid="place-floating-more"]')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const prose = [...document.querySelectorAll(proseSelector)];
      let maxOverlapPx = 0;
      let bodyLeft = null;
      let bodyRight = null;
      const scroll = document.querySelector('[data-place-gallery-scroll]');
      const body =
        scroll?.querySelector('[data-place-gallery-mobile-overview]') ||
        scroll?.querySelector('[data-local-info-row]') ||
        scroll?.querySelector('.px-4');
      if (body) {
        const br = body.getBoundingClientRect();
        const cs = getComputedStyle(body);
        const padL = Number.parseFloat(cs.paddingLeft) || 0;
        const padR = Number.parseFloat(cs.paddingRight) || 0;
        bodyLeft = Math.round(br.left + padL);
        bodyRight = Math.round(viewportWidth - br.right + padR);
      }
      const tabsBottom =
        document.querySelector('[data-place-header-secondary-tabs]')?.getBoundingClientRect().bottom ??
        document.querySelector('[data-place-core-tabs-row]')?.getBoundingClientRect().bottom ??
        0;
      for (const control of controls) {
        const cr = control.getBoundingClientRect();
        for (const el of prose) {
          const rect = el.getBoundingClientRect();
          if (rect.width < 1 || rect.height < 1) continue;
          if (rect.top < tabsBottom - 1) continue;
          maxOverlapPx = Math.max(maxOverlapPx, intersectArea(cr, rect));
        }
      }
      const more = document.querySelector('[data-testid="place-floating-more"]');
      const moreBox = more?.getBoundingClientRect();
      return {
        maxOverlapPx: Math.round(maxOverlapPx),
        bodyMarginLeftPx: bodyLeft,
        bodyMarginRightPx: bodyRight,
        moreSizePx:
          moreBox && moreBox.width > 0
            ? { w: Math.round(moreBox.width), h: Math.round(moreBox.height) }
            : null,
        dock: document.querySelector('[data-testid="place-floating-toolbar"]')?.getAttribute('data-floating-dock'),
      };
    },
    { proseSelector: PROSE_SELECTOR, vw },
  );
}

async function scrollToTarget(page, scroll, viewportWidth) {
  if (scroll.amount != null) {
    await page.evaluate((amount) => {
      const el = document.querySelector('[data-place-gallery-scroll]');
      if (el) el.scrollTop = amount;
    }, scroll.amount);
    return;
  }
  if (scroll.selector) {
    const loc = page.locator(scroll.selector).first();
    if ((await loc.count()) > 0) {
      await loc.scrollIntoViewIfNeeded();
    } else {
      await page.evaluate(() => {
        const el = document.querySelector('[data-place-gallery-scroll]');
        if (el) el.scrollTop = Math.min(el.scrollHeight, 720);
      });
    }
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const rows = [];
  const browser = await chromium.launch();

  for (const viewport of [
    { width: 390, height: 844, dpr: 2, label: '390' },
    { width: 1280, height: 900, dpr: 1, label: '1280' },
  ]) {
    for (const { slug, lang } of CASES) {
      for (const scroll of SCROLLS) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          deviceScaleFactor: viewport.dpr,
          ignoreHTTPSErrors: true,
        });
        await installExploreTourapiMock(context);
        const page = await context.newPage();
        await page.goto(`${BASE}/place/${slug}?lang=${lang}`, { waitUntil: 'domcontentloaded' });
        await page.locator('[data-place-gallery-scroll]').first().waitFor({ timeout: 90_000 });
        await page.getByTestId('place-floating-more').waitFor({ state: 'visible', timeout: 60_000 });
        await scrollToTarget(page, scroll, viewport.width);
        await page.waitForTimeout(400);
        const m = await metrics(page, viewport.width);
        const file = `${LABEL}-${slug}-${viewport.label}-${scroll.id}.png`;
        const path = join(OUT_DIR, file);
        await page.screenshot({
          path,
          clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
        });
        rows.push({
          slug,
          viewport: viewport.label,
          scroll: scroll.id,
          screenshot: path,
          ...m,
        });
        await context.close();
      }
    }
  }

  await browser.close();
  const reportPath = join(OUT_DIR, `${LABEL}-metrics.json`);
  await writeFile(reportPath, JSON.stringify(rows, null, 2));
  console.log(reportPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});