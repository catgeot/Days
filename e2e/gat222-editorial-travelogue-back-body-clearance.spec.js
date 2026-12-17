/**
 * GAT-222 — editorial travelogue (/blog/e/*): fixed back must not overlap body line boxes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const SLUG = 'e2e-new-york-travelogue';
const ARTIFACTS = '/opt/cursor/artifacts/gat222-editorial-travelogue-back';

const LINE_A =
  '전시관 안에 불 켜진 가문비가 서 있고, 창밖으로는 센트럴 파크 쪽 하늘이 금빛으로 물들어 있었어요.';
const LINE_B = '메트로폴리탄 미술관(The Met Fifth Avenue)은 메인 계단 위에서부터 이미 이야기를 시작해요.';

const MOCK_REPORT = {
  id: 'e2e-gat222-editorial-ny',
  title: 'E2E 뉴욕 에디토리얼 기행문',
  dek: '뒤로 버튼과 본문 줄 겹침 회귀',
  content: [
    '뉴욕으로 향하는 비행기가 강을 따라 내려앉을 때, 첫 스카이라인은 종이접기처럼 겹겹이 펼쳐져요.',
    '',
    LINE_A,
    '',
    ...Array.from({ length: 18 }, (_, i) =>
      `도시의 리듬은 생각보다 빠르게 다가와요. ${i + 1}번째 거리에서 나는 뉴욕이 어떤 도시인지 조금씩 알게 돼요. 카페, 계단, 지하철 표지판이 하루를 채워요.`,
    ),
    '',
    `## 메트로폴리탄 미술관`,
    '',
    LINE_B,
    '',
    '로비를 지나 회화관으로 들어가면, 안내판마다 전시실 번호가 이어져요.',
    '',
    ...Array.from({ length: 12 }, (_, i) =>
      `관람객의 발걸음 소리가 대리석 바닥을 따라 번져요. ${i + 1}층 복도 끝에서 바라본 뉴욕은 또 다른 얼굴이에요.`,
    ),
  ].join('\n'),
  date: '2026-12-01',
  location: '뉴욕',
  images: [],
  is_public: true,
  is_deleted: false,
  is_editorial: true,
  slug: SLUG,
  status: 'published',
  disclosure_badge: 'GATEO 에디터 · AI 보조 · 실제 방문기 아님',
  view_count: 1,
  like_count: 0,
  comment_count: 0,
  user_id: null,
};

const BLOCKED_WRITE_RPC = new Set([
  'increment_place_stats',
  'record_place_visit',
  'increment_report_view',
  'upsert_search_dictionary',
  'bump_search_dictionary_served',
]);

function boxesIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function backFab(backBox) {
  expect(backBox).toBeTruthy();
  const fab = { x: backBox.x, y: backBox.y, w: backBox.width, h: backBox.height };
  expect(fab.w).toBeGreaterThanOrEqual(44);
  expect(fab.h).toBeGreaterThanOrEqual(44);
  return fab;
}

async function installRoutes(page, blockedPosts) {
  await page.route('**/auth/v1/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ user: null }),
    }),
  );

  await page.route(/\.supabase\.co\//i, async (route) => {
    const req = route.request();
    const method = (req.method() || 'GET').toUpperCase();
    const url = req.url();

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return;
    }

    if (/\/functions\/v1\/gemini-proxy/i.test(url)) {
      blockedPosts.push(`BLOCKED ${method} gemini-proxy`);
      await route.fulfill({ status: 403, contentType: 'application/json', body: '{}' });
      return;
    }

    if (method === 'GET' || method === 'HEAD') {
      if (url.includes('/rest/v1/reports')) {
        const parsed = new URL(url);
        if (parsed.searchParams.get('slug') === `eq.${SLUG}`) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(MOCK_REPORT),
          });
          return;
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }

    if (method === 'POST') {
      let rpc = '';
      try {
        const parsed = new URL(url);
        const m = parsed.pathname.match(/\/rpc\/([^/]+)/);
        rpc = m ? m[1] : parsed.pathname;
      } catch {
        rpc = url;
      }
      blockedPosts.push(`BLOCKED POST ${rpc}`);
      if (BLOCKED_WRITE_RPC.has(rpc)) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '1' });
        return;
      }
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'blocked (gat222)' }),
      });
      return;
    }

    await route.fulfill({ status: 405, body: '{}' });
  });
}

async function bodyLineBoxes(page) {
  return page.evaluate(() => {
    const root = document.querySelector('.logbook-body');
    if (!root) return [];
    const boxes = [];
    const nodes = root.querySelectorAll('p, li, h2, h3, blockquote');
    for (const el of nodes) {
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const rect of range.getClientRects()) {
        if (rect.width < 6 || rect.height < 3) continue;
        boxes.push({ x: rect.x, y: rect.y, w: rect.width, h: rect.height });
      }
    }
    return boxes;
  });
}

async function expectBodyClearOfBack(page) {
  const backEl = page.locator('[data-logbook-detail-back]');
  await expect(backEl).toBeVisible();
  const backBox = await backEl.boundingBox();
  const fab = backFab(backBox);
  const lines = await bodyLineBoxes(page);
  expect(lines.length, 'expected body line fragments').toBeGreaterThan(0);
  const hits = lines.filter((line) => boxesIntersect(line, fab));
  expect(hits, `back intersects ${hits.length} line fragment(s)`).toEqual([]);
}

async function openArticle(page) {
  await page.goto(`/blog/e/${SLUG}?lang=ko`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: MOCK_REPORT.title })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.logbook-body')).toBeVisible();
}

function scrollPositions(page) {
  return page.evaluate(() => {
    const max = Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight);
    return [0, 300, 450, max];
  });
}

async function shot(page, fileName, viewportWidth) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({
    path: path.join(ARTIFACTS, fileName),
    clip: { x: 0, y: 0, width: viewportWidth, height: Math.min(844, 720) },
  });
}

for (const viewport of [
  { tag: '390', width: 390, height: 844 },
  { tag: '360', width: 360, height: 740 },
  { tag: '1280', width: 1280, height: 720 },
]) {
  test.describe(`GAT-222 editorial back vs body @${viewport.tag}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      locale: 'ko-KR',
    });

    let blockedPosts = [];

    test.beforeEach(async ({ page }) => {
      blockedPosts = [];
      await installRoutes(page, blockedPosts);
    });

    test(`scroll sweeps — no bbox overlap (${viewport.tag})`, async ({ page }, testInfo) => {
      await openArticle(page);
      const positions = await scrollPositions(page);

      for (const y of positions) {
        await page.evaluate((top) => {
          window.scrollTo(0, top);
        }, y);
        await expectBodyClearOfBack(page);
      }

      for (const y of [300, 450]) {
        await page.evaluate((top) => {
          window.scrollTo(0, top);
        }, y);
        const tag = `${viewport.tag}-scroll-${y}`;
        await shot(page, `${tag}.png`, viewport.width);
      }

      testInfo.annotations.push({
        type: 'gat222-blocked-posts',
        description: JSON.stringify({ viewport: viewport.tag, count: blockedPosts.length, lines: blockedPosts }),
      });
      expect(
        blockedPosts.some((line) => /increment_report_view/.test(line)),
        'increment_report_view should have been blocked',
      ).toBe(true);
    });
  });
}