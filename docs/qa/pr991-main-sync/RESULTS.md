# PR #991 — `origin/main` sync QA results

## SHAs

| | SHA |
|--|--|
| **Base (`origin/main` at merge)** | `75aa4b2b3` |
| **Branch head** | _(set at push — see PR body)_ |
| **Pre-sync PR tip** | `d18e02aaa` |

## Merge

- **Strategy:** normal merge commit (`git merge origin/main`), no rebase, no force-push.
- **Re-merge (2026-12-11, ended section heading):** `git fetch origin main` → already up to date at `75aa4b2b3`.

### Conflicts resolved (2026-12-10 sync)

| File | Resolution |
|------|------------|
| `src/utils/worldEvents.js` | Kept **#991** behavior (hub lists **all** events, including ended). Took **main** `todayYmd` argument and pass-through to `compareWorldEventsForHubList`. Did **not** re-apply `filterWorldEventsForHub` on the hub list. |
| `scripts/health/world-event-hub-list-timeline.test.mjs` | Kept **#991** test “ended rows after active tiers”. Uses `getWorldEventsForHubRegion('all', KST_TODAY)` from main. |

### Hub ended section heading (2026-12-11 QA fix)

- **`worldEventsHub.sectionEnded`**: KO `종료된 행사` · EN `Ended events`
- **`/world-events` hub**: single `h2` + top border (`data-world-events-ended-section`) immediately before the first ended card; ordering/filtering unchanged
- **Tests:** `scripts/health/world-event-hub-ended-section.test.mjs`, smoke hub assertions, `e2e/world-events-hub-ended-section.spec.js`

## Tests (latest agent run)

| Command | Result |
|---------|--------|
| `npm run lint` | **PASS** (0 errors) |
| `npm run build` | **PASS** |
| `npm run test:health` | **PASS** — **2232** tests, **0** fail |
| `npm run smoke:world-events-hub` | **PASS** |
| `npm run smoke:world-events-detail` | **PASS** |
| `npm run smoke:world-events` | **PASS** |
| `e2e/world-events-hub-ended-section.spec.js` | **PASS** (local preview `https://127.0.0.1:4174`, `ignoreHTTPSErrors`) |

World-events health subset includes `world-event-hub-ended-section` (+4 tests vs prior 2228).

## Screenshots (local `dist` + `vite preview`)

| Path | Viewport | Notes |
|------|----------|--------|
| `docs/qa/pr991-main-sync/screenshots/hub-ended-heading-boundary-390x844.png` | 390×844 | Last active card above **종료된 행사** heading; Edinburgh Fringe below |
| `docs/qa/pr991-main-sync/screenshots/hub-ended-heading-boundary-1280x800.png` | 1280×800 | Same boundary, desktop |
| `docs/qa/pr991-main-sync/screenshots/hub-390x844.png` | 390×844 | Hub top (prior capture) |
| `docs/qa/pr991-main-sync/screenshots/ended-munich-oktoberfest-2026-390x844.png` | 390×844 | Ended detail |

Regenerate boundary shots: `npm run build && npm run preview -- --host 127.0.0.1 --port 4174` then `PREVIEW_PORT=4174 node scripts/qa/pr991-hub-ended-heading-screenshots.mjs`.

## Manual QA checklist

1. `/world-events` — **one** section title **종료된 행사** above the first ended card; cards below are ended only.
2. Ended hub cards show past date range + **다음 시즌 미정** for annual ended rows.
3. `/world-events/munich-oktoberfest-2026` — ended badge + TBD on detail.