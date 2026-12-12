# 2026-12-12 프로젝트 일지

이전: [`2026-11-28-project-log.md`](./2026-11-28-project-log.md)

## 장소 카드 #4, 갤러리 홈 구역

- `VITE_GATEO_PLACE_ONEPAGE` 기본 OFF. ON이면 390은 개요·대표 사진·다녀온 이야기·행사·예약 핵심·접힌 더 보기 뒤에 사진 격자. 1280 왼쪽은 개요·행사·예약 핵심·더 보기, 오른쪽은 다녀온 이야기·기행문(펼침)·사진 격자. 헤더 «여행 플래너»는 «예약 ↓».
- 코드 `5b36b0d3f` · `cursor/place-onepage-pr4-fa18` · PR [#1082](https://github.com/catgeot/Days/pull/1082). 원페이지 E2E 6/6. 항공은 `TripcomFlightSearchProvider` 1곳. 투어 줄은 가격 없이 «투어 ›»(Edge `salePrice`는 있으나 이 줄은 조회하지 않음). 숙소 모달 닫기 스크롤은 기존 back 스냅샷 + 메모리 래치.
- 사람 확인: Preview에서 390 칩 0개·예약 핵심 1곳, 1280 오른쪽 기행문이 펼쳐 있는지, «예약 ↓»를 누르기 전에는 스크롤이 안 움직이는지.
