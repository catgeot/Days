# 2026-12-28 프로젝트 일지

이전: [`2026-12-23-project-log.md`](./2026-12-23-project-log.md)

## T-90 2단계-A, 입국 국가 단위 통합

- 전자여행허가 요금·공식 비자/입국카드 링크·속령 예외를 `countryEntryExtra.js` ISO2 표로 묶었다. 장소 연결은 기존 `countryEntryIso.js`를 그대로 쓴다.
- 장소 «현지 정보 > 입국»에 플래너와 같은 공식 버튼을 붙였고, 국내·링크 없는 곳은 숨긴다. `pre_travel`의 ESTA·ETA 요금은 국가 표 값으로 보여 준다.
- 코드 `7815ffa9ef234e87e8141f15c9e469e44bb12fb7` · `cursor/t90-entry-unification-2a-03ee` · PR [#1209](https://github.com/catgeot/Days/pull/1209). `test:health` 2696 pass · lint · build PASS.
- 다음: 사람이 Preview에서 방콕·뉴욕·런던·서울 입국 탭 공식 버튼을 확인한다. 2단계-B 일일 점검은 별도 PR.
