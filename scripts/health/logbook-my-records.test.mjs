import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { logbookMyRecordsBuildFlag } from '../lib/gateo-vercel-build-env.mjs';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoLogbookMyRecordsEnabled,
} from '../../src/shared/gateoFeatureFlags.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('my-records flag is off in production even when the env is 1', () => {
  assert.equal(logbookMyRecordsBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_LOGBOOK_MY_RECORDS: '1' }), '');
  assert.equal(logbookMyRecordsBuildFlag({ VERCEL_ENV: 'production' }), '');
  assert.equal(logbookMyRecordsBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_LOGBOOK_MY_RECORDS: '0' }), '');
  assert.equal(logbookMyRecordsBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(logbookMyRecordsBuildFlag({ VITE_GATEO_LOGBOOK_MY_RECORDS: '1' }), '1');
  assert.equal(logbookMyRecordsBuildFlag({}), '');
  assert.equal(logbookMyRecordsBuildFlag({ VITE_GATEO_LOGBOOK_MY_RECORDS: 'false' }), '');
});

test('runtime flag follows the baked env and defaults off', () => {
  const key = GATEO_ENV_FLAG_NAMES.LOGBOOK_MY_RECORDS;
  const prev = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '';
  assert.equal(isGateoLogbookMyRecordsEnabled(), false);
  globalThis.__VITE_ENV__[key] = '1';
  assert.equal(isGateoLogbookMyRecordsEnabled(), true);
  globalThis.__VITE_ENV__[key] = prev ?? '';
});

test('flag-off dashboard still has the tab row and write CTA', () => {
  const dashboard = read('src/pages/DailyReport/Dashboard.jsx');
  assert.match(dashboard, /data-testid="logbook-write-cta"/);
  assert.match(dashboard, /logbook\.dashboard\.tabFeed/);
  assert.match(dashboard, /logbook\.dashboard\.tabMine/);
  assert.match(dashboard, /!myRecordsEnabled && user/);
  assert.match(dashboard, /data-testid="logbook-my-records-cta"/);
  assert.match(dashboard, /data-testid="logbook-view-explore-feed"/);
  assert.match(dashboard, /data-testid="logbook-my-records-login"/);
  assert.match(dashboard, /<LogbookFeedBranchChips/);
  assert.match(read('src/pages/DailyReport/components/LogbookFeedBranchChips.jsx'), /logbook-feed-branch-review/);
  assert.match(read('src/pages/DailyReport/components/LogbookFeedBranchChips.jsx'), /logbook-feed-branch-travelogue/);
  assert.doesNotMatch(dashboard, /scrollIntoView/);
});

test('sidebar my-records entry is flag-gated and the globe pen stays /blog', () => {
  const sidebar = read('src/pages/DailyReport/layout/Sidebar.jsx');
  assert.match(sidebar, /data-testid="logbook-sidebar-my-records"/);
  assert.match(sidebar, /data-testid=\{myRecordsEnabled \? 'logbook-sidebar-my-records-login' : undefined\}/);
  assert.match(sidebar, /navigate\('\/auth\/login'\)/);
  assert.match(sidebar, /stashAuthOAuthPostLoginPath\(myRecordsPath\)/);
  assert.match(sidebar, /from: myRecordsPath/);
  const globe = read('src/pages/Home/components/HomeGlobeMapbox.jsx');
  const at = globe.indexOf('data-testid="home-globe-logbook"');
  assert.ok(at > 0);
  assert.match(globe.slice(Math.max(0, at - 180), at + 220), /to="\/blog"/);
});

test('vite bakes the my-records flag the same way as place review cards', () => {
  const vite = read('vite.config.js');
  assert.match(vite, /logbookMyRecordsBuildFlag\(\)/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_LOGBOOK_MY_RECORDS/);
});
