# GAT-39 사이트맵 메뉴 QA

## 플래그

- ON: `VITE_GATEO_SITEMAP_MENU=1` (Vercel Preview 기본 ON)
- OFF: 프로덕션 빌드 (다섯 줄 레거시, 묶음 제목 없음)

## 캡처 (로컬 dev, 2025-12-28)

- `home-quicklinks-*-flag-on.png` / `*-flag-off.png` — `qa/sitemap-menu-2026-12-16/`
- 아티팩트 복사: `/opt/cursor/artifacts/home-quicklinks-*.png`

## 자동 검증

- `npm run lint` PASS
- `npm run test:health` (home-sitemap-menu.test.mjs 포함)
- `scripts/capture-home-sitemap-menu.mjs` 수동 캡처 PASS (390·1280, ON/OFF)