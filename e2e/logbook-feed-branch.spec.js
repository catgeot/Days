import { test, expect } from '@playwright/test';

const HUB =
  '/blog?tab=public&lang=ko&logbook_review_hub=1';

const TRAVELOGUE_ROWS = [
  {
    id: 'e2e-feed-tr-1',
    title: '로마 기행',
    content: '본문',
    date: '2026-02-01',
    location: '로마',
    is_public: true,
    is_deleted: false,
    is_editorial: true,
    status: 'published',
    slug: 'e2e-feed-tr-1',
  },
  {
    id: 'e2e-feed-tr-2',
    title: '오사카 기행',
    content: '본문',
    date: '2026-02-02',
    location: '오사카',
    is_public: true,
    is_deleted: false,
    is_editorial: true,
    status: 'published',
    slug: 'e2e-feed-tr-2',
  },
  {
    id: 'e2e-feed-tr-3',
    title: '파리 기행',
    content: '본문',
    date: '2026-02-03',
    location: '파리',
    is_public: true,
    is_deleted: false,
    is_editorial: true,
    status: 'published',
    slug: 'e2e-feed-tr-3',
  },
];

function fulfillReports(route, rows) {
  if (route.request().method() !== 'GET') {
    return route.fulfill({ status: 405, contentType: 'application/json', body: '{}' });
  }
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(rows),
  });
}

async function tap(page, locator) {
  const useTouch = test.info().project.name.includes('webkit');
  if (useTouch) await locator.tap();
  else await locator.click();
}

async function openBlog(page, path = HUB, travelogueCount = TRAVELOGUE_ROWS.length) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('logbook-feed-branch').waitFor({ state: 'visible', timeout: 60_000 });
  await expect(page.getByTestId('logbook-feed-branch-review')).toContainText(/\d+/);
  await expect(page.getByTestId('logbook-feed-branch-travelogue')).toHaveText(
    new RegExp(`^\\s*기행문\\s*${travelogueCount}\\s*$`),
  );
}

