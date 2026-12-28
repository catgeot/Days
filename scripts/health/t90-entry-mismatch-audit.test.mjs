import assert from 'node:assert/strict';
import test from 'node:test';

import {
  auditPlaceToolkitEntry,
  findPreTravelSsotIssues,
  formatMismatchMarkdownReport,
  runFixtureMismatchAudit,
  summarizeMismatchFindings,
} from '../lib/t90-entry-mismatch-audit.mjs';
import { findEtiasStaleScheduleClaims } from '../lib/t90-entry-body-rules.mjs';
import { ESTA_CURRENT_FEE, ESTA_OLD_FEE, ETIAS_STATUS_COST_EN } from '../../src/data/countryEntryExtra.js';
import { mapEssentialGuideToLocalInfoCard } from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';

const TODAY = '2026-12-28';

test('findPreTravelSsotIssues — 구 요금·링크 누락', () => {
  const issues = findPreTravelSsotIssues(
    [{ title: '미국 ESTA 신청', url: '', cost: `약 ${ESTA_OLD_FEE}` }],
    { slug: 'new-york', country: '미국' },
  );
  const kinds = new Set(issues.map((row) => row.kind));
  assert.ok(kinds.has('pre_travel_fee_ssot_mismatch'));
  assert.ok(kinds.has('pre_travel_stale_fee'));
  assert.ok(kinds.has('pre_travel_missing_official_url'));
});

test('auditPlaceToolkitEntry — 외교부 체류 일수 충돌', () => {
  const findings = auditPlaceToolkitEntry({
    placeId: 'dubai',
    location: { slug: 'dubai', country: '아랍에미리트' },
    countryEntryRow: {
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '90일간',
    },
    guideRaw: {
      categories: {
        visa: { advice: '무비자 30일 체류 가능' },
        pre_travel: [],
      },
    },
    todayIso: TODAY,
  });
  assert.ok(findings.some((row) => row.kind === 'official_entry_conflict'));
});

test('findEtiasStaleScheduleClaims — 시행 예정 문구', () => {
  const hits = findEtiasStaleScheduleClaims({
    categories: {
      visa: { advice: 'ETIAS는 2025년 중순 도입 예정입니다.' },
      pre_travel: [],
    },
  });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].field, 'visa.advice');
});

test('fixture audit + markdown report', () => {
  const findings = runFixtureMismatchAudit(TODAY);
  const summary = summarizeMismatchFindings(findings);
  assert.ok(summary.total >= 4);
  const md = formatMismatchMarkdownReport(findings, { todayIso: TODAY, mode: 'fixture' });
  assert.match(md, /T-90 입국·비자 불일치/);
  assert.match(md, /dubai/);
});

test('plannerLocalInfo locale — ETIAS 요금 영문', () => {
  const guide = {
    categories: {
      visa: { advice: 'Schengen visa-free 90 days' },
      pre_travel: [
        {
          title: 'Europe ETIAS',
          url: 'https://travel-europe.europa.eu/etias_en',
          cost: '현재 미시행',
        },
      ],
    },
  };
  const koCard = mapEssentialGuideToLocalInfoCard(
    { slug: 'brussels', name: '브뤼셀', country: '벨기에' },
    guide,
    { locale: 'ko' },
  );
  const enCard = mapEssentialGuideToLocalInfoCard(
    { slug: 'brussels', name: '브뤼셀', country: '벨기에' },
    guide,
    { locale: 'en' },
  );
  const koEntry = koCard.slots.find((slot) => slot.id === 'entry')?.value || '';
  const enEntry = enCard.slots.find((slot) => slot.id === 'entry')?.value || '';
  assert.match(koEntry, /현재 미시행/);
  assert.match(enEntry, new RegExp(ETIAS_STATUS_COST_EN));
  assert.doesNotMatch(enEntry, /현재 미시행/);
});