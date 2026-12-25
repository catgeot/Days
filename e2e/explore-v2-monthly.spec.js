// 「11월의 여행지」 — code default ON, mosaic B only, no noindex (env flag / legacy query do not change it)
import { test, expect } from './fixtures.js';
import { MONTHLY_PICKS } from '../src/pages/Home/data/spotTraits.js';

const MONTHLY_VISIBLE_COUNT = MONTHLY_PICKS['2026-11'].length;
const PREVIEW_VISIBLE_COUNT = MONTHLY_PICKS['2026-12'].length;
const JAN_MONTH_KEY = '2027-01';
const JAN_SLUGS = MONTHLY_PICKS[JAN_MONTH_KEY].map((entry) => entry.slug);
const JAN_NEW_PLACE_SLUGS = ['hwacheon', 'harbin', 'shirakawa'];
const MONTHLY_HEADING = '11월의 여행지';
const PREVIEW_HEADING = '12월의 여행지 미리 보기';

/** @param {number} y @param {number} m @param {number} d @param {number} [h] @param {number} [min] @param {number} [sec] */
function instantAtKst(y, m, d, h = 0, min = 0, sec = 0) {
  return new Date(Date.UTC(y, m - 1, d, h - 9, min, sec));
}

const SINGLE_MONTH_KST = instantAtKst(2026, 11, 19, 12, 0, 0);
const PREVIEW_WINDOW_KST = instantAtKst(2026, 11, 20, 0, 0, 0);
/** Two-row legacy layout (current + preview sections) requires picker off. */
const PICKER_OFF_QUERY = 'monthly_picker=0';
const PREVIEW_WINDOW_CALENDAR_MONTH = 11;
const PREVIEW_NEXT_MONTH_KEY = '2026-12';

/** @param {number} calendarMonth 1–12 */
function kstMonthPillLabel(calendarMonth) {
  return `${calendarMonth}월`;
}

const monthlySection = (page) => page.getByTestId('explore-v2-monthly-section');
const monthlyPreviewSection = (page) => page.getByTestId('explore-v2-monthly-preview-section');
const monthlyPickerPill = (page) => page.getByTestId('explore-v2-monthly-picker-pill');
const SCROLL_AREA = (page) => page.locator('.modal-scroll-area').first();

async function scrollExploreSoMonthlyPillVisible(page) {
  const section = monthlySection(page);
  await section.scrollIntoViewIfNeeded();
  await SCROLL_AREA(page).evaluate((el) => {
    el.scrollTop = Math.max(320, el.scrollTop);
  });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="explore-scroll-to-top"]');
    return el && !el.classList.contains('pointer-events-none');
  });
  await page.waitForTimeout(350);
}

