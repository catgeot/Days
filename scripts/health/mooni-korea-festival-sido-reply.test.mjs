import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildMooniKoreaFestivalSystemHint,
  mergeMooniKoreaFestivalReply,
  selectMooniKoreaFestivalCandidates,
  selectMooniKoreaFestivalUpcomingFallback,
} from '../../src/shared/korea/mooniKoreaFestivalAssist.js';

const NOW = new Date('2026-12-19T12:00:00+09:00');

const ITEMS = [
  {
    contentId: '101',
    title: '평창송어축제',
    eventStartDate: '20261218',
    eventEndDate: '20261228',
    addr1: '강원특별자치도 평창군',
  },
  {
    contentId: '102',
    title: '태백산눈축제',
    eventStartDate: '20270120',
    eventEndDate: '20270125',
    addr1: '강원특별자치도 태백시',
  },
  {
    contentId: '201',
    title: '전주한옥마을축제',
    eventStartDate: '20261220',
    eventEndDate: '20261222',
    addr1: '전북특별자치도 전주시',
  },
  {
    contentId: '301',
    title: '보령머드축제',
    eventStartDate: '20261221',
    eventEndDate: '20261223',
    addr1: '충청남도 보령시',
  },
  {
    contentId: '401',
    title: '안동국제탈춤페스티벌',
    eventStartDate: '20261221',
    eventEndDate: '20261224',
    addr1: '경상북도 안동시',
  },
  {
    contentId: '501',
    title: '대구약령시축제',
    eventStartDate: '20261220',
    eventEndDate: '20261222',
    addr1: '대구광역시 중구',
  },
  {
    contentId: '601',
    title: '해운대빛축제',
    eventStartDate: '20261220',
    eventEndDate: '20261231',
    addr1: '부산광역시 해운대구',
  },
  {
    contentId: '701',
    title: '강릉커피축제',
    eventStartDate: '20261220',
    eventEndDate: '20261222',
    addr1: '강원특별자치도 강릉시',
  },
  {
    contentId: '801',
    title: '제주들불축제',
    eventStartDate: '20261220',
    eventEndDate: '20261222',
    addr1: '제주특별자치도 제주시',
  },
];

function ids(candidates) {
  return candidates.map((c) => c.contentId).sort();
}

test('시도 힌트 — 강원도·전라북도·충남·경북은 /korea 시도 코드로 매칭', () => {
  const gangwonWinter = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '강원도 겨울 축제',
    now: NOW,
  });
  assert.deepEqual(ids(gangwonWinter.candidates), ['101', '701']);

  const gangwonLateDec = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '12월 말 강원도 축제 추천해줘',
    now: NOW,
  });
  assert.deepEqual(ids(gangwonLateDec.candidates), ['101', '701']);

  const jeonbuk = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '전라북도 축제',
    now: NOW,
  });
  assert.deepEqual(ids(jeonbuk.candidates), ['201']);

  const chungnam = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '충남 축제',
    now: NOW,
  });
  assert.deepEqual(ids(chungnam.candidates), ['301']);

  const gyeongbuk = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '경북 축제',
    now: NOW,
  });
  assert.deepEqual(ids(gyeongbuk.candidates), ['401']);

  const jeju = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '제주도 축제',
    now: NOW,
  });
  assert.deepEqual(ids(jeju.candidates), ['801']);
});

test('대구 축제는 해운대구를 섞지 않고, 강릉은 부분 문자열 매칭을 유지', () => {
  const daegu = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '대구 축제',
    now: NOW,
  });
  assert.deepEqual(ids(daegu.candidates), ['501']);
  assert.equal(
    daegu.candidates.some((c) => String(c.addr || '').includes('해운대구')),
    false,
  );

  const gangneung = selectMooniKoreaFestivalCandidates(ITEMS, {
    userText: '강릉 축제',
    now: NOW,
  });
  assert.deepEqual(ids(gangneung.candidates), ['701']);
});

test('강원도 upcomingFallback도 시도 코드로 고른다', () => {
  const fallback = selectMooniKoreaFestivalUpcomingFallback(ITEMS, {
    userText: '이번 주 강원도 축제',
    now: NOW,
  });
  assert.equal(
    fallback.candidates.every((c) => String(c.addr || '').includes('강원')),
    true,
  );
  assert.equal(
    fallback.candidates.some((c) => c.contentId === '102'),
    true,
  );
});

test('기간만·해외 축제 질문은 국내 0건 고정 문구로 덮어쓰지 않는다', () => {
  for (const userText of ['12월 말 축제 추천해줘', '파리 축제 추천해줘', '삿포로 눈축제 언제야?']) {
    const picked = selectMooniKoreaFestivalCandidates(ITEMS, { userText, now: NOW });
    const ai = `${userText}에 대한 모델 답변`;
    const merged = mergeMooniKoreaFestivalReply(ai, {
      candidates: picked.candidates,
      userText,
      locale: 'ko',
      now: NOW,
      scopedFestivalEnabled: true,
      upcomingFallback: [],
    });
    assert.match(merged, new RegExp(ai.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.doesNotMatch(merged, /GATEO가 확인한 축제 중/);
    assert.doesNotMatch(merged, /겹치는 행사는 없어요/);
  }
});

test('후보 0건이면 AI 답변을 유지하고 GATEO 확인 축제 후속 블록을 붙인다', () => {
  const ai = '파리에서는 겨울 빛 축제 분위기를 소개할게요.';
  const merged = mergeMooniKoreaFestivalReply(ai, {
    candidates: [],
    userText: '파리 축제 추천해줘',
    locale: 'ko',
    now: NOW,
    scopedFestivalEnabled: true,
    upcomingFallback: [
      {
        title: '태백산눈축제',
        periodLabel: '1.20~1.25',
        url: 'https://www.gateo.kr/korea/?festival=102',
      },
    ],
  });
  assert.match(merged, /파리에서는 겨울 빛 축제 분위기를 소개할게요/);
  assert.match(merged, /GATEO가 날짜를 확인한 축제/);
  assert.match(merged, /태백산눈축제/);
  assert.match(merged, /\[GATEO 축제 목록\]\(https:\/\/www\.gateo\.kr\/korea\/\)/);
  assert.doesNotMatch(merged, /겹치는 행사는 없어요/);
});

test('축제 힌트는 목록 가두기를 풀고 URL 날조 금지는 유지한다', () => {
  const hint = buildMooniKoreaFestivalSystemHint({
    userText: '강원도 겨울 축제',
    items: ITEMS,
    locale: 'ko',
    now: NOW,
  });
  assert.match(hint, /아는 범위에서 축제와 분위기를 자유롭게 소개/);
  assert.match(hint, /올해 날짜·연도는 단정하지 말고/);
  assert.match(hint, /없는 URL을 지어내지 않는다/);
  assert.doesNotMatch(hint, /아래 목록에 있는 축제만/);
  assert.doesNotMatch(hint, /겹치는 행사가 없습니다/);
  assert.match(hint, /평창송어축제|강릉커피축제/);
});
