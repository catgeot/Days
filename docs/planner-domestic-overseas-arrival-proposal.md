# GAT-373 국내 플래너 「상세 여정」 첫날 분기 수정안

- 작성: 2026-12-31
- 범위: 국내 장소 essential guide(플래너) 생성 프롬프트 최소 수정 초안
- 운영 반영: **대표님 확인 뒤에만**. 이 문서는 제안이며 운영 배포·운영 DB 쓰기·운영 플래너 재생성을 하지 않았습니다.
- 스테이징 실생성: **하지 못함** (아래 4절)

생성 경로:

- 프롬프트 빌더: `supabase/functions/_shared/toolkitPrompts.js` `buildToolkitPrompts`
- Edge: `supabase/functions/update-place-toolkit/index.ts`
- 화면 「상세 여정 플래너」: `essential_guide.journey_timeline`
- 화면 「1·2·3일 동선」: `categories.itinerary` (첫날 문구가 같이 있어 같은 분기 지시를 붙임)
- 기준 도착 공항: 클라이언트 `src/utils/rentalAirportMatch.js` `resolveRentalAirport`와 같은 IATA·공식명을 Edge 입력으로 넘김

## 1. 프롬프트 수정 전후 diff

해외 장소(예: 하얼빈)와 `domesticArrival`을 넘기지 않은 호출은 수정 전과 **동일**합니다. JSON 스키마·예시·다른 카테고리 문구는 그대로입니다.

국내 장소일 때만 기준 날짜 블록 다음에 아래 블록이 **추가**됩니다. 기준일 `2026-12-31`, 좌표 힌트 포함, locale `ko`.

### 화천 (기준 도착 공항 인천국제공항 ICN)

`resolveRentalAirport({ slug: "hwacheon", name: "화천", country: "대한민국", lat: 38.1063, lng: 127.7082 })` → `ICN`

```diff
 **[기준 날짜]**
 오늘은 2026-12-31 (Asia/Seoul)입니다. 이미 지난 기한만 「~까지」처럼 남기지 않으면 좋겠어요. 오늘 기준으로 아직 유효한 기한(예: 2028-12-31 무비자)과 입국 편의·비자 안내·공식 신청 루트(URL)는 이 날짜를 바탕으로 그대로 적어 주시면, 「수시로 변동」 같은 표현에 밀려 빠지지 않아 읽기 좋습니다. 불확실하면 출발 전 대사관·외교부 등 공식 출처 확인을 권하는 한 줄을 곁들여 주세요.
+**[국내 장소 · 상세 여정 첫날]**
+이 요청은 국내 장소입니다. 「상세 여정」 첫날은 아래 두 갈래로 나눠 적어 주시면 국내 출발과 해외 도착이 한 흐름에 섞이지 않습니다.
+- 국내 출발: 국내에서 이 장소로 들어오는 첫날 이동
+- 해외 도착: 기준 도착 공항 인천국제공항 (ICN)에서 시내까지의 첫날 이동
+기준 도착 공항은 위 입력값과 같게 맞춰 주세요. journey_timeline과 categories.itinerary 첫날에 두 갈래를 함께 적어 주시면 됩니다.
 
 **[핵심 분석: 복잡도 평가]**
```

### 제주 (기준 도착 공항 제주국제공항 CJU)

`resolveRentalAirport({ slug: "jeju", name: "제주", country: "한국", lat: 33.4996, lng: 126.5312 })` → `CJU`

```diff
 **[기준 날짜]**
 오늘은 2026-12-31 (Asia/Seoul)입니다. ...
+**[국내 장소 · 상세 여정 첫날]**
+이 요청은 국내 장소입니다. 「상세 여정」 첫날은 아래 두 갈래로 나눠 적어 주시면 국내 출발과 해외 도착이 한 흐름에 섞이지 않습니다.
+- 국내 출발: 국내에서 이 장소로 들어오는 첫날 이동
+- 해외 도착: 기준 도착 공항 제주국제공항 (CJU)에서 시내까지의 첫날 이동
+기준 도착 공항은 위 입력값과 같게 맞춰 주세요. journey_timeline과 categories.itinerary 첫날에 두 갈래를 함께 적어 주시면 됩니다.
 
 **[핵심 분석: 복잡도 평가]**
```