async function openExplore(page, viewport, search = '') {
  await page.setViewportSize(viewport);
  const suffix = search ? (search.startsWith('?') ? search : `?${search}`) : '';
  await page.goto(`/explore${suffix}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
}

async function expectMonthlyMosaic(page) {
  const section = monthlySection(page);
  await expect(section).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(2000);
  await expect(section).not.toHaveAttribute('data-explore-v2-excluded');
  await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText(MONTHLY_HEADING);
  await expect(section.getByTestId('explore-v2-monthly-layout-b')).toBeVisible();
  await expect(section.getByTestId('explore-v2-monthly-layout-a')).toHaveCount(0);
  await expect(section.locator('[data-testid^="explore-v2-monthly-card-"]')).toHaveCount(
    MONTHLY_VISIBLE_COUNT,
  );
  await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(0);
  return section;
}

async function expectPhotoAltAndTextPanels(section, altForName) {
  const cards = section.locator('[data-testid^="explore-v2-monthly-card-"]');
  const count = await cards.count();
  for (let i = 0; i < count; i += 1) {
    const card = cards.nth(i);
    const name = (await card.locator('h3').textContent()).trim();
    await expect(card.locator('img')).toHaveAttribute('alt', altForName(name));
  }
  const alphas = await section
    .getByTestId('explore-v2-monthly-text-panel')
    .evaluateAll((panels) =>
      panels.map((el) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = getComputedStyle(el).backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        const card = el.closest('[data-testid^="explore-v2-monthly-card-"]');
        const img = card?.querySelector('img');
        const imgRect = img?.getBoundingClientRect();
        const panelRect = el.getBoundingClientRect();
        return {
          dark: r + g + b === 0,
          alpha: a / 255,
          overlapsPhoto: imgRect ? panelRect.top < imgRect.bottom - 1 : true,
        };
      }),
    );
  expect(alphas).toHaveLength(count);
  for (const { dark, alpha, overlapsPhoto } of alphas) {
    expect(dark).toBe(true);
    expect(alpha).toBeGreaterThanOrEqual(0.69);
    expect(overlapsPhoto).toBe(false);
  }
}

async function expectNoMonthlyHorizontalOverflow(section) {
  const overflow = await section.getByTestId('explore-v2-monthly-layout-b').evaluate(
    (root) => root.scrollWidth - root.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectNoFullWidthMonthlyBannerOnDesktop(section) {
  const fullSpan = await section.getByTestId('explore-v2-monthly-layout-desktop').evaluate((root) => {
    return [...root.querySelectorAll('[data-pick-index]')].some((el) => {
      const itemLeft = el.offsetLeft;
      const itemWidth = el.offsetWidth;
      const gridWidth = root.clientWidth;
      return itemLeft <= 2 && itemWidth >= gridWidth - 4;
    });
  });
  expect(fullSpan).toBe(false);
}

async function expectMobileLayoutB(section) {
  const report = await section.getByTestId('explore-v2-monthly-layout-b').evaluate((root) => {
    const width = root.clientWidth;
    const item = (slug) =>
      root.querySelector(`[data-testid="explore-v2-monthly-item-${slug}"]`);
    const box = (slug) => {
      const el = item(slug);
      const r = el.getBoundingClientRect();
      return { w: el.offsetWidth / width, top: el.offsetTop, h: el.offsetHeight };
    };
    return {
      kyoto: box('kyoto'),
      jeju: box('jeju'),
      chiang: box('chiang-mai'),
      phu: box('phu-quoc'),
      dubai: box('dubai'),
      melbourne: box('melbourne'),
    };
  });
  expect(report.kyoto.w).toBeGreaterThan(0.98);
  expect(report.jeju.w).toBeGreaterThan(0.98);
  expect(report.chiang.w).toBeGreaterThan(0.45);
  expect(report.chiang.w).toBeLessThan(0.55);
  expect(report.phu.w).toBeGreaterThan(0.45);
  expect(report.dubai.w).toBeGreaterThan(0.45);
  expect(report.melbourne.w).toBeGreaterThan(0.45);
  expect(report.jeju.top).toBeGreaterThan(report.kyoto.top + report.kyoto.h - 4);
}

async function expectDesktopThreeRowGrid(section) {
  const desktop = section.getByTestId('explore-v2-monthly-layout-desktop');
  await expect(desktop).toBeVisible();
  const report = await desktop.evaluate((root) => {
    const items = [...root.querySelectorAll('[data-pick-index]')];
    const gridW = root.clientWidth;
    const cards = items.map((item) => {
      const photo = item.querySelector('[data-monthly-photo-frame]');
      const text = item.querySelector('[data-testid="explore-v2-monthly-text-panel"]');
      const itemBox = item.getBoundingClientRect();
      const photoBox = photo.getBoundingClientRect();
      const textBox = text.getBoundingClientRect();
      return {
        index: Number(item.getAttribute('data-pick-index')),
        width: item.offsetWidth / gridW,
        photoRatio: photoBox.height > 0 ? photoBox.width / photoBox.height : 0,
        photoH: photoBox.height,
        slack: itemBox.height - photoBox.height - textBox.height,
        top: Math.round(itemBox.top),
      };
    });
    const widths = cards.map((card) => card.width);
    const photoHs = cards.map((card) => card.photoH);
    return {
      indices: cards.map((card) => card.index),
      cards,
      widthSpread: Math.max(...widths) - Math.min(...widths),
      photoSpread: Math.max(...photoHs) - Math.min(...photoHs),
    };
  });
  expect(report.indices).toEqual([0, 1, 2, 3, 4, 5]);
  expect(report.cards).toHaveLength(6);
  for (const card of report.cards) {
    expect(card.width).toBeGreaterThan(0.3);
    expect(card.width).toBeLessThan(0.36);
    expect(card.photoRatio).toBeGreaterThan(1.7);
    expect(card.photoRatio).toBeLessThan(1.85);
    expect(card.slack).toBeLessThan(16);
  }
  expect(report.widthSpread).toBeLessThan(0.02);
  expect(report.photoSpread).toBeLessThan(4);
  const tops = report.cards.map((card) => card.top);
  expect(Math.abs(tops[0] - tops[1])).toBeLessThan(2);
  expect(Math.abs(tops[1] - tops[2])).toBeLessThan(2);
  expect(tops[3]).toBeGreaterThan(tops[0] + 40);
  expect(Math.abs(tops[3] - tops[4])).toBeLessThan(2);
  expect(Math.abs(tops[4] - tops[5])).toBeLessThan(2);
}

async function expectPhotoTallerThanSummary(section) {
  const rows = await section.getByTestId('explore-v2-monthly-layout-b').evaluate((root) =>
    [...root.querySelectorAll('[data-testid^="explore-v2-monthly-card-"]')].map((card) => {
      const photo = card.querySelector('[data-testid^="explore-v2-monthly-photo-"]');
      const text = card.querySelector('[data-testid="explore-v2-monthly-text-panel"]');
      return {
        photo: photo.getBoundingClientRect().height,
        text: text.getBoundingClientRect().height,
      };
    }),
  );
  expect(rows.length).toBe(MONTHLY_VISIBLE_COUNT);
  for (const row of rows) {
    expect(row.photo).toBeGreaterThan(row.text);
  }
}

async function expectAllMonthlyPickSlugsVisible(section) {
  for (const slug of ['kyoto', 'chiang-mai', 'phu-quoc', 'jeju', 'dubai', 'melbourne']) {
    const item = section.getByTestId(`explore-v2-monthly-item-${slug}`);
    await item.scrollIntoViewIfNeeded();
    await expect(item).toBeVisible();
    await expect(section.getByTestId(`explore-v2-monthly-card-${slug}`)).toBeVisible();
  }
}

async function expectMonthlyCardsDoNotOverlap(section) {
  const report = await section.getByTestId('explore-v2-monthly-layout-b').evaluate((root) => {
    const items = [...root.querySelectorAll('[data-testid^="explore-v2-monthly-item-"]')];
    const boxes = items.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-testid'),
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom,
      };
    });
    const hits = [];
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (overlapX > 1 && overlapY > 1) {
          hits.push({ a: a.id, b: b.id, overlapX, overlapY });
        }
      }
    }
    const leaks = [];
    for (const el of items) {
      const item = el.getBoundingClientRect();
      for (const bit of el.querySelectorAll('a, p, h3')) {
        const r = bit.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        const outside =
          r.left < item.left - 1 ||
          r.right > item.right + 1 ||
          r.top < item.top - 1 ||
          r.bottom > item.bottom + 1;
        if (outside) {
          leaks.push({
            id: el.getAttribute('data-testid'),
            text: (bit.textContent || '').trim().slice(0, 48),
          });
        }
      }
    }
    return { hits, leaks };
  });
  expect(report.hits).toEqual([]);
  expect(report.leaks).toEqual([]);
}

async function expectMonthlySummaryNotSources(section) {
  await expect(section.getByTestId('explore-v2-monthly-source-link')).toHaveCount(0);
  await expect(section.page().getByText('파일·정책 페이지')).toHaveCount(0);
  await expect(section.page().getByText('File / policy')).toHaveCount(0);
  await expect(section.getByTestId('explore-v2-monthly-summary')).toHaveCount(MONTHLY_VISIBLE_COUNT);
  const kyoto = section.getByTestId('explore-v2-monthly-card-kyoto');
  await expect(kyoto).toContainText('단풍·야경');
  await expect(kyoto).not.toContainText('일본 전통 문화의 심장');
  const jeju = section.getByTestId('explore-v2-monthly-card-jeju');
  await expect(jeju).toContainText('11월 말 해안·오름');
  await expect(jeju).not.toContainText('추정');
  await expect(jeju).not.toContainText('억새');
  await expect(jeju).not.toContainText('세계자연유산');
  await expect(jeju.getByTestId('explore-v2-monthly-estimate')).toHaveCount(0);
  const chiang = section.getByTestId('explore-v2-monthly-card-chiang-mai');
  await expect(chiang).toContainText('이펭');
  await expect(chiang).not.toContainText('태국 북부의 문화 수도');
}

async function expectTrustBarClearsMonthlyText(page) {
  await page.evaluate(() => {
    const scroll = document.querySelector('.modal-scroll-area');
    const panels = [...document.querySelectorAll('[data-testid="explore-v2-monthly-text-panel"]')];
    const panel = panels[panels.length - 1];
    const trust = [...document.querySelectorAll('[data-testid="home-about-row"]')].find((el) => {
      const box = el.getBoundingClientRect();
      return getComputedStyle(el).position === 'fixed' && box.height > 1 && box.width > 1;
    });
    if (!scroll || !panel || !trust) return;
    const delta = panel.getBoundingClientRect().bottom - (scroll.getBoundingClientRect().bottom - 8);
    scroll.scrollTop += delta;
  });
  const report = await page.evaluate(() => {
    const trust = [...document.querySelectorAll('[data-testid="home-about-row"]')].find((el) => {
      const box = el.getBoundingClientRect();
      return getComputedStyle(el).position === 'fixed' && box.height > 1 && box.width > 1;
    });
    if (!trust) return { visible: false, overlap: true, captionClear: false };
    const trustBox = trust.getBoundingClientRect();
    const scroll = document.querySelector('.modal-scroll-area');
    const port = scroll?.getBoundingClientRect();
    const panels = [...document.querySelectorAll('[data-testid="explore-v2-monthly-text-panel"]')];
    const overlap = panels.some((panel) => {
      const box = panel.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) return false;
      const overlapX = Math.min(box.right, trustBox.right) - Math.max(box.left, trustBox.left);
      const overlapY = Math.min(box.bottom, trustBox.bottom) - Math.max(box.top, trustBox.top);
      return overlapX > 1 && overlapY > 1;
    });
    const last = panels[panels.length - 1]?.getBoundingClientRect();
    const captionClear = Boolean(
      last &&
      port &&
      last.height > 8 &&
      last.top >= port.top - 1 &&
      last.bottom <= port.bottom + 1 &&
      last.bottom <= trustBox.top + 1,
    );
    const chat = document.querySelector('[data-testid="home-bottom-chat"]');
    const chatBox = chat?.getBoundingClientRect();
    const chatVisible = Boolean(chatBox && chatBox.width > 1 && chatBox.height > 1);
    const chatClearance = chatVisible && last ? chatBox.top - last.bottom : null;
    const portClearsChat = chatVisible && port ? chatBox.top - port.bottom : null;
    return {
      visible: true,
      overlap,
      captionClear,
      text: trust.innerText,
      chatVisible,
      chatClearance,
      portClearsChat,
    };
  });
  expect(report.visible).toBe(true);
  expect(report.overlap).toBe(false);
  expect(report.captionClear).toBe(true);
  expect(report.text).toContain('이용약관');
  expect(report.chatVisible).toBe(true);
  expect(report.chatClearance).toBeGreaterThanOrEqual(12);
  expect(report.portClearsChat).toBeGreaterThanOrEqual(12);
}

async function expectIrregularMonthlyCardHeights(section) {
  const report = await section.getByTestId('explore-v2-monthly-layout-b').evaluate((root) => {
    const cards = [...root.querySelectorAll('[data-testid^="explore-v2-monthly-card-"]')];
    const frames = [...root.querySelectorAll('[data-monthly-photo-frame]')];
    const ratios = frames.map((el) => {
      const box = el.getBoundingClientRect();
      return box.height > 0 ? box.width / box.height : 0;
    });
    const textBelow = frames.map((frame) => {
      const text = frame.parentElement?.querySelector('[data-testid="explore-v2-monthly-text-panel"]');
      if (!text) return false;
      return frame.getBoundingClientRect().bottom <= text.getBoundingClientRect().top + 1;
    });
    const tops = cards.map((el) => Math.round(el.getBoundingClientRect().top));
    return {
      count: frames.length,
      ratios,
      textBelow,
      uniqueTops: new Set(tops).size,
    };
  });
  expect(report.count).toBe(MONTHLY_VISIBLE_COUNT);
  for (const ratio of report.ratios) {
    expect(ratio).toBeGreaterThan(1.7);
    expect(ratio).toBeLessThan(1.85);
  }
  expect(report.textBelow.every(Boolean)).toBe(true);
  expect(report.uniqueTops).toBeGreaterThan(1);
}

async function expectBothMonthlySectionsWithLayoutB(page) {
  const current = monthlySection(page);
  const preview = monthlyPreviewSection(page);
  await expect(current).toBeVisible({ timeout: 45_000 });
  await expect(preview).toBeVisible({ timeout: 45_000 });
  await expect(current.getByTestId('explore-v2-monthly-heading')).toHaveText(MONTHLY_HEADING);
  await expect(preview.getByTestId('explore-v2-monthly-preview-heading')).toHaveText(PREVIEW_HEADING);
  await expect(current.getByTestId('explore-v2-monthly-layout-b')).toBeVisible();
  await expect(preview.getByTestId('explore-v2-monthly-layout-b')).toBeVisible();
  await expect(current.getByTestId('explore-v2-monthly-layout-a')).toHaveCount(0);
  await expect(preview.getByTestId('explore-v2-monthly-layout-a')).toHaveCount(0);
  await expect(current.locator('[data-testid^="explore-v2-monthly-card-"]')).toHaveCount(
    MONTHLY_VISIBLE_COUNT,
  );
  await expect(preview.locator('[data-testid^="explore-v2-monthly-card-"]')).toHaveCount(
    PREVIEW_VISIBLE_COUNT,
  );
  await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(0);
  return { current, preview };
}

test.describe('Explore monthly picks @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_V2 === '1',
      'default-path tests require env flag off in webServer',
    );
    await page.clock.install({ time: SINGLE_MONTH_KST });
  });

  test('390 — default /explore shows mosaic B, jeju november copy, tap navigates', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    const section = await expectMonthlyMosaic(page);
    await expectNoMonthlyHorizontalOverflow(section);
    await expectMobileLayoutB(section);
    await expectPhotoTallerThanSummary(section);
    await expectIrregularMonthlyCardHeights(section);
    await expectMonthlyCardsDoNotOverlap(section);
    await expectMonthlySummaryNotSources(section);
    await expectAllMonthlyPickSlugsVisible(section);

    const jejuItem = section.getByTestId('explore-v2-monthly-item-jeju');
    const jejuCard = section.getByTestId('explore-v2-monthly-card-jeju');
    await expect(jejuCard).toContainText('11월 말 해안·오름');
    await expect(jejuCard.getByTestId('explore-v2-monthly-estimate')).toHaveCount(0);

    const scrollEl = SCROLL_AREA(page);
    const urlBefore = page.url();
    const scrollBefore = await scrollEl.evaluate((el) => el.scrollTop);
    await page.waitForTimeout(1500);
    expect(page.url()).toBe(urlBefore);
    expect(await scrollEl.evaluate((el) => el.scrollTop)).toBe(scrollBefore);

    await jejuItem.scrollIntoViewIfNeeded();
    await jejuCard.click();
    await expect(page).toHaveURL(/\/place\/jeju/, { timeout: 30_000 });
  });

  test('390 — Korean photo alt and dark text panel on every card', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    const section = await expectMonthlyMosaic(page);
    await expectPhotoAltAndTextPanels(section, (name) => `${name} 대표 사진`);
  });

  test('1280 — English UI uses English photo alt', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 }, 'lang=en');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await expect(section.getByTestId('explore-v2-monthly-card-kyoto').locator('img')).toHaveAttribute(
      'alt',
      'Featured photo of Kyoto',
    );
    await expect(section.getByTestId('explore-v2-monthly-card-jeju').locator('img')).toHaveAttribute(
      'alt',
      'Featured photo of Jeju',
    );
  });

  test('1280 — default /explore shows desktop three-row grid', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 });
    const section = await expectMonthlyMosaic(page);
    await expectNoMonthlyHorizontalOverflow(section);
    await expectDesktopThreeRowGrid(section);
    await expectIrregularMonthlyCardHeights(section);
    await expectTrustBarClearsMonthlyText(page);
    await expectNoFullWidthMonthlyBannerOnDesktop(section);
    await expectPhotoTallerThanSummary(section);
    await expectMonthlyCardsDoNotOverlap(section);
    await expectMonthlySummaryNotSources(section);
    await expectAllMonthlyPickSlugsVisible(section);
    await expectPhotoAltAndTextPanels(section, (name) => `${name} 대표 사진`);
    await expect(page.getByText('에디터스 픽').first()).toBeVisible({ timeout: 45_000 });
  });

  test('1440 — desktop three-row grid mirrors row 1 and 3', async ({ page }) => {
    await openExplore(page, { width: 1440, height: 900 });
    const section = await expectMonthlyMosaic(page);
    await expectDesktopThreeRowGrid(section);
    await expectIrregularMonthlyCardHeights(section);
    await expectTrustBarClearsMonthlyText(page);
  });
});

test.describe('Explore monthly picks preview window @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_V2 === '1',
      'default-path tests require env flag off in webServer',
    );
    await page.clock.install({ time: PREVIEW_WINDOW_KST });
  });

  test('390 — Nov section and Dec preview both show mosaic B', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 }, PICKER_OFF_QUERY);
    const { current, preview } = await expectBothMonthlySectionsWithLayoutB(page);
    await expectNoMonthlyHorizontalOverflow(current);
    await expectNoMonthlyHorizontalOverflow(preview);
    await expectMobileLayoutB(current);
    await expect(preview.getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible();
    await expect(preview.getByTestId('explore-v2-monthly-card-sydney')).toHaveAttribute(
      'href',
      /\/place\/sydney/,
    );
  });

  test('1280 — desktop three-row grid in Nov and Dec preview sections', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 }, PICKER_OFF_QUERY);
    const { current, preview } = await expectBothMonthlySectionsWithLayoutB(page);
    await expectDesktopThreeRowGrid(current);
    await expectDesktopThreeRowGrid(preview);
    await expectNoFullWidthMonthlyBannerOnDesktop(current);
    await expectNoFullWidthMonthlyBannerOnDesktop(preview);
  });
});

test.describe('Explore monthly picks default picker @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_V2 === '1',
      'default-path tests require env flag off in webServer',
    );
    await page.clock.install({ time: PREVIEW_WINDOW_KST });
  });

  test('390 — floating month pill shows current month; menu switches to next month', async ({
    page,
  }) => {
    await openExplore(page, { width: 390, height: 844 });
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPreviewSection(page)).toHaveCount(0);
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText(MONTHLY_HEADING);
    await scrollExploreSoMonthlyPillVisible(page);
    await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-label')).toContainText(
      kstMonthPillLabel(PREVIEW_WINDOW_CALENDAR_MONTH),
    );
    await monthlyPickerPill(page).click({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-menu')).toBeVisible();
    await page.getByTestId(`explore-v2-monthly-picker-pill-option-${PREVIEW_NEXT_MONTH_KEY}`).click();
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText(PREVIEW_HEADING);
    await expect(section.getByTestId('explore-v2-monthly-card-sapporo')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-label')).toContainText(
      kstMonthPillLabel(12),
    );
  });

  test('1280 — floating month pill shows current month; menu switches to next month', async ({
    page,
  }) => {
    await openExplore(page, { width: 1280, height: 720 });
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await expect(monthlyPreviewSection(page)).toHaveCount(0);
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText(MONTHLY_HEADING);
    await scrollExploreSoMonthlyPillVisible(page);
    await expect(monthlyPickerPill(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-label')).toContainText(
      kstMonthPillLabel(PREVIEW_WINDOW_CALENDAR_MONTH),
    );
    await monthlyPickerPill(page).click({ timeout: 15_000 });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-menu')).toBeVisible();
    await page.getByTestId(`explore-v2-monthly-picker-pill-option-${PREVIEW_NEXT_MONTH_KEY}`).click();
    await expect(section.getByTestId('explore-v2-monthly-heading')).toHaveText(PREVIEW_HEADING);
    await expect(section.getByTestId('explore-v2-monthly-card-sydney')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('explore-v2-monthly-picker-pill-label')).toContainText(
      kstMonthPillLabel(12),
    );
  });
});

test.describe('Explore monthly picks @queryOn', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_V2 === '1',
      'legacy query path is tested with env flag off',
    );
    await page.clock.install({ time: SINGLE_MONTH_KST });
  });

  test('390 — legacy ?explore_v2=1&layout=a still mosaic B, no noindex', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 }, 'explore_v2=1&layout=a');
    await expectMonthlyMosaic(page);
  });

  test('1280 — legacy ?explore_v2=1 still mosaic B, no noindex', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 }, 'explore_v2=1');
    await expectMonthlyMosaic(page);
  });
});

test.describe('Explore monthly picks @flagOn', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_V2 !== '1',
      'requires VITE_GATEO_EXPLORE_V2=1 in webServer',
    );
    await page.clock.install({ time: SINGLE_MONTH_KST });
  });

  test('390 — env flag on keeps same mosaic B', async ({ page }) => {
    await openExplore(page, { width: 390, height: 844 });
    const section = await expectMonthlyMosaic(page);
    await expectNoMonthlyHorizontalOverflow(section);
  });

  test('1280 — env flag on keeps desktop grid without jeju estimate badge', async ({ page }) => {
    await openExplore(page, { width: 1280, height: 720 });
    const section = await expectMonthlyMosaic(page);
    await expectDesktopThreeRowGrid(section);
    const jeju = section.getByTestId('explore-v2-monthly-card-jeju');
    await expect(jeju).toContainText('11월 말 해안·오름');
    await expect(jeju.getByTestId('explore-v2-monthly-estimate')).toHaveCount(0);
    await expect(page.getByText('에디터스 픽').first()).toBeVisible();
  });
});

test.describe('January 2027 monthly place pages @flagOff', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(async () => {
    test.skip(
      process.env.VITE_GATEO_EXPLORE_V2 === '1',
      'default-path tests require env flag off in webServer',
    );
  });

  test('each January slug opens a place page with stay booking', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const slug of JAN_SLUGS) {
      await page.goto(`/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
      await expect(page.getByTestId('place-not-found')).toHaveCount(0);
      await expect(page.getByTestId('place-booking-stay')).toBeVisible({ timeout: 60_000 });
    }
  });

  test('new January cards open /place/{slug}?monthly=2027-01 with the reason box', async ({ page }) => {
    await page.clock.install({ time: instantAtKst(2026, 12, 15, 12, 0, 0) });
    await openExplore(page, { width: 390, height: 844 }, 'lang=ko');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    const picker = page.getByTestId('explore-v2-monthly-picker-2027-01');
    if (await picker.count()) {
      await picker.click();
    }
    await expect(section.getByTestId(`explore-v2-monthly-card-${JAN_SLUGS[0]}`)).toBeVisible({
      timeout: 15_000,
    });
    await expect(section.locator('[data-testid^="explore-v2-monthly-card-"]')).toHaveCount(
      JAN_SLUGS.length,
    );

    for (const slug of JAN_NEW_PLACE_SLUGS) {
      await openExplore(page, { width: 390, height: 844 }, 'lang=ko');
      await expect(monthlySection(page)).toBeVisible({ timeout: 45_000 });
      const monthPicker = page.getByTestId('explore-v2-monthly-picker-2027-01');
      if (await monthPicker.count()) {
        await monthPicker.click();
      }
      const card = page.getByTestId(`explore-v2-monthly-card-${slug}`);
      await card.scrollIntoViewIfNeeded();
      await card.click();
      await expect(page).toHaveURL(new RegExp(`/place/${slug}\\?`), { timeout: 60_000 });
      const url = new URL(page.url());
      expect(url.pathname).toBe(`/place/${slug}`);
      expect(url.searchParams.get('monthly')).toBe(JAN_MONTH_KEY);
      expect(url.searchParams.get('lang')).toBe('ko');
      await expect(page.getByTestId('place-not-found')).toHaveCount(0);
      await expect(page.locator('[data-testid="place-monthly-reason"]:visible')).toBeVisible({
        timeout: 60_000,
      });
    }
  });

  test('January Shirakawa card opens on a mobile tap @flagOff', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.install({ time: instantAtKst(2026, 12, 15, 12, 0, 0) });
    await openExplore(page, { width: 390, height: 844 }, 'lang=ko');
    await expect(monthlySection(page)).toBeVisible({ timeout: 45_000 });
    const picker = page.getByTestId('explore-v2-monthly-picker-2027-01');
    if (await picker.count()) {
      await picker.click();
    }
    const card = page.getByTestId('explore-v2-monthly-card-shirakawa');
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    await card.tap();
    await expect(page).toHaveURL(/\/place\/shirakawa\?/, { timeout: 60_000 });
    const url = new URL(page.url());
    expect(url.pathname).toBe('/place/shirakawa');
    expect(url.searchParams.get('monthly')).toBe(JAN_MONTH_KEY);
    expect(url.searchParams.get('lang')).toBe('ko');
    await expect(page.getByTestId('place-not-found')).toHaveCount(0);
    await expect(page.locator('[data-testid="place-monthly-reason"]:visible')).toBeVisible({
      timeout: 60_000,
    });
  });
});
