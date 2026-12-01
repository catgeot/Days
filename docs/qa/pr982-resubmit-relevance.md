# PR #982 재제출 — 가까운 투어 관련성

요청은 activities.frame이 실제로 돌려주는 상위 3개 상품이 안내 문구의 도시·권역에 있는지다. 판정 `on`은 프레임이 그려지는지만 본다.

요청은 플래너 위젯과 같다. `https://widget.getyourguide.com/default/activities.frame` · `locale_code=ko-KR` · `currency=KRW` · `number_of_items=3` · `partner_id`는 `src/utils/gygAffiliateLinks.js`의 공개 제휴 아이디. 상품 URL은 응답 `urlToAdp`에서 추적 쿼리를 뺀 경로다. 위치는 같은 응답의 `primaryLocation.name` · `primaryLocation.id` · `urlPath` · `coordinates`다.

공개 상품 HTML(`getyourguide.com/...-t{id}/`)은 2026-11-29T23:29:25Z–23:29:29Z에 11건 모두 HTTP 403이라 본문 도시 필드를 쓰지 못했다. 위치 판정은 위젯 API 필드로 했다. 투어 탭 기본값 `number_of_items=12`의 상위 3개는, 남긴 쿼리 네 개에 대해 2026-11-29T23:29:23Z–23:29:25Z 재요청에서 3개짜리 응답과 같았다.

## 요약

| 원래 쌍 | 원래 쿼리 상위 3 | 지도 |
|---|---|---|
| 산티아고 중앙시장 (`Mercado Central`) | 통과 | 유지. 쿼리 `Santiago Plaza de Armas` |
| 산티아고 (`Santiago`) | 실패 | 유지. 실패 쿼리를 빼고 검증된 `Palacio de La Moneda` |
| 산베르나르도 (`San Bernardo`) | 실패 | 유지. 실패 쿼리를 빼고 검증된 `Palacio de La Moneda` |
| 사이판 계열 11곳 + 티니안 | 실패 | 제거. 더 구체적인 사이판 쿼리도 재검증에서 실패 |

남긴 장소 3. 제거 12. 칩으로 남는 쿼리 `Cerro Santa Lucía` · `Bellavista`도 상위 3이 산티아고, 칠레다. `Puente Alto`는 상위 3이 한 도시가 아니라 빼 두었다.

## 15쌍

시각은 UTC. 같은 쿼리를 쓰는 쌍은 한 번 받은 응답을 같이 적는다.

### 사이판 아메리칸 메모리얼 파크 — 실패

가져옴: 2026-11-29T23:23:20.302Z. 대상은 사이판(북마리아나). 상위 3은 모두 로스앤젤레스다.

| # | 제목 | URL | 위치 |
|---|---|---|---|
| 1 | 로스앤젤레스: 할리우드 사인 하이킹(전면 및 후면 오시는 길) | https://www.getyourguide.com/los-angeles-l179/los-angeles-hollywood-sign-guided-hike-t379419/ | 로스앤젤레스 군 · id 179 · `/los-angeles-l179/` · 34.1299656, -118.326936 |
| 2 | 유니버설 스튜디오 할리우드: 일반 입장권 | https://www.getyourguide.com/los-angeles-l179/universal-studios-hollywood-general-admission-tickets-t429023/ | 로스앤젤레스 군 · id 179 · 34.1381168, -118.3533783 |
| 3 | 로스앤젤레스: 버블 플래닛 몰입형 체험 티켓 | https://www.getyourguide.com/los-angeles-l179/los-angeles-bubble-planet-immersive-experience-ticket-t1333950/ | 로스앤젤레스 군 · id 179 · 34.0371759, -118.2319225 |

이 쿼리를 쓰던 12쌍은 모두 제거했다. 찰란카노아, 가라판, 사이판(여행지), 사이판(허브), 만세절벽, 금지섬 전망대, Grotto, 마나가하, 마이크로 비치, 자살절벽, 수수페, 티니안.

도시 단위로 바꿔 다시 받았다. 상위 3이 사이판이 아니면 넣지 않았다.

