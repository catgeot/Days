/**
 * GAT-210 — 국내 개요 생성 중 Tour 숨김, 로딩 높이, 현지 정보 간격, 탐색, 주제 스크롤.
 * Supabase 쓰기는 페이지 라우트에서 막고, 생성·저장은 로컬 응답만 쓴다.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { test, expect } from './fixtures.js';

const shotsDir = 'qa/gat210';
const artifactDir = '/opt/cursor/artifacts';

const TOUR = 'GAT210_TOUR_OVERVIEW_MARKER 이 문장은 투어 대체 글입니다. 생성에 실패했을 때만 보여야 합니다.';
const MOONY_SHORT = '공산성은 백제 웅진 도읍의 산성으로 금강이 한눈에 들어오는 자리에 남아 있습니다.';
const MOONY_LONG = '경포해수욕장은 강릉 앞바다에 길게 놓인 모래밭으로, 솔숲과 호수가 해변 바로 뒤에 이어집니다. '.repeat(6).trim();
const MOONY_TYPICAL = '경포해수욕장은 강릉 앞바다에 길게 놓인 모래밭으로, 솔숲과 호수가 해변 바로 뒤에 이어진다. 겨울 바람에도 산책길이 남아 있고, 해 질 무렵의 바다는 한낮보다 고요해서 잠깐 걷기 좋다.';

function guideFor(placeId) {
  return {
    place_id: placeId,
    toolkit_updated_at: '2026-12-01T00:00:00.000Z',
    essential_guide: {
      categories: {
        visa: { advice: '입국에는 여권 잔여기간을 확인하고, 왕복 항공권을 준비합니다.' },
        airport_transfer: { advice: '공항에서 시내까지는 버스나 택시로 이동합니다. 요금은 현지에서 확인합니다.' },
        safety: { advice: '치안은 밝은 길을 이용하고, 늦은 밤에는 혼자 외진 해변으로 나가지 않습니다.' },
      },
    },
  };
}

async function installGat210Routes(page, { mode, geminiCalls }) {
  await page.route(/google-analytics|googletagmanager|analytics\.google/i, (route) => route.abort());
  await page.route(/\/rest\/v1\/rpc\//i, async (route) => {
    const url = route.request().url();
    if (route.request().method() !== 'POST') return route.fallback();
    if (/save_place_chat_intro/i.test(url)) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: 'true' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
  });
  await page.route(/\/functions\/v1\/gemini-proxy/i, async (route) => {
    geminiCalls.count += 1;
    if (mode === 'fail') {
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: 'gat210-fail' }),
      });
    }
    if (mode === 'slow') {
      await new Promise((resolve) => setTimeout(resolve, 4000));
    }
    const text = geminiCalls.text || MOONY_SHORT;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, text, finishReason: 'STOP' }),
    });
  });
  await page.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        items: [{ overview: TOUR, contentid: '128758' }],
      }),
    });
  });
  await page.route(/\/rest\/v1\/place_chat_intro/i, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const accept = String(route.request().headers().accept || '');
    if (accept.includes('application/vnd.pgrst.object')) {
      return route.fulfill({ status: 406, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST116' }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route(/\/rest\/v1\/place_toolkit/i, async (route) => {
    const url = decodeURIComponent(route.request().url());
    const placeId = /aitutaki/i.test(url) ? 'aitutaki' : /saipan/i.test(url) ? 'saipan' : 'saipan';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([guideFor(placeId)]),
    });
  });
  await page.route(/\/rest\/v1\/place_reviews/i, async (route) => {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/0' },
      body: '[]',
    });
  });
}

async function shot(page, name) {
  mkdirSync(shotsDir, { recursive: true });
  mkdirSync(artifactDir, { recursive: true });
  const viewport = page.viewportSize();
  const width = viewport?.width || 390;
  const clip = width <= 390
    ? { x: 0, y: 0, width: 390, height: Math.min(viewport?.height || 844, 844) }
    : undefined;
  await page.screenshot({ path: `${shotsDir}/${name}.png`, clip, animations: 'disabled' });
  await page.screenshot({ path: `${artifactDir}/${name}.png`, clip, animations: 'disabled' });
}

async function openPlace(page, slug) {
  await page.goto(`/place/${slug}/gallery?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const width = page.viewportSize()?.width || 390;
  const root = width < 1024
    ? page.locator('[data-place-gallery-mobile-overview]')
    : page.locator('[data-place-overview-scroll]');
  await expect(root.first()).toBeVisible({ timeout: 60_000 });
}

test.describe('GAT-210 place QA', () => {
  test('390 공산성 생성 중에는 투어 글이 없고, 실패하면 투어 글이 나온다', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, '390 only');
    const geminiCalls = { count: 0, text: MOONY_SHORT };
    await page.addInitScript(() => {
      window.__GATEO_FORCE_HUMAN_SESSION__ = true;
    });
    await installGat210Routes(page, { mode: 'slow', geminiCalls });
    await openPlace(page, 'gongsanseong');
    const mobile = page.locator('[data-place-gallery-mobile-overview]').first();
    await expect(mobile.locator('[data-place-gallery-overview-skeleton]')).toBeVisible({ timeout: 15_000 });
    await expect(mobile.getByText('GAT210_TOUR_OVERVIEW_MARKER')).toHaveCount(0);
    await shot(page, 'gongsan-390-generating');
    await expect(mobile.getByText(MOONY_SHORT.slice(0, 18))).toBeVisible({ timeout: 20_000 });
    await expect(mobile.getByText('GAT210_TOUR_OVERVIEW_MARKER')).toHaveCount(0);
    await shot(page, 'gongsan-390-moony');

    const failCalls = { count: 0, text: MOONY_SHORT };
    await page.addInitScript(() => {
      window.__GATEO_FORCE_HUMAN_SESSION__ = true;
      localStorage.clear();
    });
    await installGat210Routes(page, { mode: 'fail', geminiCalls: failCalls });
    await openPlace(page, 'gongsanseong');
    await expect(page.locator('[data-place-gallery-mobile-overview]').getByText('GAT210_TOUR_OVERVIEW_MARKER')).toBeVisible({ timeout: 30_000 });
    await shot(page, 'gongsan-390-failed');
  });

  test('390 봇은 생성 없이 투어 글을 보여 준다', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, '390 only');
    const geminiCalls = { count: 0, text: MOONY_SHORT };
    await page.addInitScript(() => {
      window.__GATEO_FORCE_BOT_SESSION__ = true;
    });
    await installGat210Routes(page, { mode: 'slow', geminiCalls });
    await openPlace(page, 'gongsanseong');
    await expect(page.locator('[data-place-gallery-mobile-overview]').getByText('GAT210_TOUR_OVERVIEW_MARKER')).toBeVisible({ timeout: 30_000 });
    expect(geminiCalls.count).toBe(0);
    await shot(page, 'gongsan-390-bot');
  });

  test('390 경포 로딩 상자와 본문의 카드 위치 차이, 말풍선은 칩과 겹치지 않는다', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, '390 only');
    const geminiCalls = { count: 0, text: MOONY_TYPICAL };
    await page.addInitScript(() => {
      window.__GATEO_FORCE_HUMAN_SESSION__ = true;
      localStorage.removeItem('gateo.floatingToolbar.homeHintShown.v1');
    });
    await installGat210Routes(page, { mode: 'slow', geminiCalls });
    await openPlace(page, 'gyeongpo-beach');
    const card = page.locator('[data-place-gallery-mobile-overview]').first();
    await expect(card.locator('[data-place-gallery-overview-skeleton]')).toBeVisible({ timeout: 20_000 });
    const loadingY = await visibleTop(page, '[data-testid="place-scenic-gateway"]');
    const hint = page.locator('[data-testid="place-floating-toolbar-home-hint"]');
    if (await hint.count()) {
      const overlap = await page.evaluate(() => {
        const a = document.querySelector('[data-testid="place-floating-toolbar-home-hint"]');
        const b = document.querySelector('[data-scenic-gateway-chip="surroundings"]');
        if (!a || !b) return false;
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return ar.left < br.right && ar.right > br.left && ar.top < br.bottom && ar.bottom > br.top;
      });
      expect(overlap).toBe(false);
    }
    await shot(page, 'gyeongpo-390-loading');
    await expect(card.getByText(MOONY_LONG.slice(0, 16)).first()).toBeVisible({ timeout: 20_000 });
    const textY = await visibleTop(page, '[data-testid="place-scenic-gateway"]');
    await page.evaluate(({ loadingY, textY }) => {
      window.__GAT210_GYEONGPO_Y__ = { loadingY, textY, delta: textY - loadingY };
    }, { loadingY, textY });
    expect(loadingY).not.toBeNull();
    expect(textY).not.toBeNull();
    expect(Math.abs(textY - loadingY)).toBeLessThan(180);
    await shot(page, 'gyeongpo-390-text');
    writeFileSync(
      `${shotsDir}/gyeongpo-card-y.json`,
      JSON.stringify({ loadingY, textY, delta: textY - loadingY }, null, 2),
    );
  });

  test('1280 생성 중에는 회색 줄만 보이고 업데이트 안내 문장은 없다', async ({ page }) => {
    test.skip(page.viewportSize().width < 1000, '1280 only');
    const geminiCalls = { count: 0, text: MOONY_LONG };
    await page.addInitScript(() => {
      window.__GATEO_FORCE_HUMAN_SESSION__ = true;
    });
    await installGat210Routes(page, { mode: 'slow', geminiCalls });
    await openPlace(page, 'gyeongpo-beach');
    const overview = page.locator('[data-place-overview-scroll]').first();
    await expect(overview.locator('[data-place-gallery-overview-skeleton]')).toBeVisible({ timeout: 20_000 });
    await expect(overview.getByText('이 장소에 대한 정보가 업데이트 중입니다')).toHaveCount(0);
    await shot(page, 'gyeongpo-1280-loading');
    await expect(overview.getByText(MOONY_LONG.slice(0, 16)).first()).toBeVisible({ timeout: 20_000 });
    await shot(page, 'gyeongpo-1280-text');
  });

  test('1280 봇은 투어 글을 보여 준다', async ({ page }) => {
    test.skip(page.viewportSize().width < 1000, '1280 only');
    const geminiCalls = { count: 0, text: MOONY_SHORT };
    await page.addInitScript(() => {
      window.__GATEO_FORCE_BOT_SESSION__ = true;
    });
    await installGat210Routes(page, { mode: 'slow', geminiCalls });
    await openPlace(page, 'gongsanseong');
    await expect(page.getByText('GAT210_TOUR_OVERVIEW_MARKER').first()).toBeVisible({ timeout: 30_000 });
    expect(geminiCalls.count).toBe(0);
    await shot(page, 'gongsan-1280-bot');
  });

  test('390 사이판 치안 아래 간격과 아래 주제 펼침 위치', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, '390 only');
    const geminiCalls = { count: 0, text: MOONY_SHORT };
    await page.addInitScript(() => {
      localStorage.setItem('gateo.floatingToolbar.homeHintShown.v1', '1');
    });
    await installGat210Routes(page, { mode: 'fail', geminiCalls });
    await openPlace(page, 'saipan');
    await expect.poll(async () => Math.abs((await overviewGap(page)).gap - 8)).toBeLessThanOrEqual(4);
    const safety = page.locator('[data-local-info-row="safety"]').first();
    await expect(safety).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-visit-story-skeleton="compact"]')).toHaveCount(0);
    const gaps = await page.evaluate(() => {
      const gateway = document.querySelector('[data-testid="place-scenic-gateway"]');
      const facts = document.querySelector('[data-local-info="gallery"]');
      const safetyRow = document.querySelector('[data-local-info-row="safety"]');
      const stories = document.querySelector('[data-visit-stories]');
      const next = stories || facts?.nextElementSibling;
      const gatewayGap = gateway && facts
        ? Math.round(facts.getBoundingClientRect().top - gateway.getBoundingClientRect().bottom)
        : null;
      const safetyGap = safetyRow && next
        ? Math.round(next.getBoundingClientRect().top - safetyRow.getBoundingClientRect().bottom)
        : null;
      return { gatewayGap, safetyGap, nextTag: next?.tagName || '', nextTest: next?.getAttribute?.('data-visit-stories') };
    });
    expect(gaps.safetyGap).not.toBeNull();
    expect(gaps.safetyGap).toBeLessThan(48);
    if (gaps.gatewayGap != null) {
      expect(Math.abs(gaps.safetyGap - gaps.gatewayGap)).toBeLessThan(28);
    }
    writeFileSync(`${shotsDir}/saipan-gaps.json`, JSON.stringify(gaps, null, 2));

    const entry = page.locator('[data-local-info-row="entry"]').first();
    const scrollBeforeTop = await page.locator('[data-place-gallery-scroll]').first().evaluate((el) => el.scrollTop);
    await entry.locator('button').first().click();
    await expect(entry).toHaveAttribute('data-local-info-open', 'true');
    await page.waitForTimeout(280);
    const scrollAfterTop = await page.locator('[data-place-gallery-scroll]').first().evaluate((el) => el.scrollTop);
    expect(Math.abs(scrollAfterTop - scrollBeforeTop)).toBeLessThanOrEqual(8);
    await shot(page, 'saipan-390-before-lower-topic');
    await safety.locator('button').first().click();
    await expect(safety).toHaveAttribute('data-local-info-open', 'true');
    await expect(entry).toHaveAttribute('data-local-info-open', 'false');
    await page.waitForTimeout(280);
    const lower = await topicDelta(page, 'safety');
    expect(Math.abs(lower.delta)).toBeLessThanOrEqual(8);
    await shot(page, 'saipan-390-after-lower-topic');

    await entry.locator('button').first().click();
    await page.waitForTimeout(280);
    const upper = await topicDelta(page, 'entry');
    expect(Math.abs(upper.delta)).toBeLessThanOrEqual(8);

    await entry.locator('button').first().click();
    await page.waitForTimeout(50);
    await entry.locator('button').first().click();
    await page.waitForTimeout(280);
    const top = await topicDelta(page, 'entry');
    expect(Math.abs(top.delta)).toBeLessThanOrEqual(8);
  });

  test('390 아이투타키 아래 주제를 열면 제목이 헤더 아래에 온다', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, '390 only');
    const geminiCalls = { count: 0, text: MOONY_SHORT };
    await page.addInitScript(() => {
      localStorage.setItem('gateo.floatingToolbar.homeHintShown.v1', '1');
    });
    await installGat210Routes(page, { mode: 'fail', geminiCalls });
    await openPlace(page, 'aitutaki');
    await expect.poll(async () => Math.abs((await overviewGap(page)).gap - 8)).toBeLessThanOrEqual(4);
    const entry = page.locator('[data-local-info-row="entry"]').first();
    const safety = page.locator('[data-local-info-row="safety"]').first();
    await expect(safety).toBeVisible({ timeout: 30_000 });
    const scrollBeforeTop = await page.locator('[data-place-gallery-scroll]').first().evaluate((el) => el.scrollTop);
    await entry.locator('button').first().click();
    await page.waitForTimeout(280);
    const scrollAfterTop = await page.locator('[data-place-gallery-scroll]').first().evaluate((el) => el.scrollTop);
    expect(Math.abs(scrollAfterTop - scrollBeforeTop)).toBeLessThanOrEqual(8);
    await shot(page, 'aitutaki-390-before-lower-topic');
    await safety.locator('button').first().click();
    await page.waitForTimeout(280);
    const lower = await topicDelta(page, 'safety');
    expect(Math.abs(lower.delta)).toBeLessThanOrEqual(8);
    await shot(page, 'aitutaki-390-after-lower-topic');
  });

  test('1280 탐색 닫기 버튼은 검색창과 세로로 맞다', async ({ page }) => {
    test.skip(page.viewportSize().width < 1000, '1280 only');
    await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
    const close = page.locator('[data-testid="explore-header-close"]').first();
    const form = page.locator('[data-testid="explore-header-desktop"] form').first();
    await expect(close).toBeVisible({ timeout: 30_000 });
    await expect(form).toBeVisible();
    const aligned = await page.evaluate(() => {
      const button = document.querySelector('[data-testid="explore-header-desktop"] [data-testid="explore-header-close"]');
      const search = document.querySelector('[data-testid="explore-header-desktop"] form');
      const br = button.getBoundingClientRect();
      const sr = search.getBoundingClientRect();
      const buttonMid = br.top + br.height / 2;
      const searchMid = sr.top + sr.height / 2;
      return { delta: Math.abs(buttonMid - searchMid), buttonMid, searchMid };
    });
    expect(aligned.delta).toBeLessThanOrEqual(8);
    await shot(page, 'explore-1280-close');
  });

  test('390 영어 검색 힌트는 잘리지 않고 결과 제목은 영어다', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, '390 only');
    await page.goto('/explore?lang=en', { waitUntil: 'domcontentloaded' });
    const input = page.locator('[data-testid="explore-header-mobile"] input').first();
    await expect(input).toBeVisible({ timeout: 30_000 });
    const fullHint = 'e.g. Sokcho, Paris, Eiffel Tower, burnout';
    await expect(input).toHaveAttribute('placeholder', fullHint);
    const hint = page.locator('[data-testid="explore-header-mobile"] [data-testid="explore-search-hint"]').first();
    await expect(hint).toHaveText(fullHint);
    const fits = await hint.evaluate((el) => {
      const style = getComputedStyle(el);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const width = ctx.measureText(el.textContent || '').width;
      const lineHeight = parseFloat(style.lineHeight) || 20;
      const contentWidth = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const lines = el.getBoundingClientRect().height / lineHeight;
      return {
        width,
        contentWidth,
        lines,
        fits: width <= contentWidth * 2 - 4 && lines > 0 && lines <= 2.25,
      };
    });
    expect(fits.fits, JSON.stringify(fits)).toBe(true);
    await shot(page, 'explore-390-en-placeholder');
    await input.fill('Paris');
    await input.press('Enter');
    const title = page.locator('[data-testid="explore-search-result-title"]').first();
    await expect(title).toBeVisible({ timeout: 30_000 });
    const text = await title.innerText();
    expect(text).not.toMatch(/원하는 장소|검색 결과|골라주세요|지역을 선택/);
    expect(text).toMatch(/place|Paris|Choose/i);
    await shot(page, 'explore-390-en-title');
  });
});

async function visibleTop(page, selector) {
  return page.evaluate((sel) => {
    const nodes = [...document.querySelectorAll(sel)];
    const visible = nodes.find((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 10 && rect.height > 10 && style.visibility !== 'hidden' && style.display !== 'none';
    });
    if (!visible) return null;
    return Math.round(visible.getBoundingClientRect().top);
  }, selector);
}

async function stickyAnchor(page) {
  return page.evaluate(() => {
    const visibleBottom = (el) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return 0;
      return rect.bottom;
    };
    return Math.max(
      visibleBottom(document.querySelector('[data-place-sticky-header]')),
      visibleBottom(document.querySelector('[data-place-header-secondary-tabs]')),
      visibleBottom(document.querySelector('[data-place-chrome-hit]')),
    );
  });
}

async function overviewGap(page) {
  return page.evaluate(() => {
    const pick = (selector) => [...document.querySelectorAll(selector)].find((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 10 && rect.height > 10 && style.display !== 'none' && style.visibility !== 'hidden';
    }) || null;
    const card = pick('[data-place-overview-prose-block]');
    const header = pick('[data-place-sticky-header]');
    const tabs = pick('[data-place-header-secondary-tabs]');
    const anchor = Math.max(
      header?.getBoundingClientRect().bottom ?? 0,
      tabs?.getBoundingClientRect().bottom ?? 0,
    );
    const top = card ? card.getBoundingClientRect().top : null;
    const spacer = document.querySelector('[data-place-header-spacer]');
    return {
      gap: top == null ? null : top - anchor,
      top,
      anchor,
      spacer: spacer ? Math.round(spacer.getBoundingClientRect().height) : null,
    };
  });
}

async function topicDelta(page, slotId) {
  return page.evaluate((id) => {
    const row = document.querySelector(`[data-local-info-row="${id}"]`);
    const button = row?.querySelector('[data-local-info-topic]') || row?.querySelector('button') || row;
    const visibleBottom = (el) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return 0;
      return rect.bottom;
    };
    const anchor = Math.max(
      visibleBottom(document.querySelector('[data-place-sticky-header]')),
      visibleBottom(document.querySelector('[data-place-header-secondary-tabs]')),
      visibleBottom(document.querySelector('[data-place-chrome-hit]')),
    );
    const top = button.getBoundingClientRect().top;
    return { delta: top - (anchor + 8), top, anchor };
  }, slotId);
}
