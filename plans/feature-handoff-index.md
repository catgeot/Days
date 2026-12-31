# 열린 feature — main 핸드오프 인덱스

**역할**: `main`에서 새 Cloud 세션을 열어도 **브랜치·PR·다음 제시어**를 즉시 찾을 수 있게 하는 SSOT.  
**규칙**: [`cloud-preview-continuity.md`](./cloud-preview-continuity.md) **§1.2** · **§6** · [`AGENTS.md`](../AGENTS.md) Cloud 핸드오프.

| | |
|--|--|
| **에이전트 (시작)** | 사용자 첫 메시지에 **채팅명 형식**(`{주제} #{N}, …`) 또는 **`@plans/feature-handoff-index.md`** 가 있으면 **본 파일 해당 행만** Read → 표의 **다음 제시어**·브랜치 checkout. `.ai-context` 전문·코드베이스 광역 grep **생략**. |
| **에이전트 (종료)** | feature 세션 종료 시 **해당 주제 행 갱신** + 주제 플랜 **§9** + 최신 일지 2~5줄 + **§1.2 다음 제시어 블록** 복붙. **다음 제시어 = 다음 작업**(복잡 로직·토큰 과다만 `사람 Preview QA` 세션) — [`AGENTS.md`](../AGENTS.md) Cloud · [`cloud-preview-continuity.md`](./cloud-preview-continuity.md) **§5**. |
| **main 동기화** | 위 3파일은 **`main` 반영 필수**(§1.5.4) — **`docs/…` docs 전용 PR + squash auto-merge**(직푸시 금지). feature **종료 시**(docs 머지 후) `merge origin/main` + `audit:docs-handoff-sync` PASS. **feature에 `plans/**` 커밋 금지**. **Plan 아티팩트만 갱신하고 docs PR 생략 금지** — [`cloud-preview-continuity.md`](./cloud-preview-continuity.md) §1.3. 절차: [`docs-on-main-workflow.md`](./docs-on-main-workflow.md) §충돌 방지.
| **주제 종료** | PR 병합 후 해당 행 **삭제** 또는 `active: false` + 병합 SHA 기록. |

---

## 활성 목록

### 로그인 흐름 — 게이트 되돌이·한글화·가입 동의

| | |
|--|--|
| **상태** | **#1 코드 PR** · `192c612ef` · PR [#1231](https://github.com/catgeot/Days/pull/1231) · 병합 전 |
| **브랜치** | `cursor/login-flow-16e5` |
| **일지** | [`2026-12-30-project-log.md`](./2026-12-30-project-log.md) |
| **Preview** | git `https://days-git-cursor-login-flow-16e5-catgeots-projects.vercel.app/auth/signup` · `/auth/login` · `/blog` |
| **VERIFY** | lint · build PASS · `test:e2e:login-flow` 14 pass(390·1280) |
| **금지** | PR 병합(사람 Preview 전) · 체크박스·생년월일·메일 템플릿·비밀번호 보기 버튼 · feature에 `plans/**` 커밋 |
| **남은 일** | 사람이 Preview에서 로그북 게이트 X 복귀, 가입·로그인 동의 안내, 약관·처리방침 모달을 본다. 머지가 미뤄지면 처리방침 날짜를 고친다 |

**다음 제시어**

```
로그인 흐름 #2, Preview 피드백 반영
@plans/feature-handoff-index.md
@plans/2026-12-30-project-log.md
@plans/docs-on-main-workflow.md
브랜치 cursor/login-flow-16e5 · PR #1231 · Preview git /auth/signup · /auth/login · /blog
금지: PR 병합(사람 Preview OK 전) · 체크박스·생년월일·메일 템플릿 · feature에 plans 커밋
작업: Preview 피드백만 같은 브랜치에서 조정. 머지일이 바뀌면 처리방침 날짜만 고친다
검증: npm run test:health · npm run lint · npm run build · npm run test:e2e:login-flow
```

### T-90 입국·비자 국가 단위 통합 — 2단계-A

