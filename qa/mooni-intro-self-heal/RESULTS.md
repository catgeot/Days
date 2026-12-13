# 무니 여행지 개요 1차 — 읽을 때 검사

기준은 `origin/main` `d1fabba47dec2d085e7d459aa57d6c0ec026bf4a`예요. 앱이 이미 저장된 `place_chat_intro`를 읽을 때 걸러요. 표 교체 RPC·마이그레이션·운영 DB 쓰기는 없어요. 2차 설계는 `qa/mooni-intro-self-heal/MIGRATION-DRAFT.md`에만 있어요.

## 읽는 경로

`fetchIntroByExactKey`와 `localStorage` 읽기, 갤러리 `hydratePlaceGalleryOverview`가 불러온 `summary`를 `assessPlaceChatIntroSummary`로 봐요.

- 지명이 없거나(`missing_place_name`) 다른 도시가 주어이면 그 문장을 화면에 올리지 않아요.
- 그 키가 `localStorage`에 있으면 지워요.
- DB에 그 행이 있으면 다시 만들지 않아요. 화면은 여행지 SSOT `desc`로 남고, 실문장이 없으면 지금 빈 상태예요.
- 행이 아예 없으면 예전처럼 생성을 시도해요.
- 필리핀 클락, 방콕이 함께 나와도 아유타야를 설명하는 문장, 잠금 장소 카오락의 검수 문장은 통과해요. 잠금 장소의 카드 요약이 SSOT로 남는 동작은 그대로예요.

같은 문장 중복(`duplicate_summary`)은 저장할 때 다른 행과 비교해요. 읽기 경로는 그 비교를 위해 표를 다시 훑지 않아요. 이번 1차에서 가리는 유형은 지명 누락과 다른 도시 주어예요.

## 확인

- `npm run lint:ci` PASS (error 0).
- 빌드 전 `npm run test:health` — 2299 pass, fail 0. `smoke:place-gallery-persist` PASS.
- `VERCEL_ENV=production npm run build` PASS.
- 빌드 직후 `npm run test:health` — 2299 pass, fail 0. `smoke:place-gallery-persist` PASS.
- `prebuild`가 바꾼 sitemap·RSS·에디토리얼 JSON·크롤러 메타는 커밋하지 않고 되돌렸어요.
- `npm run test:place-chat-intro-keys` — 26 pass, fail 0.
- Playwright `e2e/place-intro-over-ssot.spec.js` — 7 passed. 390 프로젝트 5개(잘못된 DB 개요는 야프 기본 문장으로 폴백, 생성 0, 저장 0, 캐시 삭제, 카오락 잠금 유지). 1280 프로젝트 2개.

읽을 때 검사 단위 테스트는 싱가포르 키의 도쿄 문단과 P0-7 다섯 키(`알 수 없는 지역`, `대한민국 도담삼봉`, `France Eiffel Tower@en`, `Maldives@en`, `사하라 사막`)를 거절하고 캐시를 지워요. 필리핀 클락과 상위 도시가 나오는 아유타야는 통과해요.
