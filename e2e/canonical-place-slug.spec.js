import { test, expect } from '@playwright/test';

async function expectCanonicalPlace(page, path, canonicalPath) {
  const response = await page.goto(`${path}?lang=ko`, { waitUntil: 'domcontentloaded' });
  expect(response, path).toBeTruthy();
  await expect(page).toHaveURL(new RegExp(`${canonicalPath.replace('/', '\\/')}(?:\\?|$)`));
  await expect(page.getByTestId('place-not-found')).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/place\/search-/);
}

async function expectAliasRedirectOrClientCanonical(page, aliasPath, canonicalPath) {
  const alias = await page.request.get(aliasPath, { maxRedirects: 0 });
  if ([301, 302, 307, 308].includes(alias.status())) {
    expect(alias.headers().location || '', aliasPath).toMatch(
      new RegExp(`${canonicalPath.replace('/', '\\/')}\\/?$`),
    );
  } else {
    expect(alias.status(), aliasPath).toBe(200);
  }
  await expectCanonicalPlace(page, aliasPath, canonicalPath);
}

test.describe('canonical place slugs', () => {
  test('chuncheon hub and planner stay on the canonical slug', async ({ page }) => {
    await expectCanonicalPlace(page, '/place/chuncheon', '/place/chuncheon');
    await expect(page.getByText('춘천', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
    await expectCanonicalPlace(page, '/place/chuncheon/planner', '/place/chuncheon/planner');
  });

  test('chuncheon-si 308s to chuncheon and planner alias keeps the tab', async ({ page }) => {
    await expectAliasRedirectOrClientCanonical(page, '/place/chuncheon-si', '/place/chuncheon');
    await expectAliasRedirectOrClientCanonical(
      page,
      '/place/chuncheon-si/planner',
      '/place/chuncheon/planner',
    );
  });

  test('gangwon aliases 308; NK kangwon stays unmerged', async ({ page }) => {
    await expectCanonicalPlace(page, '/place/gangwon', '/place/gangwon');
    await expectAliasRedirectOrClientCanonical(page, '/place/gangwon-do', '/place/gangwon');

    await page.goto('/place/kangwon?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/place\/kangwon(?:\?|$)/);
    await expect(page).not.toHaveURL(/\/place\/gangwon(?:\?|$)/);
  });

  test('jeju aliases merge and seogwipo stays separate', async ({ page }) => {
    for (const aliasPath of ['/place/jeju-do', '/place/jeju-si']) {
      await expectAliasRedirectOrClientCanonical(page, aliasPath, '/place/jeju');
    }
    await expectCanonicalPlace(page, '/place/seogwipo', '/place/seogwipo');
    await expect(page).not.toHaveURL(/\/place\/jeju(?:\?|$)/);
  });

  test('akureyri, ostersund, and oulu keep latin canonical URLs', async ({ page }) => {
    await expectCanonicalPlace(page, '/place/akureyri', '/place/akureyri');
    await expectCanonicalPlace(page, '/place/ostersund', '/place/ostersund');
    await expectCanonicalPlace(page, '/place/oulu', '/place/oulu');
    await expect(page.getByText('오울루', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
  });

  test('missing slug stays 404', async ({ page }) => {
    await page.goto('/place/not-a-real-slug?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/place\/not-a-real-slug/);
    await expect(page.getByTestId('place-not-found')).toBeVisible({ timeout: 15_000 });
  });
});
