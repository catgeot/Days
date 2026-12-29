# GAT-39 사이트맵 메뉴 — 사전 확인 (4절)

| # | 항목 | 결과 |
|---|------|------|
| 1 | 홈 외 페이지 버튼 노출 | `HomeUI.jsx`는 `Home/index.jsx`에서만 마운트됩니다. `/korea`·`/blog` 등 별도 라우트에는 버튼이 없으며, 이번 작업에서 추가하지 않았습니다. |
| 2 | 로고 패널 직접 열기 | 가능 — `Home/index.jsx` `openLogoPanelWithFocus` → `LogoPanel` `openFocus` (`bucketList` \| `connectedAgencies` \| `profile`). `TravelAgencyDirectory` `defaultBesideOpen` / `defaultDetailsOpen`. |
| 3 | MOONi 직접 열기 | 가능 — `openMooniFromSitemapMenu` → `isChatOpen` + `handleStartChat('MOONi', …)`. |
| 4 | `/blog?type=review`·`travelogue` | `logbookFeedBranch.js` SSOT — 헬스 `logbook-feed-branch.test.mjs` 및 프리뷰 캡처로 확인. |
| 5 | «테마 · 대륙» 제거 PR | 열린 PR 검색 시 해당 전용 PR 번호 미확인. `SearchDiscoveryModal.jsx` 미수정. |
| 6 | 홈 파일 겹침 | `origin/main` 기준 브랜치 `cursor/gat39-sitemap-menu-2c37`에서 작업. |