# 2026-12-23 프로젝트 일지

이전: [`2026-12-12-project-log.md`](./2026-12-12-project-log.md)

## 무니 닫기 #1, T-60·T-61

- 장소 카드에서 무니를 연 뒤 나침반으로 일반 탐색을 켜고 닫으면 `/`와 3D 지구본으로 돌아간다. 채팅 링크 상세를 닫으면 직전 무니 대화와 스크롤로 복귀한다.
- 에펠탑 채팅 intro는 bound spot의 `parentCity`를 유지해 운영 키 `파리 에펠탑`을 조회한다. 운영 DB 쓰기는 하지 않았다.
- 코드 `96d246268` · merge `e0f71b811` · PR [#1149](https://github.com/catgeot/Days/pull/1149). `test:health` 2474 pass · E2E 3 pass · lint · build PASS.
- 다음: `/place/eiffel-tower`에서 나침반 후 닫기, 채팅 링크 상세 닫기, intro 문구를 사람이 확인.

## T-74 PC 축제·명소 카드·모달 #1

- PC `/korea` 목록은 4열 masonry와 카드 높이 상한을 두고, 지도 보기는 왼쪽 지도를 다시 그리며 오른쪽 카드를 줄였다.
- 축제 상세는 히어로 흐림 배경, 2배 썸네일, 한 줄 액션 버튼, 주변 맛집·레포츠·문화 카드, 영상 2열·최대 10개를 맞췄다. 명소 모달은 사진 높이를 제한하고 맨 위로·닫기 버튼을 고시인성으로 통일했다.
- 코드 `21c33fcc9` · `cursor/korea-pc-cards-modals-75d1` · PR [#1155](https://github.com/catgeot/Days/pull/1155). `test:health` 2491 pass · lint · build PASS.
- 다음: 사람이 Preview `/korea`, `/korea?festival=507599`, `/korea/theme/scenic?hub=jongno&spot=cha-1351100670000`를 확인한다. 병합은 그 뒤에 한다.

## T-73 Phase 2-1, 캐노니컬 슬러그

- `resolveCanonicalPlace()` SSOT. 춘천·강원·제주는 대표 슬러그, 서귀포는 `seogwipo`. 북한 `kangwon`(약 39.17, 127.43)은 국가·좌표 가드로 비병합.
- 지구본 라벨은 15km 허브 매칭. 미등록 해외 소도시는 라틴 URL. Edge는 별칭 308 후 `place_alias`/`place_stats` 2단 조회. `#1144` 좌표 폴백·`sitemap-core.xml`은 유지.
- 코드 `a7e4c191d` · `cursor/canonical-place-slug-61a7` · PR [#1145](https://github.com/catgeot/Days/pull/1145). `test:health` 2442 pass · Edge 3,901,901 bytes.
- 다음: Phase 2-2. `#1144` 우회 제거는 Phase 2-3, sitemap은 Phase 2-4.
