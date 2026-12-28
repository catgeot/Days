# 2026-12-27 프로젝트 일지

이전: [`2026-12-23-project-log.md`](./2026-12-23-project-log.md)

## GAT-300 #1, 플래너 외교부 공식 사실

- `update-place-toolkit`이 `country_entry_info`의 공식 사증·여행경보 요약을 읽어 생성 프롬프트에 참고 사실로 넘긴다. 조회 실패는 경고만 남기고 생성은 계속한다.
- visa·safety가 공식 요약(중국 30일 ~28.12.31 등)과 어긋난 옛 규정을 쓰지 않게 했고, advice는 단일 별표 기울임 대신 `**굵게**`와 `- ` 글머리만 쓰도록 했다.
- 코드 `0f46d7dbd` · `cursor/toolkit-mofa-facts-14ec` · PR [#1193](https://github.com/catgeot/Days/pull/1193). `test:health` 2627 pass · lint · build PASS. 운영 DB 쓰기·Edge 배포는 하지 않았다.
- 다음: 사람이 PR을 본 뒤 `update-place-toolkit`을 배포하고, 중국 장소 플래너 본문이 공식 블록과 맞는지 확인한다.
