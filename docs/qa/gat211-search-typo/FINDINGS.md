# 지구본 검색 오타 — 가미고치 → 가미코치 (조사)

- 기준 커밋: `main` `27876fc8c` (origin/main과 동일, 2026-12-16 확인)
- 라이브: `https://www.gateo.kr/explore` 를 390×844, `deviceScaleFactor: 1`, 클립 너비 390으로 입력
- 이번 턴: 코드 변경·커밋·PR·Edge 배포·DB 쓰기 없음
- 캡처·네트워크 요약은 이 폴더. 비밀값은 넣지 않음

## 원인 한 줄

탐색 창 Enter는 `requireChoice`라서 로컬 목록과 Mapbox Search Box만 보고 바로 «결과 없음»으로 끝나고, 한글 오타인 «가미고치»는 지명 목록에도 없고 Mapbox도 0건이라 MOONi 오타 교정(`search_intent`)까지 도달하지 않아요.

## 1. 검색 경로

사람이 지구본 위 검색 알약을 누르면 `/explore`가 열리고 `SearchDiscoveryModal`이 떠요. 타이핑과 Enter는 서로 다른 함수에서 끊겨요.

### 1.1 타이핑 (드롭다운)

`SearchDiscoveryModal`의 검색어 effect → 즉시 `buildLocalSearchSuggestions` → 120ms 뒤 `runExploreHybridSuggestUpdate` → `buildHybridSearchSuggestions`.

| 단계 | 파일 · 함수 | «가미고치»에서 하는 일 |
|---|---|---|
| 로컬 목록 | `searchSuggestions.js` `buildLocalSearchSuggestions` | `cityAttractionHubs.json` 허브·별칭·명소, 정착지, 여행지, 도시. 이름·별칭의 prefix / 포함 / 역prefix만 봐요 (`cityAttractionHubs.js` `matchCityAttractionHubsPrefix`). 편집 거리 없음 |
| 허브 exact면 Mapbox 생략 | `buildHybridSearchSuggestions` | exact 허브·명소·정착지가 있으면 원격 검색을 기다리지 않아요 |
| Mapbox Search Box | `mapboxSearchBox.js` `searchBoxForward` | `types=place,city,poi`, `auto_complete=true`. 한글이면 `language=ko`, 한글이 아니면 `language=en` (`buildHybridSearchSuggestions`의 language 분기). 한자 «上高地»는 한글이 아니라 **영어**로 나가요 |
| Geocoding v5 보강 | `mapboxGeocodeSuggestions.js` `geocodeForwardSuggestionHits` | Search Box가 비었거나, 한글인데 해외 히트가 쿼리를 덮지 못할 때만 (`travelSearchHomonyms.js` `shouldSupplementGeocodeHits`). 타입은 `place,region,locality` |
| 이름 필터 | `exploreRemoteHitMatch.js` `dropUnrelatedMapboxSuggestions` | 쿼리와 지명이 prefix·포함으로 맞을 때만 남겨요. 한 글자 오타(고↔코)는 여기서 버려요 |
| 빈 목록 UI | `SearchSuggestionList.jsx` | 장소 행이 0이면 «MOONi에게 "…" 여행지 추천받기»만 남아요. 이 줄은 채팅(`handleStartChat('MOONi')`)이고 장소 카드가 아니에요 |

가미코치(上高地)는 `cityAttractionHubs.json`에 없어요. `matsumoto` 허브 이름은 «마츠모토»이고 명소는 마츠모토성·나카마치 등이에요. 별칭에 上高地·Kamikochi·가미코치가 없어요. `mapboxSettlementPlaces.json`의 마츠모토 정착지(시오지리·아즈미노·오마치)에도 없어요.

### 1.2 Enter (탐색 창이 실제로 타는 길)

`SearchDiscoveryModal` `handleSearchSubmit`은 `onSearch`를 부르고, 홈은 `handleSmartSearch(query, { requireChoice: true })`예요 (`index.jsx`).

`useHomeHandlers.js` `handleSmartSearch`의 `requireChoice` 분기는 여기서 끝나요.

