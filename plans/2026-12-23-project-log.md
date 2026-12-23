# 2026-12-23 프로젝트 일지

이전: [`2026-12-12-project-log.md`](./2026-12-12-project-log.md)

## T-73 Phase 2-1, 캐노니컬 슬러그

- `resolveCanonicalPlace()` SSOT. 춘천·강원·제주는 대표 슬러그, 서귀포는 `seogwipo`. 북한 `kangwon`(약 39.17, 127.43)은 국가·좌표 가드로 비병합.
- 지구본 라벨은 15km 허브 매칭. 미등록 해외 소도시는 라틴 URL. Edge는 별칭 308 후 `place_alias`/`place_stats` 2단 조회. `#1144` 좌표 폴백·`sitemap-core.xml`은 유지.
- 코드 `a7e4c191d` · `cursor/canonical-place-slug-61a7` · PR [#1145](https://github.com/catgeot/Days/pull/1145). `test:health` 2442 pass · Edge 3,901,901 bytes.
- 다음: Phase 2-2. `#1144` 우회 제거는 Phase 2-3, sitemap은 Phase 2-4.
