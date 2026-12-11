# 무니 여행지 개요 저장 전 검사

기준은 `origin/main` `13bb5d5e061bd46c6179d97225ce5badd1ff7a20`이에요. 앱 코드만 바꿨고, RPC·표·마이그레이션은 없어요.

## 검사

`src/pages/Home/lib/placeChatIntroGuard.js`의 `assessPlaceChatIntroSummary`가 저장 전에 세 가지를 봐요.

1. 개요에 그 여행지 이름(한·영) 또는 나라가 따로 있는지. «해파리» 안의 파리, «일본어» 안의 일본처럼 단어 안에 끼인 경우는 지명으로 치지 않아요.
2. 다른 도시를 주어로 설명하지 않는지. 여행지 이름이 본문에 있으면 상위 도시·비유가 나와도 통과해요. 이름은 없고 나라만 있는데 주어가 다른 등록 도시이면 떨어져요.
3. 이미 아는 다른 행과 문장이 같지 않은지. `완도 상왕봉`과 `대한민국 완도 상왕봉`처럼 마지막 지명이 같은 키는 같은 장소로 봐요.

## 저장

`ensurePlaceChatIntroForLocation`이 검사에 떨어지면 `save_place_chat_intro`를 부르지 않아요. 다시 만드는 상한은 첫 시도를 포함해 **3번**(재생성 2번)이에요. 상수 `PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS`. 끝까지 떨어지면 저장하지 않고 `null`을 돌려, 지금 화면의 기본 설명(여행지 문장 또는 빈 상태)이 남아요. 모델이 빈 글을 주면 예전처럼 그 자리에서 멈춰요.

`placeIntroLocked.js`는 화면의 정적 요약을 무니 개요가 덮지 못하게 하는 목록이에요. 잠긴 장소(`singapore`·`khao-lak` 포함)도 저장 전에 같은 검사와 재생성 상한 3번을 거쳐요. `prebuild`가 에디토리얼 슬러그를 동기화하면 잠금 수가 늘어나고, 그때 `singapore`도 목록에 들어가요.

## 이번 범위 밖

읽을 때 걸러 바꾸기, 교체 RPC, «잘못됐어요» 표시, 운영 DB 쓰기는 하지 않았어요.

## 확인

- `npm run build` PASS 직후 `npm run test:health` — 2252 pass, fail 0. 이어서 `smoke:place-gallery-persist` PASS. `prebuild`가 바꾼 sitemap·RSS·에디토리얼 JSON은 커밋하지 않고 되돌렸어요.
- 가드 테스트 11개: 싱가포르+도쿄 문단 실패, 싱가포르 임시 문장 통과, 필리핀 클락 통과, 아유타야·우붓·부에노스아이레스·도톤보리·미시소가·폰페이 통과, 재시도 3회·저장 0회. 잠금 장소 `singapore`·`khao-lak`도 도쿄 문단은 저장 0·생성 3. 잠금 개수는 고정하지 않고 `khao-lak`·`cairo`·`paris` 포함만 확인해요.
- Playwright `e2e/place-intro-over-ssot.spec.js` — 390 프로젝트 4 passed(다른 도시 문단은 저장 0, 생성 3, 야프 기본 문장 유지), 1280 프로젝트 2 passed. 이 프로젝트의 baseURL은 로컬 Vite(`127.0.0.1:5193`)로 고정했어요. 워커가 설정을 다시 읽을 때 argv에 스펙 이름이 없어, 플래그에만 기대면 프로덕션 HTML을 열어요.
- 헬스 스모크 `place_chat_intro wrong city`(P0-7)는 같은 검사로 저장된 행을 봐요. 자동 실패는 같은 글자의 지명·나라가 본문에 없는 경우와, 다른 장소 행과 문장이 같은 경우예요. 영문 키·한글 본문처럼 글자가 다르면 경고만 남겨요.
