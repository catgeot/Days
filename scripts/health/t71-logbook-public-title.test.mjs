import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('Korean public logbook title is localized and English stays Public LogBook', () => {
  const ko = JSON.parse(readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8'));
  const en = JSON.parse(readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8'));
  assert.equal(ko.logbook.dashboard.titlePublic, '공개 로그북');
  assert.equal(en.logbook.dashboard.titlePublic, 'Public LogBook');
  const dashboard = readFileSync(join(root, 'src/pages/DailyReport/Dashboard.jsx'), 'utf8');
  assert.match(dashboard, /t\('logbook\.dashboard\.titlePublic'\)/);
});
