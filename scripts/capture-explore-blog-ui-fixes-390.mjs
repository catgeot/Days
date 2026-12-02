/**
 * 390×844 DPR2 captures — blog not-found title · explore 다대포 search card.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const OUT = '/opt/cursor/artifacts';
const WIDTH = 390;
const HEIGHT = 844;
const PREVIEW_ORIGIN = 'https://127.0.0.1:4173';

async function screenshotExplore(page, fileName, label) {
  await page.goto(`${PREVIEW_ORIGIN}/explore?lang=ko`, { waitUntil: 'domcontentloaded' });
  const search = page.getByRole('textbox', { name: /예: 속초|e\.g\. Sokcho/i }).first();
  await search.waitFor({ state: 'visible', timeout: 60_000 });
  await search.fill('다대포');
  await search.press('Enter');
  await page.waitForTimeout(5000);
  const title = await page.evaluate(() => document.title);
  await writeFile(join(OUT, `${fileName}-title.txt`), `${label}\n${title}\n`, 'utf8');
  await page.screenshot({
    path: join(OUT, `${fileName}.png`),
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  });
}

async function screenshotBlogNotFound(page, fileName) {
  await page.goto(`${PREVIEW_ORIGIN}/blog/e/not-a-real-slug-qa?lang=ko`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForTimeout(2000);
  const title = await page.evaluate(() => document.title);
  await writeFile(join(OUT, `${fileName}-title.txt`), title, 'utf8');
  await page.screenshot({
    path: join(OUT, `${fileName}.png`),
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  try {
    await screenshotBlogNotFound(page, 'blog-editorial-not-found-390');
    await screenshotExplore(page, 'explore-dadaepo-after-390', 'after');
  } finally {
    await browser.close();
  }
  console.log('saved captures under', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});