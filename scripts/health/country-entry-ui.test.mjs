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
  ALARM_OFFICIAL_MEANINGS,
  ALARM_SPECIAL_TRAVEL_NOTICE_MEANING,
  buildOfficialEntryDisplay,
  formatAlarmDetailLine,
  getOfficialAlarmMeaning,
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
  assert.equal(
    resolveCountryEntryIso({
      slug: 'falkland-islands',
      country: '영국',
      countryEn: 'United Kingdom',
    }),
    null,
  );
  assert.deepEqual(resolveCountryEntryIso({ slug: 'london', country: '영국', countryEn: 'UK' }), {
    iso2: 'GB',
    hideAlarm: false,
  });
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

test('getOfficialAlarmMeaning — 1~4단계·특별여행주의보 공식 의미', () => {
  assert.equal(getOfficialAlarmMeaning({ lvl: 1 }), ALARM_OFFICIAL_MEANINGS[1]);
  assert.equal(getOfficialAlarmMeaning({ lvl: 2 }), ALARM_OFFICIAL_MEANINGS[2]);
  assert.equal(getOfficialAlarmMeaning({ lvl: 3 }), ALARM_OFFICIAL_MEANINGS[3]);
  assert.equal(getOfficialAlarmMeaning({ lvl: 4 }), ALARM_OFFICIAL_MEANINGS[4]);
  assert.equal(
    getOfficialAlarmMeaning({
      lvl: 1,
      remark: '2.3단계 및 특별여행주의보 발령 지역을 제외한 지역',
    }),
    ALARM_OFFICIAL_MEANINGS[1],
  );
  assert.equal(
    getOfficialAlarmMeaning({ lvl: 0, region_ty: '일부', remark: '단기 발령' }),
    ALARM_SPECIAL_TRAVEL_NOTICE_MEANING,
  );
});

