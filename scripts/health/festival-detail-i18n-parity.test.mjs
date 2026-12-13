import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('korea.festival.detail — ko/en keys match and posterPriorEdition is set', () => {
  const ko = JSON.parse(readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8'));
  const en = JSON.parse(readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8'));
  const koDetail = ko.korea?.festival?.detail ?? {};
  const enDetail = en.korea?.festival?.detail ?? {};
  const koKeys = Object.keys(koDetail).sort();
  const enKeys = Object.keys(enDetail).sort();
  assert.deepEqual(koKeys, enKeys, 'korea.festival.detail keys must match between ko and en');
  assert.equal(koDetail.posterPriorEdition, '예년 포스터');
  assert.equal(enDetail.posterPriorEdition, 'Poster from a previous year');
});