1. 도·허브 exact, 큐레이션, 축제, 국내 TourAPI(`resolveKoreaDestinationFirstPass`), 국내 동명
2. `buildExploreSiteSearchHybridSuggestions` / `buildHybridSearchSuggestions` (위 1.1과 같은 목록)
3. `pickEnterSuggestionMatches` → `placeNameMatchesSearchQuery` (`searchEnterMatch.js`)
4. 맞는 행이 없으면 **`{ __noResults: true }`를 반환하고 함수를 빠져요**

그 다음에야 `getCoordinatesFromAddress`(Mapbox Geocoding 우선, Nominatim 폴백, `geocoding.js`)와 `apiClient.invokeGeminiTask('search_intent')`가 있어요. 탐색 Enter는 그 분기에 들어가지 않아요. 라이브에서도 `gemini-proxy`와 Nominatim 요청이 0건이었어요. 보인 Edge 호출은 국내 `tourapi-proxy`뿐이에요.

«결과 없음» 문구는 `SearchDiscoveryModal` `renderContent`의 `searchNoResultQuery`예요. 카피는 `ko.json` `home.explore.searchNoResults` («「{{query}}」와 맞는 장소가 없습니다.»). 그 위에 타이핑 안내 `aiExploreHint`는 «지명을 못 찾으면 AI가 이어서 찾아요»라고 되어 있는데, 이 Enter 경로에서는 AI가 이어지지 않아요.

### 1.3 목록 밖 지명 · 이미 있는 MOONi 교정

`requireChoice`가 아닌 호출(홈 URL 쿼리 등)만 Smart Search 폴백에 들어가요.

| 장치 | 동작 | 가미고치에 걸리는 이유 |
|---|---|---|
| `shouldSkipOverseasAiTypoForQuery` | 한글이고 시설·무드가 아니면 AI 교정을 **건너뜀** | «가미고치»는 한글 지명 오타라 이 함수가 참 |
| `verifyAndNormalizeCandidate` | 그 스킵이 참이고 후보 국가가 한국이 아니면 `null` | 모델이 일본 가미코치를 돌려줘도 검증에서 버려요 |
| `isPlausibleForwardHit` | 한글 쿼리의 Nominatim 결과는 `country_code === kr`만 통과 | 일본 히트는 버려요. 시설·섬·일부 랜드마크(에펠탑 등)만 예외 |
| `pickRankedMapboxFeature` | 점수 40 미만·도로명 라벨은 탈락 | Enter의 이 지오코더는 탐색 `requireChoice`에서 호출되지 않음 |
| `placeNameMatchesSearchQuery` | 완전 일치, 또는 4자 이상이고 편집 거리 1 | «가미고치»↔«가미코치»는 거리 1이라 **후보가 목록에 있으면** 통과. «가마고치»는 거리 2라 불통. 지금은 후보 자체가 없어요 |
| `search_intent` | `gemini-proxy` → `templates.js` `renderSearchIntent` mode `typo` | 모델 `gemini-3.1-flash-lite`, 출력 상한 512. JSON에 `name`, `name_en`, `country`, `lat`, `lng`, `reason`. 캐시는 `search_dictionary` (`upsert_search_dictionary` RPC). 탐색 Enter는 이 태스크를 부르지 않아요 |
| 드롭다운 MOONi 줄 | `onAskMooni` → «{검색어} 여행지 추천해줘» 채팅 | 오타를 장소 카드로 열지 않아요 |

목록에 없는 해외 지명은 지금 «로컬 불일치 → Mapbox 이름이 글자 그대로 겹치면 드롭다운 → 아니면 결과 없음»이에요. 오타 교정·한자 정식명·영문 계곡명은 이 틈으로 빠져요.

## 2. 다섯 입력

라이브 시각: 2026-12-16. 화면은 이 폴더 PNG (모두 390×844). 네트워크는 `live-capture.json`.

Nominatim은 사이트가 부른 것이 아니라, 조사에서 공개 API를 직접 호출한 결과예요 (`Accept-Language: ko`와 `en` 모두). Photon은 SSL 연결이 끊겨 응답을 받지 못했어요.

가미코치 좌표(Nominatim, 上高地·Kamikochi): 관광 노드 36.2462, 137.6355 / 계곡 36.2539, 137.6609. 마쓰모토시, 나가노현, 일본.

