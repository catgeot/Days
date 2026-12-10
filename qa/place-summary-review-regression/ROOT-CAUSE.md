# 장소 카드 MOONi 요약 · 인카드 리뷰 회귀 — 루트 원인 조사

**HEAD (조사 시점)**: `origin/main` @ `4e8e5e08b` (2026-12-10, PR #1047 머지 이후)  
**가설**: 오래된 `main`에서 갈라진 에이전트 브랜치가 머지 시 충돌을 자기 쪽으로 풀거나 파일 전체를 덮어써서, 최신 `main` 코드가 조용히 빠졌다.

**조사 결론 (요약)**

| 증상 | «충돌로 코드 삭제» 가설 | 실제로 가장 설명력 있는 원인 |
|------|-------------------------|------------------------------|
| 인카드 리뷰 행이 첫 화면·사진 그리드 위에 안 보임 | 부분적으로 해당 (오래된 브랜치) | **#1042**에서 **의도적으로** `PlaceGalleryFactsAndStories`·`PlaceEditorialTravelogueCard`를 **사진 그리드 아래**로 옮김 (CLS). 충돌 잔재라기보다 머지된 기능 자체. |
| MOONi 요약 대신 SSOT 하드코딩 2줄 | **해당 없음** (최근 10일 머지에서 overview/MOONi 렌더 경로 **삭제 커밋 없음**) | 갤러리 overview는 2026-11-14 (#793) 이후 **SSOT `baseFixed`·`curation`이 있으면 `place_chat_intro` 읽기 전용 hydrate를 스킵**하는 설계. MOONi 채팅은 DB intro를 쓰지만, `/place/marrakech` 등 **도시 SSOT desc가 이미 있으면** 요약 칸은 그 문장을 우선. 세션/`ensurePlaceChatIntro`로 `location.desc`가 바뀐 경우에만 MOONi 문장이 칸에 보임. |

---

## 1) 최근 ~10일 `main` 머지 PR — 브랜치 기준·`main` 대비 뒤처짐

측정 방법 (각 squash 머지 PR):

- **`merge_base`**: PR의 **첫 커밋**과 머지 직전 `main` 부모(`merge_commit^`)의 merge-base.
- **`main_commits_behind_at_merge`**: `merge_base..merge_commit^` 의 커밋 수 (= 브랜치 생성(첫 커밋) 시점 대비 머지 시점에 `main`이 앞선 커밋 수).
- **`branch_commits_ahead_of_base`**: `merge_base..PR 마지막 커밋` 수.

장소 카드·갤러리와 직접 관련된 PR을 굵게 표시.

| PR | 머지일 (UTC) | merge commit | merge-base (vs 첫 커밋) | main 뒤처짐 | 브랜치 ahead | `main` 머지 커밋 on 브랜치 |
|----|--------------|--------------|-------------------------|-------------|--------------|---------------------------|
| #1037–#1041 | 12-04 | (리뷰 카드·다녀온 이야기) | 대부분 0–1 | 0–1 | 소수 | 거의 없음 |
| #1046 | 12-05 | `2c781fa2` | `6bea3e90` | 1 | 3 | 없음 |
| #1044 | 12-05 | `49623154` | `9ab3e208` | **2** | 7 | `merge: origin/main into review-focus-expanded` |
| **#1042** | **12-09** | **`7b9b271a2`** | **`9ab3e208` (#1041)** | **18** | **24** | **`Merge origin/main into cursor/place-gallery-layout-shift-a85d` (`bb32c85a8`)** |
| #1061 | 12-09 | `359d5eef5` | `44982035` | 2 | 2 | 없음 |
| #1064 | 12-09 | `b26af34df` | `359d5eef5` | 0 | 2 | 없음 |
| #1051 | 12-10 | `37618a874` | `060c9d6c5` | **15** | 2 | 없음 |
| #1067 | 12-10 | `089e41770` | `50c33268` | 1 | 5 | `merge main into cursor/place-scroll-top-inset-fdae` |
| **#1047** | **12-10** | **`4e8e5e08b`** | **`49623154` (#1044)** | **19** | **25** | **`merge main into cursor/e2e-nightly-assertion-9ec7`** |

**오래된 브랜치 (main 뒤처짐 ≥10, 12-01 이후 머지)**

- **#1042** — **18커밋** (기준 #1041 `9ab3e208`, 12-04 → 12-09 머지).
- **#1047** — **19커밋** (E2E만, 제품 코드 경로 영향 낮음).
- **#1051** — **15커밋** (safety 데이터만).

**#1042 머지 직전 `main` 부모**: `b26af34df` (#1064).  
`git diff b26af34d..7b9b271a2` 는 **20개 파일만** 변경 — squash가 저장소 전체가 아니라 PR 범위만 덮어씀.  
`PlaceGalleryView.jsx` 에 대해 `bb32c85a8` 머지는 **#1061**의 `ShareToFriendButton`·플로팅 툴바 분기를 **가져옴** (전체 파일 롤백 아님).

---

## 2) «삭제된» 코드 — MOONi 요약 · 인카드 리뷰

### 2a) 인카드 리뷰 행 (사진 그리드 **위**)

**제거된 동작 (머지 후 사용자가 보지 않게 된 배치)** — 파일 `src/components/PlaceCard/views/PlaceGalleryView.jsx`:

| 구간 (머지 직전 `b26af34d` 기준 줄) | 내용 |
|-----------------------------------|------|
| **1595–1598** | `{mountInGallery ? <PlaceGalleryFactsAndStories location={location} /> : null}` |
| **1598** | `<PlaceEditorialTravelogueCard location={location} />` |

**최초 도입 (위치: 개요 카드 아래·`PlaceScenicGateway` 위)**

| 줄 (대략) | 최초 커밋 | PR/맥락 |
|-----------|-----------|---------|
| `PlaceGalleryFactsAndStories` in-gallery | `5a84c3a641` (2026-10-28) | 데스크톱 좌측/갤러리 열 facts·stories |
| `PlaceEditorialTravelogueCard` | `8eaa2dc7cc` (2026-10-19) | 에디토리얼 기행문 카드 |
| 가로 리뷰 카드 (`PLACE_REVIEW_CARDS`) | `037fceed4` / `c83bffe66` (#1037, #1039) | 다녀온 이야기 카드 프로덕션 ON |
| 항상 펼침·6장 상한 | `9ab3e208f` (#1041) | 리뷰 카드 UX |

**삭제(위치 이동) 커밋**: `7b9b271a2` — **#1042** (2026-12-10 06:34 +0700).  
PR 본문 r5: «갤러리 열은 **사진 그리드 위·에디토리얼 아래**로 CLS 완화» → 실제로는 블록을 그리드 **아래**(줄 **1726–1731**)로 옮김.

**복구 시 되돌릴 최소 diff**: #1042가 `b26af34d` 대비 한 `PlaceGalleryView.jsx` 변경과 동일 (블록을 다시 1595 근처로).

**가설 대비**: 오래된 브랜치(#1042)가 맞지만, `git show bb32c85a8` 상 **충돌로 main의 #1061을 지운 흔적은 없음**. 회귀는 **머지된 #1042 의도 변경**에 가깝다.

### 2b) MOONi 장소 요약 (갤러리 첫 화면 overview 본문)

**최근 10일 `main` 머지에서 overview/MOONi 요약 렌더링 로직을 삭제한 커밋: 없음.**

다음 파일은 #1042 머지 전후 **동일** (`git diff b26af34d 7b9b271a2` 빈 결과):

- `src/components/PlaceCard/common/placeOverviewText.js`
- `src/components/PlaceCard/hooks/usePlaceGalleryOverviewHydration.js`
- `src/pages/Home/lib/hydratePlaceGalleryOverview.js`
- `src/pages/Home/lib/placeRouteHydrate.js` (`sourceIntro` / `placeChatIntroApplied` 오버레이)

**요약 칸 데이터 흐름 (현행, 12-10 PROD)**

1. `splitPlaceOverview` + `getPlaceOverviewDescForDisplay` → 해외 `citiesData` 등 **SSOT desc**가 `fixedOverview`로 들어감 (마라케시 2줄).
2. `shouldFetchGalleryOverviewHydration` (#793, 2026-11-14): `baseFixed || curation` 이면 **`place_chat_intro` 읽기 전용 조회 안 함**.
3. MOONi 채팅 패널은 별도 경로로 DB intro 표시 → **코드 삭제 없이** 채팅 vs 요약 칸 불일치 가능.

**#1000** (`76e93b327`, 2026-12-02): 해외 **hub** readonly 개요에 `citiesData` 폴백 **추가** (intro miss 시). 마라케시 slug 직행(`cities`)과는 다른 경로이나, «하드코딩 desc가 overview에 남는» 방향성과 정합.

**«삭제된 줄»로 보기 어려운 이유**: PROD에서 MOONi 문장이 요약 칸에 보이던 경우는 대개 `ensurePlaceChatIntroForLocation`이 `location.desc`를 패치했거나 `overlaySessionCuration`이 캐시 intro를 덮었을 때이며, 그 wiring은 #1042에서 제거되지 않음 (`useHomeHandlers.js` 등).

**마라케시 SSOT·hydrate 스킵 시점 (소유자 «예전엔 됐다» 정합)**  
- **데이터**: 마라케시 2줄 고정 소개문(`천일야화` 문구)은 **`travelSpots.js` SSOT**에 **2026-03-16** 커밋 `c0eed7552` («지구본 분포도 조정,기본여행지 추가」)부터 존재 — **코드 변경이 아니라 데이터 추가**.  
- **코드**: 갤러리에서 SSOT·큐레이션이 있으면 `place_chat_intro` **읽기 조회를 하지 않게 된 것**은 **2026-11-14** #793 (`d286bd585`) — `shouldFetchGalleryOverviewHydration`의 `baseFixed || curation` 스킵과 `hydratePlaceGalleryOverview`의 `!readonly && locale !== 'en'` 조기 return. 큐레이션 박스(「…에서 이 여행지로」)는 별도 필드이며, SSOT 본문이 `fixedOverview`를 채우면 hydrate가 막혀 MOONi DB 문장이 요약 칸에 안 붙는 구조가 **11월부터** 프로덕션에 있었음.

**추가 조사 권장 (코드 복구 PR 범위 밖)**: intro가 DB에 있는데도 overview가 SSOT만 쓰는 경우 — `shouldFetchGalleryOverviewHydration` / `resolveGalleryOverviewFixed`에서 **캐시 intro 우선** 여부 (데이터/API read-only vs 코드).

---

## 3) 같은 PR(#1042)이 함께 바꾼 것 — «조용한 되돌림» 여부

#1042 (`7b9b271a2`)가 `b26af34d` 대비 바꾼 **20개 파일**만 `main`에 반영됨. 그 외 12-04~12-09 사이 18개 `main` 커밋의 **다른 파일**은 이 squash로 **되돌려지지 않음**.

#1042 안에서 사용자 가시적/구조적 변화 (원 PR·원 기능):

| 파일·변경 | 원래 의도 PR/기능 | 사용자가 보는 변화 |
|-----------|-------------------|-------------------|
| `PlaceGalleryView.jsx` — facts/stories·기행문을 **그리드 아래**로 | #1042 CLS | 첫 화면에 리뷰 카드 없음, 스크롤·행사·그리드만 보임 |
| `placeGalleryFactsAndStoriesVisibility.js` 신설 + visibility rewrite | #1042 | 0건 리뷰 compact 스켈레톤·`knowsNoReviewCards` 등 로딩 동작 변경 |
| `VisitStoriesProvider` + count probe/hint cache | #1042 | fetch 1회·스켈레톤 분기 (리뷰 **표시 위치**와 별개) |
| `GalleryInfoOverviewScrollContent.jsx` — `storiesLoadingShellInLeftOverview` prop **제거** | #1042 / 이전 좌측 overview 스켈레톤 | 1280 좌측 패널에서 스토리 로딩 shell 조건 변경 |
| `PlaceVerifiedFacts.jsx` / `PlaceVisitStoryCards.jsx` / `useVisitStories.js` | #1037–#1041 기반 확장 | 카드 스켈레톤·헤더 숨김 규칙 (#1042 r3–r5) |
| `e2e/place-review-cards.spec.js` 대량 추가 | #1042 | CI만 |

**#1042 브랜치 `bb32c85a8` 머지 시 일시적으로 빠졌다가 최종 squash에 다시 포함된 것**

- `VisitStoriesProvider` import (main 쪽 #1061 머지 diff에서 브랜치 쪽 import 제거 흔적) → 최종 `7b9b271a2` 에서 그리드 아래에 **재도입**.
- `data-place-gallery-loading-status` 속성 — 머지 중 제거 흔적 → 최종 커밋에 **유지**.

**#1042와 무관하게 같은 기간 머지됐으나 증상과 무관**: #1061 플로팅 툴바, #1046 공유하기, #1067 맨 위로 FAB inset, Soft 404 (#1054/#1057/#1058) 등.

---

## 4) 가설 최종 판정

1. **오래된 브랜치 + 머지**: **#1042, #1047, #1051** 등에서 확인. #1042는 머지 전 `origin/main`을 한 번 합침 (`bb32c85a8`).
2. **«MOONi 요약 코드·리뷰 행 코드 삭제»**:  
   - **리뷰 행**: «삭제»가 아니라 **#1042에서 DOM 순서를 그리드 아래로 이동** (이전 위치 줄 1595–1598).  
   - **MOONi overview**: **삭제 커밋 없음**; 충돌 되돌림 가설 **기각**. 증상 1은 **기존 SSOT 우선·hydrate 스킵 규칙** + 세션/직접 URL 진입 차이로 설명하는 편이 타당.
3. **복구 PR 범위 (다음 단계)**: 사용자 지시대로 **#1042 이전 배치 복원**(그리드 위 facts/stories)에 한정; MOONi는 별도 설계 확인 후 최소 패치.

---

## 5) 재현·검증에 쓴 명령

```bash
# PR 뒤처짐 스크립트 (gh pr view + git merge-base + rev-list --count)
# PlaceGalleryView: 머지 직전 vs #1042
git diff b26af34d 7b9b271a2 -- src/components/PlaceCard/views/PlaceGalleryView.jsx
git show 7b9b271a2^:src/components/PlaceCard/views/PlaceGalleryView.jsx | sed -n '1590,1610p'
# overview 경로 #1042 미변경
git diff b26af34d 7b9b271a2 -- src/components/PlaceCard/common/placeOverviewText.js
# #1042 브랜치 main 머지
git fetch origin cursor/place-gallery-layout-shift-a85d
git show bb32c85a8 --stat
```

---

*다음 산출물*: `RESULTS.md`·스크린샷·E2E — **루트코ause 확정 후** 복구 PR과 함께.