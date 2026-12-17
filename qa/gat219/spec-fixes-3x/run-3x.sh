#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
OUT="$ROOT/qa/gat219/spec-fixes-3x"
cd "$ROOT"
export DEV_SSL=0
export BROWSER=none
export VITE_SUPABASE_URL="${VITE_SUPABASE_URL:-https://example.supabase.co}"
export VITE_SUPABASE_ANON_KEY="${VITE_SUPABASE_ANON_KEY:-e2e-anon-placeholder}"
mkdir -p "$OUT"

run_3x() {
  local slug="$1"
  shift
  local i
  for i in 1 2 3; do
    local log="$OUT/${slug}-run${i}.log"
    echo "=== ${slug} run ${i} ===" | tee "$log"
    set +e
    "$@" --reporter=line 2>&1 | tee -a "$log"
    echo "PLAYWRIGHT_EXIT:${PIPESTATUS[0]}" | tee -a "$log"
    set -e
  done
}

run_3x airport-pickup-webkit-390 \
  npx playwright test -c playwright.config.airport-pickup.js --project=webkit-390 e2e/airport-pickup-links.spec.js

run_3x place-floating-toolbar-chromium-on \
  npx playwright test -c playwright.config.place-header-locale.js --project=chromium-place-header-on e2e/place-floating-toolbar.spec.js

run_3x home-monthly-webkit-390 \
  npx playwright test -c playwright.config.home-monthly.js --project=webkit-home-monthly-390 \
  e2e/home-monthly-destinations.spec.js e2e/home-summary-events-row.spec.js

run_3x place-course-modal-webkit-390 \
  npx playwright test -c playwright.config.place-course-modal.js --project=webkit

run_3x explore-outside-webkit-390 \
  npx playwright test -c playwright.config.explore-outside-tap-card.js --project=webkit-explore-outside-tap-390

run_3x explore-outside-chromium-390 \
  npx playwright test -c playwright.config.explore-outside-tap-card.js --project=chromium-explore-outside-tap-390

BLOCKED_SUM="$OUT/blocked-post-summary.json"
if command -v node >/dev/null 2>&1; then
  node <<'NODE' >"$BLOCKED_SUM"
const fs = require('fs');
const path = require('path');
const root = path.join(process.cwd(), 'test-results');
const counts = new Map();
let files = 0;
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name === 'blocked-prod-writes.json') {
      files += 1;
      const rows = JSON.parse(fs.readFileSync(p, 'utf8'));
      for (const row of rows) counts.set(row, (counts.get(row) || 0) + 1);
    }
  }
}
walk(root);
const byPath = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
console.log(JSON.stringify({ attachmentFiles: files, totalBlockedLines: byPath.reduce((s, [, c]) => s + c, 0), byPath: Object.fromEntries(byPath) }, null, 2));
NODE
fi

echo "DONE — logs in $OUT"