import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('logbook calendar button and card render only on my records', () => {
  const dashboard = readFileSync(join(root, 'src/pages/DailyReport/Dashboard.jsx'), 'utf8');

  assert.match(dashboard, /const showMineCalendar = !isPublicMode/);
  assert.match(dashboard, /if \(isPublicMode && showCalendar\) setShowCalendar\(false\)/);
  assert.match(dashboard, /\{showMineCalendar \? \(/);
  assert.match(dashboard, /data-testid="logbook-calendar-toggle"/);
  assert.match(dashboard, /data-testid="logbook-calendar-card"/);
  assert.match(dashboard, /showCalendar && showMineCalendar/);
  assert.doesNotMatch(
    dashboard,
    /<button\s+onClick=\{handleCalendarToggle\}/,
  );
});
