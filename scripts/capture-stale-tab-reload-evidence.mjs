#!/usr/bin/env node
/**
 * Old document, then a new build. WebKit and Chromium at 390×844.
 *   node scripts/capture-stale-tab-reload-evidence.mjs --mode before
 *   node scripts/capture-stale-tab-reload-evidence.mjs --mode after
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts/stale-tab-reload';
const mode = process.argv.includes('--mode')
  ? process.argv[process.argv.indexOf('--mode') + 1]
  : 'before';
if (mode !== 'before' && mode !== 'after') {
  console.error('mode must be before or after');
  process.exit(1);
}

const PHRASE = '"/" 주소에 존재하는 파일이 없습니다';
const PORT = mode === 'before' ? 4181 : 4182;
const BASE = `http://127.0.0.1:${PORT}`;

const state = { generation: 'old' };

function inlineTag(bootstrap) {
  if (mode !== 'after') return '';
  return `<script data-gateo-stale-tab-reload="">${bootstrap}</script>`;
}

function oldHtml(bootstrap) {
  const moduleTag = mode === 'after'
    ? `<script type="module">
      import { installStaleBundleRecovery } from '/modules/staleBundleRecovery.js';
      installStaleBundleRecovery();
    </script>`
    : '<script type="module" src="/assets/old-app.js"></script>';
  return `<!doctype html>
<html lang="ko">
<head>
<meta name="gateo-build-id" content="old-build" />
${inlineTag(bootstrap)}
<style>html,body{margin:0;background:#000;color:#fff;font-family:system-ui,sans-serif}</style>
</head>
<body>
<div id="root"><div style="position:absolute;width:1px;height:1px;overflow:hidden">seo</div></div>
${moduleTag}
</body>
</html>`;
}

function newHtml(bootstrap) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta name="gateo-build-id" content="new-build" />
${inlineTag(bootstrap)}
<style>html,body{margin:0;background:#000;color:#fff;font-family:system-ui,sans-serif}</style>
</head>
<body>
<p id="build" style="margin:32px 16px;font-size:20px;line-height:1.4">새 빌드</p>
</body>
</html>`;
}

const oldAppJs = `window.__signals = [];
function note(name) {
  window.__signals.push(name);
  import('/assets/missing-chunk.js').catch(() => {});
}
window.addEventListener('pageshow', () => note('pageshow'));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') note('visibility');
});
window.addEventListener('error', (event) => {
  const src = event.target && event.target.src;
  if (src) note('error');
}, true);
`;

function send(res, status, type, body, cache) {
  const payload = Buffer.from(body);
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': payload.length,
    'Cache-Control': cache,
  });
  res.end(payload);
}

function startServer(bootstrap, recoverySource, versionSource) {
  return createServer((req, res) => {
    const url = new URL(req.url || '/', BASE);
    const path = url.pathname;
    if (path === '/version.json') {
      const buildId = state.generation === 'old' ? 'old-build' : 'new-build';
      send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ buildId }), 'no-store');
      return;
    }
    if (path === '/modules/staleTabVersionReload.js') {
      send(res, 200, 'text/javascript; charset=utf-8', versionSource, 'no-store');
      return;
    }
    if (path === '/modules/staleBundleRecovery.js') {
      send(res, 200, 'text/javascript; charset=utf-8', recoverySource, 'no-store');
      return;
    }
    if (path === '/assets/old-app.js') {
      if (state.generation === 'old') {
        send(res, 200, 'text/javascript; charset=utf-8', oldAppJs, 'no-store');
        return;
      }
      send(
        res,
        404,
        'text/plain; charset=utf-8',
        'The page could not be found\n\nNOT_FOUND\n',
        'public, max-age=31536000, immutable',
      );
      return;
    }
    if (path === '/assets/missing-chunk.js') {
      send(
        res,
        404,
        'text/plain; charset=utf-8',
        'The page could not be found\n\nNOT_FOUND\n',
        'public, max-age=31536000, immutable',
      );
      return;
    }
    if (path === '/' || path === '/index.html') {
      const html = state.generation === 'old' ? oldHtml(bootstrap) : newHtml(bootstrap);
      send(res, 200, 'text/html; charset=utf-8', html, 'no-cache, must-revalidate');
      return;
    }
    send(res, 404, 'text/plain; charset=utf-8', 'missing', 'no-store');
  });
}

async function shot(page, name) {
  await page.screenshot({
    path: join(OUT, name),
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
}

async function readPage(page) {
  return page.evaluate((phrase) => ({
    href: location.href,
    text: document.body ? document.body.innerText : '',
    hasPhrase: (document.body ? document.body.innerText : '').includes(phrase),
    rootChildren: document.getElementById('root') ? document.getElementById('root').childElementCount : -1,
    build: document.querySelector('meta[name="gateo-build-id"]')?.content || '',
  }), PHRASE);
}

async function openOld(browserType) {
  const browser = await browserType.launch();
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  let navs = 0;
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navs += 1;
  });
  state.generation = 'old';
  const versionSeen = mode === 'after'
    ? page.waitForResponse((res) => res.url().includes('/version.json'))
    : null;
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  if (versionSeen) await versionSeen;
  await page.waitForTimeout(300);
  return { browser, page, navCount: () => navs };
}

async function runBefore(browserType, label) {
  const { browser, page, navCount } = await openOld(browserType);
  const lines = [];
  lines.push(`browser=${label}`);
  lines.push(`opened=${JSON.stringify(await readPage(page))} navs=${navCount()}`);
  state.generation = 'new';
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    document.dispatchEvent(new Event('visibilitychange'));
    const script = document.createElement('script');
    script.type = 'module';
    script.src = '/assets/missing-chunk.js';
    document.body.appendChild(script);
  });
  await page.waitForTimeout(900);
  const stuck = await readPage(page);
  lines.push(`afterReturn=${JSON.stringify(stuck)} navs=${navCount()}`);
  lines.push(`reloaded=${stuck.build === 'new-build'}`);
  await shot(page, `before-${label}-390.png`);
  await page.goto(`${BASE}/assets/missing-chunk.js`, { waitUntil: 'domcontentloaded' });
  const missing = await readPage(page);
  lines.push(`missingAsset=${JSON.stringify(missing)}`);
  await shot(page, `before-${label}-missing-asset-390.png`);
  await browser.close();
  return lines;
}

async function fire(page, kind) {
  if (kind === 'pageshow') {
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    return;
  }
  if (kind === 'visibility') {
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    return;
  }
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = '/assets/missing-chunk.js';
    document.body.appendChild(script);
  });
}

async function runAfter(browserType, label) {
  const lines = [];
  lines.push(`browser=${label}`);
  for (const kind of ['pageshow', 'visibility', 'import']) {
    const { browser, page, navCount } = await openOld(browserType);
    await page.waitForTimeout(400);
    const beforeNavs = navCount();
    state.generation = 'new';
    await fire(page, kind);
    await page.waitForFunction(
      () => document.querySelector('#build')?.textContent === '새 빌드',
      null,
      { timeout: 8000 },
    ).catch(() => {});
    await page.waitForTimeout(500);
    const after = await readPage(page);
    const afterNavs = navCount();
    lines.push(
      `${kind} beforeNavs=${beforeNavs} afterNavs=${afterNavs} page=${JSON.stringify(after)}`,
    );
    if (kind === 'pageshow') {
      const settled = navCount();
      await page.evaluate(() => {
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForTimeout(700);
      lines.push(`secondSignal navs=${navCount()} settled=${settled} looped=${navCount() !== settled}`);
      await shot(page, `after-${label}-390.png`);
    }
    await browser.close();
  }
  return lines;
}

async function liveHeaders() {
  const targets = ['/', '/index.html', '/version.json', '/assets/index-does-not-exist-9f1d.js'];
  const blocks = [];
  for (const path of targets) {
    const res = await fetch(`https://www.gateo.kr${path}`, { method: 'GET' });
    const headers = ['cache-control', 'content-type', 'x-vercel-cache', 'x-vercel-error'];
    const picked = headers.map((key) => `${key}=${res.headers.get(key) || ''}`).join(' ');
    const body = (await res.text()).slice(0, 180).replace(/\s+/g, ' ');
    blocks.push(`${path} status=${res.status} ${picked} body=${body}`);
  }
  return blocks;
}

const bootstrap = mode === 'after'
  ? (await import('../src/shared/lib/staleTabVersionReload.js')).staleTabVersionReloadBootstrapSource()
  : '';
const versionSource = mode === 'after'
  ? readFileSync(join(root, 'src/shared/lib/staleTabVersionReload.js'), 'utf8')
  : '';
const recoverySource = mode === 'after'
  ? readFileSync(join(root, 'src/shared/lib/staleBundleRecovery.js'), 'utf8')
    .replaceAll("from './staleTabVersionReload.js'", "from '/modules/staleTabVersionReload.js'")
  : '';

await mkdir(OUT, { recursive: true });
const server = startServer(bootstrap, recoverySource, versionSource);
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

const lines = [`mode=${mode}`, `phraseInFixture=false`, `phrase=${PHRASE}`];
try {
  if (mode === 'before') {
    lines.push(...await liveHeaders());
    lines.push(...await runBefore(webkit, 'webkit'));
    lines.push(...await runBefore(chromium, 'chromium'));
  } else {
    lines.push(...await runAfter(webkit, 'webkit'));
    lines.push(...await runAfter(chromium, 'chromium'));
  }
} finally {
  server.close();
}

const logName = mode === 'before' ? 'before.log' : 'after.log';
await writeFile(join(OUT, logName), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
