/**
 * Patrol 2026-12-10 — Seoul festival grid blank slots (mocked data, local preview).
 *
 * PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/patrol-blank-slots-2026-12-10.spec.js --project=chromium
 */
import { test, expect } from './fixtures.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const KOREA_HUB_PATH = '/korea/?area=1&region=1&time=fullPeriod&city=all';

function isLocalPreviewBase(baseURL) {
  try {
    const host = new URL(String(baseURL || '').trim()).hostname;
    return host === '127.0.0.1' || host === 'localhost';
  } catch {
    return false;
  }
}

/** Default hub time tab is rolling 30 days — keep mocks inside that window. */
function rollingFestivalYmdWindow() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  const end = new Date(start);
  end.setDate(end.getDate() + 20);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  return { eventStartDate: ymd(start), eventEndDate: ymd(end) };
}

function withFestivalDates(item) {
  return { ...item, ...rollingFestivalYmdWindow() };
}

const SEOUL_MOCK_BASE_ITEMS = [
  {
    contentId: '990001',
    title: 'E2E 서울 포스터 없음',
    addr1: '서울특별시 중구',
  },
  {
    contentId: '990002',
    title: 'E2E 서울 정상 카드',
    addr1: '서울특별시 종로구',
    firstimage: '/e2e/seoul-thumb-ok.png',
  },
  {
    contentId: '990003',
    title: 'E2E 서울 캐시 치수만',
    addr1: '서울특별시 용산구',
    firstimage: '/e2e/seoul-thumb-stall.png',
  },
  {
    contentId: '990004',
    title: 'E2E 서울 두번째 열',
    addr1: '서울특별시 마포구',
    firstimage: '/e2e/seoul-thumb-2.png',
  },
].map(withFestivalDates);

function buildSeoulScrollBottomMock() {
  const items = [...SEOUL_MOCK_BASE_ITEMS];
  for (let flatIndex = items.length; flatIndex < 24; flatIndex += 1) {
    const n = flatIndex + 1;
    const id = String(990000 + n);
    items.push(
      withFestivalDates({
        contentId: id,
        title: `E2E 서울 스크롤 카드 ${n}`,
        addr1: '서울특별시 강남구',
        firstimage: n % 2 === 0 ? '/e2e/seoul-thumb-ok.png' : '/e2e/seoul-thumb-2.png',
      }),
    );
  }
  items[20] = withFestivalDates({
    ...items[20],
    contentId: '990021',
    title: 'E2E 한강페스티벌 stall',
    firstimage: '/e2e/seoul-thumb-stall.png',
  });
  items[23] = withFestivalDates({
    ...items[23],
    contentId: '990024',
    title: 'E2E 2026 과학영재교육 페스티벌 stall',
    firstimage: '/e2e/seoul-thumb-stall.png',
  });
  return { ok: true, items };
}

const SEOUL_MOCK = { ok: true, items: SEOUL_MOCK_BASE_ITEMS };

async function installSeoulFestivalMocks(page, { scrollBottom = false } = {}) {
  const payload = scrollBottom ? buildSeoulScrollBottomMock() : SEOUL_MOCK;
  await page.addInitScript(() => {
    sessionStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    localStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    try {
      sessionStorage.setItem('gateo:festival-hub-list-view:v1', 'grid');
    } catch {
      /* */
    }
  });

  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    let action = '';
    try {
      action = String(route.request().postDataJSON()?.action || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(payload),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });

  await page.route('**/e2e/seoul-thumb-ok.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/e2e/seoul-thumb-2.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/e2e/seoul-thumb-stall.png', async (route) => {
    await new Promise((r) => {
      setTimeout(r, 60_000);
    });
    await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
  });
}

async function installSeoulHangForeverMocks(page) {
  const payload = buildSeoulScrollBottomMock();
  payload.items[22] = withFestivalDates({
    ...payload.items[22],
    contentId: '990023',
    title: 'E2E 서울 hang-forever 포스터',
    firstimage: '/e2e/seoul-thumb-hang-forever.png',
  });
  await page.addInitScript(() => {
    sessionStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    localStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    try {
      sessionStorage.setItem('gateo:festival-hub-list-view:v1', 'grid');
    } catch {
      /* */
    }
  });
  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    let action = '';
    try {
      action = String(route.request().postDataJSON()?.action || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(payload),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });
  await page.route('**/e2e/seoul-thumb-ok.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/e2e/seoul-thumb-2.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/e2e/seoul-thumb-hang-forever.png', () => {});
}

