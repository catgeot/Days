# GAT-219 fix-b 요약

- **main base**: `32ab29a7a6df01f2a9d64c70c686007c92397533`
- **라이브 buildId (probe 시각)**: `8721cc1` (`builtAt` 2026-12-17T01:00:04Z) — 배포 전 PROD

## 2 Explore outside-tap

| | |
|--|--|
| 라이브 WebKit 390 (로마, outside tap) | **재현** — pop=1, closed=false (`02-explore-live-rome-after-tap.png`) |
| 로컬 spec WebKit 390 (mock+preview) | **3/3 PASS** (`explore-outside-tap-card` 바깥 탭 직후) |
| 수정 | `SearchDiscoveryModal` 바깥 dismiss: capture phase + `flushSync` + 오버레이 `onPointerDownCapture` |
| 막힌 POST (라이브 로마 probe) | 0 |

## 3 Festival region chip scroll

| | |
|--|--|
| 라이브 WebKit 390 | 지역 전환 후 first card ratio=1 (`03-festival-after-region-switch-390.png`) |
| 로컬 spec WebKit 390 (mock) | **3/3 PASS** |
| 수정 | 시도/시군 칩 선택 시 소셜 프로모 스트립 숨김(`shouldShowSocialPromoHomeRow` 전국만) + `photoSizes` `useLayoutEffect` 리셋 |
| 막힌 POST (라이브 probe) | 2 (`increment_place_stats`, `record_place_visit`) |

## 4 Place review deep link tab

| | |
|--|--|
| 라이브 WebKit 390 | 스펙과 동일 probe 미구현(픽스처 review id). 탭 hit은 `여행 스케치` 버튼 |
| 로컬 spec WebKit 390 | **미수정** — 여전히 tap/URL 실패 (이번 PR 범위 밖 보류) |
| 수정 | 없음 |