# GAT-219 followup — Playwright 3× 원본 요약

중간 수정본 로그는 빼고 최종본만 남김.

- **브랜치**: `cursor/gat219-followup` · **기준 main**: `a6a3863b` (#1129)
- **config**: `playwright.config.place-header-locale.js` / `playwright.config.home-monthly.js` (Nightly와 동일 계열)
- **재현 대조(main, 수정 전)**: `main-baseline-*-run*.log`
- **수정 후 검증**: `place-floating-toolbar-*-run*.log`, `home-monthly-webkit-390-run*.log`

| 스위트 | run | 결과 요약 | exit |
|--------|-----|-----------|------|
| main · planner 단독 `-g` | 1–3 | 2 passed / 1 failed (run2: home detach 120s) | 0,1,0 |
| main · 전체 19건 | 1–3 | 19 passed | 0 |
| spec-fixes-3x 참고( preview · 964383d0 계열) | 1–3 | 18 passed / planner GA `home` false | 1 |
| followup · planner 단독 (`data-floating-folded` 명시) | 1–3 | 1 passed | 0 |
| followup · 전체 19건 (chromium-on) | 1–3 | 19 passed | 0 |
| followup · home-monthly webkit-390 (4건) | 1–3 | 4 passed | 0 |

막힌 POST: `blocked-post-summary.json` (write 경로 0건)