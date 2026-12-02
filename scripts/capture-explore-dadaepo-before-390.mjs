import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const OUT = '/opt/cursor/artifacts';
const WIDTH = 390;
const HEIGHT = 844;

const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=390,initial-scale=1"/>
<style>
body{margin:0;width:390px;height:844px;background:#0b0f14;color:#fff;font-family:system-ui,sans-serif;padding:12px}
.tag{font-size:11px;color:#fca5a5}.row{display:flex;gap:12px;align-items:center;margin-top:20px;padding:12px;border-radius:16px;background:rgba(255,255,255,.06)}
.icon{width:64px;height:64px;border-radius:12px;background:linear-gradient(135deg,rgba(255,255,255,.15),transparent);display:flex;align-items:center;justify-content:center;color:#fbbf24;font-size:22px}
.name{font-size:15px;font-weight:600}.meta{font-size:12px;color:#9ca3af;margin-top:4px}
</style></head><body>
<div class="tag">수정 전(동일 #998, 썸네일 SSOT 없음)</div>
<div class="row">
  <div class="icon">🏛</div>
  <div><div class="name">사하 다대포해수욕장</div><div class="meta">아이콘만 · 사진 URL 없음</div></div>
</div>
</body></html>`;

async function main() {
  await mkdir(OUT, { recursive: true });
  const htmlPath = join(OUT, 'explore-dadaepo-before-390.html');
  await writeFile(htmlPath, html, 'utf8');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
  });
  await page.goto(`file://${htmlPath}`);
  await page.screenshot({ path: join(OUT, 'explore-dadaepo-before-390.png'), clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
  await browser.close();
}

main();