### 부산 (기준 도착 공항 김해국제공항 PUS)

`resolveRentalAirport({ slug: "busan", name: "부산", country: "대한민국", lat: 35.1796, lng: 129.0756 })` → `PUS`

```diff
 **[기준 날짜]**
 오늘은 2026-12-31 (Asia/Seoul)입니다. ...
+**[국내 장소 · 상세 여정 첫날]**
+이 요청은 국내 장소입니다. 「상세 여정」 첫날은 아래 두 갈래로 나눠 적어 주시면 국내 출발과 해외 도착이 한 흐름에 섞이지 않습니다.
+- 국내 출발: 국내에서 이 장소로 들어오는 첫날 이동
+- 해외 도착: 기준 도착 공항 김해국제공항 (PUS)에서 시내까지의 첫날 이동
+기준 도착 공항은 위 입력값과 같게 맞춰 주세요. journey_timeline과 categories.itinerary 첫날에 두 갈래를 함께 적어 주시면 됩니다.
 
 **[핵심 분석: 복잡도 평가]**
```

참고로 같은 규칙에서 춘천은 `ICN`, 경주는 `PUS`입니다. 영문 locale도 국내일 때만 같은 뜻의 블록을 넣습니다.

## 2. 3곳 전후 비교 (첫날 텍스트)

스테이징에서 수정 전·후 플래너를 생성하지 못했으므로, **모델이 쓴 첫날 본문 비교는 없습니다.** 아래는 생성에 들어가는 **입력 프롬프트의 첫날 관련 지시**입니다.

| 장소 | 수정 전 첫날 관련 지시 | 수정 후 추가된 첫날 지시 | 생성 첫날 본문 |
|---|---|---|---|
| 화천 | `journey_timeline`: 인천에서 목적지까지. `itinerary`: 체류 1·2·3일(첫날·둘째 날·셋째 날). 국내/해외 도착 분기 없음 | 첫날을 **국내 출발**과 **해외 도착(인천국제공항 ICN→시내)** 두 갈래로 작성 | 스테이징 실생성 없음 |
| 제주 | 동일. 국내 제주인데도 기본 문구는 인천 출발·해외형 도착 전제 | 첫날을 **국내 출발**과 **해외 도착(제주국제공항 CJU→시내)** 두 갈래로 작성 | 스테이징 실생성 없음 |
| 부산 | 동일 | 첫날을 **국내 출발**과 **해외 도착(김해국제공항 PUS→시내)** 두 갈래로 작성 | 스테이징 실생성 없음 |

수정 전 공통 지시(국내·해외 구분 없음):

- `"journey_timeline"`: 인천에서 목적지까지의 예상 경로
- `"itinerary"`: 목적지 체류 기준 1·2·3일 동선(첫날·둘째 날·셋째 날)

수정 후에도 위 문장은 유지하고, 국내일 때만 첫날 두 갈래 블록을 덧붙입니다.

## 3. 위험 · 해외 장소 영향 없음 확인