async function assertKoreaOnScreenCardsMeetTarget(page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-festival-list-scroll]');
    const grid = document.querySelector('[data-festival-grid]');
    if (!root || !grid) return false;
    const rootRect = root.getBoundingClientRect();
    const cards = [...grid.querySelectorAll('[data-festival-grid-card]')];
    const visible = cards.filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    if (!visible.length) return false;
    return visible.every((card) => {
      const title = card.querySelector('p');
      if (!title || !String(title.textContent || '').trim()) return false;
      const photo = card.querySelector('[data-festival-photo]');
      const decoded =
        photo?.getAttribute('data-festival-photo-loaded') === 'true' &&
        photo.naturalWidth > 0;
      const fallback = card.querySelector('[data-festival-grid-thumb-fallback]');
      const noImage = !photo;
      return decoded || (noImage && Boolean(fallback)) || Boolean(fallback);
    });
  }, null, { timeout: 3_000 });
}

async function scrollFestivalListToBottom(page) {
  const scroller = page.locator('[data-festival-list-scroll]');
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(150);
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
}

async function assertFestivalListNoBlankCards(page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-festival-list-scroll]');
    const grid = document.querySelector('[data-festival-grid]');
    if (!root || !grid) return false;
    const rootRect = root.getBoundingClientRect();
    const cards = [...grid.querySelectorAll('[data-festival-grid-card]')];
    const visible = cards.filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    if (!visible.length) return false;
    return visible.every((card) => {
      const title = card.querySelector('p');
      if (!title || !String(title.textContent || '').trim()) return false;
      const photo = card.querySelector('[data-festival-photo]');
      const decoded =
        photo?.getAttribute('data-festival-photo-loaded') === 'true' &&
        photo.naturalWidth > 0;
      const fallback = card.querySelector('[data-festival-grid-thumb-fallback]');
      const pending = card.querySelector('[data-festival-photo-pending]');
      if (pending) return false;
      return decoded || Boolean(fallback);
    });
  }, null, { timeout: 2_000 });
}

test.describe('patrol blank slots 2026-12-10 — seoul festival grid', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(({ baseURL }) => {
    test.skip(
      !isLocalPreviewBase(baseURL),
      'Requires vite preview on 127.0.0.1',
    );
  });

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`korea 서울 mock — missing image still shows fallback + title @${viewport.label}`, async ({ page }) => {
      await installSeoulFestivalMocks(page);
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto(KOREA_HUB_PATH);
      await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
      await expect(page.locator('[data-festival-id="990001"]')).toBeVisible({ timeout: 60_000 });
      await assertKoreaOnScreenCardsMeetTarget(page);
      const noImgCard = page.locator('[data-festival-id="990001"]');
      await expect(noImgCard.locator('[data-festival-grid-thumb-fallback]')).toBeVisible();
      await expect(noImgCard.getByText('E2E 서울 포스터 없음')).toBeVisible();
    });
  }

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`korea 서울 mock — bottom scroll +6s no blank cards @${viewport.label}`, async ({ page }) => {
      await installSeoulFestivalMocks(page, { scrollBottom: true });
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto(KOREA_HUB_PATH);
      await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
      await scrollFestivalListToBottom(page);
      await page.waitForTimeout(6_000);
      await assertFestivalListNoBlankCards(page);
    });

    test(`korea 서울 mock — hang-forever thumb mount deadline @${viewport.label}`, async ({ page }) => {
      test.setTimeout(90_000);
      await installSeoulHangForeverMocks(page);
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto(KOREA_HUB_PATH);
      await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
      await scrollFestivalListToBottom(page);
      await page.waitForTimeout(6_000);
      await assertFestivalListNoBlankCards(page);
    });
  }
});