import { test, expect } from './fixtures.js';

const LOGO_HOME_RE = /GATEO 홈|GATEO home/i;
const MENU_OPEN_RE = /메뉴 열기|Open menu/i;

async function expectHomePath(page) {
  await page.waitForURL((url) => new URL(url).pathname === '/', { timeout: 30_000 });
}

test.describe('GATEO logo navigates home', () => {
  test('globe home — logo opens menu panel (not leave /)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: MENU_OPEN_RE }).first().click();
    await expect(page.getByTestId('logo-panel-shell')).toBeVisible({ timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('logo panel — logo closes panel on globe home', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: MENU_OPEN_RE }).first().click();
    const shell = page.getByTestId('logo-panel-shell');
    await expect(shell).toBeVisible({ timeout: 15_000 });
    await shell.getByRole('link', { name: LOGO_HOME_RE }).click();
    await expect(shell).not.toBeVisible({ timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('auth login — logo goes to /', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: LOGO_HOME_RE }).click();
    await expectHomePath(page);
  });

  test('account page — logo goes to /', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: LOGO_HOME_RE }).click();
    await expectHomePath(page);
  });

  test('explore — HomeUI chrome logo aria is GATEO home (not menu open)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/explore', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: LOGO_HOME_RE }).first()).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByRole('button', { name: MENU_OPEN_RE })).toHaveCount(0);
  });

  test('logbook mobile header — logo goes to /', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-logbook-mobile-header]').getByRole('button', { name: LOGO_HOME_RE }).click();
    await expectHomePath(page);
  });
});