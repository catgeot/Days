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
});
