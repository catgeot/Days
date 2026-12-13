/**
 * VITE_GATEO_PLACE_ONEPAGE=1 — booking core, shortcut, scroll restore, GA.
 *
 * npx playwright test -c playwright.config.place-onepage.js
 */
import { test, expect } from '@playwright/test';
import { MRT_STAY_IGUAZU_CONTRACT_FIXTURE } from './fixtures/mrtStayIguazuContract.fixture.mjs';

async function mockStays(page) {
  const { items, usedKeyword, region, totalCount } = MRT_STAY_IGUAZU_CONTRACT_FIXTURE;
  await page.route('**/functions/v1/fetch-mrt-stays', async (route) => {
    const body = route.request().postDataJSON?.() || {};
    if (body.geocodeItems) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: body.geocodeItems }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        usedKeyword: usedKeyword || '이구아수 폭포',
        region: region || { regionId: 9001 },
        totalCount: totalCount ?? items.length,
        items,
      }),
    });
  });
  await page.route('**/*myrealtrip.com/**', (route) => route.abort());
  await page.route('**/*getyourguide.com/**', (route) => route.abort());
}

function toDisplayLabel(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd));
  if (!m) return ymd;
  return `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}`;
}

async function addDaysFromToday(page, offsetDays) {
  return page.evaluate((days) => {
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' });
    const base = new Date();
    base.setDate(base.getDate() + days);
    return fmt.format(base);
  }, offsetDays);
}

