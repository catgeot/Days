import { expect } from '@playwright/test';
import { clickNearScenicMore } from './festival-nearby-sights-step-helpers.js';

export async function assertNearbyMoreButtonBeforeBundles(page) {
  const section = page.locator('[data-festival-section="nearAttractions"]');
  await expect(section).toBeVisible();
  const moreCount = await section.locator('[data-festival-near-scenic-more]').count();
  const bundleCount = await section.locator('[data-nearby-bundle-collapsed]').count();
  if (moreCount === 0 || bundleCount === 0) return;

  const layout = await page.evaluate(() => {
    const root = document.querySelector('[data-festival-section="nearAttractions"]');
    const more = root?.querySelector('[data-festival-near-scenic-more]');
    const bundle = root?.querySelector('[data-nearby-bundle-collapsed]');
    if (!root || !more || !bundle) return null;
    const indexOf = (el) => {
      const all = root.querySelectorAll('*');
      for (let i = 0; i < all.length; i += 1) {
        if (all[i] === el) return i;
      }
      return -1;
    };
    const moreBox = more.getBoundingClientRect();
    const bundleBox = bundle.getBoundingClientRect();
    return {
      moreIndex: indexOf(more),
      bundleIndex: indexOf(bundle),
      moreTop: moreBox.top,
      bundleTop: bundleBox.top,
    };
  });
  expect(layout).toBeTruthy();
  expect(layout.moreIndex).toBeLessThan(layout.bundleIndex);
  expect(layout.moreTop).toBeLessThan(layout.bundleTop);
}

export async function assertNoOrphanNearbyDistanceLabels(page) {
  const orphans = await page.evaluate(() => {
    const root = document.querySelector('[data-festival-section="nearAttractions"]');
    if (!root) return [];

    const listBandHasVisibleRow = (bandLi) => {
      let sib = bandLi.nextElementSibling;
      while (sib) {
        if (
          sib.matches?.('[data-nearby-attraction-row]') &&
          !sib.classList.contains('hidden')
        ) {
          return true;
        }
        const row = sib.querySelector?.('[data-nearby-attraction-row]');
        if (row && !row.classList.contains('hidden')) return true;
        if (sib.querySelector?.('[data-nearby-distance-band]')) return false;
        sib = sib.nextElementSibling;
      }
      return false;
    };

    const cardBandHasVisibleCard = (groupEl) => {
      const cards = [...groupEl.querySelectorAll('[data-nearby-photo-card]')].filter(
        (card) => !card.closest('.hidden'),
      );
      const rows = [...groupEl.querySelectorAll('[data-nearby-attraction-row]')].filter(
        (row) => !row.classList.contains('hidden'),
      );
      return cards.length + rows.length > 0;
    };

    const issues = [];
    for (const band of root.querySelectorAll('[data-nearby-distance-band]')) {
      const li = band.closest('li');
      if (li && !listBandHasVisibleRow(li)) {
        issues.push(band.textContent?.trim() || 'list-band');
      }
    }
    for (const group of root.querySelectorAll('[data-nearby-group][data-band]')) {
      if (!cardBandHasVisibleCard(group)) {
        const title = group.querySelector('[data-nearby-group-title]');
        issues.push(title?.textContent?.trim() || 'card-band');
      }
    }
    return issues;
  });
  expect(orphans).toEqual([]);
}

export async function expandNearbySightsFully(page) {
  const total = await page.evaluate(() => {
    const sheet = document.querySelector('[role="dialog"]');
    if (!sheet?.dataset?.nearbyRestJson) return 0;
    return JSON.parse(sheet.dataset.nearbyRestJson).length;
  });
  let visible = Number(
    await page.evaluate(
      () => document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || '0',
    ),
  );
  let guard = 0;
  while (visible < total && guard < 12) {
    const more = page.locator('[data-festival-near-scenic-more]');
    if ((await more.count()) === 0) break;
    const prev = visible;
    await assertNoOrphanNearbyDistanceLabels(page);
    await clickNearScenicMore(page);
    await page.waitForFunction(
      (p) =>
        Number(document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || 0) > p,
      prev,
      { timeout: 20_000 },
    );
    visible = Number(
      await page.evaluate(
        () => document.querySelector('[role="dialog"]')?.dataset?.nearbyRestVisible || '0',
      ),
    );
    guard += 1;
    await assertNoOrphanNearbyDistanceLabels(page);
  }
  return { total, visible };
}