test.describe('LogBook feed branch and review archive @mocked', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/rest/v1/reports**', (route) => fulfillReports(route, TRAVELOGUE_ROWS));
  });

  test('type chips keep history and show one branch', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openBlog(page);
    await expect(page.getByTestId('logbook-official-review-hub')).toBeVisible();
    await expect(page.getByRole('heading', { name: /여행 기록/ })).toBeVisible();

    await tap(page, page.getByTestId('logbook-feed-branch-travelogue'));
    await expect(page).toHaveURL(/type=travelogue/);
    await expect(page.getByTestId('logbook-feed-branch-travelogue')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('logbook-official-review-hub')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /여행 기록/ })).toBeVisible();

    await tap(page, page.getByTestId('logbook-feed-branch-review'));
    await expect(page).toHaveURL(/type=review/);
    await expect(page).not.toHaveURL(/type=travelogue/);
    await expect(page.getByTestId('logbook-official-review-hub')).toBeVisible();
    await expect(page.getByRole('heading', { name: /여행 기록/ })).toHaveCount(0);

    await page.goBack();
    await expect(page).toHaveURL(/type=travelogue/);
    await expect(page.getByTestId('logbook-official-review-hub')).toHaveCount(0);
    await page.goBack();
    await expect(page).not.toHaveURL(/type=/);
    await expect(page.getByTestId('logbook-official-review-hub')).toBeVisible();
    await expect(page.getByRole('heading', { name: /여행 기록/ })).toBeVisible();
  });

  test('reviewer chip and region menu compose in the archive', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openBlog(page, `${HUB}&type=review`);
    const hubToggle = page.getByTestId('logbook-official-review-hub-toggle');
    if ((await hubToggle.getAttribute('aria-expanded')) !== 'true') {
      await tap(page, hubToggle);
    }
    await page.getByTestId('logbook-review-archive-filters').waitFor();
    const night = page.locator('[data-testid="logbook-review-archive-reviewer"][data-reviewer="야경렌즈"]');
    await expect(night).toBeVisible();
    const nightCount = Number((await night.innerText()).replace(/\D/g, ''));
    expect(nightCount).toBeGreaterThan(1);

    await tap(page, night);
    await expect(page).toHaveURL(/reviewer=/);
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('logbook-review-region')).toBeVisible();

    await page.getByTestId('logbook-review-region').selectOption('france');
    await expect(page).toHaveURL(/country=france/);
    await expect(page).toHaveURL(/reviewer=/);
    await expect(page).toHaveURL(/type=review/);
    const items = page.getByTestId('logbook-official-review-hub-item');
    await expect(items).toHaveCount(1);
    await expect(items.first()).toHaveAttribute('data-hub-place-slug', 'paris');
    await expect(items.first()).toHaveAttribute('data-hub-persona-badge', '야경렌즈');

    await page.goBack();
    await expect(page).not.toHaveURL(/country=/);
    await expect(page).toHaveURL(/reviewer=/);
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page).not.toHaveURL(/reviewer=/);
    await expect(night).toHaveAttribute('aria-pressed', 'false');
  });

  test('region, reviewer, and country show the same cards', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const filtered = `${HUB}&logbook_filter=1&reviewer=${encodeURIComponent('야경렌즈')}&country=france`;
    await openBlog(page, filtered);
    const items = page.getByTestId('logbook-official-review-hub-item');
    await expect(items).toHaveCount(1);
    await expect(items.first()).toHaveAttribute('data-hub-place-slug', 'paris');

    await openBlog(page, `${filtered}&region=overseas`);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toHaveAttribute('data-hub-place-slug', 'paris');
    await expect(items.first()).toHaveAttribute('data-hub-persona-badge', '야경렌즈');
    const night = page.locator('[data-testid="logbook-review-archive-reviewer"][data-reviewer="야경렌즈"]');
    await expect(night).toHaveAttribute('data-count', '1');
    await expect(page.getByTestId('logbook-review-filter-major-overseas')).toHaveAttribute('data-count', '1');
    const select = page.getByTestId('logbook-review-region');
    const box = await select.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(24);

    await page.goto(filtered, { waitUntil: 'domcontentloaded' });
    await expect(items).toHaveCount(1);
    await tap(page, page.getByTestId('logbook-review-filter-major-overseas'));
    await expect(page).toHaveURL(/region=overseas/);
    await expect(page).toHaveURL(/country=france/);
    await expect(page).toHaveURL(/reviewer=/);
    await expect(items).toHaveCount(1);
  });

  test('archive chip counts match the visible cards', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const combos = [
      `${HUB}&logbook_filter=1&country=france`,
      `${HUB}&logbook_filter=1&region=overseas&country=france`,
      `${HUB}&logbook_filter=1&reviewer=${encodeURIComponent('야경렌즈')}&country=france`,
    ];
    for (const path of combos) {
      await openBlog(page, path);
      const items = page.getByTestId('logbook-official-review-hub-item');
      await expect(items.first()).toBeVisible();
      const cards = await items.count();
      const chips = page.getByTestId('logbook-review-archive-reviewer');
      const chipCount = await chips.count();
      let sum = 0;
      for (let i = 0; i < chipCount; i += 1) {
        sum += Number(await chips.nth(i).getAttribute('data-count'));
      }
      const params = new URL(path, 'http://localhost').searchParams;
      if (params.get('reviewer')) {
        const selected = page.locator(
          `[data-testid="logbook-review-archive-reviewer"][data-reviewer="${params.get('reviewer')}"]`,
        );
        expect(Number(await selected.getAttribute('data-count'))).toBe(cards);
      } else {
        expect(sum).toBe(cards);
      }
      const major = params.get('region') || 'all';
      const majorCount = Number(
        await page.getByTestId(`logbook-review-filter-major-${major}`).getAttribute('data-count'),
      );
      expect(majorCount).toBe(cards);
      await expect(page.getByTestId('logbook-official-review-hub-count')).toContainText(`${cards} /`);
      await expect(page.getByTestId('logbook-review-filter-major-domestic')).toHaveCount(0);
      await expect(items.first()).toHaveAttribute('href', /[?&]review=/);
    }
  });

  test('travelogue more button sits beside the chip row at 390', async ({ page }) => {
    const places = [
      '교토',
      '길리 메노',
      '보라카이',
      '파리',
      '그리스',
      '아이슬란드',
      '프라하',
      '로마',
      '런던',
      '비엔나',
      '방콕',
      '오사카',
    ];
    const reports = places.map((location, index) => ({
      id: `e2e-place-chip-${index}`,
      title: `${location} 기행`,
      content: '본문',
      date: `2026-01-${String(index + 1).padStart(2, '0')}`,
      location,
      is_public: true,
      is_deleted: false,
      is_editorial: true,
      status: 'published',
      slug: `e2e-place-chip-${index}`,
    }));
    await page.route('**/rest/v1/reports**', (route) => fulfillReports(route, reports));

    await page.setViewportSize({ width: 390, height: 844 });
    await openBlog(page, `${HUB}&type=travelogue`, reports.length);
    const row = page.getByTestId('logbook-place-chip-row');
    const more = page.getByTestId('logbook-place-chip-more');
    await expect(more).toBeVisible();

    const boxesIntersect = (a, b) =>
      a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    const visibleChipBox = (chip, scroller) => {
      const x = Math.max(chip.x, scroller.x);
      const y = Math.max(chip.y, scroller.y);
      const right = Math.min(chip.x + chip.width, scroller.x + scroller.width);
      const bottom = Math.min(chip.y + chip.height, scroller.y + scroller.height);
      if (right - x < 1 || bottom - y < 1) return null;
      return { x, y, width: right - x, height: bottom - y };
    };
    const assertMoreClearsVisibleChips = async () => {
      const moreBox = await more.boundingBox();
      expect(moreBox.width).toBeGreaterThanOrEqual(24);
      expect(moreBox.height).toBeGreaterThanOrEqual(24);
      const rowBox = await row.boundingBox();
      const chips = row.getByRole('button');
      const count = await chips.count();
      expect(count).toBe(places.length + 1);
      for (let i = 0; i < count; i += 1) {
        const chipBox = await chips.nth(i).boundingBox();
        const visible = visibleChipBox(chipBox, rowBox);
        if (!visible) continue;
        expect(boxesIntersect(visible, moreBox)).toBe(false);
        const hit = await page.evaluate(({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          return {
            more: Boolean(el?.closest('[data-testid="logbook-place-chip-more"]')),
            chip: Boolean(el?.closest('[data-testid="logbook-place-chip-row"] button')),
          };
        }, { x: visible.x + visible.width / 2, y: visible.y + visible.height / 2 });
        expect(hit.more).toBe(false);
        expect(hit.chip).toBe(true);
      }
    };

    await assertMoreClearsVisibleChips();
    const beforeLeft = await row.evaluate((el) => el.scrollLeft);
    await tap(page, more);
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(beforeLeft);
    await assertMoreClearsVisibleChips();

    const chips = row.getByRole('button');
    const count = await chips.count();
    for (let i = 0; i < count; i += 1) {
      const pressed = await row.evaluate((scroller, index) => {
        const chip = scroller.querySelectorAll('button')[index];
        const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
        scroller.scrollLeft = Math.max(0, Math.min(chip.offsetLeft - 8, maxLeft));
        const chipBox = chip.getBoundingClientRect();
        const rowBox = scroller.getBoundingClientRect();
        const left = Math.max(chipBox.left, rowBox.left);
        const right = Math.min(chipBox.right, rowBox.right);
        const top = Math.max(chipBox.top, rowBox.top);
        const bottom = Math.min(chipBox.bottom, rowBox.bottom);
        if (right - left < 1 || bottom - top < 1) return 'hidden';
        const moreEl = document.querySelector('[data-testid="logbook-place-chip-more"]');
        if (moreEl) {
          const moreBox = moreEl.getBoundingClientRect();
          const overlapW = Math.min(right, moreBox.right) - Math.max(left, moreBox.left);
          const overlapH = Math.min(bottom, moreBox.bottom) - Math.max(top, moreBox.top);
          if (overlapW > 0 && overlapH > 0) return 'covered';
        }
        const pointX = left + Math.min(12, (right - left) / 2);
        const pointY = top + (bottom - top) / 2;
        const hit = document.elementFromPoint(pointX, pointY)?.closest('button');
        if (hit !== chip) return 'miss';
        chip.click();
        return 'ok';
      }, i);
      expect(pressed).toBe('ok');
      await expect(chips.nth(i)).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('selected region-scope chip stays when its count is zero', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openBlog(page, `${HUB}&logbook_filter=1&region=domestic&country=france`);
    const domestic = page.getByTestId('logbook-review-filter-major-domestic');
    await expect(domestic).toBeVisible();
    await expect(domestic).toHaveAttribute('data-count', '0');
    await expect(page.getByTestId('logbook-review-filter-major-overseas')).toBeVisible();
  });
});
