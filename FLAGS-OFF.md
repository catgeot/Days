# Gateo feature flags (default OFF in prod)

- `VITE_GATEO_LOGBOOK_REVIEW_FILTER` — LogBook «GATEO 리뷰어 리뷰» 대·소분류 필터 칩 (`?logbook_filter=1` preview override). Requires review hub.
- `VITE_GATEO_LOGBOOK_MY_RECORDS` — LogBook «내 기록» (탭 행 제거, `/blog?tab=mine`). 프로덕션은 항상 꺼짐. `VERCEL_ENV=preview`이면 켜지고, 그 밖에는 `1`을 명시할 때만 켜짐. 꺼져 있으면 탐험 피드 | 내 기록 탭과 «기록 남기기» 버튼이 유지됨.
- `VITE_GATEO_SITEMAP_MENU` — 홈 «축제 · 행사 · 명승 · 리뷰» 펼침 목록을 5묶음 사이트맵으로 확장. 프로덕션은 항상 꺼짐. `VERCEL_ENV=preview`이면 켜지고, 그 밖에는 `1`을 명시할 때만 켜짐. 꺼져 있으면 펼친 목록이 지금 다섯 줄(묶음 제목 없음) 그대로임.
- `VITE_GATEO_TRIP_WINDOW_PERSIST` — 장소 카드 숙소·항공 검색 일정/인원 sessionStorage (`gateo.tripWindow.v1`, 24h). 프로덕션은 항상 꺼짐. `VERCEL_ENV=preview`이면 켜지고, 그 밖에는 `1`을 명시할 때만 켜짐. 꺼져 있으면 기존과 동일(장소 이동 시 일정 초기화).
- `VITE_GATEO_PLACE_BOOKING_CLICK` — 장소 카드·플래너·써머리 숙소/투어 제휴 `booking_click` GA4(축제 이벤트 확장). 프로덕션은 항상 꺼짐. `VERCEL_ENV=preview`이면 켜지고, 그 밖에는 `1`을 명시할 때만 켜짐. 꺼져 있으면 place 측 outbound 클릭은 측정하지 않음(축제 `booking_click`은 영향 없음).
- `VITE_GATEO_FLOATING_TOOLBAR` — 장소 페이지 떠 있는 도구 줄(공유·로그북·거리·홈·⋯). 프로덕션은 항상 꺼짐. `VERCEL_ENV=preview`이면 켜지고, 그 밖에는 `1`을 명시할 때만 켜짐. 꺼져 있으면 헤더 지구본·기존 EN 위치 유지.
- `VITE_GATEO_PLACE_ONEPAGE` — 장소 갤러리 홈 구역 순서·접기·예약 핵심·헤더 «예약 ↓». 프로덕션은 항상 꺼짐. `VERCEL_ENV=preview`이면 켜지고, 그 밖에는 `1`을 명시할 때만 켜짐. 꺼져 있으면 `/place/:slug` 390·1280·EN·지구본이 기존과 같음.
- `VITE_GATEO_GLOBE_INTRO` — 홈 지구본 첫 방문 플라이투 인트로 (기본 OFF). 프리뷰는 이 탭·이 로드만 `?globe_intro=1` (localStorage seen 미기록·URL 유지). `?globe_intro=0`은 환경값이 켜져 있어도 끈다. 정식 ON 또는 Stage 폐기 시 쿼리 제거.
