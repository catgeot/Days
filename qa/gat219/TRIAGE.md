# GAT-219 — E2E Nightly 49934360631 판정

- **Nightly**: [run 49934360631](https://github.com/catgeot/Days/actions/runs/49934360631) · `main` `32ab29a7a6df01f2a9d64c70c686007c92397533` (2026-12-17 08:43 KST)
- **전일 비교**: [run 49752145361](https://github.com/catgeot/Days/actions/runs/49752145361) · `60233dae`
- **라이브 PROD**: `version.json` **buildId `32ab29a`** (`builtAt` 2026-12-16T22:05:57Z) — Nightly SHA와 동일 빌드
- **라이브 점검**: `qa/gat219/live-probe.mjs` · 캡처 `qa/gat219/*.png` · `live-probe-results.json`

## 실패 잡 vs 전일 (로그 확인)

| 잡 | run 49934360631 | run 49752145361 |
|---|---|---|
| Airport pickup links | **실패 (신규)** | 통과(실패 잡 목록 없음) |
| Explore outside-tap | 실패 | 실패 |
| Festival region chip scroll | 실패 | 실패 |
| Place header locale / floating toolbar | 실패 | 실패 |
| Place review deep link order | 실패 | 실패 |
| Home monthly destinations | 실패 | 실패 |
| Place scenic course modal | **실패 (신규)** | 통과(실패 잡 목록 없음) |

→ **6·7번 중 course modal(7)만 오늘 새 잡 실패.** Home monthly(6)는 **전일부터 실패**; 다만 `home-monthly-destinations.spec.js:348`의 `pathname === '/'` 기대는 **#1112 이후 의도와 불일치(낡은 기준)**.

## 판정 표

| 번호 | 항목 | spec 파일:줄 | 판정 | 근거 한 줄 | 라이브 390 재현 | 라이브 1280 재현 | 관련 PR |
|:---:|---|---|:---:|---|:---:|:---:|:---:|
| 1 | Airport pickup row (WebKit, flag on) | `e2e/airport-pickup-links.spec.js:40` | **기준이 낡음** | CI: `[data-airport-pickup-row]` 미탐; #1123 이후 현지정보 주제 **전부 닫힘** — 라이브에서 공항 주제 펼치면 픽업 1건 표시(`before:0 → after:1`), 행 삭제 아님 | 부분(플래그 off면 0건; 주제 펼치면 1건) | 동일 | #1123 |
| 2 | Explore outside-tap popover | `e2e/explore-outside-tap-card.spec.js:150` | **테스트 좌표(WebKit 보정)** | 디오 964383d0 측정: (265,10)은 WebKit에서 검색 INPUT으로 보정돼 3/3 열린 채, (16,120)은 3/3 닫힘. #1129에서 좌표 보정. live-probe 결과는 **측정 안 됨(팝오버 미개방)** — 제품 회귀 아님 | **아니오**(probe·Chromium 닫힘) | **아니오** | #1129 좌표 보정 |
| 3 | Festival region chip scroll | `e2e/korea-festival-region-chip-scroll.spec.js:155` | **실제 고장** | 지역 전환 뒤 첫 카드 `toBeInViewport` → **viewport ratio 0** (전일 동일) | 해당 없음(mock) | 해당 없음 | — |
| 4 | Place review deep link · 갤러리 탭 | `e2e/place-review-deeplink-order.spec.js:104` | **실제 고장** | WebKit 6건 `gallery.tap()` **120s 타임아웃** — #1122 개요 임베드 메뉴·겹침과 시기 일치(전일 동일) | 미실시(딥링크+목 픽스처) | 미실시 | #1122 |
| 5 | Place header · inSlot / lightbox | `e2e/place-floating-toolbar.spec.js:65` · `:39` | **혼합**(inSlot **흔들림**, lightbox **기준이 낡음**) | CI: `inOverview.inSlot === false`; 라이브 390도 `inSlot:false`·1280 `true`. 갤러리 lightbox는 `[data-place-gallery-scroll] img` **0건 타임아웃** | 부분(inSlot false; img lazy) | inSlot true | #1122 |
| 6 | Home monthly back · events row | `e2e/home-monthly-destinations.spec.js:357` · `home-summary-events-row.spec.js:25` | **혼합**(`/` 기대 **낡음**, globe wait **흔들림**) | WebKit 390: `goBack` 후 기대 `"/"` 실제 `"/explore"`(#1112 의도); events row는 `__gateoGlobeApi.flyToAndPin` **120s 대기**(전일부터) | **예**(`/explore` — #1112와 일치) | — | #1112 |
| 7 | Scenic course modal sheet scroll | `e2e/place-course-modal-webkit-390.spec.js:232` | **흔들림** | 모달 스크롤 전후 `sheet` **2462 vs 2460** (2px); **오늘 잡만** 실패 | 해당 없음(mock) | 해당 없음 | — |

### 미8 (Nightly 390 lightbox · `place-floating-toolbar.spec.js` ≈202)

**#5 갤러리 lightbox 타일 미탐과 동일 계열** — mock/타이밍에서 `[data-place-gallery-scroll] img` 부재; **기준이 낡음**(셀렉터·대기) 성격. `inSlot` 실패와는 별개.

## 막힌 POST (라이브 probe)

- **건수**: 19
- **경로**: `increment_place_stats`, `record_place_visit` RPC만 차단(허용 목록 외 write 차단 정상 동작)

## 제안 수정 방향 (실제 고장 · 낡은 기준만)

| 대상 | 방향 |
|---|---|
| **2 Explore WebKit** | 스펙 바깥 탭 좌표를 검색 입력 hit 영역 밖으로 이동(#1129); live-probe·Chromium은 닫힘 정상 |
| **3 Festival scroll** | 지역 칩 전환 시 목록 `scrollTop` 리셋 로직 수정 (WebKit 390) |
| **4 Review deeplink** | WebKit에서 「리뷰」탭 hit-target 확보(세로 메뉴 z-index/포인터); 필요 시 spec에 스크롤·대기만 보강 |
| **1 Airport pickup** | E2E: `data-local-info-row="airport"` 주제 **펼친 뒤** pickup 단언(#1123 닫힘 기본값 반영) |
| **5 inSlot** | 390에서 `data-place-overview-menu-slot`에 툴바 포털/마운트 타이밍 조사; spec은 `expect.poll`로 슬롯 포함 대기 검토 |
| **5 lightbox / 미8** | 갤러리 타일 셀렉터를 실제 DOM( `img` vs 배경/버튼)에 맞게 갱신 또는 mock에 이미지 타일 보장 |
| **6 back navigation** | `home-monthly-destinations.spec.js:357` 기대를 **`/explore`** 로 변경(#1112); 별도 3단계 back 시나리오는 `home-monthly-place-back` 등 SSOT spec 사용 |
| **6 events row** | mock CI에서 globe API 준비 대기 안정화(또는 job 타임아웃/스킵 정책) — 제품 버그 단정 근거 부족 |
| **7 course modal** | spec에 `sheet` 허용 오차 ±4px 또는 스크롤 안정화 poll — **제품 수정 불필요** 가능성 큼 |

## 산출물

- `qa/gat219/live-probe.mjs` — 재실행 스크립트
- `qa/gat219/live-probe-results.json` — 수치 원본
- 캡처: `live-explore-*-webkit-390.png`, `explore-outside-*.png`, `paris-toolbar-*.png`, `khao-lak-pickup-*.png`, `home-monthly-back-390-after-goBack.png`