# 국내 장소 중 place_chat_intro가 비어 투어 대체 글이 나오는 수

## 수

- 대상 국내 장소 **1353**
- 읽을 수 있는 `place_chat_intro`가 있는 장소 **109**
- 비어 있어 사람 세션이 아니거나 생성이 실패하면 투어 대체 글이 나오는 장소 **1244**

사람 세션에서 개요를 만드는 동안에는 이 1244곳도 투어 문장을 먼저 보여 주지 않는다. 생성이 실패하거나 봇·SSR일 때만 투어 문장이 나온다.

## 방법

- 대상: `cityAttractionHubs`의 국내 허브 명소와 `koreaScenicSpots.json`의 국내 명소. 같은 소개 키는 한 곳으로 센다.
- 키: `buildPlaceChatIntroKeys(location, 'ko')`.
- 조회: `GET /rest/v1/place_chat_intro?select=destination_key,summary` 만. 40개씩. anon 키. insert, update, rpc, DDL 없음.
- 읽을 수 있음: `isPlaceChatIntroSummaryAccepted` (40자 이상, 문장 끝, 주소·제어문자 없음).
- 스크립트: `scripts/gat210-count-domestic-tour-fallback.mjs`

## 예

비어 있는 곳: 외옹치해수욕장, 설악산 권금성, 아바이마을, 속초등대전망대, 대포항, 청초호, 범바위, 청대산, 조도, 설악해맞이공원, 학무정, 홍대.

이미 소개가 있는 장소(프라하 같은 해외 포함)는 이 국내 집계에 넣지 않았고, 화면의 기존 문장은 바꾸지 않는다.
