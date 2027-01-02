import { expect } from '@playwright/test';

/** @typedef {import('@playwright/test').Page} Page */

export const AI_ERROR_PATTERN =
  /AI 사용량 한도|일시적으로 바쁩니다|통신에 실패|설정 오류|usage limit|temporarily busy|connection failed|configuration error/i;

/**
 * MOONi FAB 말풍선·인트로가 있으면 닫는다.
 * @param {Page} page
 */
export async function dismissMooniHintIfPresent(page) {
  const closeHint = page.getByRole('button', {
    name: /말풍선 닫기|Close hint bubble/i,
  });
  if (await closeHint.isVisible({ timeout: 3000 }).catch(() => false)) {
    await closeHint.click();
  }
}

/**
 * MOONi 채팅 1턴 — 모델 응답 또는 S3 에러 문구 중 하나를 기다린다.
 * @param {Page} page
 * @param {string} [message]
 */
export async function mooniOneChatTurn(page, message = '안녕') {
  await dismissMooniHintIfPresent(page);

  await page
    .getByRole('button', {
      name: /MOONi와 대화하기|Chat with MOONi/i,
    })
    .click();
  await expect(page.getByLabel(/채팅 닫기|Close chat/i)).toBeVisible({ timeout: 20_000 });

  // 칩 도크가 켜지면 placeholder "메시지 입력..." 인풋은 hidden.
  // 보이는 칸은 placeholder "직접 입력…"이고 accessible name은 title("메시지 입력...").
  // getByPlaceholder는 hidden 칸만 잡아 fill이 180s 타임아웃된다. role은 hidden을 제외한다.
  const input = page.getByRole('textbox', {
    name: /메시지 입력|직접 입력|Type a message|Type directly/i,
  });
  await expect(input).toBeVisible({ timeout: 20_000 });
  await input.fill(message);
  const chatForm = input.locator('xpath=ancestor::form[1]');
  const sendButton = chatForm.getByRole('button', { name: /전송|Send/i });
  if (await sendButton.isVisible({ timeout: 2000 }).catch(() => false)) {
    await sendButton.click();
  } else {
    await chatForm.locator('button[type="submit"]').click();
  }
}

/**
 * 장소 화면: 플로팅 세로 툴바 없음 · 헤더 ☰ 통합 메뉴 트리거 보임.
 * @param {Page} page
 * @param {{ timeout?: number }} [opts]
 */
export async function expectPlaceSitemapMenuWithoutFloatingToolbar(page, opts = {}) {
  const timeout = opts.timeout ?? 45_000;
  await expect(page.getByTestId('place-floating-toolbar')).toHaveCount(0);
  await expect(page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first()).toBeVisible({
    timeout,
  });
}

/**
 * 장소 통합 메뉴: 공유·홈·EN과 접힘(^)이 같은 줄 · 각 버튼 40px 이상.
 * @param {Page} page
 */
export async function expectPlaceSitemapMenuTopRowLayout(page) {
  const metrics = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="home-sitemap-menu-top-row"]');
    if (!row) return { ok: false, reason: 'no-top-row' };
    const pickBox = (testId) => {
      const root = document.querySelector(`[data-testid="${testId}"]`);
      if (!root) return null;
      const btn =
        root instanceof HTMLButtonElement
          ? root
          : root.querySelector('button')
            ?? root.querySelector('.home-sitemap-menu-close');
      if (!(btn instanceof HTMLElement)) return null;
      const r = btn.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return r;
    };
    const closeBtn = row.querySelector('.home-sitemap-menu-close');
    const closeR =
      closeBtn instanceof HTMLElement ? closeBtn.getBoundingClientRect() : null;
    const ids = [
      'home-sitemap-menu-place-share',
      'home-sitemap-menu-place-home',
      'home-sitemap-menu-place-locale',
    ];
    const boxes = ids.map((id) => ({ id, box: pickBox(id) }));
    if (!closeR || boxes.some((b) => !b.box)) {
      return { ok: false, reason: 'missing-controls', boxes, close: !!closeR };
    }
    const midY = (r) => (r.top + r.bottom) / 2;
    const closeMid = midY(closeR);
    const yDeltas = boxes.map((b) => Math.abs(midY(b.box) - closeMid));
    const minSize = [...boxes.map((b) => Math.min(b.box.width, b.box.height)), Math.min(closeR.width, closeR.height)];
    const ordered = [...boxes.map((b) => b.box), closeR];
    const horizontalGaps = [];
    for (let i = 0; i < ordered.length - 1; i += 1) {
      horizontalGaps.push(ordered[i + 1].left - ordered[i].right);
    }
    let maxHorizontalOverlap = 0;
    for (let i = 0; i < ordered.length; i += 1) {
      for (let j = i + 1; j < ordered.length; j += 1) {
        const overlap =
          Math.min(ordered[i].right, ordered[j].right) - Math.max(ordered[i].left, ordered[j].left);
        if (overlap > maxHorizontalOverlap) maxHorizontalOverlap = overlap;
      }
    }
    return {
      ok: true,
      yDeltas,
      maxYDelta: Math.max(...yDeltas),
      minSize: Math.min(...minSize),
      horizontalGaps,
      minHorizontalGap: Math.min(...horizontalGaps),
      maxHorizontalOverlap,
      sizes: {
        close: { w: closeR.width, h: closeR.height },
        share: { w: boxes[0].box.width, h: boxes[0].box.height },
        home: { w: boxes[1].box.width, h: boxes[1].box.height },
        locale: { w: boxes[2].box.width, h: boxes[2].box.height },
      },
    };
  });
  expect(metrics.ok, JSON.stringify(metrics)).toBe(true);
  expect(metrics.maxYDelta).toBeLessThanOrEqual(4);
  expect(metrics.minSize).toBeGreaterThanOrEqual(40);
  expect(metrics.maxHorizontalOverlap).toBeLessThanOrEqual(0);
  expect(metrics.minHorizontalGap).toBeGreaterThanOrEqual(0);
  expect(metrics.minHorizontalGap).toBeGreaterThanOrEqual(4);
}
