import { expect } from './fixtures.js';

export function boxesOverlap(a, b, tolerance = 1) {
  if (!a || !b || a.width < 1 || b.width < 1) return false;
  return (
    a.left < b.right - tolerance
    && a.right > b.left + tolerance
    && a.top < b.bottom - tolerance
    && a.bottom > b.top + tolerance
  );
}

export async function readVisibleBox(locator) {
  if ((await locator.count()) === 0) return null;
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
  });
}

/** Scroll primary page scroller to the bottom (best-effort). */
export async function scrollPageToEnd(page) {
  await page.evaluate(async () => {
    const scrollers = [...document.querySelectorAll('main, [data-logbook-main-scroll], .overflow-y-auto')]
      .filter((el) => el instanceof HTMLElement)
      .map((el) => ({
        el,
        max: Math.max(0, el.scrollHeight - el.clientHeight),
      }))
      .sort((a, b) => b.max - a.max);
    const target = scrollers[0]?.el;
    if (target) {
      target.scrollTop = target.scrollHeight;
    } else {
      window.scrollTo(0, document.documentElement.scrollHeight);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/**
 * Last meaningful block in the scroll root — skip fixed chrome / trust bar.
 */
export async function readLastContentBox(page) {
  return page.evaluate(() => {
    const trust = document.querySelector('[data-testid="home-about-row"]');
    const trustRect = trust?.getBoundingClientRect();
    const trustTop = trustRect?.height ? trustRect.top : window.innerHeight;

    const scrollers = [...document.querySelectorAll('main, [data-logbook-main-scroll], .overflow-y-auto')]
      .filter((el) => el instanceof HTMLElement)
      .map((el) => ({
        el,
        max: Math.max(0, el.scrollHeight - el.clientHeight),
      }))
      .sort((a, b) => b.max - a.max);
    const root = scrollers[0]?.el ?? document.documentElement;

    const candidates = [...root.querySelectorAll('p, li, article, h1, h2, h3, button, a, section, div')]
      .filter((node) => {
        if (!(node instanceof HTMLElement)) return false;
        if (node.closest('[data-testid="home-about-row"]')) return false;
        if (node.closest('footer, header, nav')) return false;
        const style = getComputedStyle(node);
        if (style.position === 'fixed' || style.visibility === 'hidden' || style.display === 'none') {
          return false;
        }
        const text = (node.innerText || '').trim();
        if (text.length < 2 && !node.querySelector('img')) return false;
        const r = node.getBoundingClientRect();
        if (r.width < 24 || r.height < 8) return false;
        if (r.bottom > trustTop + 2) return false;
        return true;
      });

    let best = null;
    for (const node of candidates) {
      const r = node.getBoundingClientRect();
      if (!best || r.bottom > best.bottom) {
        best = {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
          tag: node.tagName,
        };
      }
    }
    return best;
  });
}

/** GAT-394 — .page-scroll-end-pad carries end spacing; main must not add clearance too. */
export async function assertPageScrollEndPadNotStacked(page, { label }) {
  const trust = page.locator('[data-testid="home-about-row"]:visible').first();
  await expect(trust, `${label}: trust bar visible`).toBeVisible({ timeout: 25_000 });
  await scrollPageToEnd(page);

  const metrics = await page.evaluate(() => {
    const pad = document.querySelector('.page-scroll-end-pad');
    const main = pad?.closest('main');
    if (!pad || !main) return null;
    const padPb = parseFloat(getComputedStyle(pad).paddingBottom) || 0;
    const mainPb = parseFloat(getComputedStyle(main).paddingBottom) || 0;
    const articles = [...main.querySelectorAll('article')];
    const last = articles[articles.length - 1];
    if (!last) return null;
    const mainRect = main.getBoundingClientRect();
    const lastRect = last.getBoundingClientRect();
    const gapBelowLast = mainRect.bottom - lastRect.bottom;
    return { padPb, mainPb, gapBelowLast };
  });

  expect(metrics, `${label}: page-scroll-end-pad in scroll main`).toBeTruthy();
  expect(
    metrics.mainPb,
    `${label}: main padding-bottom must not add trust clearance on top of pad`,
  ).toBeLessThanOrEqual(21);
  const clearanceProbe = await page.evaluate(() => {
    const el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.visibility = 'hidden';
    el.style.paddingBottom = 'var(--gateo-trust-link-bar-clearance)';
    document.body.appendChild(el);
    const clearancePx = parseFloat(getComputedStyle(el).paddingBottom) || 0;
    el.remove();
    return clearancePx;
  });
  const extraBelowPad = metrics.gapBelowLast - metrics.padPb;
  expect(
    extraBelowPad,
    `${label}: gap below last card should not include stacked main clearance (pad-only)`,
  ).toBeLessThanOrEqual(16);
  expect(
    extraBelowPad,
    `${label}: suspiciously large extra gap vs pad (double-stack)`,
  ).toBeLessThan(clearanceProbe * 0.5);
}

export async function assertHomeDesktopChatClearsTrustBar(page, { label }) {
  const trust = page.locator('[data-testid="home-about-row"]:visible').first();
  const chat = page.locator('[data-testid="home-bottom-chat"]');
  await expect(trust, `${label}: trust bar visible`).toBeVisible({ timeout: 25_000 });
  await expect(chat, `${label}: chat button visible`).toBeVisible({ timeout: 15_000 });
  const trustBox = await readVisibleBox(trust);
  const chatBox = await readVisibleBox(chat);
  expect(trustBox, `${label}: trust box`).toBeTruthy();
  expect(chatBox, `${label}: chat box`).toBeTruthy();
  expect(
    boxesOverlap(trustBox, chatBox, 1),
    `${label}: AI chat overlaps trust link bar`,
  ).toBe(false);
  expect(
    chatBox.bottom,
    `${label}: chat bottom above trust top`,
  ).toBeLessThanOrEqual((trustBox?.top ?? 0) + 1);
}

export async function assertTrustLinkBarScrollClearance(page, { label }) {
  const trust = page.locator('[data-testid="home-about-row"]:visible').first();
  await expect(trust, `${label}: trust bar visible`).toBeVisible({ timeout: 25_000 });
  await scrollPageToEnd(page);
  const trustBox = await readVisibleBox(trust);
  const contentBox = await readLastContentBox(page);
  expect(contentBox, `${label}: found scroll-end content`).toBeTruthy();
  expect(
    boxesOverlap(trustBox, contentBox, 2),
    `${label}: trust bar overlaps scroll-end content (${contentBox?.tag})`,
  ).toBe(false);
  expect(
    contentBox.bottom,
    `${label}: content bottom above trust top`,
  ).toBeLessThanOrEqual((trustBox?.top ?? 0) + 2);
}