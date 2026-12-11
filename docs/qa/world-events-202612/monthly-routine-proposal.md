# 세계 행사 SSOT 월간 점검 루틴 (초안)

1. 매월 1일(KST) `world-event-overrides.mjs` 등록 행사의 `sourceUrl` 공식 페이지를 열어 시작·종료일 변경 여부를 표로 기록합니다.
2. `npm run generate:world-events && npm run audit:world-events`로 날짜·slug 유효성을 확인하고, 변경 건은 overrides만 수정합니다.
3. 허브·상세에 `종료된 행사`·`다음 시즌 미정`이 기대대로 보이는지 `npm run smoke:world-events-hub`와 샘플 종료 1건 상세를 확인합니다.
4. 공식 일정과 7일 이상 어긋나면 `plans/world-events-sample-log.md`에 플래그를 남기고 다음 달까지 미반영 SSOT은 허브 카드에 주석으로 표시합니다.
5. 분기 말에는 `/world-events` 허브 활성·종료 건수를 집계해 다음 분기 큐레이션(신규 slug) 목표를 `docs/qa/world-events-*` 초안에만 적습니다.