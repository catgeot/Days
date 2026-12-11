# 클락 갤러리 append 저장 · 검색어 보정 점검

기준 `main` SHA: `13bb5d5e061bd46c6179d97225ce5badd1ff7a20` (`13bb5d5e0`, LogBook 사진 alt를 캡션·앞 문단으로 채우기 #1076). 이 브랜치는 그 커밋에서 새로 갈라졌고, rebase나 force push는 하지 않았어요.

운영 DB에는 SELECT만 했어요. 사진 삭제, DDL, 마이그레이션 적용, `vercel.json` 수정, 머지, 배포는 하지 않았어요. `persist_place_gallery` 본문은 현재 리포 마이그레이션에 없고, 운영 함수 정의를 읽기 전용으로 확인했어요.

## 이번 코드에서 한 일

«더 많은 사진 불러오기»(`handleRefresh` → `fetchImages(true)`)로 화면에 새로 붙은 사진만 `persistGallery('append', ...)`로 저장해요. 이미 있던 id는 `freshGalleryImagesForAppend`로 빼요. 기존 `replace` 경로(첫 조회·얇은 해외 행의 `merge_keep_hero` 전환)와 7일 SWR(`writeGallerySwrAt`)은 그대로 두고, 더보기 성공 시에는 SWR 시각을 쓰지 않아요.

`GALLERY_QUERY_OVERRIDES.clark`는 검색어를 `Clark Freeport Pampanga Philippines` / `Clark International Airport Angeles City Pampanga`로 바꿔요. 마닐라·비사야·바탄·세부·보라카이는 넣지 않았어요. 나라 이름은 기존 `galleryUnsplashSearchQuery`가 빠져 있을 때만 뒤에 붙여요.

도시 충돌 별칭도 보강했어요. 클락은 Clark·클락·Clark Freeport·Pampanga·팜팡가·Floridablanca·Angeles City·앙헬레스예요. 마닐라 별칭에 Pasay·파사이·Mall of Asia를 더했고, Western Visayas와 Bataan·Bagac을 다른 장소로 두어 새 저장분에서 걸리게 했어요. `Angeles` 한 단어는 Los Angeles와 겹쳐서 넣지 않았어요. 이미 저장된 행은 `GALLERY_PURGE_STORED_PHOTOS = false`라 이 별칭만으로 지워지지 않아요.

## append가 주기 재호출을 밀지 않는지

클라이언트 주기 재호출은 `place_stats.last_updated`가 아니라 브라우저 `localStorage`의 7일 SWR(`GALLERY_SWR_TTL_MS`)이에요. 세션 캐시 TTL은 24시간이고, DB 히트 뒤에 `runStockSwr`가 돌면 `merge_keep_hero`로 새 스톡만 넣어요. 더보기는 이 SWR 시각을 갱신하지 않아요.

운영 `persist_place_gallery`는 `replace` · `merge_keep_hero` · `append` · `thumb`만 받아요. 사진 모드는 `gallery_urls`와 `image_url`만 갱신하고, 값이 같으면 UPDATE 자체를 건너뛰어요. `last_updated` 컬럼은 SET하지 않아요. 함수 소유자는 `postgres`이고 `SECURITY DEFINER`라, `place_stats_guard_columns`는 `current_user`가 postgres일 때 NEW를 그대로 돌려줘요. 그래서 append가 트리거를 통해 `last_updated`를 덮어쓰지는 않아요. 행이 없을 때만 `INSERT ... ON CONFLICT DO NOTHING`이 있고, 그때만 컬럼 기본값 `now()`가 들어가요. 이미 있는 `clark` 행의 append는 이 INSERT를 타지 않아요.

더보기 payload에는 `p_place_id`, `p_mode`, `p_images`, `p_image_url`만 있고 `last_updated`는 없어요. append는 기존 id·URL 키를 `gallery_fresh_only`로 빼고 뒤에 이어 붙인 뒤 `GREATEST(60, 저장된 장수)`로 잘라요. 장수가 줄어들지는 않아요.

## anon 호출 범위

`persist_place_gallery`는 `anon`과 `authenticated`에 EXECUTE가 있어요. 서버가 막는 범위는 아래예요.

- `place_stats_id_ok`: 길이·제어문자·`__` 접두·`/?#%"` 거부
- 모드 화이트리스트
- 배열이 아니면 거부, 최대 60장, 본문 512KB
- `gallery_sanitize_item`: id 1–200자, http 거부, 호스트 allowlist(`gallery_url_ok`), `small` 또는 `regular`가 없으면 탈락, fallback id 탈락
- `gallery_clean_list`: 제외 목록, id·URL 키 중복 제거, `p_max` 절단
- append는 저장된 목록을 교체하지 않고 fresh만 붙임

도시·나라 일치 필터는 클라이언트 `filterGalleryImagesForPersist`예요. 서버 `gallery_clean_list`는 지역명을 보지 않아요. 수정된 클라이언트가 지역 필터를 건너뛰는 것은 이번 append 이전부터 `replace`·`merge_keep_hero`에도 있는 한계예요.

화면 쪽 상한도 유지돼요. `GALLERY_MAX_IMAGES`는 60이고, append·`merge_keep_hero`는 로드된 `gallery_urls` 길이를 기준으로 남은 칸만 잘라요. 제외 목록은 그리드에 올리기 전에 빼고, 서버가 또 빼면 `dropped_ids`로 화면·세션 캐시에서도 빼요.

## 운영에 이미 있는 클락 사진 6장

`place_id = clark` 행은 2026-12-11 09:23 UTC 기준 갤러리 6장, `view_count` 7이에요. 삭제나 순서 변경은 하지 않았어요. 별도 승인이 필요해요.

| 순서 | id | 캡션 요지 | 판단 |
| --- | --- | --- | --- |
| 1 | `pexels-19856177` | SM Mall of Asia, Pasay | 타 지역. 삭제 후보 |
| 2 | `pexels-12730878` | 필리핀 공원 동상. 도시명 없음 | 클락으로 확인 안 됨. 삭제 후보 |
| 3 | `pexels-37463979` | Western Visayas 고속도로 | 타 지역. 삭제 후보 |
| 4 | `pexels-19856159` | SM Mall of Asia, Pasay | 타 지역. 삭제 후보 |
| 5 | `pexels-36523970` | Clark·Floridablanca 이정표 | 팜팡가 인근. 유지 후보 |
| 6 | `pexels-18377976` | Las Casas, Bagac | 바탄. 삭제 후보 |

1번이 hero예요. `merge_keep_hero`와 append는 0번을 유지하므로, 위 5장을 지우기 전에는 더보기·7일 SWR로 좋은 사진이 뒤에 붙어도 첫 장은 파사이 몰 사진으로 남아요.

`clarksdale` 행은 갤러리가 비어 있어서 이번 정리 대상이 아니에요.

## 주기 갱신 방식에서 본 문제

코드로 이번 PR에 넣은 것:

- 더보기가 `replace`로 저장된 목록을 덮지 않게 append만 호출해요.
- 더보기가 7일 SWR 시각을 갱신하지 않아요.
- 새 저장분에서 파사이·몰오브아시아·서비사야·바가스·바탄 문구를 도시 충돌로 걸러요.

DB·정책 결정이 필요해서 코드를 바꾸지 않은 것:

- `increment_place_stats`는 `view`·`chat`·`save`마다 `last_updated = now()`를 써요. 갤러리 클라이언트와 cron은 `place_stats.last_updated`를 재조회 조건으로 읽지 않아요. 갤러리 cron도 없어요. 그래서 조회수가 오늘 주기 사진 재호출을 막지는 않아요. 다만 랭킹 시각과 갤러리 신선도를 한 컬럼에 두면, 나중에 `last_updated`로 갤러리를 고르면 조회가 갱신을 뒤로 밀어요. 컬럼을 나누거나 조회 증가에서 `last_updated`를 빼는 것은 SQL 변경이라 이번 PR 밖이에요.
- 얇은 재조회(`isThinStockOnlyGallery`)는 1–7장, Pexels 없음, TourAPI 과반이 아닐 때만이에요. 클락 6장은 전부 Pexels라 얇은 행으로 다시 받지 않고 DB를 그대로 보여요. Pexels만 있는 짧은 행까지 재조회에 넣으면 다른 도시의 짧은 갤러리도 매번 라이브 검색을 타요.
- 해외 양성 일치는 나라 이름만 있어도 통과해요. 도시명이 없는 필리핀 동상 사진(2번)은 별칭 보강 뒤에도 새 저장분에 남을 수 있어요. 클락만 도시 토큰을 필수로 할지는 정책이에요.
- 서버는 지역 필터를 하지 않아요. anon이 허용 호스트 URL을 append할 수 있는 구조는 기존과 같아요. 서버 지역 검사는 함수 정의 변경이에요.
- 저장된 5장 삭제·hero 교체는 운영 UPDATE라 승인 전이에요.

## 검증

- `npm run test:health`: 2246 passed, 0 failed. 끝에 `smoke:place-gallery-persist PASS`.
- `npm run build`: 통과.
- `npm run test:gallery-writer-harness`: 48 passed, 0 failed. chromium-1280 24, webkit-390 24. «더 많은 사진 불러오기»는 `p_mode=append`로 새 id만 보내고 `last_updated` 키는 없어요.
- 같은 스펙에서 제품 동작과 어긋나 있던 기대값도 맞췄어요. 숨김 목록 키는 현재 리더가 읽는 `v1`이고, 관리자 제거 본문에는 이미 보내던 `imageUrl`이 포함되며, 40코드포인트 소개는 문장 끝 검사를 통과하도록 마침표로 끝나요. 저장 방식은 바꾸지 않았어요.
