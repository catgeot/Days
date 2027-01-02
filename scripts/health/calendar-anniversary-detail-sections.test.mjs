import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getHistoryAnniversaryById } from '../../src/pages/Calendar/lib/historyAnniversaries.js';
import {
  anniversaryDetailSectionBody,
  buildAnniversaryDetailSections,
  shouldRenderAnniversaryDetailSection,
} from '../../src/pages/Calendar/lib/anniversaryDetailSections.js';

const LABELS = {
  historical: 'Historical background',
  meaning: 'Meaning today',
  korea: 'A Korean lens',
};

const KO_LABELS = {
  historical: '역사적 배경',
  meaning: '오늘날의 의미',
  korea: '한국에서 떠올려 보면',
};

test('English Edsa — only historical section when meaning/korea lack English body', () => {
  const item = getHistoryAnniversaryById('ann-07');
  assert.ok(item);
  const sections = buildAnniversaryDetailSections(item, 'en', LABELS);
  assert.deepEqual(
    sections.map((s) => s.id),
    ['historical'],
  );
  assert.ok(anniversaryDetailSectionBody(item, 'historical', 'en').includes('EDSA'));
  assert.equal(anniversaryDetailSectionBody(item, 'meaning', 'en'), '');
  assert.equal(anniversaryDetailSectionBody(item, 'korea', 'en'), '');
  assert.equal(
    shouldRenderAnniversaryDetailSection(anniversaryDetailSectionBody(item, 'meaning', 'en'), 'en'),
    false,
  );
});

test('English — meaning/korea bodies do not fall back to Korean text', () => {
  const item = getHistoryAnniversaryById('ann-07');
  assert.ok(item);
  const meaningKo = String(item.todaysMeaning || '');
  assert.ok(meaningKo.length > 0);
  const enMeaning = anniversaryDetailSectionBody(item, 'meaning', 'en');
  assert.equal(enMeaning, '');
  assert.ok(!enMeaning.includes('에드사') && !enMeaning.includes(meaningKo.slice(0, 8)));
});

test('Korean Edsa — three section slots remain', () => {
  const item = getHistoryAnniversaryById('ann-07');
  assert.ok(item);
  const sections = buildAnniversaryDetailSections(item, 'ko', KO_LABELS);
  assert.deepEqual(
    sections.map((s) => s.id),
    ['historical', 'meaning', 'korea'],
  );
  assert.ok(anniversaryDetailSectionBody(item, 'korea', 'ko').includes('6·10'));
});

test('Korean — empty koreaReflection omits korea section; sections with body remain', () => {
  const item = getHistoryAnniversaryById('ann-02');
  assert.ok(item);
  assert.equal(String(item.koreaReflection || ''), '');
  const sections = buildAnniversaryDetailSections(item, 'ko', KO_LABELS);
  assert.deepEqual(
    sections.map((s) => s.id),
    ['historical', 'meaning'],
  );
  assert.ok(!sections.some((s) => s.id === 'korea'));
  assert.equal(shouldRenderAnniversaryDetailSection('', 'ko'), false);
  assert.equal(
    shouldRenderAnniversaryDetailSection(anniversaryDetailSectionBody(item, 'historical', 'ko'), 'ko'),
    true,
  );
});