import assert from 'node:assert/strict';
import { test } from 'node:test';
import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';
import {
  mergeMooniKoreaFestivalReply,
  polishFestivalModelReply,
  stripMooniUiChipLabels,
} from '../../src/shared/korea/mooniKoreaFestivalAssist.js';
import { getMooniModelMarkdownForRender } from '../../src/pages/Home/lib/mooniModelMessageText.js';
import { escapeMicromarkBoldParentheses } from '../../src/utils/mooniMarkdownBoldParens.js';
import { sanitizeMooniModelReply } from '../../src/utils/mooniReplySanitizer.js';

const HUB_LINK_KO = '[GATEO 축제 목록](https://www.gateo.kr/korea/)';
const DETAIL_URL = 'https://www.gateo.kr/korea/?festival=4185155';
const GANGNEUNG_TITLE = '2026 강릉 로컬 푸드 팝업스토어';

const GANGWON_MODEL_REPLY = [
  '강원도 겨울 축제예요.',
  '• **[평창송어축제]** (12/31~1/1)',
  '• **[태백산눈축제]** (1/8~2/9)',
  '• **[대관령눈꽃축제]** (1/9~1/31)',
  '• **[인제빙어축제]** (1/16~2/14)',
  `• **[${GANGNEUNG_TITLE}](${DETAIL_URL})** (12/1~12/27)`,
].join('\n');

const CANDIDATE = {
  title: GANGNEUNG_TITLE,
  periodLabel: '12/1~12/27',
  url: DETAIL_URL,
  contentId: '4185155',
};

function renderHtml(markdown) {
  return micromark(markdown, {
    extensions: [gfm()],
    htmlExtensions: [gfmHtml()],
  });
}

test('굵은 축제명 **[이름]** 은 칩 스크러버가 **** 로 지우지 않는다', () => {
  const polished = polishFestivalModelReply(GANGWON_MODEL_REPLY, {
    locale: 'ko',
    userText: '강원도 겨울 축제',
  });
  assert.match(polished, /평창송어축제/);
  assert.match(polished, /태백산눈축제/);
  assert.match(polished, /대관령눈꽃축제/);
  assert.match(polished, /인제빙어축제/);
  assert.doesNotMatch(polished, /\*\*\*\*/);

  const stripped = stripMooniUiChipLabels('• **[평창송어축제]** (12/31~1/1)');
  assert.match(stripped, /평창송어축제/);
  assert.doesNotMatch(stripped, /\*\*\*\*/);

  const sanitized = sanitizeMooniModelReply('• **[평창송어축제]** (12/31~1/1)').text;
  assert.match(sanitized, /평창송어축제/);
  assert.doesNotMatch(sanitized, /\*\*\*\*/);

  const rendered = getMooniModelMarkdownForRender(polished, {
    stripPhantomTicketMention: true,
  });
  assert.match(rendered, /평창송어축제/);
  assert.doesNotMatch(rendered, /\*\*\*\*/);
});

test('칩 대괄호 라벨은 그대로 제거한다', () => {
  assert.equal(stripMooniUiChipLabels('끝 [출발 전 준비] [교통 · 티켓]'), '끝');
  assert.equal(
    stripMooniUiChipLabels('[강릉행 KTX 노선 확인] [강릉 숙소 추천 리스트]'),
    '',
  );
});

test('**[텍스트](URL)** 와 [**텍스트**](URL) 는 클릭 가능한 링크로 렌더된다', () => {
  const boldWrapped = `• **[${GANGNEUNG_TITLE}](${DETAIL_URL})** (12/1~12/27)`;
  const boldInside = `• [**${GANGNEUNG_TITLE}**](${DETAIL_URL}) (12/1~12/27)`;

  const escaped = escapeMicromarkBoldParentheses(boldWrapped);
  assert.equal(escaped.includes('\\('), false);
  assert.match(escaped, /\[2026 강릉 로컬 푸드 팝업스토어\]\(https:\/\/www\.gateo\.kr\/korea\/\?festival=4185155\)/);

  for (const raw of [boldWrapped, boldInside]) {
    const md = getMooniModelMarkdownForRender(raw, { stripPhantomTicketMention: true });
    assert.equal(md.includes('\\('), false, raw);
    const html = renderHtml(md);
    assert.match(html, /<a href="https:\/\/www\.gateo\.kr\/korea\/\?festival=4185155"/);
    assert.match(html, /<strong>/);
    assert.match(html, new RegExp(GANGNEUNG_TITLE));
    assert.doesNotMatch(html, /\[2026 강릉 로컬 푸드 팝업스토어\]\(/);
  }

  assert.equal(
    escapeMicromarkBoldParentheses('**강릉(강원)** 축제'),
    '**강릉\\(강원\\)** 축제',
  );
});

test('상세 링크만 있어도 축제 홈 목록 링크를 붙이고, 이미 있으면 중복하지 않는다', () => {
  const merged = mergeMooniKoreaFestivalReply(GANGWON_MODEL_REPLY, {
    candidates: [CANDIDATE],
    userText: '강원도 겨울 축제',
    locale: 'ko',
  });
  assert.match(merged, /\?festival=4185155/);
  assert.match(merged, /\[GATEO 축제 목록\]\(https:\/\/www\.gateo\.kr\/korea\/\)/);
  assert.equal((merged.match(/https:\/\/www\.gateo\.kr\/korea\/\)/g) || []).length, 1);

  const already = mergeMooniKoreaFestivalReply(`${GANGWON_MODEL_REPLY}\n\n${HUB_LINK_KO}`, {
    candidates: [CANDIDATE],
    userText: '강원도 겨울 축제',
    locale: 'ko',
  });
  assert.equal((already.match(/\[GATEO 축제 목록\]/g) || []).length, 1);

  const withList = mergeMooniKoreaFestivalReply('강원도 겨울 축제예요.', {
    candidates: [CANDIDATE],
    userText: '강원도 겨울 축제',
    locale: 'ko',
  });
  assert.match(withList, /\[GATEO 축제 목록\]\(https:\/\/www\.gateo\.kr\/korea\/\)/);

  const english = mergeMooniKoreaFestivalReply(`See [${GANGNEUNG_TITLE}](${DETAIL_URL}).`, {
    candidates: [CANDIDATE],
    userText: 'Gangwon winter festival',
    locale: 'en',
    isFestivalQuestion: true,
  });
  assert.match(english, /\[GATEO festival list\]\(https:\/\/www\.gateo\.kr\/korea\/\)/);
});
