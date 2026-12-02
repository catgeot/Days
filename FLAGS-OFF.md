# Gateo feature flags (default OFF in prod)

- `VITE_GATEO_LOGBOOK_REVIEW_FILTER` — LogBook «GATEO 리뷰어 리뷰» 대·소분류 필터 칩 (`?logbook_filter=1` preview override). Requires review hub.
- `VITE_GATEO_GLOBE_INTRO` — 홈 지구본 첫 방문 플라이투 인트로 (기본 OFF). 프리뷰는 `?globe_intro=1` (저장 플래그를 무시하고 다시 재생). `?globe_intro=0`은 환경값이 켜져 있어도 끈다.