| | |
|--|--|
| **상태** | **2단계-A 코드 PR** · `7815ffa9e` · PR [#1209](https://github.com/catgeot/Days/pull/1209) · 병합 전 |
| **브랜치** | `cursor/t90-entry-unification-2a-03ee` |
| **일지** | [`2026-12-28-project-log.md`](./2026-12-28-project-log.md) |
| **Preview** | git `https://days-git-cursor-t90-entry-unification-2a-03ee-catgeots-projects.vercel.app/place/bangkok` |
| **VERIFY** | `test:health` 2696 pass · lint · build PASS |
| **금지** | 2단계-B 일일 점검 워크플로 · 운영 DB 쓰기 · feature에 `plans/**` 커밋 · PR 병합(사람 Preview 전) |
| **남은 일** | 사람이 Preview에서 방콕·뉴욕·런던·서울 입국 탭을 본다 |

**다음 제시어**

```
T-90 입국 #3, 2단계-B 일일 불일치 점검
@plans/feature-handoff-index.md
@plans/2026-12-28-project-log.md
@plans/docs-on-main-workflow.md
브랜치 cursor/t90-entry-unification-2a-03ee · PR #1209 · Preview /place/bangkok
금지: 2단계-B를 2단계-A PR에 섞기 · 운영 DB 쓰기 · feature에 plans 커밋
작업: 외교부 동기화 뒤 국가 값과 도시 본문·요금 대조 목록
검증: 관련 단위 테스트 · npm run test:health · npm run lint · npm run build
```

### T-74 PC 축제·명소 카드·모달

| | |
|--|--|
| **상태** | **#1 PC 레이아웃** · tip `21c33fcc9` · PR [#1155](https://github.com/catgeot/Days/pull/1155) · **병합 금지(사람 Preview 전)** |
| **브랜치** | `cursor/korea-pc-cards-modals-75d1` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-12-23-project-log.md`](./2026-12-23-project-log.md) |
| **Preview** | git `https://days-git-cursor-korea-pc-cards-modals-75d1-catgeots-projects.vercel.app/korea` |
| **금지** | PR 병합(사람 Preview 전) · 홈/장소 카드 디자인 변경 · feature에 `plans/**` 커밋 |
| **VERIFY** | `test:health` 2491 pass · lint · build PASS · grid/hero-credit/home-festival E2E PASS |
| **남은 일** | 사람이 Preview에서 목록 4열, 지도 보기, 축제 상세, 명소 모달을 본다 |

**다음 제시어**

```
T-74 PC 카드 #2, Preview 피드백 반영
@plans/feature-handoff-index.md
@plans/2026-12-23-project-log.md
@plans/docs-on-main-workflow.md
브랜치 cursor/korea-pc-cards-modals-75d1 · PR #1155 · Preview git /korea
금지: PR 병합(사람 Preview OK 전) · 홈/장소 카드 디자인 변경 · feature에 plans 커밋
작업: Preview 피드백만 같은 브랜치에서 조정
검증: npm run test:health · npm run lint · npm run build
```

### 무니 닫기 — T-60·T-61

| | |
|--|--|
| **상태** | **main 병합** · `e0f71b811` · PR [#1149](https://github.com/catgeot/Days/pull/1149) · 사람 Preview 확인 남음 |
| **브랜치** | `cursor/mooni-close-intro-eac0` |
| **일지** | [`2026-12-23-project-log.md`](./2026-12-23-project-log.md) |
| **Preview** | git `https://days-git-cursor-mooni-close-intro-eac0-catgeots-projects.vercel.app/place/eiffel-tower` |
| **VERIFY** | `test:health` 2474 pass · `e2e/mooni-close-detail-return.spec.js` 3 pass · lint · build PASS |
| **금지** | 운영 DB 쓰기 · feature에 `plans/**` 커밋 · 일반 경로 장소 닫기 동작 변경 |

**다음 제시어**

```
무니 닫기 #2, Preview 확인 후속
@plans/feature-handoff-index.md
@plans/2026-12-23-project-log.md
@plans/docs-on-main-workflow.md
브랜치 cursor/mooni-close-intro-eac0 · PR #1149 · Preview /place/eiffel-tower
금지: 운영 DB 쓰기 · 새 브랜치 난발 · 일반 경로 닫기 변경
```

### T-73 캐노니컬 슬러그 — Phase 2-1

| | |
|--|--|
| **상태** | **Phase 2-1 코드 PR** · `a7e4c191d` · PR [#1145](https://github.com/catgeot/Days/pull/1145) · 병합 전 |
| **브랜치** | `cursor/canonical-place-slug-61a7` |
| **일지** | [`2026-12-23-project-log.md`](./2026-12-23-project-log.md) |
| **금지** | 운영 DB 쓰기 · `#1144` `search-lat-lng`/`LAST_PLACE_KEY` 제거(Phase 2-3) · `sitemap-core.xml` 수정(Phase 2-4) · 북한 `kangwon`을 `gangwon`에 병합 |

**다음 제시어**

```
T-73 Phase 2-2, 캐노니컬 슬러그 후속
@plans/feature-handoff-index.md
@plans/2026-12-23-project-log.md
@plans/docs-on-main-workflow.md
```

### 장소 카드 원페이지 — PR-4

| | |
|--|--|
| **상태** | **#4 갤러리 구역·예약 핵심** · `5b36b0d3f` · PR [#1082](https://github.com/catgeot/Days/pull/1082) · 병합 전 |
| **브랜치** | `cursor/place-onepage-pr4-fa18` |
| **플래그** | `VITE_GATEO_PLACE_ONEPAGE` 프로덕션 기본 OFF. Preview 빌드는 켜진다 |
| **플랜** | 별도 플랜 없음 |
| **일지** | [`2026-12-12-project-log.md`](./2026-12-12-project-log.md) |
| **금지** | `vercel.json` · `VITE_GATEO_PLACE_DESKTOP_LEFT_INFO` 켜기 · 1280 오른쪽 리뷰·기행문을 왼쪽으로 옮기기 · 가격 하드코딩 · 새 모달·새 예약 홈 |

**다음 제시어**

```
장소 카드 #5, 현지 정보 줄 연결
@plans/feature-handoff-index.md
@plans/2026-12-12-project-log.md
@plans/docs-on-main-workflow.md
```

### 탐색 검색 — 수원 화성 구문

| | |
|--|--|
| **상태** | **#1 랭킹** · `8dded898f` · PR [#967](https://github.com/catgeot/Days/pull/967) · 병합 전 |
| **브랜치** | `cursor/search-phrase-alias-3af1` |
| **플랜** | 별도 플랜 없음 |
| **일지** | [`2026-11-28-project-log.md`](./2026-11-28-project-log.md) |
| **금지** | «수원 화성»만 하드코딩 · DB 쓰기 · `vercel.json` · Edge 배포 |

**다음 제시어 없음** (이 PR이 산출물). 검토에서 빠지면 같은 브랜치에서만 고친다.

### 명승 본문 — 종료

| | |
|--|--|
| **상태** | **#1 merge ✅ · 주제 종료** · main `5db98255` · PR [#783](https://github.com/catgeot/Days/pull/783) · 2026-11-13 19:54 KST |
| **브랜치** | `cursor/scenic-body-wide-fddc` (재사용 없음) |
| **플랜** | 별도 플랜 없음 |
| **일지** | [`2026-11-13-project-log.md`](./2026-11-13-project-log.md) |
| **PROD** | `https://www.gateo.kr/korea/theme/scenic?spot=gyeongbokgung` |
| **소유** | `ThemeSpotDetailModal` · `listNearbyHubsForThemeSpot` · `ScenicPage` 빈 hub 파드 |
| **금지** | 본문 너비를 다시 `lg:max-w-3xl`로 줄이기 · 선정 0건 구(종로)를 인근 여행지로 되돌리기 |

**다음 제시어 없음** (주제 종료). 확인은 `https://www.gateo.kr/korea/theme/scenic?spot=gyeongbokgung`.

### 명승 본문 카드 — 종료

| | |
|--|--|
| **상태** | **#1 merge ✅ · 주제 종료** · main `2cdb2f3a` · PR [#772](https://github.com/catgeot/Days/pull/772) · 2026-11-12 18:24 KST |
| **브랜치** | `cursor/scenic-body-cards-da58` (재사용 없음) |
| **플랜** | 별도 플랜 없음 |
| **일지** | [`2026-11-12-project-log.md`](./2026-11-12-project-log.md) |
| **PROD** | `https://www.gateo.kr/korea/theme/scenic?spot=gyeongbokgung` · `/qa/scenic-body-cards` 본 사이트 전환은 PR [#774](https://github.com/catgeot/Days/pull/774) |
| **소유** | `ThemeSpotDetailModal` · `ScenicNearbyCardGrid` · `scenicNearbyIconSlots.js` |
| **금지** | 축제 본문 목록을 이 주제로 다시 열기 · 같은 도시 명소 카드화 · 명승 홈 카드 격자 변경 |

**다음 제시어 없음** (주제 종료). 확인은 `www.gateo.kr/korea/theme/scenic?spot=gyeongbokgung`.

### 명승 카드 — 종료

| | |
|--|--|
| **상태** | **#1 merge ✅ · 주제 종료** · main `40c37220` · PR [#767](https://github.com/catgeot/Days/pull/767) · 2026-11-12 16:34 KST |
| **브랜치** | `cursor/scenic-cards-f089` (재사용 없음) |
| **플랜** | 별도 플랜 없음 |
| **일지** | [`2026-11-12-project-log.md`](./2026-11-12-project-log.md) |
| **PROD** | `https://www.gateo.kr/korea/theme/scenic` · `/qa/scenic-cards` PROD 전환은 PR [#770](https://github.com/catgeot/Days/pull/770) |
| **소유** | `ScenicPage` · `ScenicSpotCardGrid` · `ScenicGridPhotoCard` |
| **금지** | 축제 홈 wide(전폭) 분리를 명승에 다시 넣기 · 명승 홈 칩·지도 리팩터 |

**다음 제시어 없음** (주제 종료). 확인은 `www.gateo.kr/korea/theme/scenic`.

### 사용자 기록 · 용량 관리

| | |
|--|--|
| **상태** | **#2 숙소 저장본 순서** · tip `4b2ebfd8` · PR [#699](https://github.com/catgeot/Days/pull/699) · 병합 전. #697 로그인 세션 유지는 `main` |
| **브랜치** | `cursor/auth-keep-history-3163` |
| **플랜** | [`user-record-storage-plan.md`](./user-record-storage-plan.md) |
| **일지** | [`2026-11-07-project-log.md`](./2026-11-07-project-log.md) |
| **PROD** | `https://www.gateo.kr` · #699 병합 전에는 세션 저장 용량 오류가 검색·방문 기록까지 지운다 |
| **금지** | 검색·방문 기록 삭제 · 계정 동기화 선구현 · 세션마다 새 브랜치 · 숙소 저장본 일괄 삭제 · feature에 `plans/**` 커밋 |
| **VERIFY** | `node --test scripts/health/auth-session-persist.test.mjs` |
| **남은 일** | 검색 30·방문 30·여행사 12 상한을 유지할지 사람과 정한다. 합의 전에 상한을 바꾸지 않는다 |

**다음 제시어**

```
사용자 기록 #3, 기록 개수 상한
@plans/feature-handoff-index.md
@plans/2026-11-07-project-log.md
@plans/user-record-storage-plan.md
브랜치 cursor/auth-keep-history-3163 · PR #699
금지: 검색·방문 기록 삭제 · 계정 동기화 선구현 · 새 브랜치 · 숙소 저장본 일괄 삭제
작업: 검색 30·방문 30·여행사 12 상한을 유지할지 사람과 정하고, 합의된 경우에만 그 한 단계 구현
검증: node --test scripts/health/auth-session-persist.test.mjs
```

### 항공경로 검색 버튼

| | |
|--|--|
| **상태** | **#1 상태창 검색 버튼** · tip `e0c8ab8c` · PR [#679](https://github.com/catgeot/Days/pull/679) · **병합 금지(사람 Preview 전)** |
| **브랜치** | `cursor/flight-search-tap-b675` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-11-06-project-log.md`](./2026-11-06-project-log.md) |
| **Preview** | git `https://days-git-cursor-flight-search-tap-b675-catgeots-projects.vercel.app` · `vercel.json`에서 이 브랜치만 배포 켬 |
| **금지** | PR 병합(사람 Preview 전) · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 검색 버튼 문구·색 변경 |
| **VERIFY** | `npm run smoke:tripcom-flight-planner` PASS |
| **남은 일** | 사람이 Preview에서 항공 경로 → 항공권 검색 → 일정 입력 → 「검색」이 트립닷컴 항공 결과로 열리는지 본다 |

**다음 제시어**

```
항공경로 #2, 검색 피드백
@plans/feature-handoff-index.md
@plans/2026-11-06-project-log.md
브랜치 cursor/flight-search-tap-b675 · PR #679
금지: PR 병합(사람 Preview OK 전) · main 코드 push · feature에 plans 커밋
작업: Preview에서 검색이 안 열리거나 날짜·공항이 빠지면 그 경우만 같은 브랜치에서 수정
검증: npm run smoke:tripcom-flight-planner
```

### 트립닷컴 숙소 도시 연결 — 큐 종료

| | |
|--|--|
| **상태** | **#11 큐 종료** · R01–R18 ✅ · PR [#692](https://github.com/catgeot/Days/pull/692) 병합 `36f9733e` · 2026-11-07 16:08 KST |
| **브랜치** | `cursor/tripcom-stay-cities-de61` (고정. 새 브랜치·새 라운드 금지) |
| **플랜** | [`tripcom-stay-city-audit.md`](./tripcom-stay-city-audit.md) · 큐 [`tripcom-stay-city-queue.md`](./tripcom-stay-city-queue.md) |
| **일지** | [`2026-11-07-project-log.md`](./2026-11-07-project-log.md) |
| **PROD** | `https://www.gateo.kr` · `cursor/*` Preview는 꺼져 있다. 사람 확인은 병합 후 본 사이트 |
| **금지** | 새 라운드 · 우붓·라자 암팟·로키·시퀘이아·시미란·세인트헬레나·호놀룰루 재시도 · sparse에 city 단정 · `city=10279` · province · 키워드 첫 행 · `/hotels/list` (404, `w/list`를 씀) |
| **VERIFY** | `node scripts/audit-tripcom-stay-cities.mjs` · mapped 258 · 미연결 16 · 한국 0 |
| **남은 일** | 에이전트 작업 없음. 미연결 16은 보류·sparse. 사람 확인은 `www.gateo.kr` |

**다음 제시어 없음** (큐 종료). `오케스트레이터` + `트립닷컴숙소`로 새 라운드를 열지 않음.

### 축제 카드 배열

| | |
|--|--|
| **상태** | **#1 A형 masonry+와이드** · tip `235dc7c9` · PR [#637](https://github.com/catgeot/Days/pull/637) · **병합 금지(사람 Preview 전)** |
| **브랜치** | `cursor/festival-masonry-f535` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-11-01-project-log.md`](./2026-11-01-project-log.md) |
| **Preview** | git `https://days-git-cursor-festival-masonry-f535-catgeots-projects.vercel.app/korea` |
| **금지** | PR 병합(사람 Preview 전) · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 정렬·필터 순서 변경 |
| **VERIFY** | `npm run test:health` 934 pass · `npm run build` PASS |
| **남은 일** | 사람이 PR #637 Preview에서 불규칙 높이 흐름, 6번째 와이드와 아래 컬럼 재개, 와이드 안 세로 포스터 크기를 본다 |

**다음 제시어**

```
축제 카드 배열 #2, Preview 피드백 반영
@plans/feature-handoff-index.md
@plans/2026-11-01-project-log.md
브랜치 cursor/festival-masonry-f535 · PR #637 · Preview git /korea
금지: PR 병합(사람 Preview OK 전) · main 코드 push · feature에 plans 커밋 · 정렬·필터 순서 변경
작업: Preview 피드백(와이드 주기·비율 패턴·세로 포스터 크기)만 같은 브랜치에서 조정
검증: npm run test:health · npm run build
```

### 현지 정보 LI-1 레지스트리

| | |
|--|--|
| **상태** | **#1 LI-1 레지스트리** · tip `83ef9007` · draft PR [#533](https://github.com/catgeot/Days/pull/533) · **병합 금지** |
| **브랜치** | `cursor/local-info-registry-8958` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-21-project-log.md`](./2026-10-21-project-log.md) |
| **Preview** | `vercel.json`에서 `cursor/*` 배포 꺼짐. 증거 `gateo-ops/qa/li-1-registry/` (ko·en, 390·1280, before/after) |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 확인 안 된 항목 숨김(별도 PR) · 새 칩 · `PlaceGalleryView.jsx` 수정 |
| **VERIFY** | `npm run test:health` |
| **남은 일** | 사람이 draft #533만 본다. 카이로 공항→시내 칩은 보이고, 출처는 링크 없는 「카이로국제공항 교통 안내 · 확인일 2026-10-11」인지. 확인 안 된 항목에는 공항→시내가 없는지. |

**다음 제시어**

```
현지 정보 #2, 확인 안 된 항목 숨김
@plans/feature-handoff-index.md
@plans/2026-10-21-project-log.md
```

### 축제 확대보기 로드된 장수

| | |
|--|--|
| **상태** | **#4 로드된 장수** · tip `6e8a33c3` · draft PR [#532](https://github.com/catgeot/Days/pull/532) · **병합 금지** · #530 병합됨 `23b3ac3b` · #531 병합됨 `25135b92` |
| **브랜치** | `cursor/festival-lightbox-loaded-0e70` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-21-project-log.md`](./2026-10-21-project-log.md) |
| **Preview** | `vercel.json`에서 `cursor/*` 배포 꺼짐. 실데이터 증거 `gateo-ops/qa/lightbox-loaded-532/` · WebKit `e2e/festival-lightbox-ios.spec.js` |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 플래그 |
| **VERIFY** | `npm run test:health` · `SMOKE_SITE_URL=https://127.0.0.1:5173/ npx playwright test e2e/festival-lightbox-ios.spec.js --project=webkit-festival-lightbox-ios -g "lightbox count matches"` |
| **남은 일** | 사람이 draft #532만 본다. 필름스트립에 뜬 장수와 확대보기 `n / m`이 같다. 뒤에 로드된 사진이 앞에 끼어도 보고 있던 사진은 유지. 뒤로가기·X·스와이프는 #531 그대로. |

**다음 제시어 없음**.

### 축제 기간 칩

| | |
|--|--|
| **상태** | **#1 플래그** · tip `041cbfe8` · draft PR [#482](https://github.com/catgeot/Days/pull/482) · **병합 금지** |
| **브랜치** | `cursor/festival-date-chip-240f` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-16-project-log.md`](./2026-10-16-project-log.md) |
| **Preview** | `vercel.json`에서 `cursor/*` 배포 꺼짐. 390px 증거는 PR의 `docs/qa/date-chip/` |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 플래그 없이 PROD에 칩 노출 |
| **VERIFY** | `npm run lint:ci` · `npm run test:health` · `npm run build` |
| **남은 일** | 사람이 draft #482만 본다. 다음 에이전트 작업 없음 |

**다음 제시어 없음**.

### 축제 탭 문구

| | |
|--|--|
| **상태** | **#2 안내로 돌아가기** · tip `1f98a8b8` · draft PR [#481](https://github.com/catgeot/Days/pull/481) · **병합 금지** · #480 병합됨 `c9862596` |
| **브랜치** | `cursor/festival-tab-back-label-0cf9` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-16-project-log.md`](./2026-10-16-project-log.md) |
| **Preview** | `vercel.json`에서 `cursor/*` 배포 꺼짐. 390px 증거는 PR의 `docs/qa/tab-back-label/` |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run lint:ci` · `npm run test:health` · `npm run build` |
| **남은 일** | 사람이 draft #481만 본다. 다음 에이전트 작업 없음 |

**다음 제시어 없음**.

### 축제 주변 볼거리 v2

| | |
|--|--|
| **상태** | **#2 QA 반영** · tip `f92cf077` · draft PR [#569](https://github.com/catgeot/Days/pull/569) · **병합 금지** |
| **브랜치** | `cursor/festival-nearby-v2-c213` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-26-project-log.md`](./2026-10-26-project-log.md) |
| **Preview** | `vercel.json`에서 `cursor/*` 배포 꺼짐. WebKit 증거 `/opt/cursor/artifacts/incheon_3522322_before_more_landmark_group_390x1600_webkit_pr569_fix.png` · `/opt/cursor/artifacts/incheon_3522322_desktop_1280_webkit_pr569_fix.png` · `/opt/cursor/artifacts/busan_1399532_after_fix_390_webkit_pr569_fix.png` · JSON `/opt/cursor/artifacts/festival_nearby_v2_counts_pr569_fix_v2.json` |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 카드 그리드로 주변 볼거리 회귀 · 대표 경관 그룹을 일반 목록에 중복 노출 |
| **VERIFY** | `npm run lint:ci` · `npm run test:health` · `npm run smoke:korea-festival-nearby` |
| **남은 일** | 사람이 draft #569만 본다. 카드 flag ON 경로가 기존 카드 UI인지, flag OFF에서 `3522322` 인천 구경 1–9경이 상단 별도·일반 목록 중복 0인지, `1399532` 송도반도 긴 제목이 말줄임+거리 같은 줄인지 확인. |

**다음 제시어 없음**.

### 축제 주변 더보기 스크롤 (#571)

| | |
|--|--|
| **상태** | **#3 WebKit 스크롤 고정** · tip `09c21c8a` (로직 `624d9c27`) · PR [#571](https://github.com/catgeot/Days/pull/571) · **병합 금지** |
| **브랜치** | `cursor/festival-nearby-v2-fixes-fd42` |
| **일지** | [`2026-10-26-project-log.md`](./2026-10-26-project-log.md) |
| **Preview** | `https://www.gateo.kr/qa/festival` → `?festival=4133567` (메이커 플레이) |
| **VERIFY** | `npm run test:health` · CI [40284781215](https://github.com/catgeot/Days/actions/runs/40284781215) |
| **남은 일** | 사람 Preview: 더보기 연타 시 화면이 안 튀는지(≤20px). |

```
축제 주변 더보기 #4, PR 병합·PROD
@plans/2026-10-26-project-log.md
@plans/feature-handoff-index.md
```

### 주변 볼거리 교통

| | |
|--|--|
| **상태** | **#1 터미널·역·관공서** · tip `ca377b57` · draft PR [#479](https://github.com/catgeot/Days/pull/479) · **병합 금지** |
| **브랜치** | `cursor/nearby-transport-189d` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-16-project-log.md`](./2026-10-16-project-log.md) |
| **Preview** | 390px before/after는 PR의 `docs/qa/nearby-transport/` |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run lint:ci` · `npm run test:health` · `npm run build` |
| **남은 일** | 사람이 draft #479만 본다. 다음 에이전트 작업 없음 |

**다음 제시어 없음**.

### 자유검색 영상

| | |
|--|--|
| **상태** | **#1 서버 쿼리** · 코드 `778adc80` · draft PR [#468](https://github.com/catgeot/Days/pull/468) · **병합 금지** · Edge 미배포 · 한글 즐겨찾기 재오픈은 클라이언트만 |
| **브랜치** | `cursor/free-search-place-videos-2159` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-14-project-log.md`](./2026-10-14-project-log.md) |
| **Preview** | 없음. `vercel.json` `cursor/*` 배포 꺼짐. 사람이 스테이징에 Edge만 배포 |
| **금지** | Edge 배포(에이전트) · prod 병합 · 클라이언트 `query` 수용 · feature에 `plans/**` 커밋 |
| **VERIFY** | `lint:ci` · `test:health` · `check:place-video-catalog` · `vite build` · Deno `fetch-place-videos/index_test.ts` |
| **남은 일** | 사람이 `supabase/functions/fetch-place-videos`를 스테이징에 배포한 뒤, Romblon·상투메 프린시페·파미르·티니안 영상 탭을 본다 |

**다음 제시어**

```
자유검색 영상 #2, 스테이징 영상 탭
@plans/feature-handoff-index.md
@plans/2026-10-14-project-log.md
브랜치 cursor/free-search-place-videos-2159 · PR #468 · Preview 없음(cursor/* 미배포) · Edge supabase/functions/fetch-place-videos 는 사람이 스테이징 배포 후
금지: 에이전트 Edge 배포 · prod 병합 · 클라이언트 query 수용
```

### 축제 카드

| | |
|--|--|
| **상태** | **#1 열차 문장·소개 축제** · tip `f6b622bf` · draft PR [#462](https://github.com/catgeot/Days/pull/462) · **병합 금지** · Edge 미배포 |
| **브랜치** | `cursor/festival-access-promo-5b7f` |
| **플랜** | 대표 승인안 2026-10-14 (업로드). 신규 `plans/` 기획서 없음 |
| **일지** | [`2026-10-14-project-log.md`](./2026-10-14-project-log.md) |
| **Preview** | git `https://days-git-cursor-festival-access-promo-5b7f-catgeots-projects.vercel.app/korea` · `/qa/festival-card` 는 이 브랜치 `vercel.json` 병합 후에만 prod에서 열린다 |
| **금지** | prod 병합 · Edge `transport-proxy` 배포 · 운송 허용 목록에 강릉커피 추가 · feature에 `plans/**` 커밋 |
| **VERIFY** | `node --import ./scripts/register-src-esm.mjs --test scripts/health/festival-access-card.test.mjs scripts/health/festival-social-promo.test.mjs` 30 pass · `npx vite build` |
| **남은 일** | 사람이 Preview에서 전국 두 장·강원 숨김·내 주변 한 줄·용산→광주송정 문장·수서 SR을 본다. 강원 칩에 함평·마산이 남는 버그는 main `149d0f36` WebKit 390에서 재현되지 않았다. |

**다음 제시어 없음**. 승인안 구현은 이 드래프트에 있다. 문구를 바꿀 피드백이 있으면 같은 브랜치에서 이어서 한다.

### Vercel 프리뷰

| | |
|--|--|
| **상태** | **#1 cursor 배포 안 만듦** · tip `14fc605c` · draft PR [#444](https://github.com/catgeot/Days/pull/444) · **병합 금지** |
| **브랜치** | `cursor/vercel-skip-previews-8e40` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-12-project-log.md`](./2026-10-12-project-log.md) |
| **Preview** | 없음. 병합 후 `cursor/*`는 배포 자체가 생기지 않는다 |
| **금지** | `main`·production 배포 끄기 · `deploymentEnabled: false` 전체 끄기 · `ignoreCommand` 재도입 · feature에 `plans/**` 커밋 · PR 병합 |
| **VERIFY** | `npm run test:health` |
| **남은 일** | `git.deploymentEnabled["cursor/*"]=false`. `main`은 기본값 true. ignoreCommand는 없음 |

**다음 제시어 없음**.

### 카이로 동선

| | |
|--|--|
| **상태** | **#10 출처 조각** · tip `05556608` · draft PR [#441](https://github.com/catgeot/Days/pull/441) · #436 squash `c8bbf7d7` · #433 브랜치 `e2fdf3d5` 동결 |
| **브랜치** | `cursor/cairo-source-tidy-8e40` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-12-project-log.md`](./2026-10-12-project-log.md) |
| **Preview** | git `https://days-git-cursor-cairo-source-tidy-8e40-catgeots-projects.vercel.app/place/giza-pyramids?lang=ko` · GEM `https://days-git-cursor-cairo-source-tidy-8e40-catgeots-projects.vercel.app/place/grand-egyptian-museum?lang=en` |
| **금지** | `cursor/cairo-facts-en-8e40` · `cursor/cairo-qa-8e40` push · 한글 사실 문장 변경 · 숫자·금액·URL 변경 · 헤더 보조명 코드 변경 · feature에 `plans/**` 커밋 · PR 병합 |
| **VERIFY** | `npm run test:health` |
| **남은 일** | 출처 조각과 영문 시간 `–`는 #441. 헤더 `(카이로)`는 비우기를 제안만 했고 코드는 없다. 블로그 줄 끝 «(»는 안 고침. |

**다음 제시어 없음**. 헤더 보조명을 비울지는 사람이 정한다.

### 마산 주변 볼거리

| | |
|--|--|
| **상태** | **#7 빈 사진·스피너** · tip `e1024118` · draft PR [#442](https://github.com/catgeot/Days/pull/442) · **병합 금지** |
| **브랜치** | `cursor/nearby-settle-8e40` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-12-project-log.md`](./2026-10-12-project-log.md) |
| **Preview** | git `https://days-git-cursor-nearby-settle-8e40-catgeots-projects.vercel.app/korea?festival=2930716` · `637693` · `638576` (Vercel SSO) |
| **금지** | 헤더 수정 · `cursor/cairo-qa-8e40` push · 주변 목록 순서·팔경 소제목·거리순·마산 연꽃공원 병합 변경 · 합본을 MRT·locationBasedList 뒤로 다시 묶기 · feature에 `plans/**` 커밋 · PR 병합 |
| **VERIFY** | `npm run test:health` |
| **남은 일** | 빈 detailImage는 바로 아이콘. 하단 스피너는 하나. #435 브랜치 `cursor/masan-nearby-8e40`에는 더 푸시하지 않는다. |

**다음 제시어 없음**.

### 축제 상세 주변 볼거리

| | |
|--|--|
| **상태** | **#1 소제목 복구 push** · tip `7abc831f` · draft PR [#430](https://github.com/catgeot/Days/pull/430) · 병합 금지 |
| **브랜치** | `cursor/festival-nearby-9654` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-11-project-log.md`](./2026-10-11-project-log.md) |
| **Preview** | `https://days-git-cursor-festival-nearby-9654-catgeots-projects.vercel.app/korea?festival=638576` · `/qa` 슬러그 없음 |
| **금지** | PR 병합 · 코드를 `origin/main`에 push · feature에 `plans/**` 커밋 · 팔경을 일반 목록에 다시 섞기 |
| **VERIFY** | `node --test scripts/health/festival-nearby-sights.test.mjs scripts/health/festival-detail-ux.test.mjs` · `npx vite build` |
| **남은 일** | 사람이 638576(일반 목록 + 함평 팔경 경 번호)과 637693(연꽃 뱃지만, 소제목 없음)을 본 뒤 병합. 함안 구경은 9곳 중 1곳만 20km 안이다. |

**다음 제시어**:

```
축제 상세 #2, 주변 볼거리 재확인
@plans/feature-handoff-index.md
@plans/2026-10-11-project-log.md
브랜치 cursor/festival-nearby-9654 · draft PR #430 · tip 7abc831f
금지: PR 병합 · main 코드 push · feature에 plans 커밋 · 팔경을 일반 목록에 섞기
작업: Preview에서 국향대전은 거리순 일반 목록 아래 «함평 팔경»이 1경부터인지, 마산 연꽃테마파크는 소제목 없이 뱃지와 17km인지 본다. 통과하면 사람 병합.
검증: node --test scripts/health/festival-nearby-sights.test.mjs scripts/health/festival-detail-ux.test.mjs
```

### 축제 가는 법

| | |
|--|--|
| **상태** | **#3 push** · tip `26f09934` · draft PR [#429](https://github.com/catgeot/Days/pull/429) · **Edge 미배포** · 병합 금지 |
| **브랜치** | `cursor/transport-proxy-e06e` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-11-project-log.md`](./2026-10-11-project-log.md) |
| **Preview** | 없음. UI 없음. 스테이징 배포 후 `scripts/staging/transport-probe.mjs` |
| **금지** | 에이전트 Edge 배포 · prod 배포 · `tourapi-proxy`에 TAGO op 합치기 · 실측 밖 역 ID 창작 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run test:health` 237 pass |
| **남은 일** | 사람이 마이그레이션 `20261011180000_tago_card_cache.sql` 적용 후 `transport-proxy` 재배포 → 프로브. 응답 `Server-Timing`의 rl·cache·upstream·build를 본다. warm은 `cache;desc="card"`, upstream 0, build 0. 카드 테이블이 비어 있으면 첫 호출은 노선 캐시이고 그 다음이 카드 한 행이다. Cos GO 전 prod 금지. 카드 UI는 그 다음. |

**다음 제시어**:

```
축제 가는 법 #4, 스테이징 재측정
@plans/feature-handoff-index.md
@plans/2026-10-11-project-log.md
브랜치 cursor/transport-proxy-e06e · draft PR #429 · tip 26f09934
금지: 에이전트 Edge 배포 · prod 배포 · 역 ID 창작 · feature에 plans 커밋 · main 코드 push · PR 병합
작업: 카드 캐시 마이그레이션과 함수 재배포 뒤 Server-Timing으로 warm을 가른다. UI는 Cos GO 전이다.
검증: npm run test:health
```

### 축제 MOONi 답 품질

| | |
|--|--|
| **상태** | **#2 Cos 프롬프트** · tip `586c644a` · draft PR [#494](https://github.com/catgeot/Days/pull/494) · **병합·prod Edge 배포 금지** |
| **브랜치** | `cursor/mooni-festival-answer-quality-1e0b` |
| **일지** | [`2026-10-17-project-log.md`](./2026-10-17-project-log.md) |
| **Preview** | git `https://days-git-cursor-mooni-festival-answer-quality-1e0b-catgeots-projects.vercel.app/korea?festival=2930716` |
| **금지** | prod `gemini-proxy` · PR 병합 |
| **VERIFY** | `npm run test:health` · `lint:ci` · `build` |
| **남은 일** | staging `qeqszwxjvhnbzhkchera` gemini-proxy 배포 후 `scripts/staging/mooni-festival-chip-probe.mjs` (Preview Origin). 사람 Preview 390 볼거리·맛집·가는 법 3축제. |

**다음 제시어**:

```
축제 MOONi 답 품질 #3, Preview 맛집·볼거리·가는 법
@plans/feature-handoff-index.md
@plans/2026-10-17-project-log.md
브랜치 cursor/mooni-festival-answer-quality-1e0b · draft PR #494 · tip 586c644a
금지: prod gemini-proxy · PR 병합
작업: /qa 또는 git Preview에서 강릉·국향·마산 볼거리·맛집(TourAPI만)·가는 법 확인
검증: npm run test:health
```

### 축제 MOONi Edge

| | |
|--|--|
| **상태** | **#11 push** · tip `deb525b7` · draft PR [#423](https://github.com/catgeot/Days/pull/423) · staging gemini-proxy **v26** (롤백 v24) · prod v27 · **PR 머지 금지** |
| **브랜치** | `cursor/mooni-festival-live-7c65` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-11-project-log.md`](./2026-10-11-project-log.md) |
| **Preview** | git `https://days-git-cursor-mooni-festival-live-7c65-catgeots-projects.vercel.app/korea?festival=2930716` (클라이언트 대기·폴백·힌트. Vercel SSO) |
| **금지** | prod `gemini-proxy` 배포 · staging 재배포는 사람 요청 때만 · 모델 변경(`gemini-3.1-flash-lite`, Fast off) · feature에 `plans/**` 커밋 · `cursor/mooni-festival-edge-7c65` 재사용 |
| **VERIFY** | `npm run test:health` |
| **남은 일** | prod gemini-proxy는 v27 (`2c7a3c95`). staging gemini-proxy는 v26, 롤백은 v24. 모델은 바꾸지 않았다. 서귀포 506616 첫 답은 날짜, 천지연 일대·서귀포 원도심, 함께 걷는 퍼레이드와 «축제 분위기가 저녁까지 이어져요», 근처, 페이지다. 강릉 2930716은 «장칼국수와 막국수, 짬뽕, 감자옹심이칼국수를 맛볼 수 있고, 축제 분위기가 저녁까지 이어져요»이고 월화거리는 앞 문장에만 있다. 저녁 문장은 운영 시각이 저녁일 때만 쓴다. 로컬 390 Chromium, staging v26. 다음 우선은 별도 PR로 MRT 숙소 좌표와 숙소 카드 거리순이다. `npm run test:health` 273 pass. PR 머지 안 함. |

**다음 제시어**:

```
축제 MOONi #12, 숙소 좌표는 별도
@plans/feature-handoff-index.md
@plans/2026-10-11-project-log.md
브랜치 cursor/mooni-festival-live-7c65 · draft PR #423 · tip deb525b7
금지: prod gemini-proxy 배포 · staging 재배포 · PR 머지 · 모델 변경 · feature에 plans 커밋 · main 코드 push · 이 PR에서 MRT 좌표
작업: 강릉 음식·저녁 문장과 서귀포 첫 답은 tip deb525b7, staging gemini-proxy v26(롤백 v24)다. prod는 v27. MRT 숙소 좌표와 숙소 카드 거리순은 새 PR이다. Cos가 문장을 더 고치면 그 문장만 이 브랜치에서 고친다.
검증: npm run test:health
```

### 축제 MOONi 후속

| | |
|--|--|
| **상태** | **병합됨** · main `c60b2b5b` · PR [#419](https://github.com/catgeot/Days/pull/419) · active: false |
| **브랜치** | `cursor/mooni-festival-followup` (재사용 금지) |
| **일지** | [`2026-10-10-project-log.md`](./2026-10-10-project-log.md) · 후속은 위 Edge 행 |
| **남은 일** | 없음. 프롬프트 파일은 main에 있으나 prod gemini-proxy는 v25. 배포·QA 마찰은 Edge 행 |

---

### 축제 딥링크

| | |
|--|--|
| **상태** | **#1 push** · tip `72397e1f` · PR [#418](https://github.com/catgeot/Days/pull/418) ready · **사람 Preview · 병합 금지** |
| **브랜치** | `cursor/festival-deeplink-1147` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-10-project-log.md`](./2026-10-10-project-log.md) |
| **Preview** | git `https://days-git-cursor-festival-deeplink-1147-catgeots-projects.vercel.app/korea?festival=638576` (Vercel SSO) |
| **금지** | Edge 변경 · 목록에 있는 637693·141105 딥링크 동작 변경 · 속초 검색→카드 `?festival=` 흐름 변경 · feature에 `plans/**` 커밋 · PR 병합 |
| **VERIFY** | `npm run test:health` · `vite build` |
| **남은 일** | Preview에서 638576 시트·URL·기준일, 설악문화제 종료 배지·사진 칸 확인 후 PR #418 병합 |

**다음 제시어**:

```
축제 딥링크 #2, Preview 확인 후 PR 병합
@plans/feature-handoff-index.md
@plans/2026-10-10-project-log.md
브랜치 cursor/festival-deeplink-1147 · PR #418 ready
금지: Edge 변경 · PR 병합은 사람 Preview 전 · feature에 plans 커밋
작업: /korea?festival=638576 시트·URL·기준일, 설악문화제(1718491) 종료 배지와 사진 칸. 637693·141105·속초 검색 카드는 그대로. OK면 PR #418 병합
검증: npm run test:health
```

---

### 검색 사전 잠금

| | |
|--|--|
| **상태** | **#1 초안** · tip `358ed558` · draft PR [#371](https://github.com/catgeot/Days/pull/371) · **insert-only · DB 미적용 · 병합 금지** |
| **브랜치** | `cursor/search-dictionary-lockdown-4a4e` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-10-01-project-log.md`](./2026-10-01-project-log.md) |
| **금지** | prod·로컬 DB에 마이그레이션 적용 · PR 병합 · anon INSERT 정책 유지한 채 클라이언트만 배포 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run lint:ci` · `npm run build` PASS |
| **남은 일** | 사람이 forward SQL 적용 → 검증 계획 → 그 다음 PR #371 병합 |

**다음 제시어**:

```
검색 사전 #2, SQL 적용은 사람만
@plans/feature-handoff-index.md
@plans/2026-10-01-project-log.md
브랜치 cursor/search-dictionary-lockdown-4a4e · draft PR #371
금지: DB 적용 · PR 병합 · feature에 plans 커밋
작업: 초안 유지. 사람이 20261002120000 SQL을 적용하기 전에는 prod RPC를 넣지 않는다
검증: npm run lint:ci · npm run build
```

---

### 프로필

| | |
|--|--|
| **상태** | **#5 push** · tip `28bfe727` · draft PR [#338](https://github.com/catgeot/Days/pull/338) · **사람 Preview** |
| **브랜치** | `cursor/profile-a231` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-09-27-project-log.md`](./2026-09-27-project-log.md) |
| **Preview** | `/qa/profile` → git Preview `/blog` · 프로필은 로고 패널 안 |
| **금지** | 헤더에 비밀번호 변경 링크를 되돌리기 · 프로필 카드를 본문 전체 폭으로 키우기 · 로고 패널 프로필을 `/account`로 다시 보내기 · 아이디 옆에 사진 숫자를 되돌리기 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run smoke:logbook-view-count` · `vite build` PASS |
| **남은 일** | Preview OK면 PR #338 병합 |

**다음 제시어**:

```
프로필 #6, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-27-project-log.md
브랜치 cursor/profile-a231 · PR #338 · Preview /qa/profile
금지: 헤더에 비밀번호 변경 링크를 되돌리기 · 프로필 카드를 본문 전체 폭으로 키우기 · 로고 패널 프로필을 /account로 다시 보내기 · 아이디 옆에 사진 숫자를 되돌리기 · feature에 plans/** 커밋
작업: /blog 모바일 헤더 프로필 열기·닫기·로고 패널 프로필 닫기·사진 라이트박스 장 수 확인. OK면 PR #338 병합
검증: smoke:logbook-view-count · vite build
```

---

### 명소홈 본문 무니

| | |
|--|--|
| **상태** | **#1 push** · tip `f8757bad` · draft PR [#326](https://github.com/catgeot/Days/pull/326) · **사람 Preview** |
| **브랜치** | `cursor/scenic-mooni-b353` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-09-27-project-log.md`](./2026-09-27-project-log.md) |
| **Preview** | `/qa/scenic-mooni` → git Preview `/korea/theme/scenic?spot=gyeongbokgung` |
| **금지** | 10대 절경·지역 목록 본문 버튼 제거 · 축제 시트 리팩터 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:korea-theme-spot-modal` 무니 단언 PASS · `vite build` PASS · contentId 커버리지 FAIL은 origin/main과 동일 |

**다음 제시어**:

```
명소홈 #2, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-27-project-log.md
브랜치 cursor/scenic-mooni-b353 · PR #326 · Preview /qa/scenic-mooni
금지: 10대 절경·지역 본문 버튼 제거 · 축제 시트 리팩터 · feature에 plans/** 커밋
작업: Preview 경복궁 상세 — 떠 있는 무니 · 읽을거리는 영상만 · 스크롤 후 위로와 겹치지 않음. OK면 PR #326 병합
검증: smoke:korea-theme-spot-modal · vite build PASS
```

---

### 로그북 공개 피드 읽음

| | |
|--|--|
| **상태** | **#21 push** · tip `1b0e7f3c` · PR [#334](https://github.com/catgeot/Days/pull/334) (draft) · **사람 Preview** |
| **브랜치** | `cursor/logbook-reads-af3f` |
| **플랜** | 신규 기획서 없음 · 일지 핸드오프 |
| **일지** | [`2026-09-27-project-log.md`](./2026-09-27-project-log.md) |
| **Preview** | `/qa/logbook-reads` → git Preview `/blog` (로그인 시 `?tab=public`) |
| **금지** | `view_count`·`like_count`·`comment_count` 직접 update · 중분류 칩 줄 신설 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run smoke:logbook-view-count` · `vite build` PASS |

**다음 제시어**:

```
로그북 #22, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-27-project-log.md
브랜치 cursor/logbook-reads-af3f · PR #334 · Preview /qa/logbook-reads
금지: view_count·like_count·comment_count 직접 update · 중분류 칩 줄 신설 · feature에 plans/** 커밋
작업: 칩 줄은 하나. 보라카이·아이슬란드·길리 메모는 그대로. 춘천 칩 하나에 춘천시 소양로3가·춘천시 퇴계동 카드가 모인다. 카드 주소는 그대로. 파리 근교는 파리가 아님. OK면 PR #334 병합
검증: smoke:logbook-view-count · vite build
```

---

### 축제-여행지매칭 (숙소·투어 1차 hub)

| | |
|--|--|
| **상태** | **#2 push** · tip `5dc7a8cb` · PR [#291](https://github.com/catgeot/Days/pull/291) (draft) · **사람 Preview** SIEAF 재확인 |
| **브랜치** | `cursor/korea-theme` |
| **플랜** | [`festival-destination-matching-plan.md`](./festival-destination-matching-plan.md) **§5 P3** ✅ · merge 대기 |
| **일지** | [`2026-09-20-project-log.md`](./2026-09-20-project-log.md) |
| **Preview** | `/qa/korea-theme` → git Preview `/korea` |
| **금지** | 축제별 MRT override · `hubIdsForArea('38')` 순서 땜질 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:korea-theme-cross-links` · `smoke:korea-festival-nearby` · `npm run build` PASS |

**다음 제시어**:

```
축제-여행지매칭 #3, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-20-project-log.md
@plans/festival-destination-matching-plan.md
브랜치 cursor/korea-theme · PR #291 · Preview /qa/korea-theme
금지: 축제별 MRT override · hubIdsForArea 순서 땜질 · feature에 plans/** 커밋
작업: Preview 섬진강국제실험예술제 숙소·투어 곡성·여수 패키지 없음 확인 → OK면 PR #291 병합
검증: smoke:korea-theme-cross-links · smoke:korea-festival-nearby · vite build PASS
```

---

### 지구본 마커·flyTo (홈 첫 화면)

| | |
|--|--|
| **상태** | **#2 push** · tip `b8e14b7d` · PR [#298](https://github.com/catgeot/Days/pull/298) (draft) · **사람 Preview** 재현표 A~H |
| **브랜치** | `cursor/globe-marker-reveal-aced` (재사용 — Mapbox Preview URL 고정) |
| **플랜** | [`2026-06-02-globe-enrichment-plan.md`](./2026-06-02-globe-enrichment-plan.md) **§핸드오프** · [`globeLabelFirstReveal`](../src/pages/Home/lib/globeLabelFirstReveal.js) |
| **일지** | [`2026-09-22-project-log.md`](./2026-09-22-project-log.md) — **「지구본 마커·flyTo — 에이전트 핸드오프」** |
| **소유** | `HomeGlobeMapbox.jsx` · `globeMarkerLayers.js` · `index.jsx` `handleCategorySelect` · `useHomeHandlers` `handleLocationSelect` |
| **Preview** | `https://days-git-cursor-globe-marker-reveal-aced-catgeots-projects.vercel.app/` · PROD `https://www.gateo.kr/` |
| **금지** | reveal retry·hold 타임아웃만 늘리기 · 카테고리별 마커 필터 재도입 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run smoke:globe-label-first-reveal` · `npm run build` PASS (#2) |

**다음 제시어**:

```
지구본 마커·flyTo #3, Preview 재현표 A~H
@plans/feature-handoff-index.md
@plans/2026-09-22-project-log.md
@plans/2026-06-02-globe-enrichment-plan.md §핸드오프
브랜치 cursor/globe-marker-reveal-aced · PR #298 · Preview git URL
금지: reveal retry만 추가 · travelSpots 직편집 · feature에 plans/** 커밋
작업: Preview A~H PASS/FAIL 기록 · DEV `[gateo-markers]`·`[globe-fly-skip]` 상관 · 잔여 원인 패치
검증: smoke:globe-label-first-reveal · build · 일지 표 갱신
```

---

### 명승·명소 상세 본문 가독성

| | |
|--|--|
| **상태** | **#1 push** · tip `4590e0a1` · draft PR · **사람 Preview** |
| **브랜치** | `cursor/korea-theme` |
| **플랜** | [`korea-theme-travel-plan.md`](./korea-theme-travel-plan.md) **§9.1** ✅ 구현 |
| **일지** | [`2026-09-21-project-log.md`](./2026-09-21-project-log.md) |
| **참고** | 축제 본문 [#293](https://github.com/catgeot/Days/pull/293) · `src/shared/readableDetail/*` |
| **소유** | `ThemeSpotDetailModal` · `ReadableDetailProse` · `splitTourApiDetailParagraphs` |
| **Preview** | `/qa/korea-theme` → `/korea/theme/scenic?spot=gyeongbokgung` + hub 관광지 카드 1건 |
| **금지** | PlaceCard 갤러리 overview 변경 · 명승 홈 IA·칩 리팩터 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:korea-theme-cross-links` · `smoke:korea-scenic-spots` · `npm run build` PASS |

**다음 제시어**:

```
테마여행 #69, korea-theme prose PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-21-project-log.md
@plans/korea-theme-travel-plan.md §9.1
브랜치 cursor/korea-theme · Preview /qa/korea-theme
금지: PlaceCard 다크 overview · 명승 홈 리팩터 · feature에 plans/** 커밋
작업: Preview 경복궁·긴 개요 관광지 QA OK → prose PR 병합(또는 main 반영 요청)
검증: smoke:korea-theme-cross-links · smoke:korea-scenic-spots · vite build PASS
```

---

### 플래너 3단계

| | |
|--|--|
| **상태** | **#4 push** · tip `977568aa` · PR [#289](https://github.com/catgeot/Days/pull/289) · **사람 Preview** · 단축 **`/qa/planner-stages`** |
| **브랜치** | `cursor/planner-stages-7ee0` |
| **PR** | [#289](https://github.com/catgeot/Days/pull/289) |
| **일지** | [`2026-09-20-project-log.md`](./2026-09-20-project-log.md) |
| **Preview** | `/qa/planner-stages` → git Preview `/place/paris/planner` |
| **소유** | `PlannerTab` · `PlannerStageNav` · `placePlannerFocus` · `TripcomFlightBannerWidget` · `TripcomFlightNativeSearch` |
| **금지** | 트립닷컴 모바일 iframe 재도입 · 위젯을 체크리스트 2열에 넣기 · 유심 탭화 · 복잡도 뱃지 교체 · 픽업·여행사 재배치 · feature에 `plans/**` 커밋 · 검증 없이 main push |
| **VERIFY** | `npm run smoke:tripcom-flight-planner` PASS · `smoke:trust-disclosure` PASS · `smoke:planner-empty-scroll` PASS · `npx vite build` PASS |

**다음 제시어**:

```
플래너 3단계 #4, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-20-project-log.md
브랜치 cursor/planner-stages-7ee0 · PR #289 · Preview /qa/planner-stages
금지: 트립닷컴 모바일 iframe 재도입 · 위젯을 체크리스트 2열에 넣기 · 픽업·여행사 재배치 · feature에 plans/** 커밋
작업: Preview — 1단계 상단 하이브리드·여행사만 · 「출발 전 필수 준비」 아래 렌터카·픽업·항공권 기준 · 2·3단계 배너 없음. OK면 PR #289 병합.
검증: npm run smoke:tripcom-flight-planner PASS · smoke:trust-disclosure PASS · smoke:planner-empty-scroll PASS · vite build PASS
```

---

### 항공권 검색 — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **#12 merge ✅ · 주제 종료** · main `fb61c9d9` · PR [#288](https://github.com/catgeot/Days/pull/288) |
| **브랜치** | `cursor/tripcom-flight-widget-3ec3` · merge `fb61c9d9` |
| **PR** | [#288](https://github.com/catgeot/Days/pull/288) (MERGED) |
| **일지** | [`2026-09-20-project-log.md`](./2026-09-20-project-log.md) |
| **PROD** | `https://www.gateo.kr/place/paris/planner` — 상단 네이티브 검색 폼 · 써머리 일정 모달 |
| **VERIFY** | `smoke:tripcom-flight-planner` · `smoke:trust-disclosure` · `vite build` PASS |
| **성과** | 트립닷컴 위젯 빈 화면을 네이티브 검색 폼으로 대체. 날짜를 고른 뒤에만 `/tickets-`. 3단계 분리는 후속 주제 `플래너 3단계` |

**다음 제시어 없음** (주제 종료). 확인은 `www.gateo.kr/place/paris/planner`. 3단계 분리는 **플래너 3단계**.

---

### 축제 페이지

| | |
|--|--|
| **상태** | **#9 push** · tip `b635fa66` · PR [#345](https://github.com/catgeot/Days/pull/345) · **사람 Preview** |
| **브랜치** | `cursor/festival-sheet-ui-ec8b` |
| **PR** | [#345](https://github.com/catgeot/Days/pull/345) |
| **플랜** | [`korea-festival-hub-plan.md`](./korea-festival-hub-plan.md) **§9** |
| **일지** | [`2026-09-28-project-log.md`](./2026-09-28-project-log.md) |
| **Preview** | `/qa/festival-ui` → git Preview `/korea` — 본문 네이버·구글 CTA(명승 동일) |
| **소유** | `FestivalDetailSheet` |
| **금지** | 축제 시트 리팩터 · 본문 네이버 지도 직링크 · 이 축제 위치로 복귀 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run smoke:festival-surface-search` PASS · `smoke:korea-festival-nearby` PASS · `npx vite build` PASS |

**다음 제시어**:

```
축제 페이지 #10, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-28-project-log.md
@plans/korea-festival-hub-plan.md
브랜치 cursor/festival-sheet-ui-ec8b · PR #345 · Preview /qa/festival-ui
금지: 축제 시트 리팩터 · 본문 네이버 지도 직링크 · 이 축제 위치로 복귀 · feature에 plans/** 커밋
작업: Preview /korea 축제 카드 — 주소 아래 네이버·구글이 명승과 같은 초록·파란 「상세정보 보기」 버튼인지. OK면 PR #345 병합.
검증: npm run smoke:festival-surface-search PASS · smoke:korea-festival-nearby PASS · vite build PASS
```

---

### 향교 검색

| | |
|--|--|
| **상태** | **#2 push** · tip `24326693` · PR [#285](https://github.com/catgeot/Days/pull/285) · **사람 Preview** (10개 페이지) |
| **브랜치** | `cursor/hyanggyo-search-f9b8` |
| **PR** | [#285](https://github.com/catgeot/Days/pull/285) |
| **일지** | [`2026-09-19-project-log.md`](./2026-09-19-project-log.md) |
| **Preview** | `/qa/hyanggyo` → git Preview `/` — 「향교」10개씩 이전·다음 · 「춘천 향교」≠ 춘천 도시 |
| **소유** | `searchDisambiguationPaging.js` · `SearchSuggestionList.jsx` `SearchDisambiguationCards` · `koreaPoiTypeSearch.js` · `useHomeHandlers.js` |
| **금지** | UI 리디자인 · feature에 `plans/**` 커밋 · 검증 없이 main push |
| **VERIFY** | `npm run smoke:korea-poi-type-search` PASS · `smoke:explore-search-aliases` PASS · `smoke:search-enter-match` PASS · `npx vite build` PASS |

**다음 제시어**:

```
향교 검색 #3, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-19-project-log.md
브랜치 cursor/hyanggyo-search-f9b8 · PR #285 · Preview /qa/hyanggyo
금지: UI 리디자인 · feature에 plans/** 커밋 · 검증 없이 main push
작업: Preview git 홈「향교」엔터 → 한 장에 10개·이전·다음. 「춘천 향교」엔터 → 춘천향교 · 춘천 도시 카드 아님 · 페이지 버튼 없음. 「목포」엔터 → 리스트 유지. OK면 PR #285 병합.
검증: npm run smoke:korea-poi-type-search PASS · smoke:explore-search-aliases PASS · smoke:search-enter-match PASS · vite build PASS
```

---

### 탐색 Enter

| | |
|--|--|
| **상태** | **#1 push** · tip `b8ef3e66` · PR [#283](https://github.com/catgeot/Days/pull/283) · **사람 Preview** |
| **브랜치** | `cursor/search-enter-hub-2018` |
| **PR** | [#283](https://github.com/catgeot/Days/pull/283) |
| **일지** | [`2026-09-19-project-log.md`](./2026-09-19-project-log.md) |
| **Preview** | `/qa/search-enter-hub` → git Preview `/explore` — 목포 Enter → 선택 카드 |
| **소유** | `searchEnterMatch.js` `preferEnterSuggestion` · `SearchDiscoveryModal.jsx` |
| **금지** | UI 리디자인 · feature에 `plans/**` 커밋 · 검증 없이 main push |
| **VERIFY** | `npm run smoke:search-enter-match` PASS · `smoke:explore-choice-overlay` PASS · `npx vite build` PASS |

**다음 제시어**:

```
탐색 Enter #1, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-19-project-log.md
브랜치 cursor/search-enter-hub-2018 · PR #283 · Preview /qa/search-enter-hub
금지: UI 리디자인 · feature에 plans/** 커밋 · 검증 없이 main push
작업: Preview /explore 「목포」엔터 → 써머리 아님, 목포·유달산 등 리스트 카드. 「유달산」엔터 → 유달산. 「광천선굴」엔터 → 평창 광천선굴. OK면 PR #283 병합.
검증: npm run smoke:search-enter-match PASS · smoke:explore-choice-overlay PASS · vite build PASS
```

---

### 탐색 hub 썸네일 — theme Tour ID (Explore 선택 카드)

| | |
|--|--|
| **상태** | **#1 push** · tip `a2c71136` · draft PR [#343](https://github.com/catgeot/Days/pull/343) · **사람 Preview** |
| **브랜치** | `cursor/search-enter-hub-2018` |
| **PR** | [#343](https://github.com/catgeot/Days/pull/343) (탐색 Enter와 동일 feature) |
| **일지** | [`2026-09-27-project-log.md`](./2026-09-27-project-log.md) — 「탐색 hub 썸네일 #1」 |
| **Preview** | `/qa/search-enter-hub` → git Preview `/explore` · `대전` → 신중앙시장 |
| **조치** | Tour 라이브 팔경 썸네일 · 장태산 오버레이 · theme **1434477** · tip `a2c71136` |
| **SSOT** | `koreaThemeRegionTour.json` `daejeon:daejeon-central-market` → **1434477** (hub JSON 미기입) |
| **coord 큐** | [`city-attraction-tourapi-coord-queue.md`](./city-attraction-tourapi-coord-queue.md) — multi_title · **1434477 사용 금지(큐 후보만)** |
| **소유** | `cityAttractionHubs.js` · `koreaThemeRegions.js` · `SearchSuggestionList.jsx` · 검색 스모크 |
| **금지** | coord 큐 ID(`1003205`,`1227095`) 무분별 기입 · UI 리디자인 · feature에 `plans/**` · 팔경 JSON fill |
| **VERIFY** | `npm run smoke:search-enter-match` · `smoke:explore-choice-overlay` · `npm run build` |
| **관련** | 팔경 #80 QA 중 발견 — **팔경 브랜치와 별도 커밋** |

**다음 제시어**:

```
탐색 hub 썸네일 #1, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-27-project-log.md
브랜치 cursor/search-enter-hub-2018 · PR #343 · Preview /qa/search-enter-hub
금지: coord 큐 1003205/1227095 무분별 기입 · UI 리디자인 · feature에 plans/** · palgyeong JSON fill
작업: Preview /explore 「대전」→ 신중앙시장 썸네일·intro(대전 맥락). 「목포」Enter 선택 리스트 회귀 없음. OK면 PR #343 병합
검증: npm run smoke:search-enter-match PASS · smoke:explore-choice-overlay PASS · vite build PASS
```

---

### MOONi 일정 페이스메이커 — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **#3 merge ✅ · 주제 종료** · main `16c8be14` · PR [#281](https://github.com/catgeot/Days/pull/281) |
| **브랜치** | `cursor/mooni-itinerary-concierge-76f0` · merge `16c8be14` |
| **PR** | [#281](https://github.com/catgeot/Days/pull/281) (MERGED) |
| **일지** | [`2026-09-19-project-log.md`](./2026-09-19-project-log.md) |
| **PROD** | `https://www.gateo.kr/place/paris` — 체류·공항·항공시각을 말한 뒤 후속 질문이 같은 전제를 씀 |
| **VERIFY** | `smoke-mooni-ask-bridge` · `smoke-mooni-trip-session` · `vite build` PASS |
| **성과** | #1 페이스메이커·컨시어지 프롬프트. #2 `mooniTripSession` 저장·주입. #3 상황극 QA 후 병합 |

**다음 제시어 없음** (주제 종료). 확인은 `www.gateo.kr/place/paris`.

---

### 여행지 매칭 아키텍처 — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **#14 merge ✅ · 주제 종료** · main `e89de918` · PR [#276](https://github.com/catgeot/Days/pull/276) |
| **브랜치** | `cursor/dest-match-arch` · merge `e89de918` |
| **PR** | [#276](https://github.com/catgeot/Days/pull/276) (MERGED) |
| **플랜** | [`korea-destination-matching-architecture-plan.md`](./korea-destination-matching-architecture-plan.md) **§9** |
| **일지** | [`2026-09-19-project-log.md`](./2026-09-19-project-log.md) |
| **PROD** | `https://www.gateo.kr/` — 동음 지명 다후보 · First-Pass · Geo-Sanity · 갤러리 시설컷 · `koreaPlaceMatchDictionary` SSOT |
| **VERIFY** | `smoke:ko-homonym-ri-search` · `smoke:explore-search-aliases` · `smoke:mrt-stay` · `vite build` PASS |
| **성과** | #1 갤러리 시설컷. #2 Enter 광천선굴. #3 Geo-Sanity. #4 First-Pass. #5 카테고리 파이프. #6~10 동음 다후보·칩. #11 송암 숙소 춘천. #12 사전 SSOT. #14 `/qa/dest-match` → PROD |

**다음 제시어 없음** (주제 종료). 확인은 `www.gateo.kr`. `/qa/dest-match` → PROD `/`.

---

### 종각역 숙소

| | |
|--|--|
| **상태** | **#14 광천선굴 갤러리** · tip `cc707a2c` · PR [#273](https://github.com/catgeot/Days/pull/273) · **사람 Preview** · **PR 미병합** |
| **브랜치** | `cursor/gwangcheon-cave-stay-6560` |
| **플랜** | [`korea-station-stay-plan.md`](./korea-station-stay-plan.md) **§9** |
| **일지** | [`2026-09-17-project-log.md`](./2026-09-17-project-log.md) |
| **Preview** | `/qa/gwangcheon-stay` → git Preview `/` — 평창 핀 · 갤러리 화장실·휠체어 아님 · 숙소 광주 아님 |
| **소유** | `tourApiPhotoRank.js` `keepTourDetailImage` · `usePlaceGallery.js` · `fetchTourApiGallery.js` · `mrtStayQuery.js` · `cityAttractionHubs.json` 평창 광천선굴 |
| **금지** | UI 리디자인 · feature에 `plans/**` 커밋 · 검증 없이 main push |
| **VERIFY** | `npm run smoke:mrt-stay` PASS · `smoke:explore-search-aliases` PASS · `smoke:tourapi` PASS · `npx vite build` PASS |

**다음 제시어**:

```
종각역 숙소 #14, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-17-project-log.md
@plans/korea-station-stay-plan.md
브랜치 cursor/gwangcheon-cave-stay-6560 · PR #273 · Preview /qa/gwangcheon-stay
금지: UI 리디자인 · feature에 plans/** 커밋 · 검증 없이 main push
작업: Preview 홈「광천성굴」「광천동굴」→ 평창 광천선굴. 숙소 찾기 → 광주 호텔 아님. 장소 갤러리에 화장실·휠체어 없고 동굴 전경이 보이는지. OK면 PR #273 병합.
검증: npm run smoke:mrt-stay PASS · smoke:explore-search-aliases PASS · smoke:tourapi PASS · vite build PASS
```

---

### 탐색홈 검색 — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **#6 merge ✅ · 주제 종료** · main `ad333614` · PR [#242](https://github.com/catgeot/Days/pull/242) |
| **브랜치** | `cursor/explore-search-d14b` · merge `ad333614` |
| **PR** | [#242](https://github.com/catgeot/Days/pull/242) (MERGED) · [#239](https://github.com/catgeot/Days/pull/239) merge ✅ |
| **일지** | [`2026-09-13-project-log.md`](./2026-09-13-project-log.md) |
| **PROD** | `https://www.gateo.kr/explore` — 문경 팔경·선정 사진 · 옹진 N경 없음 |
| **VERIFY** | `smoke:explore-choice-overlay` · `smoke:korea-local-scenic-lists` · `smoke:explore-search-aliases` · `vite build` PASS |
| **성과** | #5 `resolveSearchScenicMedia`·TourAPI 드롭다운. #6 쌍용계곡 문경시 공식 사진. 선유동·용추·경천호는 TourAPI 또는 팔경 오버레이 대기. `/qa/explore-search`→PROD는 PR [#241](https://github.com/catgeot/Days/pull/241) |

**다음 제시어 없음** (주제 종료). `/qa/explore-search` PROD 전환은 PR [#241](https://github.com/catgeot/Days/pull/241). 확인은 `www.gateo.kr/explore`.

---

### 방문자 개선 — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **#9 merge ✅ · 주제 종료** · main `e2e8ad20` · PR [#259](https://github.com/catgeot/Days/pull/259) |
| **브랜치** | `cursor/visitor-growth-1f90` · merge `e2e8ad20` |
| **PR** | [#259](https://github.com/catgeot/Days/pull/259) (MERGED) · [#257](https://github.com/catgeot/Days/pull/257) · [#255](https://github.com/catgeot/Days/pull/255) · [#253](https://github.com/catgeot/Days/pull/253) · [#249](https://github.com/catgeot/Days/pull/249) · [#248](https://github.com/catgeot/Days/pull/248) · [#247](https://github.com/catgeot/Days/pull/247) · [#244](https://github.com/catgeot/Days/pull/244) merge ✅ |
| **플랜** | [`visitor-growth-activation-plan.md`](./visitor-growth-activation-plan.md) **§9** |
| **일지** | [`2026-09-15-project-log.md`](./2026-09-15-project-log.md) |
| **PROD** | `https://www.gateo.kr/` — 404·검색 넛지·크롤러 본문·무드검색·신뢰 바·플래너 3단계·EN 개요·가입 혜택 |
| **VERIFY** | `smoke:visitor-locale` · `smoke:trust-disclosure` · `smoke:mood-search-intent` · `smoke:crawler-place-meta` · `audit:i18n` PASS |
| **성과** | #1 404·MOONi. #2 검색+무니 가치제안·지구본 유지. #3 274곳 크롤러 본문. #4 무드/지오코딩 분리. #5 로딩·에러 UX. #6 신뢰·제휴. #7 플래너 3단계. #8 locale·가입·a11y. `/qa/visitor-growth`는 구 Preview |

**다음 제시어 없음** (주제 종료). 확인은 `www.gateo.kr`.

---

### AI 모델

| | |
|--|--|
| **상태** | **#2 push** · tip `7ab5d0fb` · PR [#224](https://github.com/catgeot/Days/pull/224) · Edge 배포됨 · **사람 Preview** |
| **브랜치** | `cursor/gemini-models-df4c` |
| **tip** | `7ab5d0fb` |
| **PR** | [#224](https://github.com/catgeot/Days/pull/224) |
| **일지** | [`2026-09-12-project-log.md`](./2026-09-12-project-log.md) |
| **Preview** | `/qa/gemini` → git Preview `/` |
| **소유** | `geminiModels.js` · `gemini-proxy` · `smoke-health` P0-3 · 위키·툴킷·매거진·무니 |
| **금지** | UI 리디자인 · 최신 Flash(3.6+) 추격 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:gemini-models` · `smoke:health` P0-3 FAST+QUALITY · `vite build` |

**다음 제시어**:

```
AI 모델 #3, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-12-project-log.md
브랜치 cursor/gemini-models-df4c · PR #224 · Preview /qa/gemini
금지: UI 리디자인 · 최신 Flash 추격 · feature에 plans/** 커밋
작업: 무니 대화가 이전과 같으면 PR #224 병합 후 이 행 삭제. 추가 티어 피드백이면 모델 티어만 수정
```

---

### 한국 투어티켓 — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **#10 merge ✅ · 주제 종료** · main `2374db5f` · PR [#234](https://github.com/catgeot/Days/pull/234) |
| **브랜치** | `cursor/korea-tna-strip-ef65` · merge `2374db5f` |
| **PR** | [#234](https://github.com/catgeot/Days/pull/234) (MERGED) |
| **플랜** | [`korea-tna-strip-plan.md`](./korea-tna-strip-plan.md) |
| **일지** | [`2026-09-13-project-log.md`](./2026-09-13-project-log.md) |
| **PROD** | `https://www.gateo.kr/korea/theme/scenic?spot=gyeongbokgung` — 명승·축제 본문 투어·렌터카·기차표 · 시드 군 숙소 폴백 |
| **VERIFY** | `smoke:korea-tna-strip` · `smoke:korea-theme-cross-links` · `smoke:korea-scenic-stay` · `smoke:korea-festival-personal` · `smoke:mrt-stay` · `smoke:travel-agencies` PASS |
| **성과** | #7 국내 렌터카(마이리얼트립)·기차표. #8 왕가의 산책 인천(룩소르 아님). #9 대청도 등 시드 군 숙소·투어 시도 폴백. `/qa/korea-tna-strip` → PROD |

**다음 제시어 없음** (주제 종료). 해외 이벤트 TNA 공통화(#11)는 별도 요청 시. 확인은 `www.gateo.kr`.

---

### 축제 숙소허브

| | |
|--|--|
| **상태** | **#2 push** · tip `31780152` · PR [#233](https://github.com/catgeot/Days/pull/233) |
| **브랜치** | `cursor/festival-stay-hub-c241` |
| **tip** | `31780152` |
| **PR** | [#233](https://github.com/catgeot/Days/pull/233) |
| **일지** | [`2026-09-13-project-log.md`](./2026-09-13-project-log.md) |
| **Preview** | `/qa/festival-stay-hub` → git Preview `/korea` |
| **소유** | `nearbyFestivalHubs.js` · `resolveFestivalThemeCrossLinks` · `resolveStayTnaHubId` |
| **금지** | UI 리디자인 · 축제 시트 리팩터 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:korea-festival-personal` · `smoke:korea-theme-cross-links` · `smoke:korea-tna-strip` · `vite build` |

**다음 제시어**:

```
축제 숙소허브 #3, Preview OK면 PR 병합
@plans/feature-handoff-index.md
@plans/2026-09-13-project-log.md
브랜치 cursor/festival-stay-hub-c241 · PR #233 · Preview /qa/festival-stay-hub
금지: UI 리디자인 · 축제 시트 리팩터 · feature에 plans/** 커밋
작업: 학산마당극놀래 본문 숙소·투어가 인천이고 카드가 보이는지(옹진·빈 미추홀 아님). OK면 PR #233 병합
```

---

### 명승 숙소

| | |
|--|--|
| **상태** | **#2 push** · tip `37097755` · PR [#214](https://github.com/catgeot/Days/pull/214) · **#3 사람 Preview QA** |
| **브랜치** | `cursor/scenic-stay-692c` |
| **tip** | `37097755` |
| **PR** | [#214](https://github.com/catgeot/Days/pull/214) |
| **일지** | [`2026-09-11-project-log.md`](./2026-09-11-project-log.md) |
| **Preview** | `/qa/scenic-stay` → git Preview `/korea/theme/scenic?spot=gyeongbokgung` |
| **소유** | `ScenicStayStrip` · `ThemeSpotDetailModal` · `EventStayStrip` |
| **금지** | UI 리디자인 · 축제 시트 리팩터 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:korea-scenic-stay` · `smoke:korea-festival-stay-url` · `vite build` |

**다음 제시어**:

```
명승 숙소 #3, 사람 Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-11-project-log.md
브랜치 cursor/scenic-stay-692c · PR #214 · Preview /qa/scenic-stay
금지: UI 리디자인 · 축제 시트 리팩터 · feature에 plans/** 커밋
작업: 경복궁 본문에서 숙소가 개요·사진 아래·맛집 위인지 · 네이버·구글 칩이 나란히 열리는지
```

---

### 플래너 실행 전 여유

| | |
|--|--|
| **상태** | **#1 push** · tip `93168a4e` · PR [#211](https://github.com/catgeot/Days/pull/211) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/planner-empty-pad-6089` |
| **tip** | `93168a4e` |
| **PR** | [#211](https://github.com/catgeot/Days/pull/211) |
| **일지** | [`2026-09-10-project-log.md`](./2026-09-10-project-log.md) |
| **Preview** | `/qa/planner-empty` → git Preview `/place/yanggu-arboretum/planner` |
| **소유** | `PlannerTab` 실행 전 빈 상태 · `TravelAgencyDirectory` planner details · `placePlannerFocus` |
| **금지** | UI 리디자인 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:planner-empty-scroll` · `smoke:travel-agencies` · `vite build` |

**다음 제시어**:

```
플래너 실행 전 여유 #2, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-10-project-log.md
브랜치 cursor/planner-empty-pad-6089 · PR #211 · Preview /qa/planner-empty
금지: UI 리디자인 · feature에 plans/** 커밋
작업: 양구 수목원 플래너 실행 전 하단 여유 · 연결된 여행사 펼침 후 상단 스크롤
```

---

### 지구본 프레임 줌 — main 병합 ✅

| | |
|--|--|
| **상태** | **#1 merge ✅** · main `386412ac` · PR [#203](https://github.com/catgeot/Days/pull/203) |
| **브랜치** | `cursor/globe-frame-zoom-7106` · merge `386412ac` |
| **일지** | [`2026-09-08-project-log.md`](./2026-09-08-project-log.md) |
| **PROD** | `https://www.gateo.kr/` |
| **VERIFY** | `smoke:globe-page-zoom-lock` · `vite build` PASS |

**다음 제시어 없음** (주제 종료). 홈 프레임 핀치 후 복귀는 PROD. `/qa/globe-frame-zoom`은 구 Preview — 확인은 `www.gateo.kr`.

---

### 장소카드 갤러리-명소 본문 연계

| | |
|--|--|
| **상태** | **#2 push** · tip `ff60a606` · PR [#208](https://github.com/catgeot/Days/pull/208) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/scenic-gateway-2ced` |
| **tip** | `ff60a606` |
| **PR** | [#208](https://github.com/catgeot/Days/pull/208) |
| **일지** | [`2026-09-10-project-log.md`](./2026-09-10-project-log.md) |
| **소유** | `PlaceScenicGateway.jsx` · `placeScenicGateway.js` · `GalleryInfoView.jsx` · `PlaceGalleryView.jsx` · `ScenicPage.jsx` · `ThemeModuleBackButton.jsx` |
| **금지** | UI 리디자인 · feature에 `plans/**` 커밋 |
| **VERIFY** | `npm run smoke:place-scenic-gateway` (21 passed) · `npm run build` |

**다음 제시어**:

```
장소카드 갤러리-명소 본문 연계 #2, 사람 Preview QA 및 병합 대기
@plans/feature-handoff-index.md
@plans/2026-09-10-project-log.md
브랜치 cursor/scenic-gateway-2ced · PR #208
금지: UI 임의 리디자인 · feature에 plans/** 커밋
작업: 장소카드 갤러리에서 명소 본문 진입 후 모달 닫기 시 원래 갤러리로 정확히 복귀하는지 확인
```

---

### 써머리 닫기

| | |
|--|--|
| **상태** | **#1 push** · tip `f1e040b4` · PR [#202](https://github.com/catgeot/Days/pull/202) · **#2 사람 Android Chrome QA** |
| **브랜치** | `cursor/summary-close-1030` |
| **tip** | `f1e040b4` |
| **PR** | [#202](https://github.com/catgeot/Days/pull/202) |
| **일지** | [`2026-09-07-project-log.md`](./2026-09-07-project-log.md) |
| **Preview** | `/qa/summary-close` → git Preview `/` |
| **소유** | `PlaceCardSummary` · `HomeGlobeMapbox` `suppressOverlayClick` · `globeOverlayClickGuard.js` |
| **금지** | UI 리디자인 · 써머리 X `pointerdown` 닫기 제거 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:summary-close-guard` · `vite build` |

**다음 제시어**:

```
써머리 닫기 #2, Android Chrome QA
@plans/feature-handoff-index.md
@plans/2026-09-07-project-log.md
브랜치 cursor/summary-close-1030 · PR #202 · Preview /qa/summary-close
금지: UI 리디자인 · 써머리 X pointerdown 닫기 제거 · feature에 plans/** 커밋
작업: Android Chrome에서 지구본 써머리 X → 카드만 닫힘 · 다른 여행지 써머리가 바로 안 열림
```

---

### 리뷰 연관 여행지

| | |
|--|--|
| **상태** | **#1 push** · tip `d73ffc19` · PR [#201](https://github.com/catgeot/Days/pull/201) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/reviews-related-b9fa` |
| **tip** | `d73ffc19` |
| **PR** | [#201](https://github.com/catgeot/Days/pull/201) |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/reviews-related` → git Preview `/place/paris/reviews` |
| **소유** | `PlaceChatPanel` · `relatedPlaceTab.js` · `ReviewsTab` |
| **금지** | UI 리디자인 · 갤러리 칩을 리뷰로 바꾸기 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:reviews-related-tab` · `smoke:gallery-related-scroll` · `vite build` |

**다음 제시어**:

```
리뷰 연관 여행지 #2, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/reviews-related-b9fa · PR #201 · Preview /qa/reviews-related
금지: UI 리디자인 · 갤러리 칩을 리뷰로 바꾸기
작업: 파리 리뷰탭 좌측 칩 → 새 여행지도 리뷰탭 · 글이 없어도 칩으로 이어서 탐색 · 갤러리 칩은 갤러리 유지
```

---

### 갤러리 좌측 패널

| | |
|--|--|
| **상태** | **#1 push** · tip `7495e095` · PR [#200](https://github.com/catgeot/Days/pull/200) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/gallery-panel-032e` |
| **tip** | `7495e095` |
| **PR** | [#200](https://github.com/catgeot/Days/pull/200) |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/gallery-panel` → git Preview `/place/paris/gallery` |
| **소유** | `GalleryInfoView` · `PlaceChatPanel` |
| **금지** | UI 리디자인 · 연관 칩을 써머리 스크롤 안으로 되돌리기 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:gallery-related-scroll` · `smoke:gallery-photo-manage` · `vite build` |

**다음 제시어**:

```
갤러리 좌측 패널 #2, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/gallery-panel-032e · PR #200 · Preview /qa/gallery-panel
금지: UI 리디자인 · 연관 칩을 써머리 스크롤 안으로 되돌리기
작업: PC 파리 갤러리 좌측 — 스크롤 없이 하단 연관 검색어 · 무니 입력창 바로 위
```

---

### 자킨토스 검색

| | |
|--|--|
| **상태** | **#12 push** · tip `795c16ec` · PR [#199](https://github.com/catgeot/Days/pull/199) · **#13 사람 Preview QA** — 그리스 표기·해변 사진 |
| **브랜치** | `cursor/zakynthos-search-e84a` |
| **tip** | `795c16ec` |
| **PR** | [#199](https://github.com/catgeot/Days/pull/199) |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/zakynthos` → git Preview `/` (방문 카드 그리스 · 해변 사진) |
| **소유** | `visitedPlaceSearch.js` · `visitedPlaceSearchLookup.js` · `galleryPortraitFilter.js` · `useHomeHandlers.js` Smart Search |
| **금지** | UI 리디자인 · 자킨토스 SSOT 재등록 · `orientation=landscape` 재도입 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:visited-place-search` · `smoke:unseen-place-search` · `smoke:zakynthos-search` · `smoke:sabah-search` · `smoke:gallery-portrait-filter` · `vite build` |

**다음 제시어**:

```
자킨토스 검색 #13, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/zakynthos-search-e84a · PR #199 · Preview /qa/zakynthos
금지: UI 리디자인 · 자킨토스 SSOT 재등록 · orientation=landscape 재도입
작업: 자킨토스 재검색 드롭다운·써머리·장소 헤더가 그리스 · 해변 사진 · Global/Explore 아님 · 사바섬 회귀
```

---

### 공항픽업 링크

| | |
|--|--|
| **상태** | **#1 push** · tip `3828b09b` · PR [#193](https://github.com/catgeot/Days/pull/193) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/klook-pickup-d5a5` |
| **tip** | `3828b09b` |
| **PR** | [#193](https://github.com/catgeot/Days/pull/193) |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/pickup` → git Preview `/place/fukuoka/planner` |
| **소유** | `klookAffiliateUrl.js` · `affiliate.js` `getKlookAffiliateUrl` · PreTravelChecklist 픽업 |
| **금지** | UI 리디자인 · 제휴 aid 변경 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:klook-affiliate` · `smoke:travel-agencies` · `vite build` |

**다음 제시어**:

```
공항픽업 링크 #2, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/klook-pickup-d5a5 · PR #193 · Preview /qa/pickup
금지: UI 리디자인 · 제휴 aid 변경
작업: 후쿠오카 플래너 공항 픽업 → 클룩 웹(GATEO) · iOS 앱 열기 경고 없는지
```

---

### 여행사 목록

| | |
|--|--|
| **상태** | **#3 push** · tip `c6fdd253` · PR [#198](https://github.com/catgeot/Days/pull/198) · **#4 사람 Preview QA** (접힌 방문한 여행사) |
| **브랜치** | `cursor/agencies-85ab` |
| **tip** | `c6fdd253` |
| **PR** | [#198](https://github.com/catgeot/Days/pull/198) · [#192](https://github.com/catgeot/Days/pull/192) merge ✅ |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/agencies` → git Preview `/` · `/explore` · `/place/paris/planner` |
| **소유** | `travelAgencies.js` · `travelAgencyVisits.js` · `TravelAgencyDirectory` · LogoPanel · SearchDiscovery · PlannerTab |
| **금지** | 로고/탐색/플래너 리디자인 · 예약 대행 카피 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:travel-agencies` · `vite build` |

**다음 제시어**:

```
여행사 목록 #4, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/agencies-85ab · PR #198 · Preview /qa/agencies
금지: 로고/탐색/플래너 리디자인 · 예약 대행 카피
작업: 로고 패널 「방문한 여행사」접힘 · 펼치면 목록 · 탐색창 칩 명칭 · 방문 기록 회귀
```

---

### 릴리스 노트 푸터

| | |
|--|--|
| **상태** | **#1 push** · tip `6dcd5b93` · PR [#191](https://github.com/catgeot/Days/pull/191) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/updates-0e16` |
| **tip** | `6dcd5b93` |
| **PR** | [#191](https://github.com/catgeot/Days/pull/191) |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/updates` → git Preview `/` |
| **소유** | `SiteUpdateBanner`(배포 새로고침만) · FooterModal Updates · `releaseNotes.js` |
| **금지** | 릴리스 노트 홈 팝업 재도입 · UI 리디자인 · 버그픽스/미세 UI를 Updates에 넣기 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:release-notes-footer` · `vite build` |

**다음 제시어**:

```
릴리스 노트 푸터 #2, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/updates-0e16 · PR #191 · Preview /qa/updates
금지: 릴리스 노트 홈 팝업 재도입 · UI 리디자인 · 버그픽스/미세 UI를 Updates에 넣기
작업: 홈 진입 시 공지 모달 없음 · 로고 패널 푸터 Updates에 기존 내역 · 배포 새로고침 안내는 PROD만
```

---

### 갤러리 연관 스크롤 — main 병합 ✅

| | |
|--|--|
| **상태** | **#1 merge ✅** · main `6b6d7b12` · PR [#190](https://github.com/catgeot/Days/pull/190) |
| **브랜치** | `cursor/gallery-scroll-76a6` · merge `6b6d7b12` |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **PROD** | `https://www.gateo.kr/place/paris/gallery` |
| **VERIFY** | `smoke:gallery-related-scroll` · `vite build` PASS |

**다음 제시어 없음** (주제 종료). 연관 칩 전환 시 갤러리 상단 리셋은 PROD. PC 좌측 패널 공간은 [`갤러리 좌측 패널`](#갤러리-좌측-패널).

---

### 갤러리 캐시 신선도

| | |
|--|--|
| **상태** | **#1 push** · tip `b7ee61e5` · PR [#189](https://github.com/catgeot/Days/pull/189) · **#2 사람 Preview QA** |
| **브랜치** | `cursor/gallery-swr-6b36` |
| **tip** | `b7ee61e5` |
| **PR** | [#189](https://github.com/catgeot/Days/pull/189) |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **Preview** | `/qa/gallery-fresh` → git Preview `/place/paris/gallery` |
| **소유** | `usePlaceGallery` · `galleryCachePolicy.js` · 검색 카드 thumbnailOnly |
| **금지** | `image_url` SWR 덮어쓰기 · Tour 우세 갤러리 스톡 치환 · 더보기 DB upsert · UI 리디자인 · feature에 `plans/**` 커밋 |
| **VERIFY** | `smoke:gallery-cache-policy` · `smoke:place-gallery-pexels` · `smoke:gallery-portrait-filter` · `smoke:gallery-photo-manage` · `vite build` |

**다음 제시어**:

```
갤러리 캐시 신선도 #2, Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-06-project-log.md
브랜치 cursor/gallery-swr-6b36 · PR #189 · Preview /qa/gallery-fresh
금지: image_url SWR 덮어쓰기 · Tour 우세 스톡 치환 · 더보기 DB upsert · UI 리디자인
작업: 파리 갤러리 즉시 표시 · 대표 사진 유지 · 새 장이 뒤에 붙는지 · 검색/버킷 썸네일 흔들림 없음
```

---

### 갤러리 사진 관리 — main 병합 ✅

| | |
|--|--|
| **상태** | **#1 merge ✅** · main `d575c9a7` · PR [#188](https://github.com/catgeot/Days/pull/188) |
| **브랜치** | `cursor/gallery-manage-173f` · merge `d575c9a7` |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **PROD** | `https://www.gateo.kr/place/paris/gallery` |
| **VERIFY** | `smoke:gallery-photo-manage` · `vite build` PASS |

**다음 제시어 없음** (주제 종료). 모바일 길게 누르기 제거는 PROD. `/qa/gallery`는 관리 Preview(구 브랜치) — 신선도 QA는 `/qa/gallery-fresh`.

---

### 갤러리 인물 제외 — main 병합 ✅

| | |
|--|--|
| **상태** | **#2 merge ✅** · main `4e748b4b` · PR [#194](https://github.com/catgeot/Days/pull/194) |
| **브랜치** | `cursor/gallery-2-c260` · merge `4e748b4b` |
| **일지** | [`2026-09-06-project-log.md`](./2026-09-06-project-log.md) |
| **PROD** | `https://www.gateo.kr/` — 자킨토스 갤러리 |
| **VERIFY** | `smoke:gallery-portrait-filter` · `smoke:place-gallery-pexels` · `vite build` PASS |

**다음 제시어 없음** (주제 종료). DB 인물 고착 시 LIVE 재조회는 PROD.

---

### 팔경 활용 — 검색·리스트 (A)

| | |
|--|--|
| **상태** | **#95** tip `00db54eb` · 완도 상왕봉 무니 인트로 동명 오탐 해소 · PR [#368](https://github.com/catgeot/Days/pull/368) · [#367](https://github.com/catgeot/Days/pull/367) merged · **순수 누락 0**/876 |
| **브랜치** | `cursor/palgyeong-use-e744` |
| **tip** | `00db54eb` |
| **PR** | [#368](https://github.com/catgeot/Days/pull/368) · [#367](https://github.com/catgeot/Days/pull/367) MERGED · [#362](https://github.com/catgeot/Days/pull/362) MERGED · [#361](https://github.com/catgeot/Days/pull/361) MERGED · [#349](https://github.com/catgeot/Days/pull/349) · [#347](https://github.com/catgeot/Days/pull/347) merge ✅ · [#339](https://github.com/catgeot/Days/pull/339) merge ✅ · [#335](https://github.com/catgeot/Days/pull/335) merge ✅ · [#333](https://github.com/catgeot/Days/pull/333) merge ✅ · [#332](https://github.com/catgeot/Days/pull/332) merge ✅ · [#330](https://github.com/catgeot/Days/pull/330) merge ✅ · [#329](https://github.com/catgeot/Days/pull/329) merge ✅ · [#328](https://github.com/catgeot/Days/pull/328) merge ✅ · [#327](https://github.com/catgeot/Days/pull/327) merge ✅ · [#324](https://github.com/catgeot/Days/pull/324) merge ✅ · [#323](https://github.com/catgeot/Days/pull/323) merge ✅ · [#321](https://github.com/catgeot/Days/pull/321) merge ✅ · [#320](https://github.com/catgeot/Days/pull/320) merge ✅ · [#286](https://github.com/catgeot/Days/pull/286) merge ✅ |
| **플랜** | [`korea-local-scenic-use-plan.md`](./korea-local-scenic-use-plan.md) **§9 A** |
| **일지** | [`2026-10-02-project-log.md`](./2026-10-02-project-log.md) · [`2026-10-01-project-log.md`](./2026-10-01-project-log.md) |
| **Preview** | `/qa/palgyeong-use` → `/korea/theme/scenic?hub=wando`(#95) |
| **소유** | js/jsx · 검색 스모크 · **JSON palgyeong contentId·fill 금지** |
| **금지** | JSON contentId 기입 · scenic 승격 · 축제 홈 파드 · feature에 `plans/**` 커밋 · **다음 세션을 Preview QA로 넘기기** |
| **VERIFY** | `npm run smoke:korea-local-scenic-lists` · `npm run smoke:korea-scenic-search` · `npm run smoke:korea-scenic-spots` · `npm run build` |
| **성과** | **#95 후속** 상왕봉 무니 인트로 가야산(합천 우두봉) 동명 오탐 해소(`00db54eb`). `buildPlaceChatIntroKeys`에 `parentCity` 기반 구체 지역 키(`완도 상왕봉`) 우선 순위 적용. DB `place_chat_intro` 내 기존 가야산 상왕봉 키 분리 및 완도 상왕봉 정규 써머리 등록. **#95** 완도8경 1(국화섬=대백과 제5경 상황백운홍춘국원·상왕봉 644m·군 공식 사진 3장·`996e53ac`·`54ba8135`). 순수 사진·개요 누락 **0**/876. **#94 후속** 허굴산 Tour `1914603` 빈 썸네일 → 합천군 문화관광 대병3산 전경·안내도(`aafb6943`, 로직 수정 없음). 합천 검색 관광지 행만 주소 뒤 Tour 개요 첫 문장(`516f1db1`). 전문·다른 지역 목록은 `79187ef9` 유지. **#94** 합천8경 1(옥전고분군·민족문화대백과 3장·사적 326·유네스코 1666-003·`9c4840aa` · PR #368). **#93 후속** 탐색 검색「기백산」같은 좌표 방문 두 줄 → 한 장·Tour `126033` 공식 사진(`10b30afa` · PR #367). 함평 목록 개요는 영구 결손 아님(행 「함평 N경」, 상세는 Tour 후·대기 중 목록 사진). **#93** 함양8경 1(덕유운해·디지털함양문화대전 덕유산 3장·`e656ab9d`). 검색 목록에 Tour 개요 전문을 넣었던 `092c1f02`는 `79187ef9`에서 되돌림 — 개요는 상세 본문만. 기백산 Tour `126033` first_image 공란 → 디지털함양문화대전 항공 2장·민족문화대백과 산 사진(`e776474c`, 용추계곡 `126053`과 구분, 목록 문구는 주소). **#92** 옥천 장소 카드 써머리 — 오버레이 overview는 `searchOverlayDesc`만, suggestion `desc` 비움 → intro hydrate(`14a2b992`). **#91** 옥천9경 벚꽃길·금강유원지 오버레이. **#90** 검색 행 오버레이 표시는 유지, `desc` 대입은 #92에서 분리. **#89** 화천9경 1(비래바위·화천군 공식 3장). **#88** 양산12경 12행 전수 오버레이(통도사~가야진사·각 3장+) · 천태산 영동 125907 금지·임경대≠양산타워. **축제** 부산·양산 주변 팔경 오탐·썸네일(#352 main). #10 행 부제(#213). **#12** 축제 인근(#215). **#13–14** 광양·하동(#216). **#15–18** 영동 한천·양산·검색·부제(#217). **#19** 함안 7·사천 6(#219). **#21** 이천 6(#220). **#22–24** 창녕 6·검색·별칭(#221). **#25** 진주 6(#222). **#26** 상산 6(#225). **#27** 구례 5 + GATEO 선정 구례 수목원 공식 사진(#226). **#28** 강진 5(#226 merge) · 12경 제목·청자단지(#228). **#29** 선유8경 5(#229). **#30** 금산10경 5(#231). **#31** 요광리 은행나무 사진·서대산·진악산 빈 썸네일(#231 merge). **#32** 남해12경 5 · 검색 그룹명 「남해 12경」(#232 merge). **#33** 포항12경 5(#235 merge). **#34** 안양9경 4(#236 merge). **#35** 증평구경 4(#237 merge). **#36** 계룡9경 4(#238 merge). **#37** 논산11경 4 + 관광지 검색 빈 썸네일 3(#240). **#38** 천안8경 4(#243). **#39** 담양10경 4(#245). **#40** 밀양8경 4. **#41** 영덕9경 4 + QA 영덕 검색 썸네일 3·투어 오탐. **#42** 진도10경 4 + QA 검색 조도(조도6군도) 553447 썸네일(문경8경은 사진·개요 기완료로 건너뜀). **#43** 함평8경 4 + QA 1경·2경 썸네일 분리(엑스포 `4065063` ≠ 생태 `3536105`). **#44** 해남8경 4. **#45** 홍성12경 4 + QA 검색 오서산·죽도(홍성)·용봉산·11경 홍주의사총 썸네일. **#46** 화순11경 4 + QA 7경 연둔리 숲정이·검색 3014431 썸네일. **#47** 거제9경 3 + QA 검색 공곶이 2536196·식물원·매미성·구조라·지심도터미널 2756617 썸네일. **#48** 동해비경 3(호해정·할미바위·초록봉) + QA 용추·반석 오버레이가 Tour `125673` firstimage를 덮지 않게 함·망상 `125713`·어달 `125708`. **#49** 영광9경 3 + QA 불갑산도립공원 `126248`은 firstimage 공란·사진은 detailImage. **#50** 고흥10경 3 + QA 팔영산 `125426`·영남용바위 `2782706`. **#51** 김해9경 3(#265 merge). **#52** 대구12경 3(#267 merge). **#53** 여수10경 3(#268 merge). **#54** 예천8경 3(금당실→용문면 십승지·469호 송림·곤충생태원→효자면 연구소·무당벌레관·석송령→감천면 294호 부자나무) + QA 검색「예천」신라식물원 `1910438` 빈 썸네일 + QA 용궁시장 회룡포(126734) 항공을 군 공식 시장 사진으로 교체. **#55** 인천9경 3(아라온→계양 장기동 109-1 빛의 거리·씨사이드파크→구읍로 75 레일바이크·강화읍 원도심→용흥궁 도보해설). **#56** 양구9경 3(수목원→동면 숨골로310번길 132 도내 6번째 공립·봉화산→국토정중앙면 죽리 875m 주말 산행·상무룡 출렁다리→간척월명로 1719-21 파로호 335m). **#57** 정읍9경 3(동학→덕천면 동학로 742 황토현 2022 공원·용산호→신정동 132-11 미르샘 642m·월영습지→쌍암동 1029·송산동 산112 2014 습지보호). **#58** 화암8경 3(거북바위→화암리 336-1 약수 진입 절벽 둘레 6m·용마소→화암리 1306-1 그림바위 앞 반석 용사소·화표주→화암리 329-4 화표동 삼거리 돌기둥). **#59** 태백8경 3(화석산지→장성동 산42-2 천연기념물 416호 직운산층·용연굴→태백로 283-29 해발 920m 건식 석회동굴·절골→오투로 116 황지동 캠핑장·본적사지). **#60** 의정부8경 3(도정봉→장암동 526m 만가대·동막골·기차바위·철모바위·경전철→2012 발곡~탑석·시장→시민로121번길 43-2 1978 가나다라동). **#61** 통영팔경 3(남망산공원→동호동 남망공원길 29 1997 조각공원·제승당→한산일주로 70 사적 113호 운주당 터·운하→당동~미수동 1932 3중 교통) + QA 1경 연화도 용머리(`127103` U투어 사진 idx=16550·홈 idx=1660, pstatic 403·badaland 인증서 오류)·이순신공원(`584970` 공사 동상, 팔경 아님). 삼덕항 `2782775`는 공식 사진 없어 건너뜀. 순수 사진/개요 누락 **46**/876. 사람 Preview는 같은 턴 병행. **#62** 광주8경 시 공식 8명 재정비 + QA 관광공사 검색 0건 수정(`경기 광주`→Tour addr `경기도 광주`, type12 40건). 화담숲·곤지암도자공원은 GATEO 선정만. 송정사 제외. 명승 0은 사실(남한산성은 사적). 순수 사진/개요 누락 **44**/876. **#63** 목포9경 2(목포진→만호동 목포진길 11번길 1-5 수군진 역사공원·세종 21년·2014 객사 복원·문화재자료 137호 · 다도해 전경→유달산에서 고하도·외달도 조망). 순수 사진/개요 누락 **42**/876. **#64** 무안9경 2(식영정→몽탄면 호반로 562-15 息營亭·1630 한호 임연·문화재자료 237호 · 느러지→영산강 8경 2경 몽탄노적 · 톱머리·홀통→망운 톱머리길 66·현경 홀통길 198-1) + QA 검색 승달산 `126614` first_image 공란·초의선사탄생지 `127177` DB 미동기화 → 군 공식 사진. **#65** 보성9경 2(일림산 용추계곡→웅치면 용반리 664m 보성강 시원·용추폭포 · 주암호 서재필기념관→문덕면 용암길 8 개화문·생가 가내길 18-35). 순수 사진/개요 누락 **38**/876. **#66** QA 홍천9경 3경 미약골(`2613261`)·5경 가령폭포(`125658`) Tour firstimage 공란 → 홍천군 문화관광 9경 공식 사진. 순수 누락 건수는 contentId가 있어 **38** 유지. **#67** 산청9경 2(황매산 철쭉→차황면 법평리 1,113.1m 5월 철쭉 평전·관광공사 황매산(산청) 사진 · 남명조식유적지→시천면 사리 384 사적·1561 산천재·1576 덕천서원·국가유산청 1628317). 순수 사진/개요 누락 **34**/876(정적 합성 재집계. contentId·선정 사진 행 제외). **#68** 서천9경 2(장항송림산림욕장과 장항스카이워크→장항읍 장항산단로34번길 122-16 1954년 곰솔 방풍림·스카이워크 15m·236m · 유부도와 서천갯벌→유부도길6번길 3 68.09㎢·2021 유네스코·2009 람사르). 순수 사진/개요 누락 **32**/876. **#69** 안산9경 2(시화호조력발전소→단원구 대부황금로 1927 2011년 준공·연 약 5억 5천만 kWh·달전망대 · 다문화거리→다문화길 16 일대 2009년 다문화마을특구). 순수 사진/개요 누락 **30**/876. QA 5경 풍도(`126720`) Tour firstimage 공란 → 안산시 문화관광 12경 공식 사진. contentId가 있어 순수 누락 **30** 유지. **#70** 화성8경 2(용주사 범종→용주로 136 국보 동종·높이 145㎝·지름 87㎝·1964 국보 제120호·2021 재지정 · 입파홍암→우정읍 입파길 24-15 북쪽 붉은 기암·궁평항 뱃길 약 50분·0.44㎢). 순수 사진/개요 누락 **28**/876. **#71** 용인8경 2(조비산→백암면 용천리 해발 294.5m 조망·역적산 · 어비낙조→이동읍 어비리 357 송전저수지·이동저수지·경기도에서 가장 큰 저수지). 순수 사진/개요 누락 **26**/876. **#72** 울산12경 2(가지산 사계→울주군 상북면 해발 1,241m·1979 경남 도립공원·천연기념물 462호 철쭉·824년 석남사 · 반구대암각화→언양읍 대곡리 991-3 국보 285호·2025-07-12 반구천의 암각화). 순수 사진/개요 누락 **24**/876. **#73** 영천9경 2(영천댐 벚꽃 백리길→임고면 신방로 19 일원·영천호 일주 40km·1980 준공 높이 42m·9,640만 톤 · 별별미술마을→화산면 가상리 649·2011 마을미술·작품 62점). 순수 사진/개요 누락 **22**/876. **#74** 청도 관광 9경 2(새마을운동발상지기념공원→청도읍 새마을1길 34·2009 기념관·2011 발상지 공원·신거역 · 섶마리한옥마을→금천면 신지리·운강고택 선암로 474·1856 만화정). **#75** 의령9경 2(백산안희제선생 생가→부림면 입산로2길 37·1993 문화유산자료·1915 중수 · 호암이병철선생 생가→정곡면 호암길 22-4·1851 한옥·월요휴관). **#76** 장흥9경 2(선학동마을→회진면 가학회진로 1212·산저·천년학 주막·23㏊ · 하늘빛수목정원→용산면 장흥대로 2746·2019-01-01 전남 제8호 민간정원). **#77** 경주8怪 1(나원백탑→현곡면 라원리 676·1962-12-20 국보·1995-11~1996-07 해체수리·무구정광대다라니경). **#78** 고성8경 1(마산봉설경→간성읍 흘리·진부령 인근 백두대간·남한 제2봉·군내 대간 23.4km·흘리 숲길 6.1km·산림과 033-680-3382). **#79** 공주10경 1(창벽→반포면 마암리 산4-4·창벽산 277m·폭 100m·높이 25m·산행 4.3km·041-840-2836). QA 마곡사·무령왕릉은 contentId 유지·Tour firstimage 공란 → 공주시 10경 공식 사진. QA 팔경 밖 공주 검색·대표 명소 빈 썸네일 4(청벽산 2755172·금강신관공원 2756156·명탄서원 1956330·중악단 127239) → 공식 사진. contentId·팔경 명단 유지. 순수 사진/개요 누락 **12**/876. **#80** 대전8경 1(장태산→서구 장안로 461·메타세콰이아·숲나들e 공식 사진). **#81** 태안8경 1(안흥성→근흥면 정죽리 1155-1 안흥진성·1583·1655·약 1,798m·2020 국가사적·군 문화관광 제2경 공식 사진). **#82** 변산8경 1(서해낙조→월명암 옆 낙조대·고군산군도·위도·군 문화관광 제5경 공식 사진). **#83** 부여10경 1(천정대 백제보→호암리 산5·기념물 제49호·북포로 451 백제보·311m·041-830-2641). **#84** 성주10경 1(성주참외하우스 들녘→성주읍 성주로 3200·비닐하우스 들녘·군 문화관광 공식 사진 3장). **#85** 양양10경 1(죽도정·양양관광 3장). **#86** 여주8경 1(팔수장림·여강길 3장). 순수 사진/개요 누락 **6**/876. **#88** 경남 양산12경(`yangsan-other`) 전수 오버레이 대기 · 백로그 **영월10경 1**(김삿갓유적지) |

**다음 제시어 없음** (순수 사진·개요 누락 **0**/876). contentId 기입은 종료된 팔경 contentId 트랙. 확인은 `www.gateo.kr/qa/palgyeong-use` → `/korea/theme/scenic?hub=wando`.

---

### 팔경 contentId — main 병합 완료 ✅

| | |
|--|--|
| **상태** | **main 병합 완료 ✅** · squash merge `53b21b00` · PR [#185](https://github.com/catgeot/Days/pull/185) |
| **브랜치** | `cursor/palgyeong-cid` · merge commit `53b21b00` |
| **PR** | [#185](https://github.com/catgeot/Days/pull/185) (MERGED) |
| **플랜** | [`korea-local-scenic-use-plan.md`](./korea-local-scenic-use-plan.md) · method **§5.7** |
| **큐** | [`korea-local-scenic-contentid-queue.md`](./korea-local-scenic-contentid-queue.md) — P0·P1·P2 전 라운드 종결 · 잔여 51건 terminal |
| **일지** | [`2026-09-04-project-log.md`](./2026-09-04-project-log.md) |
| **종결 성과** | P0 멤버 579/876 HIT, P1 허브 68 HIT, P2 820/871(94.1%) 충족 · 양구 수목원 자체 큐레이션 반영 완료 |

**다음 제시어 없음** (주제 종료). 후속 자체 큐레이션 작업은 아래 '명소 자체 큐레이션' 트랙에서 이어감.

---

### 명소 자체 큐레이션 — TourAPI 미등재 명소 보강

| | |
|--|--|
| **상태** | **#3 완료 (PR [#207](https://github.com/catgeot/Days/pull/207) open)** · tip `a62f7123` · **51건 전수 자체 큐레이션 100% 종결** (R00 1건, R01 14건, R02 16건, R03 20건) · 사람 PR 검토 및 병합 대기 |
| **브랜치** | `cursor/curated-scenic` |
| **tip** | `a62f7123` |
| **PR** | [#207](https://github.com/catgeot/Days/pull/207) |
| **가이드** | [`korea-curated-spots-guide.md`](./korea-curated-spots-guide.md) |
| **큐** | [`curated-scenic-spots-queue.md`](./curated-scenic-spots-queue.md) (전체 51건 중 51건 100% 완료, 잔여 0건) |
| **도구** | `scripts/report-curated-scenic-candidates.mjs` · `scripts/search-tourapi-photos.mjs` |
| **소유** | `korea-scenic-spots-overrides.mjs` · `korea-scenic-spot-images.json` · `koreaScenicSpots.json` |
| **금지** | AI 허구 본문 창작 금지(공식 팩트 기반 요약) · 저작권 미확인 블로그 사진 금지 · JSON 직접 편집 금지 |
| **VERIFY** | `npm run audit:korea-scenic-spots` · `npm run smoke:korea-scenic-spots` · `npm run build` |

**다음 제시어 없음** (51건 전수 자체 큐레이션 완료 종결, PR #207 검토 및 병합 대기).

---

### 지구본 홈 헤더 (Chrome 주소창 가림) — 종료 · 병합 안 함

| | |
|--|--|
| **상태** | **#12 종료** · 헤더 여백 유지 · PR [#181](https://github.com/catgeot/Days/pull/181) **닫음(미병합)** |
| **배포** | `https://www.gateo.kr/` — PR #175 모바일 `[로고+EN \| 검색]` · `p-4`(16px) **그대로** |
| **한계** | iOS Chrome 완전 종료 후 재실행 때 헤더가 주소창에 가릴 수 있음. 56px overlay 재시도 금지 |
| **일지** | [`2026-09-03-project-log.md`](./2026-09-03-project-log.md) |

**다음 제시어 없음** (주제 종료). 새 채팅에서 이 헤더 overlay를 다시 열지 않음.

---

### 홈 지구본 지명 (첫 로딩)

| | |
|--|--|
| **상태** | **#4 사람 PROD QA** · main `cf63192c` · PR [#182](https://github.com/catgeot/Days/pull/182) merge ✅ |
| **브랜치** | `cursor/globe-labels-ddce` · merge `cf63192c` |
| **일지** | [`2026-09-03-project-log.md`](./2026-09-03-project-log.md) |
| **PROD** | `https://www.gateo.kr/` |
| **VERIFY** | `smoke:globe-label-first-reveal` · `smoke:place-label-slug` · `vite build` |

**게이트**: 사파리 `www.gateo.kr` 첫 진입 — EN 없이 대륙·대양 지명 · 자전 · EN↔KO

**다음 제시어** (#4 사람 PROD QA):

```
홈 지구본 지명 #4, 사파리 PROD QA
@plans/feature-handoff-index.md
@plans/2026-09-03-project-log.md
PROD https://www.gateo.kr/
금지: UI 리디자인 · HomeGlobeMapbox 광역 리팩터 · 코드를 origin/main에 임의 push
작업: 사파리에서 www.gateo.kr 첫 진입(EN 없이) 지명 · 완전 종료 후 재실행 2~3회 · 자전 · EN↔KO
```

---

### 홈 축제칩 (써머리 펼침) — main 병합 ✅

| | |
|--|--|
| **상태** | **#4 merge ✅** · main `7f0f46ca` · PR [#177](https://github.com/catgeot/Days/pull/177) |
| **일지** | [`2026-09-02-project-log.md`](./2026-09-02-project-log.md) |
| **PROD** | `https://www.gateo.kr/` — 모바일 지명 탭 후 접힘 · PC 접힌 칩 라벨 전부 |

**게이트**: 사람 Preview QA PASS · `/qa/home-chip` 종료(PROD `/`) · 작업 로그 `active: false`

---

### 홈 검색바 히트 (EN 토글·검색 겹침) — main 병합 ✅

| | |
|--|--|
| **상태** | **#3 merge ✅** · main `9824bfb8` · PR [#175](https://github.com/catgeot/Days/pull/175) |
| **일지** | [`2026-09-02-project-log.md`](./2026-09-02-project-log.md) |
| **PROD** | `https://www.gateo.kr/` — 모바일 검색·EN 토글 각각 클릭 |

**게이트**: 사람 Preview QA PASS · `/qa/search-hit` 종료(PROD `/`) · 작업 로그 `active: false`

---

### 홈 locale 토글 (EN/KO) — main 병합 ✅

| | |
|--|--|
| **상태** | **#9 merge ✅** · main `a6a5ede7` · PR [#176](https://github.com/catgeot/Days/pull/176) (#174+#176) |
| **일지** | [`2026-09-01-project-log.md`](./2026-09-01-project-log.md) · [`2026-09-02-project-log.md`](./2026-09-02-project-log.md) |
| **잔여** | 검색바 히트 PR #175 merge `9824bfb8` ✅ |

---

### 세계 행사 스크롤 「위로」 (#59)

| | |
|--|--|
| **상태** | **#60** 본문 QA raw JSON 숨김 · main `82a6efd0` · PR [#764](https://github.com/catgeot/Days/pull/764) MERGED · feature tip `214d80f4` |
| **브랜치** | `cursor/world-events-scroll-up-be96` |
| **PR** | [#764](https://github.com/catgeot/Days/pull/764) |
| **플랜** | [`world-events-detail-ux-plan.md`](./world-events-detail-ux-plan.md) **§9** |
| **일지** | [`2026-11-12-project-log.md`](./2026-11-12-project-log.md) |
| **Preview** | git `https://days-git-cursor-world-events-scroll-up-be96-catgeots-projects.vercel.app/world-events` · 본문 예 `/world-events/edinburgh-fringe-2026` |
| **금지** | `worldEvents.json` 직편집 · UI 리디자인 · 이 버튼을 `/qa/world-events`(wave3)에서 확인 · wave3와 브랜치 합치기 |
| **VERIFY** | 패널 단언 PASS (`import.meta.env.DEV`만 · `isCloudPreviewSurface` 없음) · Preview 본문에 방문 윈도·Cautions 있고 `QA — raw JSON` 없음 · `smoke:world-events-detail` 옥토버페스트 opening 날짜는 오늘 기준 기존 FAIL · `lint-and-build` PASS |

**게이트**: `/qa/world-events`는 wave3. 이 브랜치 `vercel.json`의 `cursor/world-events-scroll-up-be96: true`를 끄지 말 것. QA raw JSON은 로컬 vite dev만.

**다음 제시어** (위로 버튼에 새 피드백이 있을 때만):

```
세계행사 일정 #61, 위로 버튼 피드백
@plans/feature-handoff-index.md
@plans/2026-11-12-project-log.md
@plans/world-events-detail-ux-plan.md
브랜치 cursor/world-events-scroll-up-be96 · main 82a6efd0 · tip 214d80f4
금지: worldEvents.json 직편집 · UI 리디자인 · 새 브랜치 · wave3와 합치기 · vercel.json 배포 예외 제거
작업: 목록·본문 「위로」에 새 피드백이 있을 때만 같은 브랜치. QA raw JSON은 로컬 dev만 유지
Preview: https://days-git-cursor-world-events-scroll-up-be96-catgeots-projects.vercel.app/world-events/edinburgh-fringe-2026
```

---

### 세계 행사·축제 일정 연동 — 리스트 썸네일 컬러 (#57)

| | |
|--|--|
| **상태** | **#57** 리스트 썸네일 컬러 우선 **push** · tip `e824c37d` · PR [#218](https://github.com/catgeot/Days/pull/218) · 사람 Preview QA |
| **브랜치** | `cursor/world-events-wave3` · tip `e824c37d` |
| **PR** | [#218](https://github.com/catgeot/Days/pull/218) (OPEN) · [#206](https://github.com/catgeot/Days/pull/206) merge ✅ · [#205](https://github.com/catgeot/Days/pull/205) merge ✅ |
| **플랜** | [`world-events-detail-ux-plan.md`](./world-events-detail-ux-plan.md) **§9** · [`world-events-management.md`](./world-events-management.md) |
| **일지** | [`2026-09-11-project-log.md`](./2026-09-11-project-log.md) |
| **Preview** | `/qa/world-events` → `/world-events` |
| **소유** | `worldEventListPhoto.js` · `fetchWorldEventListPhotos.js` · `worldEventHeroGalleryMerge.js` · `fetch-event-hero-gallery` |
| **금지** | worldEvents.json 직편집 · UI 리디자인 · 위키 시드를 리스트 사진으로 복구 · 허브에 플래너·숙소 칩 복구 |
| **VERIFY** | `smoke:world-events-hub` · `smoke:world-events-detail` · `audit:world-events` · `build` PASS |

**게이트**: #57 사람 Preview QA — `/world-events` 이스탄불 마라톤·추수감사절 카드가 **컬러**인지 (구 세션 캐시면 하드 리프레시). #56 갤러리 분위기도 같이 보면 됨. **사람 Preview** 전 merge 금지.

**다음 제시어** (#58 Preview QA):

```
세계행사 일정 #58, 리스트 컬러 썸네일 Preview QA
@plans/feature-handoff-index.md
@plans/2026-09-11-project-log.md
@plans/world-events-management.md
브랜치 cursor/world-events-wave3 · PR #218 · https://www.gateo.kr/qa/world-events
금지: worldEvents.json 직편집 · UI 리디자인 · 위키 시드를 리스트 사진으로 복구 · 허브에 플래너·숙소 칩 복구
작업: /world-events 이스탄불 마라톤·추수감사절 카드가 컬러인지 (필요하면 하드 리프레시)
```

---

### 축제 로드 — `/korea` 킬러 맵

| | |
|--|--|
| **상태** | **#536 승인본 고정** · QA 수정은 draft [#538](https://github.com/catgeot/Days/pull/538) · 플래그 기본 OFF · **#536 병합 후 #538 rebase** · 그 전 병합 금지 |
| **브랜치** | QA `cursor/festival-road-qa-9d86` · #536 `cursor/festival-road-pr-a-545a` @ `abd4db43` (**push 금지**) |
| **PR** | QA [#538](https://github.com/catgeot/Days/pull/538) · 의존 [#536](https://github.com/catgeot/Days/pull/536) |
| **플래그** | `VITE_GATEO_FESTIVAL_ROAD` 기본 OFF |
| **플랜** | [`korea-festival-road-plan.md`](./korea-festival-road-plan.md) §9 · [`korea-festival-hub-plan.md`](./korea-festival-hub-plan.md) S5 벨트 |
| **일지** | [`2026-10-22-project-log.md`](./2026-10-22-project-log.md) |
| **Preview** | 플래그 ON `/qa/festival-road` · 실사용은 `/korea` 상세 |
| **순번** | 로드 트랙 **#0~** · 이번 **#4 PR-A** · 다음 **#5 지도 선** |
| **VERIFY** | `scripts/health/festival-road.test.mjs` · `npm run lint` |

**게이트**: 플래그 OFF면 상세 무변화 · 로드 JSON은 OFF 번들에 없음. #536 브랜치 push 금지. #170 코드 이관 금지.

**다음 제시어 (#5 지도 선)**:

```
축제 로드 #5, 지도 선
@plans/feature-handoff-index.md
@plans/2026-10-22-project-log.md
@plans/korea-festival-road-plan.md
브랜치 cursor/festival-road-qa-9d86 · draft PR #538 · 의존 #536(abd4db43, push 금지)
금지: #536 브랜치 push · 플래그 기본 ON · #538을 #536 병합 전에 merge · PR #170 코드 이관 · plans/ feature 커밋 · Mapbox를 플래그 OFF 화면에 노출
작업: #536 병합 후 #538 rebase. 플래그 ON일 때만 지도 자리에 동선 선·번호 핀. OFF는 축제 상세 무변화
```

---

### AI 큐레이션 — 지도·무니 핸드오프

| | |
|--|--|
| **상태** | **main 병합** PR #130 (PC 핸드오프) · PROD 배포 후 **모바일 QA** |
| **main** | PR #130 merge 후 SHA 확인 |
| **플랜** | [`blog-ai-curation-page-plan.md`](./blog-ai-curation-page-plan.md) |
| **일지** | [`2026-08-17-project-log.md`](./2026-08-17-project-log.md) |
| **PROD QA** | `https://www.gateo.kr/blog/curation?debug=curation` — 모바일 「전체 지도」·「무니에게 묻기」 |
| **VERIFY** | `smoke-curation-place-bridge` · `npm run build` |

**다음 제시어**:

```
AI 큐레이션 #10, 모바일 PROD QA
@plans/feature-handoff-index.md
@plans/2026-08-17-project-log.md
www.gateo.kr/blog/curation?debug=curation · iPhone/Android 전체지도·무니
```

---

### 검색노출 (한·영 SEO)

| | |
|--|--|
| **상태** | **#24 RSS·canonical 재점검 PASS** · 에이전트 세션표 **완료** · 잔여 = 사람 GSC baseline · `/en/` prefix(합의 후) |
| **브랜치** | **`main`** |
| **플랜** | [`en-seo-followup-plan.md`](./en-seo-followup-plan.md) §9 |
| **일지** | [`2026-08-25-project-log.md`](./2026-08-25-project-log.md) |
| **제출 URL** | Sitemap `https://www.gateo.kr/sitemap.xml` (1133 URL) · RSS KO `https://www.gateo.kr/rss.xml` · RSS EN `https://www.gateo.kr/rss-en.xml` · `robots.txt`에 sitemap 선언됨 |
| **에이전트 VERIFY** | `smoke:rss-canonical` · `smoke:gsc-baseline` · `smoke:gsc-baseline-prod` · `audit:place-seo-en` · `build` |
| **사람** | GSC·네이버 서치어드바이저 sitemap/RSS 제출 · GSC 173건 baseline CSV(로컬 only) |

**다음 제시어** (백로그·합의 후):

```
검색노출 #25, /en/ URL prefix (합의 후)
@plans/feature-handoff-index.md
@plans/en-seo-followup-plan.md
/en/ prefix 합의 · i18n-en-plan 2차 URL과 동기
```

---

### 해안·해양 탐색
| **상태** | **main 병합 완료** (2026-08-16) · PROD 배포 후 QA |
| **main** | `14cc78ef` — PR #122 병합 + 뷰 폴링 제거 |
| **플랜** | [`coast-sea-explore-plan.md`](./coast-sea-explore-plan.md) §9 |
| **일지** | [`2026-08-16-project-log.md`](./2026-08-16-project-log.md) |
| **PROD QA** | `https://www.gateo.kr/` — 모바일 대양 4 + 해역 리스트 연속 탭 |
| **VERIFY** | `smoke-sea-basin-rail` · `build` |

**다음 제시어**:

```
해안 해양 탐색 #17, PROD QA
@plans/feature-handoff-index.md
@plans/2026-08-16-project-log.md
main · www.gateo.kr 모바일 대양·해역 연속 탭
```

---

### 영문화 (English UI) — 2차 확장

| | |
|--|--|
| **상태** | **main 병합** PR #149 · PROD 배포 후 QA |
| **main** | `452c4c25` |
| **플랜** | [`i18n-en-plan.md`](./i18n-en-plan.md) §9 |
| **일지** | [`2026-08-24-project-log.md`](./2026-08-24-project-log.md) |
| **PROD QA** | `https://www.gateo.kr/place/yap/planner?lang=en` — 배너·MICRONESIA 권역 EN |
| **VERIFY** | `audit:airports` · `audit:i18n` · `build` |

**#45 완료**: 플래너 bannerNote·bookingNote·권역 notesEn — PR #149 merge

**다음 제시어 (#46)**:

```
영문화 #46, PROD QA — 플래너 banner EN
@plans/feature-handoff-index.md
@plans/2026-08-24-project-log.md
@plans/i18n-en-plan.md
main · www.gateo.kr/place/yap/planner?lang=en
금지: GT 일괄 백필
```

---

### 지자체 팔경·구경 → 도시 명소 — 1차 종료 · main 병합 ✅

| | |
|--|--|
| **상태** | **#N merge ✅ · 주제 종료** · main `55194e80` · PR [#184](https://github.com/catgeot/Days/pull/184) |
| **브랜치** | `cursor/palgyeong` · merge `55194e80` |
| **PR** | [#172](https://github.com/catgeot/Days/pull/172) · [#183](https://github.com/catgeot/Days/pull/183) · [#184](https://github.com/catgeot/Days/pull/184) merged |
| **플랜** | [`korea-local-scenic-lists-plan.md`](./korea-local-scenic-lists-plan.md) **§9** |
| **큐** | [`korea-local-scenic-lists-queue.md`](./korea-local-scenic-lists-queue.md) — **1차 소진** |
| **일지** | [`2026-09-04-project-log.md`](./2026-09-04-project-log.md) |
| **PROD** | lists **94** · members **876** · I#12 ✅ |
| **잔여(선택)** | `pending_coord` **424**/876 — 좌표 보강은 **새 합의** 전 착수 금지 |
| **VERIFY** | `audit:korea-local-scenic-lists` · `audit:city-attraction-hubs` · `smoke:korea-local-scenic-lists` · `build` PASS |

**다음 제시어 없음** (수집 종료). `오케스트레이터 지자체팔경`을 다시 열지 않음. 검색·contentId는 **팔경 활용**·**팔경 contentId** 행.


## 행 추가 템플릿 (새 Cloud feature)

```markdown
### {주제}

| | |
|--|--|
| **상태** | … |
| **브랜치** | `cursor/…` |
| **tip** | `{sha}` |
| **플랜** | [`…-plan.md`](./…-plan.md) §9 |
| **일지** | [`YYYY-MM-DD-project-log.md`](./…) |
| **Preview** | `https://…-git-…vercel.app/…` |
| **VERIFY** | `npm run …` |

**다음 제시어** (7행 · `작업:` 포함 · [`cloud-preview-continuity.md`](./cloud-preview-continuity.md) §1.2·§1.3):

\`\`\`
{주제} #{N}, {단계}
@plans/feature-handoff-index.md
@plans/YYYY-MM-DD-project-log.md
@plans/{주제}-plan.md
브랜치 cursor/… · PR #… · Preview/QA
금지: … · feature에 plans 커밋
작업: …
\`\`\`

**docs-on-main**: 핸드오프 3종은 **`main` push 필수** — feature에 `plans/**` 커밋 금지.
```
