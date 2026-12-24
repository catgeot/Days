# 2026-12-24 프로젝트 일지

이전: [`2026-12-23-project-log.md`](./2026-12-23-project-log.md)

## T-69 1-A, 검수 반영

- `/blog/e/rome-travelogue` SSR 본문 테스트 실패는 미들웨어가 아니라, `node:test`가 돌기 전에 fetch mock이 풀려 live 본문 조회가 비던 테스트 문제였다. mock을 `test.after`까지 유지했다.
- 지명이 이미 있는 장소 설명은 원문을 유지한다. `/place/abu-simbel/gallery`는 160자 그대로다. `reports.updated_at` 컬럼은 없어 editorial select는 그대로 두고, `location`이 비면 한국어 장소명으로 폴백한다.
- 코드 `b2a2ead40` · `cursor/travelogue-ssr-seo-7289` · PR [#1159](https://github.com/catgeot/Days/pull/1159). 단위 테스트 14/14 · `npm run build` PASS · Edge 번들 커밋 SSOT 3,919,118 B.
- 다음: 사람이 `/blog/e/rome-travelogue` 초기 HTML 본문과 `/place/abu-simbel/gallery` 설명 원문을 확인한다. 1-B 축제 Event·사이트맵은 넣지 않는다.
