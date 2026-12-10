# Nightly 48494550051 — place-floating-toolbar QA

## Head SHA

`23cbc562aef6e58c8f6f14e9d5d8e5308c8609a6` (branch `cursor/fix-floating-toolbar-e2e-dde0`)

## Verdict (CI 기준 before)

| 항목 | Nightly main `4e8e5e08` | 이 브랜치 (after) |
|------|-------------------------|-------------------|
| 1280 툴바 `boundingBox().y` | **64** (기대 ≤48) | **32** |
| 390 플래너 스크롤 후 공유 버튼 | visible (접힘 실패) | hidden (접힘 OK) |

스크린샷: `toolbar-1280-after.png`, `toolbar-390-planner-collapsed-after.png`

## Commands

```bash
export VITE_SUPABASE_URL=https://example.supabase.co
export VITE_SUPABASE_ANON_KEY=e2e-anon-placeholder

# place-floating-toolbar ×3 (chromium-place-header-on)
npx playwright test -c playwright.config.place-header-locale.js \
  --project=chromium-place-header-on e2e/place-floating-toolbar.spec.js

# 관련 place-header 스펙 전체 (off+on, 40 tests)
npx playwright test -c playwright.config.place-header-locale.js

# 측정·스크린샷 (Vite 4183, VITE_GATEO_FLOATING_TOOLBAR=1 서버 필요)
node scripts/qa-capture-floating-toolbar.mjs
```

## Pass counts

| Suite | Runs | Passed / Total |
|-------|------|----------------|
| `place-floating-toolbar.spec.js` · `chromium-place-header-on` | 3 consecutive | **39 / 39** (13 per run) |
| `playwright.config.place-header-locale.js` (all projects) | 1 | **40 / 40** |

## Visible targets (verified)

- **1280**: 장소 페이지에서 `place-floating-toolbar` 상단 `y` = **32** (뷰포트 상단에서 48px 이내). `metrics.json` · `toolbar-1280-after.png`
- **390 플래너 스크롤**: 스크롤 다운 후 `place-floating-share` **hidden** · `toolbar-390-planner-collapsed-after.png`