import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  COUNTRY_LABEL_TO_ISO2,
  resolveCountryEntryIso,
  iso2FromCountryLabel,
} from '../../src/data/countryEntryIso.js';
import {
  buildOfficialEntryDisplay,
  shouldShowOfficialEntryBlock,
} from '../../src/components/PlaceCard/common/officialEntryInfoModel.js';
import { replaceEtiasClaims, ETIAS_STATUS_TEXT_KO } from '../../src/components/PlaceCard/tabs/planner/etiasNotice.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('resolveCountryEntryIso — slug 우선 (HK·MO·GU·하와이 hideAlarm·null 속령·국내)', () => {
  assert.deepEqual(resolveCountryEntryIso({ slug: 'hong-kong', country: '중국' }), { iso2: 'HK' });
  assert.deepEqual(resolveCountryEntryIso({ slug: 'macau', country: '중국' }), { iso2: 'MO' });
  assert.deepEqual(resolveCountryEntryIso({ slug: 'guam', country: '미국' }), { iso2: 'GU' });
  assert.deepEqual(resolveCountryEntryIso({ slug: 'honolulu', country: '미국' }), {
    iso2: 'US',
    hideAlarm: true,
  });
  assert.deepEqual(resolveCountryEntryIso({ slug: 'hawaii', country: '하와이' }), {
    iso2: 'US',
    hideAlarm: true,
  });
  assert.equal(resolveCountryEntryIso({ slug: 'saipan', country: '북마리아나 제도' }), null);
  assert.equal(resolveCountryEntryIso({ slug: 'vatican', country: '바티칸' }), null);
  assert.equal(resolveCountryEntryIso({ slug: 'seoul', country: '한국' }), null);
  assert.equal(resolveCountryEntryIso({ country: '대한민국', countryEn: 'South Korea' }), null);
});

test('resolveCountryEntryIso — 국가명 표 (미국·영국·튀르키예·UAE·대만)', () => {
  assert.deepEqual(resolveCountryEntryIso({ country: '미국', countryEn: 'USA' }), { iso2: 'US', hideAlarm: false });
  assert.deepEqual(resolveCountryEntryIso({ country: '영국', countryEn: 'UK' }), { iso2: 'GB', hideAlarm: false });
  assert.deepEqual(resolveCountryEntryIso({ country: '터키' }), { iso2: 'TR', hideAlarm: false });
  assert.deepEqual(resolveCountryEntryIso({ country: '튀르키예' }), { iso2: 'TR', hideAlarm: false });
  assert.deepEqual(resolveCountryEntryIso({ country: '아랍에미리트', countryEn: 'UAE' }), {
    iso2: 'AE',
    hideAlarm: false,
  });
  assert.deepEqual(resolveCountryEntryIso({ country: '대만' }), { iso2: 'TW', hideAlarm: false });
});

test('buildOfficialEntryDisplay — NL 숨김·AU unknown·CN·TH·US', () => {
  assert.equal(
    buildOfficialEntryDisplay({
      country_iso2: 'NL',
      visa_listed: true,
      visa_status: 'not_exempt',
      gnrl_pspt_visa_cn: 'X',
      alarm_listed: false,
      alarms: [],
      synced_at: '2026-12-27T00:00:00.000Z',
    }).visaLine,
    null,
  );

  assert.equal(
    buildOfficialEntryDisplay({
      country_iso2: 'AU',
      visa_listed: true,
      visa_status: 'unknown',
      gnrl_pspt_visa_cn: '-',
      alarm_listed: false,
      alarms: [],
      synced_at: '2026-12-27T00:00:00.000Z',
    }).visaLine,
    null,
  );

  assert.equal(
    buildOfficialEntryDisplay({
      country_iso2: 'CN',
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '30일(한시적 일방조치~28.12.31까지)',
      alarm_listed: true,
      alarms: [{ lvl: 1, region_ty: '전체', remark: '테스트' }],
      synced_at: '2026-12-27T12:00:00.000Z',
    }).visaLine,
    '사증면제: 30일(한시적 일방조치~28.12.31까지)',
  );

  assert.equal(
    buildOfficialEntryDisplay({
      country_iso2: 'TH',
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '90일',
      alarm_listed: false,
      alarms: [],
      synced_at: '2026-12-27T00:00:00.000Z',
    }).visaLine,
    '사증면제: 90일',
  );

  const us = buildOfficialEntryDisplay(
    {
      country_iso2: 'US',
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '90일',
      alarm_listed: true,
      alarms: [{ lvl: 1, region_ty: '전체', remark: '하와이 제외' }],
      synced_at: '2026-12-27T00:00:00.000Z',
    },
    { hideAlarm: true },
  );
  assert.equal(us.visaLine, '사증면제: 90일');
  assert.equal(us.alarmLine, null);
});

test('shouldShowOfficialEntryBlock — 영어 화면 숨김', () => {
  assert.equal(shouldShowOfficialEntryBlock('ko'), true);
  assert.equal(shouldShowOfficialEntryBlock('ko-KR'), true);
  assert.equal(shouldShowOfficialEntryBlock('en'), false);
  assert.equal(shouldShowOfficialEntryBlock('en-US'), false);
});

test('replaceEtiasClaims — 장소 입국 텍스트 ETIAS 대체', () => {
  const raw = '- ETIAS 2025년 중반 의무화 예정입니다.\n- 여권을 지참하세요.';
  const out = replaceEtiasClaims(raw, 'ko');
  assert.ok(out.includes(ETIAS_STATUS_TEXT_KO));
  assert.ok(!/2025년 중반/.test(out));
});

test('TRAVEL_SPOTS+허브 국가 표기 — 매핑 누락 0 (국내·slug-null·북한 제외)', () => {
  const spots = JSON.parse(readFileSync(join(root, 'src/pages/Home/data/travelSpots-list.json'), 'utf8'));
  const hubs = JSON.parse(readFileSync(join(root, 'src/pages/Home/data/cityAttractionHubs.json'), 'utf8'));
  const missing = [];
  const seen = new Set();
  const rows = [...spots, ...hubs.map((h) => ({ slug: h.hubId, country: h.country, country_en: h.country_en }))];
  for (const row of rows) {
    const slug = String(row.slug || row.hubId || '').trim().toLowerCase();
    const country = row.country || '';
    const countryEn = row.country_en || '';
    const key = `${slug}|${country}|${countryEn}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const res = resolveCountryEntryIso({ slug, country, countryEn });
    if (res === null) continue;
    if (!res.iso2) missing.push({ slug, country, countryEn, reason: 'null iso' });
    if (!iso2FromCountryLabel(country) && !iso2FromCountryLabel(countryEn) && !resolveCountryEntryIso({ slug, country, countryEn })?.iso2) {
      // slug-only OK
    }
  }
  for (const row of rows) {
    const slug = String(row.slug || row.hubId || '').trim().toLowerCase();
    if (!slug) continue;
    const res = resolveCountryEntryIso({
      slug,
      country: row.country,
      countryEn: row.country_en,
    });
    if (res === null) continue;
    if (!res?.iso2) {
      missing.push({ slug, country: row.country, countryEn: row.country_en });
    }
  }
  assert.equal(missing.length, 0, `missing iso: ${JSON.stringify(missing.slice(0, 5))}`);
  assert.ok(Object.keys(COUNTRY_LABEL_TO_ISO2).length > 100);
});