| 입력 | 타이핑 (라이브) | Enter (라이브) | Mapbox (사이트가 받은 응답) | Nominatim 공개 API |
|---|---|---|---|---|
| 가미고치 | 장소 0건. MOONi 채팅 줄만. `gami-gochi-typing.png` | «결과 없음». `gami-gochi-enter.png` | Search Box ko/en 0건. Geocoding v5 0건. gemini-proxy 없음 | 1건: 히로시마 구레시 버스 정류장 «가미고치»(Kami-gochi). 상고지가 아님. `highway`/`bus_stop` |
| 가미코치 | 장소 0건. MOONi 채팅 줄만. `gami-kochi-typing.png` | «결과 없음». `gami-kochi-enter.png` | Search Box·Geocoding v5 모두 0건 | 0건. OSM 이름에 한글 «가미코치»가 안 걸려요 |
| 가마고치 | 장소 0건. MOONi 채팅 줄만. `gama-gochi-typing.png` | «결과 없음». `gama-gochi-enter.png` | Search Box·Geocoding v5 모두 0건 | 0건 |
| 上高地 | 장소 0건. MOONi 채팅 줄만. `kanji-typing.png` | «결과 없음». `kanji-enter.png` | Search Box `language=en` 3건: Yorktown Heights(미국), Highlands(미국 뉴저지), Felsőgagy(헝가리). 이름 필터가 전부 버림. 일본 상고지 없음 | 2건 모두 나가노 가미코치 (Kamikōchi 계곡, Kamikochi 관광) |
| Kamikochi | 장소 1줄이 화면에 남음: «Salon Kecantikan Kamikochi», Depok, Indonesia. `kamikochi-typing.png` | «결과 없음». 살롱 이름은 쿼리와 완전 일치·거리 1이 아니라 Enter가 버려요. `kamikochi-enter.png` | Search Box 상위가 인도네시아 살롱·켄다리 상점, 독일 세무사무소, 말레이시아 Kamikichii, 인도 코치 지명. 나가노 계곡 없음. 히트가 있어 Geocoding v5 보강은 생략 | 2건 모두 나가노 가미코치 |

코드로 본 예상과 라이브가 같아요. 한글 세 글자는 목록·Mapbox가 비고, 한자·영문은 Mapbox가 다른 나라 지명·상호를 주거나(한자) 상호만 주고(영문), Enter의 이름 일치 조건이 그걸 장소로 확정하지 않아요. 공개 Nominatim은 한자·영문에서 정답을 가지고 있는데, 탐색 Enter는 Nominatim을 부르지 않아요.

## 3. 개선안

빈 결과이거나 신뢰가 낮을 때, 지금 결과 자리에 제안 한 줄을 넣어요.

> 가미코치로 찾으셨나요?

누르면 기존 장소 선택(`onSelect` → 장소 카드)과 같은 길으로 열어요. 입력 칸·버튼을 새로 만들지 않아요. 드롭다운의 «MOONi에게 추천받기»는 채팅이라 이 줄과 역할이 달라요. 제안 줄은 그 채팅 줄 위, 장소 행이 앉는 자리에 둬요. Enter 뒤 «결과 없음» 블록에도 같은 줄을 한 번 더 보여요.

### 3.1 호출 조건

아래가 모두 참일 때만 `search_intent` mode `typo`를 불러요.

- 플래그가 켜져 있음
- 검색어가 2자 이상이고, 초성만·무드 문장·시설 별칭 분기가 아님
- 로컬·Mapbox가 끝난 뒤, `placeNameMatchesSearchQuery`를 통과한 장소가 없음
- 신뢰 낮음: 장소 행이 0이거나, 화면에 남은 행이 상호 부분일치뿐임 (Kamikochi 살롱처럼 쿼리 문자열이 이름 안에만 들어 있는 경우)

Enter의 `requireChoice`가 `__noResults`를 반환하기 **전에** 이 호출을 넣어요. `shouldSkipOverseasAiTypoForQuery`는 이 제안에서 해외 한글 교정을 막으면 안 돼요. 그 가드가 남아 있으면 모델이 가미코치를 줘도 `verifyAndNormalizeCandidate`가 일본 좌표를 버려요.

