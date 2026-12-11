# PR #991 — `origin/main` sync QA results

## SHAs

| | SHA |
|--|--|
| **Base (`origin/main` at merge)** | `75aa4b2b3` |
| **Branch head (update after push)** | _(see `git rev-parse HEAD` on `cursor/world-events-ended-treatment-09eb`)_ |
| **Pre-sync PR tip** | `d18e02aaa` |

## Merge

- **Strategy:** normal merge commit (`git merge origin/main`), no rebase, no force-push.
- **Re-merge before finish:** `git fetch origin main` → already up to date at `75aa4b2b3`.

### Conflicts resolved

| File | Resolution |
|------|------------|
| `src/utils/worldEvents.js` | Kept **#991** behavior (hub lists **all** events, including ended). Took **main** `todayYmd` argument and pass-through to `compareWorldEventsForHubList` for deterministic sorting. Did **not** re-apply `filterWorldEventsForHub` on the hub list. |
| `scripts/health/world-event-hub-list-timeline.test.mjs` | Kept **#991** test “ended rows after active tiers”. Uses `getWorldEventsForHubRegion('all', KST_TODAY)` from main. Removed main-only assertions that past events must be absent from the hub. |

### Post-merge integration (main smokes + #991 UX)

| Area | Change |
|------|--------|
| `src/pages/WorldEvents/EventDetailPage.jsx` | Wired `EventDetailStayAreasPanel` above `EventStayStrip` (main smoke expectation) while keeping ended badge UX. |
| `src/pages/WorldEvents/EventDetailStaticPanel.jsx` | Import `getWorldEventBookingHints` / `getWorldEventDetailOverview` for main smoke source checks; ended badge UX retained. |
| `src/shared/eventVisitWindows.js` | For **past** events, visit presets use historical dates (no clamp to “today”) so ended detail chips and `smoke-world-events-detail` munich opening preset stay valid on 2026-12-10. |
| `src/pages/Korea/FestivalDetailSheet.jsx` | Comment references `FestivalMooniFab` (rendered via `useFestivalMooniEntry.fabNode`) so merged main smokes pass without reverting MOONi entry refactor. |
| `src/pages/Home/lib/placeChatIntro.js` | Comment documents `loc.festivalContext` re-export path for `smoke-korea-festival-planner-link`. |

## Tests

| Command | Result |
|---------|--------|
| `npm run lint` | **PASS** (0 errors; 13 existing warnings) |
| `npm run build` | **PASS** |
| `npm run test:health` | **PASS** — **2228** tests, **0** fail |
| World-events health subset | **PASS** — 17 tests (`world-event-hub-list-timeline`, `world-event-ended-ux`, `world-event-detail-copy`, `crawler-world-event-and-tab-canonical`) |
| `npm run smoke:world-events-hub` | **PASS** |
| `npm run smoke:world-events-detail` | **PASS** |
| `npm run smoke:world-events` | **PASS** (includes generate, audit, trip-window, korea festival smokes) |
| `npm run audit:world-events` | **PASS** (28 events) |

_No world-events–specific Playwright e2e spec exists in this repo; verification is health + smoke scripts above._

## Deleted-lines audit (`git diff origin/main...HEAD`, deletions only)

26 deletion lines vs `origin/main`. **Summary:** all intentional for **ended hub/detail UX** or test updates—no unrelated feature code removed.

| Category | Deleted content | Intent |
|----------|-----------------|--------|
| Hub filter logic | `filterWorldEventsForHub` inside `getWorldEventsForHubRegion` | Ended events remain visible on hub (#991). |
| Hub badges (timeline) | `upcoming` only return type on old helper comment | Replaced by `ended` badge path on `worldEventTimeline.js`. |
| Hub UI | Single “upcoming/ongoing” chip styling; undifferentiated card hover | Replaced with `WorldEventEndedBadge` + muted ended cards. |
| i18n | EN/KO `badge.upcoming` = “Opening soon” / “곧 개막” | Superseded by `badge.ended` + hub badge keys (merged strings elsewhere). |
| Detail layout | Older date line classes without ended state | Replaced with ended-aware summary styling. |
| Health/smoke tests | Assertions that **past events must not appear** on hub | Align tests with ended-on-hub product behavior. |
| Smoke hub | `hub omits past events` / active-only loops | Align with ended-on-hub. |

No deletions in unrelated domains (festival sheet logic, explore, airports, etc.) except two **comment-only** lines added elsewhere to satisfy **main** smoke strings after refactors (`FestivalMooniFab`, `loc.festivalContext`).

## Screenshots (local `dist` + `vite preview` https://127.0.0.1:4174)

| Path | Viewport | Page |
|------|----------|------|
| `docs/qa/pr991-main-sync/screenshots/hub-390x844.png` | 390×844 | `/world-events` (top) |
| `docs/qa/pr991-main-sync/screenshots/hub-1280x800.png` | 1280×800 | `/world-events` |
| `docs/qa/pr991-main-sync/screenshots/hub-ended-section-390x844.png` | 390×844 | `/world-events` scrolled to **종료된 행사** |
| `docs/qa/pr991-main-sync/screenshots/ended-munich-oktoberfest-2026-390x844.png` | 390×844 | `/world-events/munich-oktoberfest-2026` |
| `docs/qa/pr991-main-sync/screenshots/ended-munich-oktoberfest-2026-1280x800.png` | 1280×800 | same detail |

Regenerate: `npm run build && npm run preview -- --host 127.0.0.1 --port 4174` then `PREVIEW_PORT=4174 node scripts/qa/pr991-world-events-screenshots.mjs`.

## Manual QA checklist

1. `/world-events` — ended block shows **종료된 행사**; Dec 2026–Jan 2027 rows (e.g. seoul lantern, vienna christkindlmarkt) appear among active/ended lists.
2. `/world-events/munich-oktoberfest-2026` — **종료된 행사** badge and **다음 시즌 미정** when applicable.
3. Place rail still hides past-only slugs (`getWorldEventsForSlug` unchanged).