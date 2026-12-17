# GAT-219 spec-fixes — preview 빌드 3회 원본 요약

생성: `qa/gat219/spec-fixes-3x/run-3x.sh` · Playwright line reporter 전체 출력은 `*-run*.log` · 재빌드: `explore-outside-tap-card` config(`npm run build` + vite preview) · 그 외 Nightly 동일 config.

| 스위트 | run | 원본 결과 줄 (Playwright reporter) | exit |
|--------|-----|--------------------------------------|------|
| airport-pickup · webkit-390 | 1 | 3 passed (55.3s) | 0 |
| airport-pickup · webkit-390 | 2 | 3 passed (56.1s) | 0 |
| airport-pickup · webkit-390 | 3 | 3 passed (55.9s) | 0 |
| place-floating-toolbar · chromium-place-header-on | 1 | 1 failed, 18 passed (1.5m) | 1 |
| place-floating-toolbar · chromium-place-header-on | 2 | 1 failed, 18 passed (3.4m) | 1 |
| place-floating-toolbar · chromium-place-header-on | 3 | 1 failed, 18 passed (1.4m) | 1 |
| home-monthly · webkit-390 | 1 | 4 passed (41.8s) | 0 |
| home-monthly · webkit-390 | 2 | 4 passed (42.6s) | 0 |
| home-monthly · webkit-390 | 3 | 4 passed (40.9s) | 0 |
| place-course-modal · webkit | 1 | 1 passed (17.2s) | 0 |
| place-course-modal · webkit | 2 | 1 passed (16.6s) | 0 |
| place-course-modal · webkit | 3 | 1 passed (16.5s) | 0 |
| explore-outside · webkit-390 | 1 | 1 skipped, 3 passed (1.6m) | 0 |
| explore-outside · webkit-390 | 2 | 1 skipped, 3 passed (1.6m) | 0 |
| explore-outside · webkit-390 | 3 | 1 skipped, 3 passed (1.6m) | 0 |
| explore-outside · chromium-390 | 1 | 4 passed (1.5m) | 0 |
| explore-outside · chromium-390 | 2 | 4 passed (1.5m) | 0 |
| explore-outside · chromium-390 | 3 | 4 passed (1.5m) | 0 |

공통 실패(본 PR diff 외): `place-floating-toolbar.spec.js:332` `floating_toolbar_click — planner page_type` (GA `home` 이벤트 또는 120s timeout).

## 막힌 POST (readOnlyGuard)

- `fixtures.js` `installReadOnlyGuard` 적용 · 허용 목록 외 Supabase POST → 401
- `increment_place_stats` / `record_place_visit` / `upsert_search_dictionary` / `bump_search_dictionary_served` / `gemini-proxy` 등 write·Gemini 경로는 unit spec에서 reject 확인: `e2e/readOnlyGuard.unit.spec.js`
- 본 3×17 런 후 `test-results/**/blocked-prod-writes.json` 첨부 스캔: **0건** (`blocked-post-summary.json`)