검증은 교정된 `name_en`(Kamikochi)로 Mapbox를 한 번 더 보거나, 모델 좌표를 역지오코딩해 나라가 일본·이름이 계곡·관광과 맞는지 확인해요. 한글 원문으로 Nominatim을 다시 치면 `isPlausibleForwardHit`가 일본을 버리므로, 검증 쿼리는 교정된 라틴·한자 이름을 써요.

맞는 행이 이미 있으면 모델을 부르지 않아요. 자동으로 카드를 열지 않고, 탭해야 열려요.

### 3.2 횟수 · 디바운스 · 캐시

- 타이핑: 지금 Mapbox 디바운스(120ms) 뒤에, 장소 행이 비거나 신뢰가 낮으면 **추가로 500ms** 쉬었다가 1회. 글자가 바뀌면 이전 요청은 버려요
- 동시에 1개만. 세션당 8회
- 같은 정규화 검색어는 세션 메모리에서 재사용
- 브라우저 `localStorage` 30일 (`gateo:search-typo:v1`, 검색어 → 이름·영문·나라·좌표·이유)
- 서버는 테이블을 늘리지 않고 기존 `search_dictionary`만 읽어요. 쓰기는 이미 있는 `upsert_search_dictionary` RPC. DDL 없음. 검증을 통과한 뒤에만 저장해요
- 서버 한도는 그대로 둬요. `gemini-proxy` `search_intent` 전역 일 400, IP 분당 4, IP 일 40 (`limits.ts`). 새 한도를 올리지 않아요

### 3.3 지연 · 비용

- 모델 `gemini-3.1-flash-lite`, 출력 상한 512, 클라이언트 타임아웃은 지금과 같이 5.5초 (`EXPLORE_SEARCH_AI_TIMEOUT_MS`)
- 빈 결과가 먼저 보이고, 제안 줄은 그 다음 붙어요. 체감 대기는 보통 1–3초, 최악 5.5초
- 호출당 입력은 기존 typo 프롬프트(수백 토큰) + 검색어, 출력은 지명 JSON 한 건
- 비용은 기존 `search_intent` 일 400 안에서 흡수해요. 한도를 늘리거나 과금 상한을 바꾸지 않아요

### 3.4 실패하면

오류를 삼키지 않아요. «결과 없음» 문단 아래에 한 줄로 보여요.

- 시간 초과·네트워크: «비슷한 지명을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.»
- 429·기능 한도: 지금 `AI_FEATURE_LIMIT_MESSAGE`를 그 자리에 보여요 (`window.alert`로 바꾸지 않음)
- JSON이 깨졌거나 좌표가 비었음: «교정 결과를 확인하지 못했어요.» 가짜 카드는 만들지 않아요
- 모델 지명과 지오코더가 120km보다 멀리 어긋남: 그 사실만 적고 카드를 열지 않아요

### 3.5 Edge를 바꿀지

1차에서는 **Edge를 바꾸지 않아요.** `search_intent` typo JSON에 정식 지명·영문·나라·좌표·이유가 이미 있어요. 고칠 곳은 클라이언트 게이트와 제안 줄이에요. Edge를 안 바꾸면 프리뷰 짝배포는 필요 없어요.

나중에 신뢰도 숫자나 후보 배열을 JSON에 넣으려면 `templates.js` `renderSearchIntent`와 클라이언트를 같은 프리뷰에서 같이 시험해야 해요. 그 전제는 1차에 넣지 않아요.

### 3.6 플래그

`VITE_GATEO_SEARCH_TYPO_SUGGEST`

`gateoFeatureFlags.js`의 다른 `VITE_GATEO_*`와 같이 값 `'1'`일 때만 켜요. 기본은 꺼 두고, Preview 환경에서만 켠 뒤 다섯 입력을 확인해요.

### 3.7 손댈 파일

