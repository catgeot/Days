/**
 * GAT-197 items 4–5 captures — Prague local info + explore header.
 *   GAT197_PHASE=before|after BASE_URL=https://127.0.0.1:4173 node scripts/capture-gat197-place-explore.mjs
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const outDir = process.env.GAT197_OUT || '/opt/cursor/artifacts/gat197-festival-detail';
const baseUrl = (process.env.BASE_URL || 'https://127.0.0.1:4173').replace(/\/$/, '');
const phase = process.env.GAT197_PHASE || 'after';

const viewports = [
  { tag: '390', width: 390, height: 844 },
  { tag: '1280', width: 1280, height: 800 },
];

mkdirSync(outDir, { recursive: true });

async function dismissHints(page) {
  const loc = page.getByRole('button', { name: /위치|location|확인/i }).first();
  if (await loc.isVisible().catch(() => false)) await loc.click().catch(() => {});
}

async function shot(page, name) {
  const path = join(outDir, name);
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width: page.viewportSize().width, height: page.viewportSize().height },
  });
  return path;
}

async function capturePlacePrague(page, prefix) {
  await page.goto(`${baseUrl}/place/prague?lang=ko`, { waitUntil: 'domcontentloaded' });
  await dismissHints(page);
  const gallery = page.locator('[data-local-info="gallery"]');
  await gallery.waitFor({ state: 'visible', timeout: 120_000 });
  await gallery.scrollIntoViewIfNeeded({ timeout: 60_000 });
  const metrics = await page.evaluate(() => {
    const root = document.querySelector('[data-local-info="gallery"]');
    const rows = root?.querySelectorAll('[data-local-info-row]') ?? [];
    return {
      sectionToggleLabels: root?.querySelectorAll('[data-section-toggle-label]').length ?? 0,
      visibleTopicRows: [...rows].filter((el) => el.checkVisibility?.() ?? true).length,
      topicRowButtons: root?.querySelectorAll('[data-local-info-row] > button').length ?? 0,
      sectionHeaderIsButton: Boolean(root?.querySelector('button')?.textContent?.includes('현지 정보')),
    };
  });
  await shot(page, `${prefix}-place-prague-local-info.png`);
  return metrics;
}

async function captureExplore(page, prefix) {
  await page.goto(`${baseUrl}/explore?lang=ko`, { waitUntil: 'domcontentloaded' });
  await dismissHints(page);
  await page.locator('.modal-scroll-area').first().waitFor({ state: 'visible', timeout: 90_000 });
  const metrics = await page.evaluate(() => ({
    continentThemeToggles: [...document.querySelectorAll('button')].filter((b) =>
      /^(테마|대륙|테마별|대륙별)$/i.test((b.textContent || '').trim())
      || /By (theme|region)/i.test(b.textContent || ''),
    ).length,
    themeChipRoot: Boolean(document.querySelector('[data-explore-theme-chips]')),
    monthlySection: Boolean(document.querySelector('[data-testid="explore-v2-monthly-section"]')),
  }));
  await shot(page, `${prefix}-explore-header.png`);
  return metrics;
}

const report = { baseUrl, phase, rows: [] };

for (const vp of viewports) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    isMobile: vp.tag === '390',
    hasTouch: vp.tag === '390',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  const prefix = `${phase}-${vp.tag}`;
  const prague = await capturePlacePrague(page, prefix);
  const explore = await captureExplore(page, prefix);
  report.rows.push({ viewport: vp.tag, prague, explore });
  await browser.close();
}

console.log(JSON.stringify(report, null, 2));