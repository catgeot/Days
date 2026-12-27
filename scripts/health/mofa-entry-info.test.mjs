import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALARM_MIN_ROWS,
  VISA_MIN_ROWS,
  buildUnlistedPatchRows,
  buildVisaUpsertRows,
  computeVisaStatus,
  decodeHtmlEntities,
  evaluateSyncGuards,
  extractMofaItems,
  groupAlarmsByCountry,
  isMofaApiSuccess,
} from '../lib/mofa-entry-info.mjs';

test('computeVisaStatus — exempt, not_exempt, unknown', () => {
  assert.equal(computeVisaStatus('90일'), 'exempt');
  assert.equal(computeVisaStatus('30일(한시적 일방조치~28.12.31까지)'), 'exempt');
  assert.equal(computeVisaStatus('X'), 'not_exempt');
  assert.equal(computeVisaStatus('x-비자필요'), 'not_exempt');
  assert.equal(computeVisaStatus('-'), 'unknown');
  assert.equal(computeVisaStatus(''), 'unknown');
  assert.equal(computeVisaStatus(null), 'unknown');
});

test('buildVisaUpsertRows preserves NL X raw text and visa_status not_exempt', () => {
  const syncedAt = '2026-12-27T00:00:00.000Z';
  const rows = buildVisaUpsertRows(
    [
      {
        country_iso_alp2: 'NL',
        country_nm: '네덜란드',
        gnrl_pspt_visa_cn: 'X',
        gnrl_pspt_visa_yn: 'Y',
      },
    ],
    syncedAt,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].gnrl_pspt_visa_cn, 'X');
  assert.equal(rows[0].visa_status, 'not_exempt');
});

test('decodeHtmlEntities — middot, nbsp, amp and numeric', () => {
  assert.equal(decodeHtmlEntities('a&middot;b&nbsp;c'), 'a·b\u00a0c');
  assert.equal(decodeHtmlEntities('Tom &amp; Jerry'), 'Tom & Jerry');
  assert.equal(decodeHtmlEntities('&#39;quote&#39;'), "'quote'");
});

test('groupAlarmsByCountry sorts lvl desc and decodes remark', () => {
  const grouped = groupAlarmsByCountry([
    {
      country_iso_alp2: 'JP',
      alarm_lvl: '1',
      region_ty: '일부',
      remark: '후쿠시마&middot;일부',
    },
    {
      country_iso_alp2: 'JP',
      alarm_lvl: '3',
      region_ty: '일부',
      remark: '고단계',
    },
    {
      country_iso_alp2: 'JP',
      alarm_lvl: '2',
      region_ty: '전체',
      remark: '중간',
    },
  ]);
  const jp = grouped.get('JP');
  assert.ok(jp);
  assert.deepEqual(
    jp.map((a) => a.lvl),
    [3, 2, 1],
  );
  assert.equal(jp[0].remark, '고단계');
  assert.equal(jp[2].remark, '후쿠시마·일부');
});

test('evaluateSyncGuards blocks upsert below row thresholds', () => {
  assert.deepEqual(evaluateSyncGuards(VISA_MIN_ROWS - 1, ALARM_MIN_ROWS - 1), {
    visa: false,
    alarm: false,
  });
  assert.deepEqual(evaluateSyncGuards(VISA_MIN_ROWS, ALARM_MIN_ROWS), {
    visa: true,
    alarm: true,
  });
});

test('buildUnlistedPatchRows marks missing countries listed false', () => {
  const syncedAt = '2026-12-27T12:00:00.000Z';
  const existing = [
    { country_iso2: 'US', visa_listed: true, alarm_listed: true },
    { country_iso2: 'ZZ', visa_listed: true, alarm_listed: false },
    { country_iso2: 'KR', visa_listed: false, alarm_listed: false },
  ];
  const visaPatches = buildUnlistedPatchRows(existing, new Set(['US']), 'visa', syncedAt);
  assert.deepEqual(visaPatches, [
    {
      country_iso2: 'ZZ',
      visa_listed: false,
      synced_at: syncedAt,
      updated_at: syncedAt,
    },
  ]);
  const alarmPatches = buildUnlistedPatchRows(
    existing,
    new Set(['KR']),
    'alarm',
    syncedAt,
  );
  assert.deepEqual(alarmPatches, [
    {
      country_iso2: 'US',
      alarm_listed: false,
      synced_at: syncedAt,
      updated_at: syncedAt,
    },
  ]);
  assert.equal(
    buildUnlistedPatchRows(
      [{ country_iso2: 'ZZ', alarm_listed: false }],
      new Set(['US']),
      'alarm',
      syncedAt,
    ).length,
    0,
  );
});

test('isMofaApiSuccess accepts 0 and 00; extractMofaItems unwraps item array', () => {
  const payload = {
    response: {
      header: { resultCode: '00' },
      body: { items: { item: [{ country_iso_alp2: 'US' }, { country_iso_alp2: 'JP' }] } },
    },
  };
  assert.equal(isMofaApiSuccess(payload), true);
  assert.equal(extractMofaItems(payload).length, 2);
  assert.equal(isMofaApiSuccess({ response: { header: { resultCode: '0' } } }), true);
});