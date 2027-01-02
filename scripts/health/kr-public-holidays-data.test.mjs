import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { getKrPublicHolidayName } from '../../src/pages/Calendar/lib/krPublicHolidays.js';

const dataPath = join(dirname(fileURLToPath(import.meta.url)), '../../src/data/krPublicHolidays.json');

test('krPublicHolidays.json — shape and sample lookup', () => {
  const raw = JSON.parse(readFileSync(dataPath, 'utf8'));
  assert.equal(typeof raw.source, 'string');
  assert.match(raw.fetchedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  assert.equal(typeof raw.holidays, 'object');
  assert.ok(raw.holidays !== null);

  for (const [iso, name] of Object.entries(raw.holidays)) {
    assert.match(iso, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof name, 'string');
    assert.ok(name.length > 0);
  }

  assert.equal(getKrPublicHolidayName('2027-02-06'), '설날');
  assert.equal(getKrPublicHolidayName('2027-02-09'), '대체공휴일(설날)');
  assert.equal(getKrPublicHolidayName('2027-02-10'), null);
});