test('buildOfficialEntryDisplay — 베트남 단일 1단계 remark 전 지역 중복 없음 (케이스 A)', () => {
  const vn = buildOfficialEntryDisplay({
    country_iso2: 'VN',
    visa_listed: true,
    visa_status: 'exempt',
    gnrl_pspt_visa_cn: '45일',
    alarm_listed: true,
    alarms: [{ lvl: 1, region_ty: '전체', remark: '전 지역' }],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(vn.alarmDetail?.[0], '전 지역 · 신변안전 유의 · 통상 여행 가능');
  assert.equal((vn.alarmDetail?.[0].match(/전 지역/g) || []).length, 1);
});

test('buildOfficialEntryDisplay — 태국 1단계 remark 특별여행주의보 오매칭 없음 (케이스 B)', () => {
  const th = buildOfficialEntryDisplay({
    country_iso2: 'TH',
    country_nm: '태국',
    visa_listed: true,
    visa_status: 'exempt',
    gnrl_pspt_visa_cn: '90일',
    alarm_listed: true,
    alarms: [
      { lvl: 3, region_ty: '남부 국경 일부', remark: '' },
      {
        lvl: 1,
        region_ty: '일부',
        remark: '2.3단계 및 특별여행주의보 발령 지역을 제외한 지역',
      },
    ],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  const lvl1Line = th.alarmDetail?.find((line) => line.includes('제외한 지역'));
  assert.ok(lvl1Line);
  assert.equal(
    lvl1Line,
    '일부 · 1단계(여행유의) · 신변안전 유의 · 통상 여행 가능 · 2.3단계 및 특별여행주의보 발령 지역을 제외한 지역',
  );
  assert.equal(th.alarmLine, '태국 일부 지역 여행경보 (1~3단계)');
  assert.equal(th.alarmTone, 'regional');
});

test('buildOfficialEntryDisplay — 특별여행주의보 행 공식 의미 유지 (케이스 C)', () => {
  const special = buildOfficialEntryDisplay({
    country_iso2: 'XX',
    visa_listed: false,
    visa_status: 'unknown',
    gnrl_pspt_visa_cn: null,
    alarm_listed: true,
    alarms: [{ lvl: 0, region_ty: '일부', remark: '단기 발령 지역' }],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(special.alarmLine, '특별여행주의보');
  assert.equal(special.alarmTone, 'alert');
  assert.equal(
    special.alarmDetail?.[0],
    '일부 · 단기 위험 · 긴급 용무 외 여행 취소·연기 권장 · 단기 발령 지역',
  );
});

test('buildOfficialEntryDisplay — 단일 단계 전 지역 중복 단계 라벨 제거·공식 의미', () => {
  const vn = buildOfficialEntryDisplay({
    country_iso2: 'VN',
    visa_listed: true,
    visa_status: 'exempt',
    gnrl_pspt_visa_cn: '45일',
    alarm_listed: true,
    alarms: [{ lvl: 1, region_ty: '전체', remark: '' }],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(vn.alarmLine, '여행경보 1단계(여행유의)');
  assert.equal(vn.alarmTone, 'alert');
  assert.deepEqual(vn.alarmDetail, ['전 지역 · 신변안전 유의 · 통상 여행 가능']);
  assert.ok(!vn.alarmDetail[0].includes('1단계(여행유의)'));
});

test('buildOfficialEntryDisplay — 다단계 지역별 안내 유지·의미 포함', () => {
  const th = buildOfficialEntryDisplay({
    country_iso2: 'TH',
    country_nm: '태국',
    visa_listed: true,
    visa_status: 'exempt',
    gnrl_pspt_visa_cn: '90일',
    alarm_listed: true,
    alarms: [
      { lvl: 3, region_ty: '남부 국경 일부', remark: '' },
      { lvl: 1, region_ty: '푸켓·팡아주', remark: '' },
    ],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(th.alarmLine, '태국 일부 지역 여행경보 (1~3단계)');
  assert.equal(th.alarmTone, 'regional');
  assert.equal(th.alarmDetail?.length, 2);
  assert.match(th.alarmDetail[0], /남부 국경 일부 · 3단계\(출국권고\) · 여행 취소·연기 및 체류자 출국 권고/);
  assert.match(th.alarmDetail[1], /푸켓·팡아주 · 1단계\(여행유의\) · 신변안전 유의 · 통상 여행 가능/);
});

test('buildOfficialEntryDisplay — 일부 지역 단일 단계·국가명 폴백·영문', () => {
  const singlePartial = buildOfficialEntryDisplay({
    country_iso2: 'TH',
    country_nm: '태국',
    alarm_listed: true,
    alarms: [{ lvl: 3, region_ty: '남부 국경 일부', remark: '' }],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(singlePartial.alarmLine, '태국 일부 지역 여행경보 (3단계)');
  assert.equal(singlePartial.alarmTone, 'regional');

  const fallback = buildOfficialEntryDisplay({
    country_iso2: 'XX',
    alarm_listed: true,
    alarms: [
      { lvl: 2, region_ty: '북부', remark: '' },
      { lvl: 2, region_ty: '남부', remark: '' },
    ],
    synced_at: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(fallback.alarmLine, '일부 지역 여행경보 (2단계)');

  const enMulti = buildOfficialEntryDisplay(
    {
      country_iso2: 'TH',
      country_nm: '태국',
      country_eng_nm: 'Thailand',
      alarm_listed: true,
      alarms: [
        { lvl: 3, region_ty: 'south', remark: '' },
        { lvl: 1, region_ty: 'phuket', remark: '' },
      ],
      synced_at: '2026-12-27T00:00:00.000Z',
    },
    { locale: 'en-US' },
  );
  assert.equal(enMulti.alarmLine, 'Thailand regional travel alerts (Levels 1–3)');
  assert.equal(enMulti.alarmTone, 'regional');
  assert.match(enMulti.alarmDetail?.[0], /3단계\(출국권고\)/);

  const enSingle = buildOfficialEntryDisplay(
    {
      country_iso2: 'TH',
      country_eng_nm: 'Thailand',
      alarm_listed: true,
      alarms: [{ lvl: 2, region_ty: 'border', remark: '' }],
      synced_at: '2026-12-27T00:00:00.000Z',
    },
    { locale: 'en' },
  );
  assert.equal(enSingle.alarmLine, 'Thailand regional travel alert (Level 2)');

  const enNationwide = buildOfficialEntryDisplay(
    {
      country_iso2: 'VN',
      alarm_listed: true,
      alarms: [{ lvl: 1, region_ty: '전체', remark: '' }],
      synced_at: '2026-12-27T00:00:00.000Z',
    },
    { locale: 'en' },
  );
  assert.equal(enNationwide.alarmLine, 'Travel advisory Level 1 (Travel notice)');
  assert.equal(enNationwide.alarmTone, 'alert');
});

test('formatAlarmDetailLine — 단일 단계·다지역은 단계 라벨 생략', () => {
  const line = formatAlarmDetailLine(
    { lvl: 2, region_ty: '일부', remark: '' },
    { multiStage: false, omitStageLabel: true },
  );
  assert.equal(line, '일부 · 불필요한 여행 자제 · 신변안전 특별 유의');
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