/**
 * GAT-325 menu style — watch card yield, overlap guard, r5 captures.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures.js';
import { OWNER_ID, seedAuthSession, installLogbookReportRoutes } from './fixtures/logbook-owner-edit-mocks.js';

const ARTIFACT_DIR = '/opt/cursor/artifacts/menu-style-r5';
const ARTIFACT_MENU_DEFAULT = '/opt/cursor/artifacts/menu-default-open';
const POINTER_LEAVE_CLOSE_MS = 400;
const POINTER_LEAVE_SETTLE_MS = POINTER_LEAVE_CLOSE_MS + 250;

async function waitGlobe(page) {
  await expect(page.locator('.mapboxgl-canvas, canvas').first()).toBeVisible({ timeout: 120_000 });
}

function shortcutColumn(page) {
  const width = page.viewportSize()?.width ?? 390;
  const testId = width <= 600 ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function gotoHome(page, lang = 'ko', { loggedIn = false } = {}) {
  if (loggedIn) {
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
  }
  const qs = lang === 'en' ? '/?lang=en' : '/';
  await page.goto(qs, { waitUntil: 'domcontentloaded' });
  await waitGlobe(page);
  await expect(page.getByTestId('home-watch-card')).toBeVisible({ timeout: 60_000 });
}

async function expandSitemapMenu(page) {
  const column = shortcutColumn(page);
  const expand = column.getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
  await expect(expand).toBeVisible({ timeout: 60_000 });
  await expand.click();
  await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  return column;
}

async function collapseSitemapMenu(page) {
  const column = shortcutColumn(page);
  await column.getByTestId('home-sitemap-menu').getByRole('button', {
    name: /바로가기 메뉴 접기|Collapse quick links/i,
  }).click();
  await expect(column.getByTestId('home-sitemap-menu')).toHaveCount(0);
}

function isDesktopChromiumPointerProject(testInfo) {
  const name = testInfo.project.name;
  return name.includes('chromium-gat325-1280') || name.includes('chromium-gat325-1440');
}

async function mouseClickTestId(page, column, testId) {
  const target = column.getByTestId(testId);
  await expect(target).toBeVisible({ timeout: 15_000 });
  const box = await target.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function moveMouseOutsideMenu(page) {
  const menu = page.locator('[data-testid="home-sitemap-menu"]:visible').first();
  const box = await menu.boundingBox();
  expect(box).toBeTruthy();
  const viewport = page.viewportSize() ?? { width: 1280, height: 800 };
  const x = Math.floor(Math.min(box.x + box.width + 64, viewport.width - 8));
  const y = Math.floor(Math.min(box.y + box.height / 2, viewport.height - 8));
  await page.mouse.move(x, y);
}

async function moveMouseIntoMenu(page, column) {
  const menu = column.getByTestId('home-sitemap-menu');
  const box = await menu.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.move(
    Math.floor(box.x + box.width / 2),
    Math.floor(box.y + 16),
  );
}

function rectsOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function menuPanelMetrics(page) {
  return page.evaluate(() => {
    const menu = document.querySelector('[data-testid="home-sitemap-menu"]');
    const r = menu?.getBoundingClientRect();
    if (!r) return null;
    return {
      width: Math.round(r.width * 10) / 10,
      bottom: Math.round(r.bottom * 10) / 10,
    };
  });
}

async function menuFooterClearance(page) {
  return page.evaluate(() => {
    const menu = document.querySelector('[data-testid="home-sitemap-menu"]');
    const menuBottom = menu?.getBoundingClientRect().bottom ?? 0;
    let aboutTop = null;
    for (const el of document.querySelectorAll('[data-testid="home-about-row"]')) {
      const r = el.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) {
        aboutTop = aboutTop === null ? r.top : Math.min(aboutTop, r.top);
      }
    }
    return {
      menuBottom: Math.round(menuBottom * 10) / 10,
      aboutTop: aboutTop === null ? null : Math.round(aboutTop * 10) / 10,
    };
  });
}

async function clipViewport(page, fileName) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const { width = 390, height = 844 } = page.viewportSize() ?? {};
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, fileName),
    clip: { x: 0, y: 0, width, height },
  });
}

function viewportTag(page) {
  const w = page.viewportSize()?.width ?? 390;
  return w <= 365 ? '360' : '390';
}

function localeTag(page) {
  return page.url().includes('lang=en') ? 'en' : 'ko';
}

test.describe('GAT-325 — 지금 볼 거리 띠 yield', () => {
  test('메뉴 열림 시 카드 띠 숨김, 닫으면 복귀', async ({ page }) => {
    await gotoHome(page);
    const column = await expandSitemapMenu(page);
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);
    await expect(page.locator('[data-testid="home-social-entry-link"]:visible')).toHaveCount(0);

    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);

    await collapseSitemapMenu(page);
    await expect(page.getByTestId('home-watch-card')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="home-social-entry-link"]:visible')).toBeVisible();
  });

  test('×로 닫은 띠는 메뉴 닫아도 다시 나타나지 않음', async ({ page }) => {
    await gotoHome(page);
    await page.getByTestId('home-watch-dismiss').click();
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);

    await expandSitemapMenu(page);
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);
    await collapseSitemapMenu(page);
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);
  });

  test('펼친 메뉴와 카드 띠 DOM 겹침 없음(띠는 숨김)', async ({ page }) => {
    await gotoHome(page);
    const column = await expandSitemapMenu(page);
    await column.getByTestId('home-sitemap-group-toggle-my').click();
    await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();
    const overlap = await page.evaluate(() => {
      const menu = document.querySelector('[data-testid="home-sitemap-menu"]');
      const card = document.querySelector('[data-testid="home-watch-card"]');
      if (!menu || !card) return { menuBottom: 0, cardVisible: false, overlaps: false };
      const a = menu.getBoundingClientRect();
      const b = card.getBoundingClientRect();
      const overlaps = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return { menuBottom: b.bottom, cardVisible: true, overlaps };
    });
    expect(overlap.cardVisible).toBe(false);
    expect(overlap.overlaps).toBe(false);
  });
});

test.describe('GAT-325 — PC 마우스 그룹 전환 후 메뉴 유지', () => {
  test('축제 펼침 → 내 정보 머리글 클릭 후 포인터 이탈해도 메뉴·패널 유지', async ({ page }, testInfo) => {
    test.skip(!isDesktopChromiumPointerProject(testInfo), '1280·1440 Chromium desktop only');
    await gotoHome(page);
    const column = await expandSitemapMenu(page);
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();

    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-my');
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toHaveCount(0);
    await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();

    await page.waitForTimeout(POINTER_LEAVE_SETTLE_MS);
    await expect(column.getByTestId('home-sitemap-menu')).toBeVisible();
    await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();

    const signIn = column.getByRole('link', { name: /^로그인$/ });
    await expect(signIn).toBeVisible();
    const signInBox = await signIn.boundingBox();
    expect(signInBox).toBeTruthy();
    await page.mouse.move(signInBox.x + signInBox.width / 2, signInBox.y + signInBox.height / 2);
    await page.mouse.click(signInBox.x + signInBox.width / 2, signInBox.y + signInBox.height / 2);
    await expect(page).toHaveURL(/\/auth\/login/, { timeout: 30_000 });
  });

  test('탐색 → 릴스·SNS 그룹 전환 후에도 메뉴 유지', async ({ page }, testInfo) => {
    test.skip(!isDesktopChromiumPointerProject(testInfo), '1280·1440 Chromium desktop only');
    await gotoHome(page);
    const column = await expandSitemapMenu(page);
    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-find');
    await expect(column.getByTestId('home-sitemap-group-panel-find')).toBeVisible();
    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-reels');
    await expect(column.getByTestId('home-sitemap-group-panel-reels')).toBeVisible();
    await page.waitForTimeout(POINTER_LEAVE_SETTLE_MS);
    await expect(column.getByTestId('home-sitemap-menu')).toBeVisible();
    await expect(column.getByTestId('home-sitemap-group-panel-reels')).toBeVisible();
  });

  test('로그북·리뷰 → 내 정보 그룹 전환 후에도 메뉴 유지', async ({ page }, testInfo) => {
    test.skip(!isDesktopChromiumPointerProject(testInfo), '1280·1440 Chromium desktop only');
    await gotoHome(page, 'ko', { loggedIn: true });
    const column = await expandSitemapMenu(page);
    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-record');
    await expect(column.getByTestId('home-sitemap-group-panel-record')).toBeVisible();
    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-my');
    await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();
    await page.waitForTimeout(POINTER_LEAVE_SETTLE_MS);
    await expect(column.getByTestId('home-sitemap-menu')).toBeVisible();
    await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();
  });

  test('메뉴 재진입 후 포인터 이탈 시 접힘', async ({ page }, testInfo) => {
    test.skip(!isDesktopChromiumPointerProject(testInfo), '1280·1440 Chromium desktop only');
    await gotoHome(page);
    const column = await expandSitemapMenu(page);
    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-my');
    await expect(column.getByTestId('home-sitemap-group-panel-my')).toBeVisible();

    await moveMouseOutsideMenu(page);
    await expect(column.getByTestId('home-sitemap-menu')).toBeVisible();
    await moveMouseIntoMenu(page, column);
    await moveMouseOutsideMenu(page);
    await page.waitForTimeout(POINTER_LEAVE_SETTLE_MS);
    await expect(column.getByTestId('home-sitemap-menu')).toHaveCount(0);
  });

  test('메뉴가 길어진 뒤 메뉴 안에서 움직이고 밖으로 나가면 접힘', async ({ page }, testInfo) => {
    test.skip(!isDesktopChromiumPointerProject(testInfo), '1280·1440 Chromium desktop only');
    await gotoHome(page);
    const column = await expandSitemapMenu(page);
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();

    await mouseClickTestId(page, column, 'home-sitemap-group-toggle-find');
    await expect(column.getByTestId('home-sitemap-group-panel-find')).toBeVisible();

    const menu = column.getByTestId('home-sitemap-menu');
    const box = await menu.boundingBox();
    expect(box).toBeTruthy();
    const centerX = Math.floor(box.x + box.width / 2);
    await page.mouse.move(centerX, Math.floor(box.y + 36));
    await page.mouse.move(centerX, Math.floor(box.y + 40));

    await moveMouseOutsideMenu(page);
    await page.waitForTimeout(POINTER_LEAVE_SETTLE_MS);
    await expect(column.getByTestId('home-sitemap-menu')).toHaveCount(0);
  });
});

test.describe('GAT-325 — 기본 축제 그룹 펼침', () => {
  test('열 때 축제, 탐색 누르면 축제 접힘, 닫았다 다시 열면 축제', async ({ page }) => {
    await gotoHome(page);
    let column = await expandSitemapMenu(page);
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
    await expect(column.getByTestId('home-sitemap-group-panel-find')).toHaveCount(0);

    await column.getByTestId('home-sitemap-group-toggle-find').click();
    await expect(column.getByTestId('home-sitemap-group-panel-find')).toBeVisible();
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toHaveCount(0);

    await collapseSitemapMenu(page);
    column = await expandSitemapMenu(page);
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
  });

  test('360 — 패널 하단이 About 줄 위', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('360'), '360 viewport only');
    await gotoHome(page);
    await expandSitemapMenu(page);
    const clearance = await menuFooterClearance(page);
    expect(clearance.aboutTop).not.toBeNull();
    expect(clearance.menuBottom).toBeLessThanOrEqual(clearance.aboutTop);
    fs.mkdirSync(ARTIFACT_MENU_DEFAULT, { recursive: true });
    fs.writeFileSync(
      path.join(ARTIFACT_MENU_DEFAULT, 'panel-clearance-360-ko.json'),
      JSON.stringify(clearance, null, 2),
    );
  });
});

test.describe('GAT-325 — menu-default-open 캡처', () => {
  test('390·360 WebKit ko·en + 1280 Chromium', async ({ page }, testInfo) => {
    const project = testInfo.project.name;
    const is1280 = project.includes('1280');
    if (is1280) {
      test.skip(!project.includes('chromium'), '1280 capture is Chromium');
      await gotoHome(page, 'ko');
      const column = await expandSitemapMenu(page);
      await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
      fs.mkdirSync(ARTIFACT_MENU_DEFAULT, { recursive: true });
      await clipViewportTo(ARTIFACT_MENU_DEFAULT, page, '1280-ko-01-festival-expanded.png');
      return;
    }

    test.skip(!project.includes('webkit'), 'WebKit captures only');
    const tag = viewportTag(page);
    for (const lang of ['ko', 'en']) {
      await gotoHome(page, lang);
      const lt = localeTag(page);
      const column = await expandSitemapMenu(page);
      await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
      fs.mkdirSync(ARTIFACT_MENU_DEFAULT, { recursive: true });
      await clipViewportTo(
        ARTIFACT_MENU_DEFAULT,
        page,
        `${tag}-${lt}-01-festival-expanded.png`,
      );
      await column.getByTestId('home-sitemap-group-toggle-find').click();
      await expect(column.getByTestId('home-sitemap-group-panel-find')).toBeVisible();
      await clipViewportTo(
        ARTIFACT_MENU_DEFAULT,
        page,
        `${tag}-${lt}-02-find-expanded.png`,
      );
      await collapseSitemapMenu(page);
    }
  });
});

async function clipViewportTo(dir, page, fileName) {
  fs.mkdirSync(dir, { recursive: true });
  const { width = 390, height = 844 } = page.viewportSize() ?? {};
  await page.screenshot({
    path: path.join(dir, fileName),
    clip: { x: 0, y: 0, width, height },
  });
}

test.describe('GAT-325 — r5 WebKit 캡처', () => {
  test('릴스 그룹·로그인 record·띠 복귀 12장', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('webkit'), 'WebKit captures only');

    for (const lang of ['ko', 'en']) {
      await gotoHome(page, lang, { loggedIn: true });
      const tag = viewportTag(page);
      const lt = localeTag(page);
      const column = await expandSitemapMenu(page);

      await expect(column.getByTestId('home-sitemap-group-toggle-reels')).toBeVisible();
      await expect(page.getByTestId('home-watch-card')).toHaveCount(0);

      await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
      if (tag === '360') {
        const metrics = await menuPanelMetrics(page);
        fs.writeFileSync(
          path.join(ARTIFACT_DIR, `panel-metrics-360-${lt}.json`),
          JSON.stringify(metrics, null, 2),
        );
      }
      await clipViewport(page, `${tag}-${lt}-01-festival-expanded.png`);

      await column.getByTestId('home-sitemap-group-toggle-festival').click();
      await column.getByTestId('home-sitemap-group-toggle-record').click();
      await expect(column.getByTestId('home-sitemap-group-panel-record')).toBeVisible();
      await clipViewport(page, `${tag}-${lt}-02-record-expanded-logged-in.png`);

      await collapseSitemapMenu(page);
      await expect(page.getByTestId('home-watch-card')).toBeVisible({ timeout: 30_000 });
      await clipViewport(page, `${tag}-${lt}-03-watch-card-restored.png`);

    }
  });
});