| 쿼리 | 시각 | 상위 3 위치 | 판정 |
|---|---|---|---|
| `Saipan` | 2026-11-29T23:23:22.975Z | 리스본 · 싱가포르 · 사파 | 실패 |
| `Saipan Northern Mariana Islands` | 2026-11-29T23:25:06.905Z | 싱가포르 · 싱가포르 · 마푸투 | 실패 |
| `Garapan Saipan` | 2026-11-29T23:25:07.822Z | 골드코스트 · 구수구(쑤저우) · 싱가포르 | 실패 |
| `American Memorial Park Saipan` | 2026-11-29T23:25:08.737Z | 로스앤젤레스 군 3건 | 실패 |
| `Northern Mariana Islands` | 2026-11-29T23:25:09.389Z | 그헝-꺄스 · 빅토리아(세이셸) · 마푸투 | 실패 |

### 산티아고 중앙시장 → `Santiago Plaza de Armas` — 통과

가져옴: 2026-11-29T23:23:21.010Z. 12개 요청의 상위 3 재확인: 2026-11-29T23:29:23.550Z. 대상은 산티아고, 칠레.

| # | 제목 | URL | 위치 |
|---|---|---|---|
| 1 | 산티아고: 유서 깊은 구시가지 가이드 워킹 투어 | https://www.getyourguide.com/santiago-chile-l226/santiago-guided-walking-tour-of-the-historical-old-town-t806277/ | 산티아고, 칠레 · id 226 · `/santiago-chile-l226/` · -33.4424189, -70.6539455 |
| 2 | 산티아고: 홉온홉오프 버스 1일권 및 케이블카 티켓 | https://www.getyourguide.com/santiago-chile-l226/santiago-1-day-hop-on-hop-off-bus-ticket-and-cable-car-t441065/ | 산티아고, 칠레 · id 226 · -33.4003747, -70.5762432 |
| 3 | 현지인처럼 먹어보기 – 진정한 경험: 산티아고 맛집 투어 | https://www.getyourguide.com/santiago-chile-l226/santiago-food-tasting-tour-t939901/ | 산티아고, 칠레 · id 226 · -33.4351835, -70.6435503 |

같이 남는 칩도 같은 기준으로 통과했다.

| 쿼리 | 시각 | 상위 3 위치 |
|---|---|---|
| `Cerro Santa Lucía` | 2026-11-29T23:25:01.543Z · 12개 재확인 2026-11-29T23:29:24.763Z | 산티아고, 칠레 3건. 세 번째는 `santiago-de-chile-historic-center-expert-guide-in-history-and-gastronomy-t769644` |
| `Palacio de La Moneda` | 2026-11-29T23:25:02.230Z · 12개 재확인 2026-11-29T23:29:24.202Z | 산티아고, 칠레 3건. 세 번째는 `santiago-highlights-parks-and-politics-bike-tour-t179378` (-33.4325289, -70.6346801) |
| `Bellavista` | 2026-11-29T23:25:02.860Z · 12개 재확인 2026-11-29T23:29:25.325Z | 산티아고, 칠레 3건. `t992136` 산크리스토발, `t935651` 펍 크롤, `t179357` 마켓 자전거 |

### 산티아고 → `Museo de la Memoria` — 실패 (장소는 다른 쿼리로 유지)

가져옴: 2026-11-29T23:23:22.122Z. 대상은 산티아고, 칠레. 3번이 멕시코시티라 이 쿼리는 뺀다.

| # | 제목 | URL | 위치 |
|---|---|---|---|
| 1 | 산티아고: 라 모네다에서 박물관까지 — 기억과 인권 | https://www.getyourguide.com/santiago-chile-l226/santiago-la-moneda-to-the-museum-memory-human-rights-t1444097/ | 산티아고, 칠레 · id 226 · -33.442576, -70.6532826 |
| 2 | 정치 분석가와 함께하는 기억의 박물관 투어 & 커피 한 잔 | https://www.getyourguide.com/santiago-chile-l226/museum-of-memory-tour-with-a-political-analist-coffee-stop-t1227084/ | 산티아고, 칠레 · id 226 · -33.4401029, -70.6795416 |
| 3 | 멕시코시티: 기억과 관용 박물관 입장권 | https://www.getyourguide.com/mexico-city-l194/mexico-city-ticket-de-entrada-museo-memoria-y-tolerancia-t427107/ | 멕시코시티 · id 194 · `/mexico-city-l194/` · 19.4343034, -99.1441146 |