| 파일 | 이유 |
|---|---|
| `src/pages/Home/hooks/useHomeHandlers.js` | `requireChoice`의 `__noResults` 직전에서 typo 제안을 붙임. 해외 한글을 무조건 건너뛰는 가드를 이 경로에서 품 |
| `src/pages/Home/lib/searchTypoSuggest.js` (새 파일) | 호출 조건, 세션 8회, 디바운스 취소, 캐시 키 |
| `src/pages/Home/components/SearchDiscovery/SearchSuggestionList.jsx` | 장소 행 자리에 «○○로 찾으셨나요?» 한 줄. 탭하면 기존 `onSelect` |
| `src/pages/Home/components/SearchDiscoveryModal.jsx` | «결과 없음» 블록에 같은 줄. 로딩·오류 문장 |
| `src/i18n/locales/ko.json`, `en.json` | 제안 문장·오류 문장 |
| `src/shared/gateoFeatureFlags.js` | 플래그 |
| 단위 테스트 (기존 검색 테스트 옆) | 가미고치→제안 1줄, 가마고치는 거리 2여도 모델 후보로만 다룸, 이미 일치하는 행이 있으면 모델 미호출, 오류 문구가 남음 |

`cityAttractionHubs.json`에 가미코치 한 줄을 넣는 것은 이 버그의 대체 수단이 아니에요. 목록 밖 지명과 오타를 모델로 받자는 요구와 어긋나요. 데이터 추가는 나중 별도 작업으로 두어요.

### 3.8 예상 일정

작업량으로만 적어요.

1. 진행 중인 지구본 탐색 줄 수정이 `main`에 반영된 다음 착수해요. 그 전에 같은 `handleSmartSearch`를 고치면 충돌나요.
2. 그다음 한 묶음으로 클라이언트 게이트, 제안 줄, 플래그, 단위 테스트를 넣어요. Edge·DB 스키마는 그대로예요.
3. feature 프리뷰에서 위 다섯 입력을 390 너비로 다시 봐요. 가미고치·가미코치·가마고치는 제안 줄이 가미코치 카드를 열고, 上高地·Kamikochi도 나가노 카드로 모이며, 인도네시아 살롱이 확정 결과로 남지 않는지 확인해요.
4. 프리뷰가 맞으면 플래그 기본값을 켜는 건 그 확인 다음이에요. 1차에는 Edge 배포와 `main` 코드 머지를 하지 않아요.

## 4. 하지 않은 것

조사 턴에서 하지 않은 일이에요. 1차 구현과 점검 수정은 그 뒤에 같은 브랜치에 들어갔어요.

- 조사 턴의 소스 수정, Edge 배포, 운영 DB 쓰기, 테이블 변경
- `gemini-proxy` 실제 호출 (한도·과금을 쓰지 않음). 프롬프트와 태스크 계약만 코드에서 확인
- Photon 지오코더 (SSL로 연결 실패)

## 5. 사전 쓰기 경로

이 PR이 새로 넣는 쓰기는 `src/pages/Home/lib/searchTypoSuggest.js`의 `writeSearchDictionary`예요. 교정에 성공해 장소가 만들어진 뒤에만 `supabase.rpc('upsert_search_dictionary', …)`를 호출해요. 인자 `p_location_data`는 기존 `search_intent` 오타 JSON과 같은 칸(이름, 영문 이름, 나라, 좌표)이에요. 테이블을 만들거나 고치는 SQL은 없어요.

이 함수는 `requestSearchTypoSuggest`가 플래그 `VITE_GATEO_SEARCH_TYPO_SUGGEST`를 통과한 뒤에만 도달해요. 플래그가 꺼져 있으면 그 함수는 사전을 읽기 전에 `{ status: 'skipped' }`를 반환해요. 실패(형식 오류, 한도, 네트워크)는 사전에 쓰지 않아요.

`useHomeHandlers.js` 안에 원래 있던 `upsert_search_dictionary`는 이 PR이 추가한 경로가 아니에요. `requireChoice`가 아닌 기존 스마트 검색이 쓰던 호출이에요.

운영 DB에는 쓰지 않았어요. 프리뷰는 플래그가 꺼져 있어 화면에서 `search_intent`를 부르지 않아요. 플래그를 켜고 실제 응답을 받으면 성공 시 사전에 쓰게 되므로, 상태 코드와 본문은 남기지 않았어요.

플래그 기본값은 꺼짐이에요. 단위 테스트는 환경 값을 지운 기본 경로와 `enabled: false`에서 `writeDictionary`가 0회인 것을 확인해요.
