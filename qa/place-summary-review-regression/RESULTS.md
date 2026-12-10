# MOONi 요약 우선 — 검증 결과

**브랜치**: `cursor/place-summary-review-regression-0061`  
**검증 시점**: 2026-12-10 UTC

## 코드 변경 요약

- `shouldFetchGalleryOverviewHydration`: SSOT·큐레이션 여부와 무관하게 `place_chat_intro` 읽기 hydrate 시도.
- `resolveGalleryOverviewFixed` (KO·EN): 유효한 MOONi hydrate(`place_chat_intro` / `@en`)가 있으면 SSOT `fixed`보다 우선.
- `isGalleryMooniEnIntroValid`: EN @en — 한글·초안 마커·잘림 문장이면 SSOT 영문 fallback.
- `hydratePlaceGalleryOverview`: KO non-readonly에서도 `readIntro` 경로 실행.
- `origin/main` #1066 (`5204361e`) 머지: 충돌 없음.

## 자동 검증

| 명령 | 결과 |
|------|------|
| `node --import ./scripts/register-src-esm.mjs --test scripts/health/place-gallery-overview-locale-switch.test.mjs scripts/health/place-gallery-overview-fallback.test.mjs` | **31/31 PASS** |
| `npm run build` | **PASS** |
| `npx playwright test -c playwright.config.place-mooni-summary-priority.js` | **6/6 PASS** |
| `npx playwright test -c playwright.config.place-review-cards.js` | **26/26 PASS** |

## E2E 스크린샷 (390 / 1280)

MOONi `place_chat_intro` REST mock + `?lang=ko` · 프로덕션 DB 미사용.

| 도시 | 390px | 1280px |
|------|-------|--------|
| 마라케시 | `qa/place-summary-review-regression/screenshots/marrakech-390.png` | `qa/place-summary-review-regression/screenshots/marrakech-1280.png` |
| 런던 | `qa/place-summary-review-regression/screenshots/london-390.png` | `qa/place-summary-review-regression/screenshots/london-1280.png` |
| 프라하 | `qa/place-summary-review-regression/screenshots/prague-390.png` | `qa/place-summary-review-regression/screenshots/prague-1280.png` |

## EN 요약 본문 @390 (mock — `resolveGalleryOverviewFixed` + 유효 @en intro)

프로덕션 DB 미사용. 아래 문자열은 E2E와 동일한 `@en` mock·`?lang=en` 조건에서 요약 칸에 표시되는 본문입니다.

**Marrakech**

```
Marrakech is a Moroccan imperial city known for its red walls, souks, and centuries of living history.
```

**London**

```
London pairs royal landmarks, free national museums, and West End theatre along the River Thames.
```

**Prague**

```
Prague frames the Vltava River with Gothic spires, Charles Bridge, and one of Europe's best-preserved old towns.
```

## 사람 Preview (PROD 반영 전)

- `/place/marrakech?lang=ko` — 요약 칸에 MOONi 문장(천일야화 SSOT 2줄 아님).
- `/place/london?lang=ko`, `/place/prague?lang=ko` — 동일.

## 마라케시 갤러리 열 순서 (QA #1071)

`VITE_GATEO_PLACE_REVIEW_CARDS=1` + `place_reviews` 모킹(로컬하루 1건) · 사진 로드 완료 후 캡처.

- Playwright: `place-review-cards.spec.js` 마라케시 390/1280 — **PASS** (이 PR 회귀 아님; MOONi 전용 E2E는 리뷰 카드 플래그 없음 → QA 캡처와 설정 차이 가능).
- `qa/place-summary-review-regression/marrakech-gallery-390-loaded.png`
- `qa/place-summary-review-regression/marrakech-gallery-1280-loaded.png`

## HEAD

`3d077541d` (`cursor/place-summary-review-regression-0061`)