import { expect } from '@playwright/test';

export async function expectHomeMonthlyPhotoFrame(card) {
  const report = await card.evaluate((root) => {
    const frames = [...root.querySelectorAll('[data-monthly-photo-frame]')];
    const ratios = frames.map((el) => {
      const box = el.getBoundingClientRect();
      return box.height > 0 ? box.width / box.height : 0;
    });
    const textBelow = frames.every((frame) => {
      const band = frame.parentElement?.querySelector('[data-testid="home-watch-caption-band"]');
      if (!band) return false;
      return frame.getBoundingClientRect().bottom <= band.getBoundingClientRect().top + 1;
    });
    return { count: frames.length, ratios, textBelow };
  });
  expect(report.count).toBeGreaterThan(0);
  for (const ratio of report.ratios) {
    expect(ratio).toBeGreaterThan(1.7);
    expect(ratio).toBeLessThan(1.85);
  }
  expect(report.textBelow).toBe(true);
}