- 해외 영향: `country`가 한국/대한민국/South Korea가 아니면 Edge가 `domesticArrival`을 넘기지 않습니다. 하얼빈 프롬프트 전후 `diff`는 빈 결과였습니다. 기존 `toolkit-prompt-asof`·`toolkit-country-entry-prompt` 테스트의 하얼빈·상하이 핵심 문장도 유지됩니다.
- 출력 형식: JSON 키·예시·스마트 링크 규칙은 바꾸지 않았습니다. 모델이 첫날을 두 갈래로 쓰는지는 스테이징 생성 전에는 확인되지 않았습니다.
- 남은 긴장: 국내 프롬프트에도 기존 「인천에서 출발」「인천에서 목적지까지」 문장이 그대로 있습니다. 이번 초안은 그 문장을 지우지 않고 첫날 분기만 덧붙였습니다. 생성 결과가 여전히 인천 단일 경로이면, 대표님 확인 후 국내일 때만 그 문장을 완화하는 후속이 필요할 수 있습니다.
- 공항 값: Edge는 i18n을 쓰는 `rentalAirportMatch.js` 전체를 Deno에 넣지 않고, 같은 `travelSpotAirports.json`·허브 반경으로 `resolveToolkitDomesticArrivalAirport`를 계산합니다. 화천·춘천·제주·부산·경주는 `resolveRentalAirport`와 IATA·공식명이 같음을 단위 테스트로 확인했습니다.
- 국가 누락: 요청 `country`가 비어 있으면 국내 블록이 빠집니다. 클라이언트 `buildPlannerToolkitInvokeBody`는 `country`를 보냅니다.
- 운영 데이터: 기존 저장 플래너는 이번 초안만으로 바뀌지 않습니다.

## 4. 스테이징 실생성에 필요한 것

이번 VM에서 확인한 상태:

- 주입된 `VITE_SUPABASE_URL`은 운영 프로젝트 `phdjnbfitvmrguqzverm`입니다. 운영 Edge 호출·운영 DB 쓰기·운영 플래너 재생성은 하지 않았습니다.
- 스테이징 프로젝트 `qeqszwxjvhnbzhkchera` (`gateo-staging-temp`)는 관리 API 기준 **INACTIVE**입니다.
- 스테이징 호스트 `https://qeqszwxjvhnbzhkchera.supabase.co` TLS가 실패했습니다 (`SSL_ERROR_SYSCALL` / unexpected EOF).
- VM 환경에 스테이징 전용 URL·anon 키는 없었습니다.

실생성 재개 조건:

1. 스테이징 프로젝트를 다시 활성하고 TLS가 열리는지 확인
2. 스테이징 URL·anon(또는 생성에 필요한) 키를 운영 키와 분리해 제공. 키 값은 채팅·로그에 남기지 않음
3. **스테이징에만** `update-place-toolkit` 배포 (수정 전 함수로 3곳 생성 → 수정 후 함수로 3곳 생성)
4. 스테이징 Gemini 키·`place_toolkit` 쓰기 가능 여부 확인. DDL은 필요 없어 보이며, 스키마 변경이 필요하면 중단하고 보고
5. 화천·제주·부산 각각 `journey_timeline` 앞부분과 `categories.itinerary` 첫날을 수정 전/후로 비교
6. 운영(`phdjnbfitvmrguqzverm`) 배포·운영 DB 쓰기·운영 재생성은 계속 금지

## 5. 운영 반영 절차

1. 대표님 확인 전에는 이 초안을 운영에 올리지 않습니다.
2. 확인 뒤에도 **스테이징 실생성 비교가 끝난 다음**에만 운영 Edge 반영을 검토합니다.
3. 운영에 반영되어도 기존 플래너를 한꺼번에 다시 돌리지 않습니다.
4. 기존 국내 플래너는 **6~12개월 주기 재작성** 때 새 프롬프트가 자연스럽게 적용되게 둡니다.
5. 운영 DB DDL, 운영 일괄 재생성, `cursor/*` Vercel 배포 설정 변경은 이 작업 범위가 아닙니다.

## 6. 로컬 검증

- `node --import ./scripts/register-src-esm.mjs --import ./scripts/register-jsx-hook.mjs --test scripts/health/toolkit-domestic-arrival-prompt.test.mjs scripts/health/toolkit-prompt-asof.test.mjs scripts/health/toolkit-country-entry-prompt.test.mjs` — 통과
- `npm run test:health` — 2808 pass
- `npm run lint` — PASS (기존 warning만)
