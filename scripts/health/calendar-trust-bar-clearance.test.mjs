import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import {
  CALENDAR_TRUST_BAR_CLEARANCE_GAP_PX,
  GATEO_TRUST_LINK_BAR_HEIGHT_PX,
  calendarTrustBarClearancePaddingClass,
} from '../../src/pages/Calendar/lib/calendarTrustBarClearance.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HUB_PAGE = join(__dirname, '../../src/pages/Calendar/CalendarHubPage.jsx');

test('calendar trust bar clearance — constants and hub padding hook', () => {
  assert.ok(GATEO_TRUST_LINK_BAR_HEIGHT_PX >= 24);
  assert.ok(CALENDAR_TRUST_BAR_CLEARANCE_GAP_PX >= 16);
  assert.ok(CALENDAR_TRUST_BAR_CLEARANCE_GAP_PX <= 24);
  assert.match(calendarTrustBarClearancePaddingClass, /gateo-trust-link-bar-height/);
  assert.match(calendarTrustBarClearancePaddingClass, /safe-area-inset-bottom/);

  const hub = readFileSync(HUB_PAGE, 'utf8');
  assert.match(hub, /calendarTrustBarClearancePaddingClass/);
  assert.match(hub, /calendarTrustBarClearanceCssVars/);
});