다음 후보 `Palacio de La Moneda` 상위 3이 모두 산티아고, 칠레라 그 쿼리를 기본으로 둔다. 도시명만 바꾼 쿼리는 쓰지 않았다.

| 쿼리 | 시각 | 상위 3 위치 | 판정 |
|---|---|---|---|
| `Santiago` | 2026-11-29T23:23:23.909Z | 산티아구 섬 · 타라팔 · 프라이아 (카보베르데) | 실패 |
| `Santiago Chile` | 2026-11-29T23:25:04.080Z | 프라이아 · 아소마다 · 프라이아 | 실패 |
| `Santiago de Chile` | 2026-11-29T23:25:04.741Z | 산티아고, 칠레 3건 (발파라이소·카혼 델 마이포 당일) | 위치 필드는 통과. 이미 검증된 카탈로그 후보가 있어 새 쿼리로 넣지 않음 |

### 산베르나르도 → `Maipú` — 실패 (장소는 다른 쿼리로 유지)

가져옴: 2026-11-29T23:23:21.562Z. 대상은 산티아고의 마이푸. 상위 3은 멘도사다.

| # | 제목 | URL | 위치 |
|---|---|---|---|
| 1 | 멘도사 출발: 3개의 와이너리, 올리브 오일 공장 투어 & 시음 | https://www.getyourguide.com/mendoza-l673/3-wineries-tour-half-day-t679486/ | 멘도사 · id 673 · `/mendoza-l673/` · -32.889415, -68.8482789 |
| 2 | 멘도사의 최고의 와이너리, 와인 시음, 점심 식사! | https://www.getyourguide.com/mendoza-l673/mendoza-s-top-wineries-semi-private-tour-t609648/ | 멘도사 · id 673 · -32.8894587, -68.8458386 |
| 3 | 멘도사 60번 국도: 와인 시식 및 엑스트라 버진 올리브 오일(AOVE)이 포함된 3곳의 와이너리 투어 | https://www.getyourguide.com/mendoza-l673/route-60-mendoza-experience-at-three-wineries-with-wine-tasting-and-extra-virgin-olive-oil-t1313067/ | 멘도사 · id 673 · -32.8894587, -68.8458386 |

`Puente Alto` (2026-11-29T23:25:03.477Z)는 1·3번이 푸엔테알토, 2번이 산티아고 출발 엘 예소(`t1107026`, -33.4314428, -70.609455)라 실패. `Maipu Santiago` (2026-11-29T23:25:05.365Z)는 카보베르데. `Maipú Chile` (2026-11-29T23:25:06.037Z)는 산티아고와 산호세데마이포가 섞인다. 기본 쿼리는 검증된 `Palacio de La Moneda`다.

## 화면

390×844, `deviceScaleFactor` 1, `lang=ko`, 문서 `lang=ko`. GetYourGuide는 목업하지 않았다. 브라우저가 연 activities.frame 상위 3개는 위 표와 같다 (산티아고 2026-11-29T23:38:50.611Z, 중앙시장 2026-11-29T23:39:01.363Z, 산베르나르도 2026-11-29T23:39:11.816Z, 후쿠오카 2026-11-29T23:39:23.264Z).

투어 탭 `/place/{slug}?open=tour&lang=ko`:

- `tour-mercado-central.png` — «산티아고 중앙시장 투어가 없어 가까운 산티아고 아르마스 광장 투어를 보여 드려요»
- `tour-san-bernardo.png` — «산베르나르도 투어가 없어 가까운 산티아고 라 모네다 투어를 보여 드려요»
- `tour-santiago.png` — «산티아고 투어가 없어 가까운 산티아고 라 모네다 투어를 보여 드려요»
- `tour-saipan-removed.png` — 제거된 쌍. «이 장소와 맞는 투어가 없어요»
- `tour-fukuoka-control.png` — 후쿠오카 자기 투어. 가까운 투어 안내 없음. 상위 위치는 후쿠오카시

플래너 `/place/{slug}/planner`는 저장된 툴킷이 없으면 «여행할 필수 정보가 없습니다»에서 끝나, 즐기기 단계의 지도·명소 위젯이 마운트되지 않는다. 이 장소들의 실제 GYG 표면은 투어 탭이다.
