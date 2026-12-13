# 3D 지구본 잠재우기 조건 수정

홈 써머리 장소 카드를 열어도 3D 지구본이 검게 꺼지지 않아요. 화면의 절반 이상을 가리는 페이지와 오버레이에서만 지구본이 잠들어요.

## 원인

지구본을 잠재울 때 래퍼에 `visibility: hidden`을 주고 Mapbox 렌더 루프(`_triggerFrame`)를 비워요. 페이지 배경이 검정이라, 캔버스가 숨으면 카드 바깥이 전부 검은 화면으로 보여요. WebGL 컨텍스트가 사라진 것은 아니에요.

잠드는 조건에 써머리 카드가 들어가 있었어요.

- 폭 1023px 이하에서는 `mobilePlaceScrim`(써머리 카드가 열린 상태)만으로 `pauseRender`가 켜졌어요. 카드는 화면 아래쪽 일부만 덮는데도 지구본 전체가 숨었어요.
- `/place/...`인데 서비스 모달이 상세 카드를 치우고 써머리만 보여주는 경우에도 `isPlaceRoute`가 참이라 지구본이 잠들었어요.
- 홈에서 `isCardExpanded`가 남아 있으면 써머리가 아닌데도 잠들 수 있었어요.

개발 서버(React StrictMode)에서는 같은 테마인데도 테마 교체로 처리되어 지도 레이어가 `opacity: 0`으로 남았어요. 써머리 카드가 카메라를 움직이는 동안 `idle`이 오지 않으면 그 숨김이 풀리지 않아, 모바일에서 잠재우기를 꺼도 지구본이 검게 남았어요. 첫 테마와 같은 테마 재실행은 숨기지 않도록 막았고, 2초 안전망 타이머는 콜백이 바뀔 때마다 리셋되지 않아요.

## 판정

`shouldSleepGlobe`가 순수 함수예요. 덮임 비율 기준은 0.5예요.

- 써머리 장소 카드(`summary-place-card`)와 써머리 딤(`summary-scrim`)은 비율을 1로 넣어도 잠들지 않아요.
- `/place/...`(상세·리뷰·플래너), `/explore`, `/korea`, `/korea/theme/scenic`, `/world-events`, `/blog`, `/p/`는 잠들어요. `/place`인데 상세가 억제되고 써머리만 있으면 잠들지 않아요.
- 채팅 모달, 화면의 절반 이상인 로고 서랍(768px 미만은 전체), 숙소·투어 시트, 플래너 오버레이는 잠들어요. 1280px에서 로고 서랍은 450px(약 35%)이라 잠들지 않아요.
- 3D 투어 재생은 지구본 카메라 자체라 잠들지 않아요. 화면 절반 이상을 덮는 투어·숙소 시트(`tour-3d`)는 잠들어요.
- 항공 시네마는 궤적을 그려야 해서 잠들지 않아요.

잠김이 풀리면 `useLayoutEffect`에서 Mapbox 루프를 되돌리고 `resize`와 `triggerRepaint`를 하며, 다음 프레임에 한 번 더 리페인트해요. 홈은 `wakeAfterOverlay`도 호출해요.

## 변경 파일

- `src/pages/Home/lib/globeSleep.js` — 잠재우기 순수 함수
- `src/pages/Home/index.jsx` — 홈 장면을 그 함수에 연결. `isCardExpanded`는 더 이상 잠듦 입력이 아니에요
- `src/pages/Home/components/HomeGlobeMapbox.jsx` — 숨김·루프 정지를 잠듦 상태에만 적용, 복귀 리페인트, 테마 오인 숨김 방지, `getRenderPauseState`
- `src/pages/Home/components/HomeGlobeAdapter.jsx` — `getRenderPauseState`를 `window.__gateoGlobeApi`에 연결
- `src/pages/Home/lib/globeCoverRender.js` — 복귀 시 다음 프레임 리페인트
- `scripts/health/globe-sleep-condition.test.mjs` — 조건 단위 테스트
- `scripts/health/place-gallery-overview-fallback.test.mjs` — 홈 드리프트 가드가 이 변경을 허용
- `scripts/qa/capture-globe-sleep-condition.mjs` — Playwright 캡처

## 검증

| 명령 | 결과 |
|---|---|
| `npm run lint:ci` | PASS (기존 warning 13, error 0) |
| `npm run test:health` (빌드 전) | PASS 2304, fail 0 |
| `VERCEL_ENV=production npm run build` | PASS (built in 22.40s) |
| `npm run test:health` (빌드 후) | PASS 2304, fail 0 |
| `node --test scripts/health/globe-sleep-condition.test.mjs` | PASS (써머리 390·1280은 false, 상세·리뷰·플래너·축제·명승·행사·기행문·탐색·대형 모달·투어 시트는 true, 닫으면 false) |

캡처는 Chromium `--no-sandbox`, 서비스워커를 막지 않았어요. 주소는 로컬 Vite `http://127.0.0.1:5173`이에요. 비검정 픽셀은 합성된 스크린샷에서 채널 값이 18보다 큰 픽셀 비율이에요. `pageerror`는 여섯 장 모두 0건이에요.

| 파일 | 확인 |
|---|---|
| `qa/globe-sleep-condition-fix/desktop-1280-01-summary-card.png` | 1280×800. 로포텐 제도 카드가 오른쪽에 있고, 지구본(그린란드·유럽·아시아, 로포텐 핀)이 보여요. `data-globe-sleep=0`, 일시정지 아님, idle spin 켜짐, 지도 opacity 1, 샘플 비검정 81.2% |
| `qa/globe-sleep-condition-fix/desktop-1280-02-place-detail.png` | `/place/lofoten` 상세가 화면을 덮어요. `paused`·`mapboxSuspended` true, idle spin 꺼짐, visibility hidden. 900ms 동안 경도 변화 0 (24→24) |
| `qa/globe-sleep-condition-fix/desktop-1280-03-home-return.png` | 홈으로 돌아온 뒤 카드 뒤에 지구본이 다시 보여요. `data-globe-sleep=0`, 일시정지 아님, idle spin 켜짐, 샘플 비검정 80.0%. 지구 원반 안쪽의 연속 검정 런은 11px라 타일 구멍이 아니에요 |
| `qa/globe-sleep-condition-fix/mobile-390-01-summary-card.png` | 390×844, DPR 2. 아래 로포텐 카드 뒤로 유럽 지구본이 보여요. 잠듦 아님, idle spin 켜짐, 지도 opacity 1, 샘플 비검정 85.9% |
| `qa/globe-sleep-condition-fix/mobile-390-02-place-detail.png` | 장소 상세가 화면을 덮고 지구본은 잠들어요. 경도 변화 0. `pageerror` 0 |
| `qa/globe-sleep-condition-fix/mobile-390-03-home-return.png` | 홈·써머리로 돌아오면 지구본이 바로 보여요. 샘플 비검정 89.1%, idle spin 켜짐, `pageerror` 0 |

수치 원본은 `qa/globe-sleep-condition-fix/capture-metrics.json`이에요.
