// VITE_GATEO_PLACE_REVIEW_CARDS=1 — mocked place_reviews. No production writes.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures.js';

const assets = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures/place-review-cards.json'), 'utf8'),
);

const PRAGUE = [
  review('prg-1', 'prague', '프라하는 카를교 인파에서 한 걸음만 비켜서도 공기가 달라져요', {
    editorial: true,
    persona: '느린산책',
    at: '2026-11-06T00:00:00.000Z',
    photo: true,
  }),
  review('prg-2', 'prague', '프라하에 하루를 맡기면 구시가 광장보다 강이 먼저예요', {
    editorial: true,
    persona: '로컬하루',
    at: '2026-11-05T00:00:00.000Z',
    photo: true,
  }),
  review('prg-3', 'prague', '프라하의 밤 에너지는 맥주홀에서 시작해요.', {
    editorial: true,
    persona: '흥이난다',
    at: '2026-11-04T00:00:00.000Z',
    photo: true,
  }),
  review('prg-4', 'prague', '프라하의 한 끼는 체코 가정식 식당, 맥주홀, 카페예요', {
    editorial: true,
    persona: '미식갑니다',
    at: '2026-11-03T00:00:00.000Z',
    photo: true,
  }),
  review('prg-5', 'prague', '프라하는 블타바강을 사이에 두고 카를교와 성이 보여요', {
    editorial: true,
    persona: '야경렌즈',
    at: '2026-11-02T00:00:00.000Z',
    photo: true,
  }),
  review('prg-6', 'prague', '바츨라프 광장(Václavské náměstí, 광장 안내) 위쪽, 국립박물관 앞 기념비', {
    editorial: true,
    persona: '로컬하루',
    at: '2026-11-01T00:00:00.000Z',
    photo: true,
  }),
  review('prg-user', 'prague', '처음 도착했을 때 무척 인상적인 여행지였어요', {
    editorial: false,
    name: 'catgeot',
    at: '2026-03-19T00:00:00.000Z',
    photo: true,
  }),
];

const SAPPORO = [
  review('spr-1', 'sapporo', '삿포로의 맛은 국물 두 그릇으로 나누면 또렷해져요', {
    editorial: true,
    persona: '미식갑니다',
    at: '2026-10-01T00:00:00.000Z',
    photo: true,
  }),
];

const KHAO_LAK = [
  review('kl-1', 'khao-lak', '완안칸에서 시작하는 남부 태국 한 끼', {
    editorial: true,
    persona: '미식갑니다',
    at: '2026-09-02T00:00:00.000Z',
    photo: false,
  }),
  review('kl-user', 'khao-lak', '처음 도착했을 때 바다가 넓었어요', {
    editorial: false,
    name: 'catgeot',
    at: '2026-09-01T00:00:00.000Z',
    photo: 'broken',
  }),
];

const ROWS = [...PRAGUE, ...SAPPORO, ...KHAO_LAK];

function review(id, slug, content, { editorial, persona, name, at, photo }) {
  let images = [];
  if (photo === true) images = [assets.photo];
  if (photo === 'broken') images = [assets.broken];
  return {
    id,
    place_slug: slug,
    content,
    content_blocks: null,
    persona_label: editorial ? persona : null,
    is_public: true,
    is_editorial: editorial,
    created_at: at,
    images,
    user: editorial ? null : { display_name: name },
  };
}

test.use({
  ignoreHTTPSErrors: true,
  locale: 'ko-KR',
});

async function installReviewMocks(page) {
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/rest/v1/place_reviews')) {
      const slug = new URL(url).searchParams.get('place_slug')?.replace(/^eq\./, '') || '';
      const body = ROWS.filter((row) => row.place_slug === slug);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
      return;
    }
    if (url.includes('/rest/v1/reports')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
      return;
    }
    await route.continue();
  });
  await page.route('https://invalid.gateo.example/**', (route) => route.abort());
}

async function armScrollSpy(page) {
  await page.evaluate(() => {
    window.__gateoScrollSpy = [];
    const into = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoViewSpy(...args) {
      window.__gateoScrollSpy.push('scrollIntoView');
      return into.apply(this, args);
    };
    const to = window.scrollTo.bind(window);
    window.scrollTo = function scrollToSpy(...args) {
      window.__gateoScrollSpy.push('scrollTo');
      return to(...args);
    };
  });
}

async function openStories(page, slug) {
  await installReviewMocks(page);
  await page.goto(`/place/${slug}?lang=ko`);
  const section = page.locator('[data-visit-stories]').first();
  await expect(section).toBeVisible({ timeout: 60_000 });
  await expect(section).toHaveAttribute('data-visit-stories-cards', 'on');
  await armScrollSpy(page);
  const toggle = section.getByRole('button', { name: '펼치기' });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(section.locator('[data-visit-story-kind="review"]').first()).toBeVisible();
  return section;
}

async function headerChips(page) {
  return page.evaluate(() => {
    const sketch = [...document.querySelectorAll('button, a')].find((el) => (
      el.innerText.replace(/\s+/g, ' ').trim() === '여행 스케치' && el.offsetParent
    ));
    const row = sketch?.parentElement;
    if (!row) return [];
    return [...row.querySelectorAll('button, a')]
      .filter((el) => el.offsetParent)
      .map((el) => el.innerText.replace(/\s+/g, ' ').trim());
  });
}

