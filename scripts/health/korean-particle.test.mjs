import assert from 'node:assert/strict';
import test from 'node:test';

import { hangulHasBatchim, koreanEulo } from '../../src/i18n/koreanParticle.js';

test('koreanEulo: no batchim uses 로', () => {
  assert.equal(koreanEulo('12월 여행지'), '로');
  assert.equal(hangulHasBatchim('12월 여행지'), false);
});

test('koreanEulo: batchim uses 으로', () => {
  assert.equal(koreanEulo('릴스에 나온 곳'), '으로');
  assert.equal(hangulHasBatchim('릴스에 나온 곳'), true);
});