async function openStayFromBookingCore(page, slug) {
  await page.goto(`/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded' });
  const stay = page.getByTestId('place-booking-stay');
  await expect(stay).toBeVisible({ timeout: 60_000 });
  await stay.click();
  await expect(page.getByRole('dialog', { name: '숙소 전체 목록' })).toBeVisible({ timeout: 60_000 });
}

async function pickStayDates(page, checkInYmd, checkOutYmd) {
  await page.getByRole('button', { name: '체크인·체크아웃 날짜 선택' }).click();
  const dialog = page.getByRole('dialog', { name: '숙소 일정 선택' });
  await expect(dialog).toBeVisible({ timeout: 30_000 });

  const pickDay = async (ymd) => {
    const day = Number(String(ymd).slice(8, 10));
    const buttons = dialog.getByRole('button').filter({ hasText: new RegExp(`^${day}$`) });
    const count = await buttons.count();
    for (let i = 0; i < count; i += 1) {
      const btn = buttons.nth(i);
      if (await btn.isEnabled()) {
        await btn.click();
        return;
      }
    }
    throw new Error(`could not pick day ${day} for ${ymd}`);
  };

  await pickDay(checkInYmd);
  await pickDay(checkOutYmd);
  const apply = dialog.getByRole('button', { name: '변경하기' });
  await expect(apply).toBeEnabled({ timeout: 15_000 });
  await apply.click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
}

async function readStayDateLabels(page) {
  const bar = page.getByRole('button', { name: '체크인·체크아웃 날짜 선택' });
  const text = await bar.innerText();
  return text.match(/\d{4}\.\d{1,2}\.\d{1,2}/g) || [];
}

async function galleryScrollTop(page) {
  return page.locator('[data-place-gallery-scroll]').evaluate((el) => el.scrollTop);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__gateoGaEvents = [];
  });
  await mockStays(page);
  page.on('popup', (popup) => popup.close().catch(() => {}));
});

test.describe('place onepage', () => {
  test('representative photo is absent and the photo grid stays', async ({ page }) => {
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('place-onepage-hero')).toHaveCount(0);
    await expect(page.locator('[data-place-gallery-photo-grid] .columns-2').first()).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('place-onepage-hero')).toHaveCount(0);
    await expect(page.locator('[data-place-gallery-photo-grid] .columns-2').first()).toBeVisible();
  });

  test('a travelogue stays in the mobile flow outside 더 보기', async ({ page }) => {
    await page.route('**/rest/v1/reports**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: 'tg-iguazu',
          title: '이구아수 물안개',
          dek: 'GATEO 기행문',
          date: '2026-10-01',
          location: '이구아수 폭포',
          images: [],
          created_at: '2026-10-01T00:00:00.000Z',
          user_id: null,
          is_editorial: true,
          slug: 'iguazu-falls-note',
          status: 'published',
          place_slug: 'iguazu-falls',
          is_public: true,
          is_deleted: false,
        }]),
      });
    });
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    const card = page.locator('[data-place-travelogue-card]');
    await expect(card).toBeVisible({ timeout: 60_000 });
    await expect(card).toContainText('GATEO 기행문');
    await expect(card).toContainText('이구아수 물안개');
    const fold = page.getByTestId('place-more-fold');
    await expect(fold).toHaveAttribute('data-place-more-fold', 'closed');
    await expect(fold.locator('[data-place-travelogue-card]')).toHaveCount(0);
  });

  test('prague editorial with place_slug and null place_id stays visible beside newer visit rows', async ({ page }) => {
    await page.route('**/rest/v1/reports**', async (route) => {
      const url = new URL(route.request().url());
      const placeSlug = url.searchParams.get('place_slug') || '';
      const editorial = {
        id: 65,
        title: '새벽 카를교에서 맥주홀까지',
        dek: '프라하 기행',
        date: '2024-03-01',
        location: '프라하',
        images: [],
        created_at: '2024-03-01T00:00:00.000Z',
        user_id: null,
        is_editorial: true,
        slug: 'prague-travelogue',
        status: 'published',
        place_slug: 'prague',
        place_id: null,
        is_public: true,
        is_deleted: false,
        series: 'tier-a-guides',
      };
      if (placeSlug.replace(/^eq\./, '') === 'prague') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([editorial]),
        });
        return;
      }
      const visits = Array.from({ length: 7 }, (_, index) => ({
        id: 200 + index,
        title: `프라하 방문기 ${index + 1}`,
        date: `2026-12-${String(index + 1).padStart(2, '0')}`,
        location: '프라하',
        images: [],
        is_editorial: false,
        status: 'published',
        slug: `prague-visit-${index + 1}`,
        place_slug: 'prague',
        place_id: null,
        is_public: true,
        is_deleted: false,
      }));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(visits),
      });
    });

    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded' });
    const card = page.locator('[data-place-travelogue-card]');
    await expect(card).toBeVisible({ timeout: 60_000 });
    await expect(card).toContainText('GATEO 기행문');
    await expect(card).toContainText('새벽 카를교에서 맥주홀까지');
  });

  test('seoul stay chip matches the modal lowest price and shows flight plus hotel', async ({ page }) => {
    await page.route('**/functions/v1/fetch-mrt-stays', async (route) => {
      const body = route.request().postDataJSON?.() || {};
      if (body.geocodeItems) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, items: body.geocodeItems }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          usedKeyword: '서울',
          region: { regionId: 1 },
          totalCount: 3,
          items: [
            {
              itemId: 1,
              itemName: '부산 호텔',
              salePrice: 107008,
              lat: 35.1796,
              lng: 129.0756,
              starRating: 4,
            },
            {
              itemId: 2,
              itemName: '서울 호텔',
              salePrice: 110000,
              lat: 37.57,
              lng: 126.98,
              starRating: 4,
            },
            {
              itemId: 3,
              itemName: '서울 비싼',
              salePrice: 180000,
              lat: 37.56,
              lng: 126.97,
              starRating: 4,
            },
          ],
        }),
      });
    });

    await page.goto('/place/seoul?lang=ko', { waitUntil: 'domcontentloaded' });
    const stay = page.getByTestId('place-booking-stay');
    await expect(stay).toBeVisible({ timeout: 60_000 });
    await expect(stay).toContainText('1박 ~110,000원부터 (2인 최저가)', { timeout: 60_000 });
    await stay.click();
    const dialog = page.getByRole('dialog', { name: '숙소 전체 목록' });
    await expect(dialog).toBeVisible({ timeout: 60_000 });
    await expect(dialog.getByText('항공+호텔 함께 검색하기')).toBeVisible();
    await expect(dialog.getByText('파트너에서 예약합니다')).toBeVisible();
    await expect(dialog.getByText('제휴 : 마이리얼트립에서 보기')).toBeVisible();
    await dialog.getByLabel('숙소 정렬').selectOption({ label: '낮은 가격순' });
    await expect(dialog.getByText('110,000원~').first()).toBeVisible();
    await expect(dialog.getByText('107,008원~')).toHaveCount(0);
    await expect(dialog.getByText('부산 호텔')).toHaveCount(0);
  });

  test('stay back gesture closes the sheet and keeps the place card', async ({ page }) => {
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    const stay = page.getByTestId('place-booking-stay');
    await expect(stay).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
      const row = document.querySelector('[data-testid="place-booking-stay"]');
      if (!row) return;
      const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      el.scrollTop = Math.max(240, top - 80);
    });
    const before = await galleryScrollTop(page);
    expect(before).toBeGreaterThan(80);
    await stay.click();
    const dialog = page.getByRole('dialog', { name: '숙소 전체 목록' });
    await expect(dialog).toBeVisible({ timeout: 60_000 });
    await expect(page).toHaveURL(/\/place\/iguazu-falls/);
    await page.goBack();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/place\/iguazu-falls/);
    await expect(page).not.toHaveURL(/\/$|open=stay/);
    await expect(page.getByTestId('place-booking-core')).toBeVisible();
    await expect.poll(async () => Math.abs((await galleryScrollTop(page)) - before), {
      timeout: 8_000,
    }).toBeLessThan(80);
  });

  test('flight back gesture closes the search sheet and keeps the place card', async ({ page }) => {
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-flight')).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
      const row = document.querySelector('[data-testid="place-booking-flight"]');
      if (!row) return;
      const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      el.scrollTop = Math.max(240, top - 80);
    });
    const before = await galleryScrollTop(page);
    expect(before).toBeGreaterThan(80);
    await page.getByTestId('place-booking-flight').click();
    const dialog = page.getByRole('dialog', { name: /Trip\.com 항공권 검색/ });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/place\/iguazu-falls/);
    await page.goBack();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/place\/iguazu-falls/);
    await expect(page.getByTestId('place-booking-core')).toBeVisible();
    await expect.poll(async () => Math.abs((await galleryScrollTop(page)) - before), {
      timeout: 8_000,
    }).toBeLessThan(80);
  });

  test('stay modal date change survives reload', async ({ page }) => {
    const checkIn = await addDaysFromToday(page, 12);
    const checkOut = await addDaysFromToday(page, 15);
    await openStayFromBookingCore(page, 'iguazu-falls');
    await pickStayDates(page, checkIn, checkOut);
    const beforeReload = await readStayDateLabels(page);
    expect(beforeReload).toEqual([toDisplayLabel(checkIn), toDisplayLabel(checkOut)]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await openStayFromBookingCore(page, 'iguazu-falls');
    expect(await readStayDateLabels(page)).toEqual(beforeReload);
  });

  test('navigating to another place keeps stay dates', async ({ page }) => {
    const checkIn = await addDaysFromToday(page, 10);
    const checkOut = await addDaysFromToday(page, 13);
    await openStayFromBookingCore(page, 'iguazu-falls');
    await pickStayDates(page, checkIn, checkOut);
    const labelsA = await readStayDateLabels(page);

    await page.goto('/place/khao-lak?open=stay&lang=ko', { waitUntil: 'domcontentloaded' });
    const stayList = page.getByRole('dialog', { name: '숙소 전체 목록' });
    await expect(stayList).toBeVisible({ timeout: 60_000 });
    expect(await readStayDateLabels(page)).toEqual(labelsA);
  });

  test('scroll stays put until 예약 ↓ is pressed', async ({ page }) => {
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
    await expect(
      page.locator('[data-local-info="gallery"], [data-local-info="empty"]').filter({ visible: true }).first(),
    ).toBeVisible({ timeout: 60_000 });
    const scroller = page.locator('[data-place-gallery-scroll]');
    await scroller.evaluate((el) => {
      el.scrollTop = 180;
    });
    const before = await galleryScrollTop(page);
    await page.waitForTimeout(600);
    const after = await galleryScrollTop(page);
    expect(after).toBe(before);
    await expect(page.getByTestId('place-booking-shortcut')).toBeVisible();
  });

  test('closing the stay modal restores gallery scroll', async ({ page }) => {
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    const stay = page.getByTestId('place-booking-stay');
    await expect(stay).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
      const row = document.querySelector('[data-testid="place-booking-stay"]');
      if (!row) return;
      const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      el.scrollTop = Math.max(240, top - 80);
    });
    const before = await galleryScrollTop(page);
    expect(before).toBeGreaterThan(80);
    await stay.click();
    await expect(page.getByRole('dialog', { name: '숙소 전체 목록' })).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: '숙소 목록 닫기' }).click();
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => Math.abs((await galleryScrollTop(page)) - before), {
      timeout: 8_000,
    }).toBeLessThan(80);
  });

  test('a city with no events hides the events section', async ({ page }) => {
    await page.goto('/place/cairo?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('이 도시의 행사')).toHaveCount(0);
  });

  test('390 — reviews entry shows expanded top floating toolbar (no bottom dock)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/iguazu-falls/reviews?lang=ko', { waitUntil: 'domcontentloaded' });
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible({ timeout: 60_000 });
    await expect(toolbar).toHaveAttribute('data-floating-dock', 'top');
    await expect(toolbar).toHaveAttribute('data-floating-folded', 'false');
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-booking-shortcut')).toBeVisible();
  });

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`${viewport.label} — 예약 ↓ from reviews tab opens gallery home and scrolls to booking core`, async ({
      page,
    }) => {
      await mockStays(page);
      await page.setViewportSize(viewport);
      await page.goto('/place/iguazu-falls/reviews?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('place-booking-shortcut')).toBeVisible({ timeout: 60_000 });
      await page.getByTestId('place-booking-shortcut').click();
      await expect(page).toHaveURL(/\/place\/iguazu-falls(?:\?|$)/, { timeout: 30_000 });
      await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const el = document.getElementById('place-booking-core');
              if (!el) return null;
              const scroller =
                el.closest('[data-place-overview-scroll]') ||
                el.closest('[data-place-gallery-scroll]');
              if (!scroller) return null;
              const rect = el.getBoundingClientRect();
              const inView = rect.top < window.innerHeight * 0.55 && rect.bottom > 40;
              return { scrollTop: scroller.scrollTop, inView };
            }),
          { timeout: 15_000 },
        )
        .toMatchObject({ scrollTop: expect.any(Number), inView: true });
      const metrics = await page.evaluate(() => {
        const el = document.getElementById('place-booking-core');
        const scroller =
          el?.closest('[data-place-overview-scroll]') ||
          el?.closest('[data-place-gallery-scroll]');
        return { scrollTop: scroller?.scrollTop ?? 0 };
      });
      expect(metrics.scrollTop).toBeGreaterThan(0);
    });
  }

  test('shortcut and partner clicks land in __gateoGaEvents', async ({ page }) => {
    await page.goto('/place/iguazu-falls?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
    await page.evaluate(() => {
      const scroller = document.querySelector('[data-place-gallery-scroll]');
      const core = document.getElementById('place-booking-core');
      if (!scroller || !core) return;
      const top = core.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      scroller.scrollTop = top + core.getBoundingClientRect().height + 120;
    });
    await expect(page.getByTestId('place-booking-shortcut')).toHaveAttribute('data-booking-shortcut-dim', 'false');
    await page.getByTestId('place-booking-shortcut').click();
    await expect.poll(async () => page.evaluate(() => (
      window.__gateoGaEvents || []
    ).some((event) => event.name === 'booking_shortcut_click'))).toBe(true);

    await page.getByTestId('place-booking-stay').click();
    const dialog = page.getByRole('dialog', { name: '숙소 전체 목록' });
    await expect(dialog).toBeVisible({ timeout: 60_000 });
    const partner = dialog.locator('a[data-partner-booking-handoff="cta"]').first();
    await expect(partner).toBeVisible({ timeout: 30_000 });
    await partner.click();
    const events = await page.evaluate(() => window.__gateoGaEvents || []);
    expect(events.some((event) => event.name === 'booking_shortcut_click')).toBe(true);
    expect(events.some((event) => (
      event.name === 'booking_click'
      && String(event.params?.placement || '').startsWith('place_onepage_')
    ))).toBe(true);
    expect(events.some((event) => event.name === 'booking_outbound_click')).toBe(false);
  });

  test('seoul local info fills from the saved planner guide', async ({ page }) => {
    await page.route('**/rest/v1/place_toolkit**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          place_id: 'seoul',
          toolkit_updated_at: '2026-12-01T00:00:00.000Z',
          essential_guide: {
            journey_timeline: [{ step: 1, title: '서울 첫째 날 북촌', duration: '하루' }],
            categories: {
              visa: { advice: '서울 입국은 무비자' },
              airport_transfer: { advice: '서울 공항에서 시내는 공항철도' },
              accommodation: { advice: '서울 머물 지역은 종로' },
              money: { advice: '서울 돈은 카드' },
              safety: { advice: '서울 치안은 양호' },
              season: { advice: '서울 시즌은 봄' },
            },
          },
        }]),
      });
    });
    await page.goto('/place/seoul?lang=ko', { waitUntil: 'domcontentloaded' });
    const info = page.locator('[data-local-info="gallery"]').filter({ visible: true });
    await expect(info).toBeVisible({ timeout: 60_000 });
    await expect(info).toHaveAttribute('data-local-info-source', 'planner');
    const sectionToggle = info.getByRole('button', { name: /현지 정보/ });
    if ((await sectionToggle.getAttribute('aria-expanded')) !== 'true') {
      await sectionToggle.click();
    }
    for (const slotId of ['entry', 'airport', 'stay-area', 'itinerary', 'money-safety', 'safety', 'season']) {
      const row = info.locator(`[data-local-info-row="${slotId}"]`);
      if ((await row.getAttribute('data-local-info-open')) !== 'true') {
        await row.getByRole('button').click();
      }
    }
    await expect(info).toContainText('서울 입국은 무비자');
    await expect(info).toContainText('서울 공항에서 시내는 공항철도');
    await expect(info).toContainText('서울 머물 지역은 종로');
    await expect(info).toContainText('서울 첫째 날 북촌');
    await expect(info).toContainText('서울 돈은 카드');
    await expect(info).toContainText('서울 치안은 양호');
    await expect(info).toContainText('서울 시즌은 봄');
    const packageLink = page.getByTestId('place-booking-package');
    await expect(packageLink).toBeVisible();
    await expect(packageLink).toHaveAttribute('target', '_blank');
    await expect(packageLink).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(packageLink).toHaveAttribute('href', /\/pkc\//);
  });

  test('a place with no saved planner shows the run-planner local info state', async ({ page }) => {
    await page.route('**/rest/v1/place_toolkit**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
    });
    await page.route('**/functions/v1/update-place-toolkit**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: false }),
      });
    });
    await page.goto('/place/seoul?lang=ko', { waitUntil: 'domcontentloaded' });
    const empty = page.getByTestId('place-local-info-empty').filter({ visible: true });
    await expect(empty).toBeVisible({ timeout: 60_000 });
    await expect(empty).toContainText('현지 정보 불러오기');
    await expect(empty).toContainText('플래너로 현지 정보 만들기');
    await empty.getByTestId('place-local-info-run-planner').click();
    await expect(page.getByText('여행자 필수 정보가 없습니다.')).toBeVisible({ timeout: 60_000 });
  });
});