async function assertNoIconOnlyControls(section) {
  const iconOnly = await section.locator('button, a').evaluateAll((els) => (
    els
      .filter((el) => !(el.innerText || '').replace(/\s+/g, '').trim())
      .map((el) => el.getAttribute('aria-label') || el.tagName)
  ));
  expect(iconOnly).toEqual([]);
}

async function assertNoPageScroll(page, section) {
  const scroller = section.locator('[data-visit-story-scroller]');
  if (await scroller.getAttribute('data-visit-story-scroll') === 'on') {
    const box = await scroller.boundingBox();
    if (box) {
      await page.mouse.move(box.x + 40, box.y + 40);
      await page.mouse.wheel(160, 0);
    }
    await scroller.evaluate((el) => {
      el.scrollLeft = Math.min(180, el.scrollWidth);
    });
  }
  const calls = await page.evaluate(() => window.__gateoScrollSpy || []);
  expect(calls).toEqual([]);
}

test.describe('place visit story cards', () => {
  for (const viewport of [
    { width: 390, height: 844, tag: '390' },
    { width: 1280, height: 900, tag: '1280' },
  ]) {
    test(`프라하 ${viewport.tag} — 7장, 전체 보기, 두 배지, 칩 3개`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const section = await openStories(page, 'prague');
      await expect(section.locator('[data-visit-story-kind="review"]')).toHaveCount(7);
      const viewAll = section.locator('[data-visit-stories-view-all]');
      await expect(viewAll).toHaveText('전체 보기');
      await expect(viewAll).toHaveAttribute('href', /\/place\/prague\/reviews$/);
      await expect(section.locator('[data-visit-story-badge="official"]').first()).toHaveText('GATEO 리뷰어');
      await expect(section.locator('[data-visit-story-badge="traveler"]')).toHaveCount(1);
      await expect(section.locator('[data-visit-story-badge="traveler"]')).toHaveText('여행자 후기');
      await expect(section.locator('[data-visit-story-reviewer]', { hasText: 'catgeot' })).toBeVisible();
      await expect(section.locator('[data-visit-story-cta]').first()).toHaveText('리뷰 보기');
      const lines = await section.locator('[data-visit-story-line]').allTextContents();
      expect(lines).toHaveLength(7);
      for (const line of lines) {
        expect(line.trim().startsWith('프라하')).toBe(false);
      }
      await expect(section.locator('[data-visit-story-scroller]')).toHaveAttribute('data-visit-story-scroll', 'on');
      expect(await headerChips(page)).toEqual(['여행 스케치', '유튜브 영상', '리뷰']);
      await assertNoIconOnlyControls(section);
      if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
        await page.screenshot({
          path: `/opt/cursor/artifacts/place-review-cards-prague-${viewport.tag}.png`,
          clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
        });
      }
      await assertNoPageScroll(page, section);
      await expect(section.getByText('화면은 그대로예요')).toHaveCount(0);
      await section.locator('[data-visit-story-id="prg-1"]').click();
      await expect(page).toHaveURL(/\/place\/prague\/reviews\?review=prg-1/);
    });
  }

  for (const viewport of [
    { width: 390, height: 844, tag: '390' },
    { width: 1280, height: 900, tag: '1280' },
  ]) {
    test(`삿포로 ${viewport.tag} — 1장, 전체 보기 없음, 가로 스크롤 없음`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const section = await openStories(page, 'sapporo');
      await expect(section.locator('[data-visit-story-kind="review"]')).toHaveCount(1);
      await expect(section.locator('[data-visit-stories-view-all]')).toHaveCount(0);
      await expect(section.locator('[data-visit-story-scroller]')).toHaveAttribute('data-visit-story-scroll', 'off');
      await expect(section.locator('[data-visit-story-line]')).toHaveText('맛은 국물 두 그릇으로 나누면 또렷해져요');
      await expect(section.locator('[data-visit-story-badge="official"]')).toHaveText('GATEO 리뷰어');
      await expect(section.locator('[data-visit-story-reviewer]')).toHaveText('미식갑니다');
      const overflow = await section.locator('[data-visit-story-scroller]').evaluate((el) => getComputedStyle(el).overflowX);
      expect(overflow === 'visible' || overflow === 'hidden').toBe(true);
      expect(await headerChips(page)).toEqual(['여행 스케치', '유튜브 영상', '리뷰']);
      await assertNoIconOnlyControls(section);
      if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1' && viewport.tag === '390') {
        await page.screenshot({
          path: '/opt/cursor/artifacts/place-review-cards-sapporo-390.png',
          clip: { x: 0, y: 0, width: 390, height: 844 },
        });
      }
      await assertNoPageScroll(page, section);
    });
  }

  test('사진 없음·로드 실패는 빈 칸이 아니라 아이콘', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const section = await openStories(page, 'khao-lak');
    const official = section.getByTestId('visit-story-card-fallback-official');
    const traveler = section.getByTestId('visit-story-card-fallback-traveler');
    await expect(official).toBeVisible();
    await expect(official).toContainText('사진 준비 중');
    await expect(official.locator('svg')).toBeVisible();
    await expect(official.locator('img')).toHaveCount(0);
    await expect(traveler).toBeVisible({ timeout: 15_000 });
    await expect(traveler).toContainText('여행자 후기');
    await expect(traveler.locator('svg')).toBeVisible();
    await expect(traveler.locator('img')).toHaveCount(0);
    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-review-cards-khaolak-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
    await assertNoPageScroll(page, section);
  });
});
