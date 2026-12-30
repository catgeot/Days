import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FESTIVAL_HUB_SWITCH_TAB_ORDER,
  FESTIVAL_HUB_SWITCH_TABS,
} from '../../src/shared/navigation/festivalHubSwitchTabs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

assert.deepEqual(FESTIVAL_HUB_SWITCH_TAB_ORDER, [
  'festival',
  'worldEvents',
  'scenic',
  'courses',
]);

const ko = JSON.parse(readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8'));
for (const key of ['ariaLabel', 'festival', 'worldEvents', 'scenic', 'courses']) {
  assert.equal(typeof ko.festivalHubSwitch?.[key], 'string');
  assert.equal(typeof en.festivalHubSwitch?.[key], 'string');
}

assert.deepEqual(
  FESTIVAL_HUB_SWITCH_TABS.map((t) => t.to),
  ['/korea', '/world-events', '/korea/theme/scenic', '/korea/theme/courses'],
);

const switchSrc = readFileSync(
  join(root, 'src/shared/navigation/FestivalHubSwitch.jsx'),
  'utf8',
);
assert.match(switchSrc, /text-\[12px\]/);

console.log('festival-hub-switch.test.mjs OK');