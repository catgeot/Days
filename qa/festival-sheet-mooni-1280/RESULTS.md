# Festival sheet MOONi — 1280 sheet-end QA

## HEAD

`1d54453b8` (branch `cursor/festival-sheet-mooni-1280-db91`; E2E ran on fix commit `1b9f614c`)

## Commands

Preview (separate terminal):

```bash
npm run build
DEV_SSL=0 npx vite preview --host 127.0.0.1 --port 5194 --strictPort
```

E2E (`festival ask mooni vs close` describe, Chromium):

```bash
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5194 KHAO_LAK_PLACE_QA_E2E=1 \
  npx playwright test e2e/khao-lak-place-qa.spec.js -g "festival ask mooni" \
  --project=chromium-khao-lak-place-qa --reporter=line
```

Runs executed **3× in a row** on this HEAD (3 tests per run → **9/9 passed**).

| Run | Passed |
|-----|--------|
| 1 | 3/3 |
| 2 | 3/3 |
| 3 | 3/3 |

Fixtures: festival `2754421` (same mock row set as `e2e/khao-lak-place-qa.spec.js` / PR #1047).

## Bounding boxes at sheet end (1280×800, English, footer Close)

Captured after `scrollFestivalSheetToEnd` equivalent (`node scripts/capture-festival-sheet-mooni-qa.mjs`):

| Element | x | y | width | height |
|---------|---|---|-------|----------|
| Ask MOONi FAB | 1105.91 | 728.00 | 150.09 | 48.00 |
| Footer Close | 49.00 | 596.91 | 1182.00 | 46.00 |

FAB bottom edge ≈ 776 (within viewport height 800). FAB is in the bottom-right quadrant; boxes do not intersect.

## Screenshots (sheet end)

| Viewport | File |
|----------|------|
| 1280×800 | [sheet-end-1280x800-en.png](./sheet-end-1280x800-en.png) |
| 390×844 | [sheet-end-390x844-en.png](./sheet-end-390x844-en.png) |

Raw JSON: [bboxes.json](./bboxes.json)