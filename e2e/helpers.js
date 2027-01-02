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
