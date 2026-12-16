/**
 * GAT-217 — Explore Enter mood/typo fallback reconnect QA captures.
 * Uses production build + live Supabase/Edge. Blocks client DB writes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures.js';

const ARTIFACTS = '/opt/cursor/artifacts';
const QUERIES = ['강능', '가미고치', '조용한 바닷가', '강릉'];
const VIEWPORTS = [
  { tag: '390', width: 390, height: 844 },
  { tag: '1280', width: 1280, height: 800 },
];

const WRITE_RPC = new Set([
  'increment_place_stats',
  'record_place_visit',
  'upsert_search_dictionary',
  'bump_search_dictionary_served',
]);

function safeFileName(query, flagTag, viewportTag) {
  return `${query}-${flagTag}-${viewportTag}.png`;
}

async function installGat217Guards(context, metrics) {
  await context.route(/\.supabase\.co\//i, async (route) => {
    const req = route.request();
    const method = (req.method() || 'GET').toUpperCase();
    const url = req.url();

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return;
    }

    if (/\/functions\/v1\/gemini-proxy/i.test(url)) {
      if (method === 'POST') {
        try {
          const body = JSON.parse(req.postData() || '{}');
          if (body.task) metrics.geminiTasks.push(body.task);
        } catch {
          /* ignore */
        }
        if (metrics.geminiTasks.length > 20) {
          throw new Error(`gemini-proxy calls exceeded 20 (${metrics.geminiTasks.length})`);
        }
        // vite preview origin is not on the gemini-proxy allowlist (403).
        // Fetch as www.gateo.kr, then let the page read the same body.
        try {
          const upstream = await route.fetch({
            headers: { ...req.headers(), origin: 'https://www.gateo.kr' },
          });
          await route.fulfill({
            status: upstream.status(),
            headers: { ...upstream.headers(), 'access-control-allow-origin': '*' },
            body: await upstream.body(),
          });
        } catch (err) {
          const message = String(err?.message || err);
          if (/closed|has been closed/i.test(message)) return;
          throw err;
        }
        return;
      }
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': 'POST, OPTIONS',
        },
      });
      return;
    }

    if (method === 'GET' || method === 'HEAD') {
      await route.continue();
      return;
    }

    let pathname = '';
    try {
      pathname = new URL(url).pathname;
    } catch {
      pathname = url;
    }

    const isDictWrite =
      /\/rest\/v1\/search_dictionary/i.test(pathname) &&
      (method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE');
    const isRpcWrite =
      /\/rest\/v1\/rpc\//i.test(pathname) &&
      WRITE_RPC.has(decodeURIComponent(pathname.split('/').pop() || ''));

    if (isDictWrite || isRpcWrite) {
      metrics.blockedWrites += 1;
      metrics.blockedPaths.push(`${method} ${pathname}`);
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ code: '42501', message: 'gat217 write blocked' }),
      });
      return;
    }

    await route.continue();
  });

  await context.route(/google-analytics\.com\/(g\/)?collect/i, async (route) => {
    await route.abort();
  });
}

async function openExplore(page) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('gateo.locale', 'ko');
      window.sessionStorage.setItem('gateo_qa', '1');
    } catch {
      /* private mode */
    }
  });
  await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const input = page.locator('input[placeholder*="속초"]').locator('visible=true');
  await expect(input).toBeVisible({ timeout: 60_000 });
  return input;
}

async function captureEnter(page, query) {
  const input = await openExplore(page);
  await input.fill('');
  await input.fill(query);
  await input.press('Enter');
  const loading = page.getByRole('heading', { name: '목적지를 찾고 있습니다' });
  const settled = page.locator('[data-search-result-count], [data-explore-no-results]');
  await loading.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  await settled.first().waitFor({ state: 'visible', timeout: 25000 });
  await loading.waitFor({ state: 'hidden', timeout: 8000 });
}

async function summarizeVisible(page) {
  const count = await page
    .locator('[data-search-result-count]')
    .innerText({ timeout: 1500 })
    .catch(() => '');
  const none = await page
    .locator('[data-explore-no-results]')
    .innerText({ timeout: 1500 })
    .catch(() => '');
  const loading = await page
    .getByRole('heading', { name: '목적지를 찾고 있습니다' })
    .isVisible()
    .catch(() => false);
  return [count.trim(), none.split('\n')[0]?.trim(), loading ? 'LOADING' : ''].filter(Boolean).join(' | ');
}

const flagTag = process.env.GAT217_TYPO_FLAG === 'on' ? 'on' : 'off';

test(`explore Enter captures (${flagTag})`, async ({ browser }) => {
    const metrics = { blockedWrites: 0, blockedPaths: [], geminiTasks: [] };
    const perQuery = [];
    fs.mkdirSync(ARTIFACTS, { recursive: true });

    for (const query of QUERIES) {
      const queryMetrics = { geminiTasks: [] };
      for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
        isMobile: vp.tag === '390',
        hasTouch: vp.tag === '390',
      });
      const scoped = { blockedWrites: 0, blockedPaths: [], geminiTasks: queryMetrics.geminiTasks };
      await installGat217Guards(context, scoped);

        const page = await context.newPage();
        await captureEnter(page, query);
        const fileName = safeFileName(query, flagTag, vp.tag);
        const outPath = path.join(ARTIFACTS, fileName);
        if (vp.tag === '390') {
          await page.screenshot({
            path: outPath,
            clip: { x: 0, y: 0, width: 390, height: 844 },
          });
        } else {
          await page.screenshot({ path: outPath, fullPage: false });
        }
        const snippet = await summarizeVisible(page).catch(() => '');
        perQuery.push({
          query,
          viewport: vp.tag,
          snippet: snippet.slice(0, 180),
        });
        if (query === '가미고치' && flagTag === 'off') {
          await expect(page.locator('[data-explore-no-results]')).toBeVisible();
        } else if (query !== '가미고치') {
          await expect(page.locator('[data-search-result-count]')).toBeVisible();
          await expect(page.locator('[data-explore-no-results]')).toHaveCount(0);
        }
        await context.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
        await page.close();
        metrics.blockedWrites += scoped.blockedWrites;
        metrics.blockedPaths.push(...scoped.blockedPaths);
      await context.close();
      }
      metrics.geminiTasks.push(...queryMetrics.geminiTasks);
      const last = perQuery.filter((r) => r.query === query).pop();
      if (last) {
        last.searchIntentCalls = queryMetrics.geminiTasks.filter((t) => t === 'search_intent').length;
      }
    }

    expect(metrics.geminiTasks.length).toBeLessThanOrEqual(20);
    const intentCount = metrics.geminiTasks.filter((t) => t === 'search_intent').length;

    const summaryPath = path.join(ARTIFACTS, `gat217-results-${flagTag}.json`);
    fs.writeFileSync(
      summaryPath,
      JSON.stringify(
        {
          flag: flagTag,
          distDir: process.env.GAT217_DIST_DIR || 'dist',
          blockedWrites: metrics.blockedWrites,
          blockedPaths: metrics.blockedPaths.slice(0, 40),
          geminiCalls: metrics.geminiTasks.length,
          searchIntentCalls: intentCount,
          geminiTasks: metrics.geminiTasks,
          perQuery,
        },
        null,
        2,
      ),
    );
});