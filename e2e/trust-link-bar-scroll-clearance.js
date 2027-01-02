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