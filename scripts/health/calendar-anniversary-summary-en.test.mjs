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

const HANGUL = /[\uAC00-\uD7A3\u3131-\u318E]/;
const SENTENCE_SPLIT = /[.!?]+(?:\s|$)/;

function sentenceCount(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return 0;
  const parts = trimmed.split(SENTENCE_SPLIT).filter((p) => p.trim().length > 0);
  return parts.length;
}

test('history anniversaries 2027 — summaryEn on all 52 items', () => {
  const data = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  assert.equal(data.items.length, 52);
  for (const item of data.items) {
    assert.ok(
      item.summaryEn && String(item.summaryEn).trim(),
      `${item.id} missing summaryEn`,
    );
    const sentences = sentenceCount(item.summaryEn);
    assert.ok(sentences <= 2, `${item.id} has ${sentences} sentences`);
    assert.ok(!HANGUL.test(item.summaryEn), `${item.id} summaryEn must not contain Hangul`);
  }
});