# GAT-210 결과

한 PR에 1–6을 넣었다. 기본은 켜져 있고, 기능 플래그는 없다. 브라우저 확인은 Playwright(Chromium)로 했고, Supabase 쓰기·rpc POST는 테스트 라우트에서 로컬 응답으로 막아 운영 DB에 쓰지 않았다.

## 판정

| 항목 | 판정 | 화면에서 확인한 것 |
| --- | --- | --- |
| 1. 국내 첫 방문 개요 | PASS | 사람 세션에서 공산성 개요를 만드는 동안 회색 줄만 보이고, `GAT210_TOUR_OVERVIEW_MARKER` 투어 문장은 없다. 생성이 끝나면 무니 문장이 그 자리에 들어온다. 생성이 실패하면 그때 투어 문장이 보인다. 봇 세션은 생성 요청 없이 투어 문장을 바로 보여 준다. |
| 2. 로딩 높이와 1280 안내 문장 | PASS | 390 경포에서 아래 명소 카드(`place-scenic-gateway`) top은 로딩 854px → 본문 727px, 차이 **-127px**. 이전에 재현됐던 아래 방향 약 490px 이동은 없다. 한 문장보다 짧은 글이 와도 로딩 높이를 붙잡지 않아 문장 아래 빈칸을 남기지 않는다. 홈 말풍선은 「주변 맛집·숙소」 칩과 겹치지 않는다. 1280 로딩은 회색 줄이고, 「이 장소에 대한 정보가 업데이트 중입니다」는 없다. |
| 3. 치안 아래 빈 공간 | PASS | 원인 둘. 가로 약 180px 회색 막대는 리뷰 개수를 모를 때 나오던 다녀온 이야기 압축 스켈레톤이다. 리뷰 조회가 끝나면 블로그가 아직 불러오는 중이어도 막대를 치운다. 치안과 다음 블록 사이 약 120px은 그 막대가 아니라 주제 목록의 `pb-20`(80px)이었다. `pb-20`을 뺐다. 390 사이판에서 치안 행 아래부터 다음 블록까지는 **20px**이다. |
| 4. 탐색 | PASS | 1280에서 닫기(X)의 세로 중심이 검색창(`md:h-10`)과 ±8px 안이다. 영어 결과 제목은 한글 템플릿 대신 영어다. 390 영어 힌트는 `e.g. Paris, Sokcho, Eiffel`이고, 입력칸 너비 안에 들어간다. |
| 5. 빈 소개 집계 | PASS | 읽기 전용. 수치는 `FINDINGS.md`. |
| 6. 현지 정보 주제 스크롤 | PASS | 한 번에 하나만 펼치는 동작은 그대로다. 주제를 열면 그 제목 top이 고정 헤더·탭 줄 아래 기준(앵커+4px)에서 ±8px 안이다. 사이판에서 아래 주제(치안), 위 주제(입국), 맨 위 주제를 각각 확인했다. 아이투타키에서 아래 주제도 같은 기준이다. 펼친 뒤 220ms에 한 번 더 맞춘다. 본문을 「더보기」로 접지 않는다. |

## 2번 카드 y

| | top (px) |
| --- | --- |
| 로딩 중 명소 카드 | 854 |
| 본문이 들어온 뒤 | 727 |
| 차이 | -127 |

차이는 로딩 상자가 이 확인용 본문보다 조금 커서 카드가 위로 붙은 값이다. 아래로 밀리던 약 490px과는 다르다.

## 3번 간격 원인

- 압축 스켈레톤 (`data-visit-story-skeleton="compact"`, 약 180×32): 리뷰가 아직이고 개수를 모를 때. 리뷰가 0건으로 끝나거나 로딩이 끝나면 사라진다.
- 치안 아래 큰 간격: 주제 목록 `pb-20`. 다른 구역 간격은 `mb-5`(20px) 수준이다. 수정 후 사이판 치안 → 다음 블록 **20px**. 스크롤 중 치안 오른쪽 빨간 ••• 는 그대로 둔다.

## 6번

현지 정보 주제는 계속 하나만 열린다. 아래 주제를 열면 위 주제가 닫힌 뒤의 높이로 제목을 헤더·탭 바로 아래에 둔다. 이미 그 위치(±8px)면 스크롤하지 않아 맨 위 주제가 튀지 않는다.

## 캡처

390 폭은 390px이다.

- `gongsan-390-generating.png` 공산성 생성 중
- `gongsan-390-moony.png` 공산성 무니 문장
- `gongsan-390-failed.png` 공산성 생성 실패 후 투어 문장
- `gongsan-390-bot.png` 공산성 봇
- `gongsan-1280-bot.png` 1280 봇
- `gyeongpo-390-loading.png` 경포 로딩
- `gyeongpo-390-text.png` 경포 본문
- `gyeongpo-1280-loading.png` 1280 회색 줄
- `gyeongpo-1280-text.png` 1280 본문
- `saipan-390-before-lower-topic.png` 사이판 아래 주제 열기 전
- `saipan-390-after-lower-topic.png` 사이판 아래 주제 연 뒤
- `aitutaki-390-before-lower-topic.png` 아이투타키 열기 전
- `aitutaki-390-after-lower-topic.png` 아이투타키 연 뒤
- `explore-1280-close.png` 1280 탐색 닫기
- `explore-390-en-placeholder.png` 영어 힌트
- `explore-390-en-title.png` 영어 결과 제목

## 검사

- `scripts/health/gat210-place-overview.test.mjs` PASS
- `scripts/health/place-gallery-overview-fallback.test.mjs` PASS
- `scripts/health/place-review-count-probe.test.mjs` PASS
- `scripts/health/place-visit-stories-slug-gate.test.mjs` PASS
- `scripts/health/place-desktop-left-info.test.mjs` PASS
- `npx playwright test -c playwright.config.gat210.js --project=gat210-390` 해당 390 항목 PASS
- `npx playwright test -c playwright.config.gat210.js --project=gat210-1280` 해당 1280 항목 PASS
