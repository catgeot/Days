import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSON_PATH = join(
  __dirname,
  '../../src/pages/Calendar/data/historyAnniversaries2027.json',
);

const TEXT_FIELDS = [
  'title',
  'titleEn',
  'note',
  'historicalBackground',
  'todaysMeaning',
  'koreaReflection',
  'summaryEn',
];

const FORBIDDEN = [
  /이\s*달력\s*\d+\s*번/,
  /이달력\s*\d+\s*번/,
  /\(\s*\d+\s*번\s*\)/,
  /\(item\s*\d+\s*\)/i,
  /this calendar No\.\s*\d+/i,
  /calendar No\.\s*\d+/i,
];

test('history anniversaries 2027 — no internal calendar numbering in body text', () => {
  const data = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  assert.equal(data.items.length, 52);
  for (const item of data.items) {
    for (const field of TEXT_FIELDS) {
      const value = item[field];
      if (!value || typeof value !== 'string') continue;
      for (const pattern of FORBIDDEN) {
        assert.ok(
          !pattern.test(value),
          `${item.id}.${field} matches ${pattern}: ${value.slice(0, 120)}`,
        );
      }
    }
  }
});