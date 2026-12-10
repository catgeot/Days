# MOONi 요약 우선 — 검증 결과

**브랜치**: `cursor/place-summary-review-regression-0061`  
**검증 시점**: 2026-12-10 UTC

## 코드 변경 요약

- `shouldFetchGalleryOverviewHydration`: SSOT·큐레이션 여부와 무관하게 `place_chat_intro` 읽기 hydrate 시도.
- `resolveGalleryOverviewFixed` (KO): MOONi hydrate 본문이 있으면 SSOT `fixed`보다 우선.
- `hydratePlaceGalleryOverview`: KO non-readonly에서도 `readIntro` 경로 실행.

## 자동 검증

| 명령 | 결과 |
|------|------|
| `node --import ./scripts/register-src-esm.mjs --test scripts/health/place-gallery-overview-locale-switch.test.mjs scripts/health/place-gallery-overview-fallback.test.mjs` | **27/27 PASS** |
| `npm run build` | **PASS** |
| `npx playwright test -c playwright.config.place-mooni-summary-priority.js` | **6/6 PASS** |

## E2E 스크린샷 (390 / 1280)

MOONi `place_chat_intro` REST mock + `?lang=ko` · 프로덕션 DB 미사용.

| 도시 | 390px | 1280px |
|------|-------|--------|
| 마라케시 | `qa/place-summary-review-regression/screenshots/marrakech-390.png` | `qa/place-summary-review-regression/screenshots/marrakech-1280.png` |
| 런던 | `qa/place-summary-review-regression/screenshots/london-390.png` | `qa/place-summary-review-regression/screenshots/london-1280.png` |
| 프라하 | `qa/place-summary-review-regression/screenshots/prague-390.png` | `qa/place-summary-review-regression/screenshots/prague-1280.png` |

## 사람 Preview (PROD 반영 전)

- `/place/marrakech?lang=ko` — 요약 칸에 MOONi 문장(천일야화 SSOT 2줄 아님).
- `/place/london?lang=ko`, `/place/prague?lang=ko` — 동일.

## HEAD

`cb1403624` (`cursor/place-summary-review-regression-0061`)