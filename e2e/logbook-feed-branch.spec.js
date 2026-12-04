import { test, expect } from '@playwright/test';

const HUB =
  '/blog?tab=public&lang=ko&logbook_review_hub=1';

async function tap(page, locator) {
  const useTouch = test.info().project.name.includes('webkit');
  if (useTouch) await locator.tap();
  else await locator.click();
}

async function openBlog(page, path = HUB) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('logbook-feed-branch').waitFor({ state: 'visible', timeout: 60_000 });
  await expect(page.getByTestId('logbook-feed-branch-review')).toContainText(/\d+/);
  await expect(page.getByTestId('logbook-feed-branch-travelogue')).toContainText(/\d+/);
}

test.describe('LogBook feed branch and review archive @mocked', () => {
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

  test('selected region-scope chip stays when its count is zero', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openBlog(page, `${HUB}&logbook_filter=1&region=domestic&country=france`);
    const domestic = page.getByTestId('logbook-review-filter-major-domestic');
    await expect(domestic).toBeVisible();
    await expect(domestic).toHaveAttribute('data-count', '0');
    await expect(page.getByTestId('logbook-review-filter-major-overseas')).toBeVisible();
  });
});
