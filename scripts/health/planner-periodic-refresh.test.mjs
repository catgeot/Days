import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  isPlannerRefreshApplyEnabled,
  isPlannerRefreshCronEnabled,
  resolvePlannerRefreshCronEnabled,
  resolvePlannerRefreshMode,
} from '../../supabase/functions/_shared/plannerRefreshFlags.js';
import {
  resolvePlannerRefreshBatchAuth,
  resolvePlannerRefreshHeaderGate,
} from '../../supabase/functions/_shared/plannerRefreshAuth.js';
import {
  buildPlannerRefreshCorePlaceSet,
  listMonthlyPickSlugs,
} from '../../supabase/functions/_shared/plannerRefreshCorePlaces.js';
import { augmentPlannerRefreshCatalogForExplicitSlugs } from '../../supabase/functions/_shared/plannerRefreshCatalog.js';
import {
  classifyPlannerRowShape,
  isPlannerRefreshDue,
  MAX_DAILY_LIMIT,
  MAX_EXPLICIT_SLUGS,
  parsePlannerRefreshSlugList,
  selectPlannerRefreshTargets,
  selectPlannerRefreshTargetsBySlugs,
} from '../../supabase/functions/_shared/plannerRefreshSelect.js';
import {
  archivePlannerRowBeforeRefresh,
  buildPlannerRefreshArchiveRow,
  buildPlannerRefreshRollbackPatch,
} from '../../supabase/functions/_shared/plannerRefreshArchive.js';
import {
  buildRefreshFailureCooldownMap,
  isPlaceInRefreshFailureCooldown,
} from '../../supabase/functions/_shared/plannerRefreshRunCooldown.js';
import { mergePlannerPreTravelFromPrevious } from '../../supabase/functions/_shared/plannerRefreshPreTravelMerge.js';
import {
  findOfficialEntryConflicts,
  findPastDeadlineSentences,
  validatePlannerRefreshGuide,
} from '../../supabase/functions/_shared/plannerRefreshValidate.js';
import {
  buildPlannerRefreshRunInsertRow,
  buildPlannerRefreshRunLog,
  persistPlannerRefreshRun,
} from '../../supabase/functions/_shared/plannerRefreshLog.js';
import {
  buildCatalogToolkitInvokeBody,
  buildPlannerRefreshEdgeHeaders,
  mapPlannerRefreshEdgeResult,
  requirePlannerRefreshToken,
  resolvePlannerRefreshApplyExitCode,
  resolvePlannerRefreshExecutionLimit,
  runPlannerRefreshApplyBatch,
} from '../../supabase/functions/_shared/plannerRefreshApply.js';
import { shouldInvokePlaceToolkitUpdate } from '../../src/shared/place/placePlannerEligibility.js';

const NOW = new Date('2026-12-28T01:00:00.000Z');

function completeGuide(label = 'ok') {
  return {
    is_complex: false,
    complexity_score: 10,
    primary_arrival_airports_iata: ['CDG'],
    journey_timeline: [{ step: 1, title: '도착', duration: '1h' }],
    categories: {
      visa: { advice: `${label} 사증면제 90일`, url: null },
      flight: { advice: `${label} 항공`, url: null },
      accommodation: { advice: `${label} 숙소`, url: null },
      connectivity: { advice: `${label} 통신`, url: null },
      transport: { advice: `${label} 교통`, url: null },
      apps: { advice: `${label} 앱`, url: null },
      map_poi: { advice: `${label} 명소`, url: null },
      safety: { advice: `${label} 안전`, url: null },
      airport_transfer: { advice: `${label} 공항 이동`, url: null },
    },
  };
}

function row(place_id, updated, guide = completeGuide(place_id), extra = {}) {
  return {
    place_id,
    toolkit_updated_at: updated,
    essential_guide: guide,
    essential_guide_en: extra.essential_guide_en ?? null,
    ...extra,
  };
}

test('apply and cron flags stay off unless explicitly on', () => {
  assert.equal(isPlannerRefreshApplyEnabled({}), false);
  assert.equal(isPlannerRefreshCronEnabled({ PLANNER_REFRESH_CRON_ENABLED: 'true' }), false);
  assert.equal(isPlannerRefreshApplyEnabled({ PLANNER_REFRESH_APPLY: 'on' }), true);
  assert.equal(resolvePlannerRefreshMode({ applyRequested: true, env: {} }), 'dry_run');
  assert.equal(
    resolvePlannerRefreshMode({ applyRequested: true, env: { PLANNER_REFRESH_APPLY: 'on' } }),
    'apply',
  );
  assert.equal(resolvePlannerRefreshCronEnabled({ trigger: 'schedule', env: {} }), true);
  assert.equal(resolvePlannerRefreshCronEnabled({ trigger: 'workflow_dispatch', env: {} }), false);
  assert.equal(
    resolvePlannerRefreshCronEnabled({ trigger: 'cli', env: { PLANNER_REFRESH_CRON_ENABLED: 'on' } }),
    true,
  );
});

test('batch auth is fail-closed and does not use admin user tokens', () => {
  const req = { headers: { get: (name) => (name === 'x-planner-refresh-token' ? 'batch-secret' : '') } };
  assert.equal(resolvePlannerRefreshBatchAuth(req, {}).ok, false);
  assert.equal(resolvePlannerRefreshBatchAuth(req, { PLANNER_REFRESH_TOKEN: 'other' }).ok, false);
  assert.equal(resolvePlannerRefreshBatchAuth(req, { PLANNER_REFRESH_TOKEN: 'batch-secret' }).ok, true);
  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(edge, /resolvePlannerRefreshHeaderGate/);
  assert.match(edge, /planner refresh apply disabled/);
  assert.doesNotMatch(edge, /TOOLKIT_ADMIN_USER_IDS.*=.*PLANNER_REFRESH/);
});

test('planner refresh header gate rejects 401 when token sent but secret missing or mismatch', () => {
  const withHeader = {
    headers: { get: (name) => (name === 'x-planner-refresh-token' ? 'sent-token' : '') },
  };
  const unset = resolvePlannerRefreshHeaderGate(withHeader, {});
  assert.equal(unset.kind, 'rejected');
  assert.equal(unset.status, 401);
  assert.match(unset.error, /not configured/);

  const mismatch = resolvePlannerRefreshHeaderGate(withHeader, { PLANNER_REFRESH_TOKEN: 'other' });
  assert.equal(mismatch.kind, 'rejected');
  assert.equal(mismatch.status, 401);
  assert.match(mismatch.error, /invalid/);

  const absent = resolvePlannerRefreshHeaderGate({ headers: { get: () => '' } }, {});
  assert.equal(absent.kind, 'absent');

  const batch = resolvePlannerRefreshHeaderGate(withHeader, { PLANNER_REFRESH_TOKEN: 'sent-token' });
  assert.equal(batch.kind, 'batch');
});

test('core set includes monthly picks and top viewed', () => {
  const monthly = listMonthlyPickSlugs();
  assert.ok(monthly.includes('paris') || monthly.includes('kyoto'));
  const core = buildPlannerRefreshCorePlaceSet({ topViewedPlaceIds: ['paris', 'cairo'] });
  assert.ok(core.slugs.includes('paris'));
  assert.ok(core.sources.monthly.length >= 17);
  assert.ok(core.sources.promo.includes('hwacheon'));
});

test('core places use 6 months and long-tail uses 1 year', () => {
  assert.equal(isPlannerRefreshDue({ updatedAt: '2026-04-10T00:00:00Z', isCore: true, now: NOW }), true);
  assert.equal(isPlannerRefreshDue({ updatedAt: '2026-04-10T00:00:00Z', isCore: false, now: NOW }), false);
  assert.equal(isPlannerRefreshDue({ updatedAt: '2026-08-01T00:00:00Z', isCore: true, now: NOW }), false);
});

test('selection priority is core overdue, incomplete/empty, visit overdue, then oldest long-tail', () => {
  const rows = [
    row('paris', '2026-04-10T00:00:00Z'),
    row('cairo', '2026-04-11T00:00:00Z'),
    row('yanggu', '2026-08-20T00:00:00Z', null, { essential_guide_en: completeGuide('yanggu') }),
    row('rocky-mountains', '2026-08-21T00:00:00Z', null, { essential_guide_en: completeGuide('rocky') }),
    row('kings-canyon', '2026-07-20T00:00:00Z', [completeGuide('kings')]),
    row('sahara-desert', '2026-05-19T00:00:00Z', { 0: completeGuide('sahara'), primary_arrival_airports_iata: ['ALG'] }),
    row('mauritius', '2025-04-09T00:00:00Z'),
    row('osaka', '2025-12-01T00:00:00Z'),
    row('fresh-core', '2026-12-01T00:00:00Z'),
  ];
  const selected = selectPlannerRefreshTargets({
    rows,
    corePlaceIds: ['paris', 'cairo', 'fresh-core'],
    visitOverduePlaceIds: ['osaka'],
    now: NOW,
    limit: 10,
  }).selected.map((item) => `${item.placeId}:${item.reason}`);

  assert.deepEqual(selected.slice(0, 2), ['paris:core_overdue', 'cairo:core_overdue']);
  assert.ok(selected.includes('yanggu:incomplete'));
  assert.ok(selected.includes('bogota:empty_planner'));
  assert.ok(selected.includes('osaka:visit_overdue'));
  assert.equal(selected.includes('fresh-core:core_overdue'), false);
  const longtail = selectPlannerRefreshTargets({
    rows,
    corePlaceIds: ['paris', 'cairo', 'fresh-core'],
    visitOverduePlaceIds: ['osaka'],
    now: NOW,
    limit: 10,
  }).queued.filter((item) => item.reason === 'longtail_oldest');
  assert.equal(longtail[0]?.placeId, 'mauritius');
});

test('incomplete shape detection covers english-only, array, and zero-key wrap', () => {
  assert.equal(classifyPlannerRowShape({ essential_guide: null, essential_guide_en: completeGuide() }), 'english_only');
  assert.equal(classifyPlannerRowShape({ essential_guide: [completeGuide()] }), 'array_wrap');
  assert.equal(
    classifyPlannerRowShape({ essential_guide: { 0: completeGuide(), primary_arrival_airports_iata: ['ALG'] } }),
    'zero_key_wrap',
  );
});

test('validation fails closed on missing fields, length drop, past deadlines, and official entry conflict', () => {
  const previous = completeGuide('previous-body-'.repeat(80));
  const missing = completeGuide();
  delete missing.categories.safety;
  assert.equal(validatePlannerRefreshGuide({ nextGuide: missing, previousGuide: previous, todayIso: '2026-12-28' }).ok, false);

  const shrunk = completeGuide('x');
  const drop = validatePlannerRefreshGuide({
    nextGuide: shrunk,
    previousGuide: previous,
    todayIso: '2026-12-28',
  });
  assert.equal(drop.ok, false);
  assert.match(drop.errors.join(' '), /length dropped/);

  const stale = completeGuide();
  stale.categories.visa.advice = '무비자 90일, 2026-04-01까지 한시 연장';
  const past = validatePlannerRefreshGuide({
    nextGuide: stale,
    previousGuide: completeGuide(),
    todayIso: '2026-12-28',
  });
  assert.equal(past.ok, false);
  assert.ok(findPastDeadlineSentences(stale.categories.visa.advice, '2026-12-28').length > 0);

  const conflictGuide = completeGuide();
  conflictGuide.categories.visa.advice = '무비자 15일 체류 가능';
  const conflicts = findOfficialEntryConflicts(conflictGuide, {
    visa_listed: true,
    visa_status: 'exempt',
    gnrl_pspt_visa_cn: '90일',
  });
  assert.ok(conflicts.length > 0);
  const schengenOk = completeGuide();
  schengenOk.categories.visa.advice = '사증면제 90일';
  assert.equal(
    findOfficialEntryConflicts(schengenOk, {
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '솅겐국가 최종 출국일(단속일) 기준으로 이전 180일 이내 90일간',
    }).length,
    0,
  );
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: conflictGuide,
      previousGuide: completeGuide(),
      todayIso: '2026-12-28',
      countryEntry: { visa_listed: true, visa_status: 'exempt', gnrl_pspt_visa_cn: '90일' },
    }).ok,
    false,
  );

  const ok = validatePlannerRefreshGuide({
    nextGuide: completeGuide('fresh'),
    previousGuide: completeGuide('old'),
    todayIso: '2026-12-28',
    countryEntry: { visa_listed: true, visa_status: 'exempt', gnrl_pspt_visa_cn: '90일' },
  });
  assert.equal(ok.ok, true);
});

test('archive payload and rollback patch keep the previous body', () => {
  const current = row('paris', '2026-04-10T00:00:00Z');
  current.id = '11111111-1111-1111-1111-111111111111';
  const archived = buildPlannerRefreshArchiveRow(current, { archivedAt: '2026-12-28T00:00:00Z' });
  assert.equal(archived.archive_reason, 'periodic-refresh');
  assert.equal(archived.place_id, 'paris');
  assert.equal('id' in archived, false);
  const patch = buildPlannerRefreshRollbackPatch(archived);
  assert.deepEqual(patch.essential_guide, current.essential_guide);
  assert.equal(patch.toolkit_updated_at, current.toolkit_updated_at);
});

test('run log records selection, validation, archive, and keep-existing summary', () => {
  const log = buildPlannerRefreshRunLog({
    mode: 'dry_run',
    startedAt: '2026-12-28T00:00:00Z',
    selected: [{ placeId: 'paris', reason: 'core_overdue' }],
    results: [{ placeId: 'paris', validation: 'fail', archived: false, updated: false, keptExisting: true }],
  });
  assert.equal(log.summary.failed, 1);
  assert.equal(log.summary.keptExisting, 1);
  assert.equal(log.selected[0].reason, 'core_overdue');
});

test('visitor detail view still does not invoke planner generation', () => {
  assert.equal(
    shouldInvokePlaceToolkitUpdate({
      location: { slug: 'paris', name: '파리' },
      userInitiated: false,
    }),
    false,
  );
});

test('migration drops place_id unique so the same place can be archived twice', () => {
  const sql = readFileSync(
    new URL('../../supabase/migrations/20261228120000_place_toolkit_periodic_refresh.sql', import.meta.url),
    'utf8',
  );
  assert.match(sql, /DROP CONSTRAINT IF EXISTS place_toolkit_archive_place_id_key/);

  const archives = [];
  const supabase = {
    from(table) {
      assert.equal(table, 'place_toolkit_archive');
      return {
        insert(payload) {
          archives.push(payload);
          return Promise.resolve({ error: null });
        },
      };
    },
  };
  const toolkitRow = row('paris', '2026-04-10T00:00:00Z');
  toolkitRow.id = 'tk-1';
  const payload = buildPlannerRefreshArchiveRow(toolkitRow, { supersededBy: 'paris' });
  return Promise.all([
    supabase.from('place_toolkit_archive').insert(payload),
    supabase.from('place_toolkit_archive').insert(payload),
  ]).then(() => {
    assert.equal(archives.length, 2);
    assert.equal(archives[0].place_id, 'paris');
    assert.equal(archives[1].place_id, 'paris');
  });
});

test('archivePlannerRowBeforeRefresh inserts a new row on each periodic refresh', async () => {
  const archives = [];
  let selectCalls = 0;
  const supabase = {
    from(table) {
      if (table === 'place_toolkit') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          maybeSingle() {
            selectCalls += 1;
            return Promise.resolve({
              data: row('similan', '2026-05-01T00:00:00Z'),
              error: null,
            });
          },
        };
      }
      if (table === 'place_toolkit_archive') {
        return {
          insert(payload) {
            archives.push(payload);
            return Promise.resolve({ error: null });
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
  await archivePlannerRowBeforeRefresh(supabase, 'similan', { supersededBy: 'similan' });
  await archivePlannerRowBeforeRefresh(supabase, 'similan', { supersededBy: 'similan' });
  assert.equal(selectCalls, 2);
  assert.equal(archives.length, 2);
});

test('long-tail selection respects 1-year due window and hard daily cap of 10', () => {
  const rows = [
    row('fresh-longtail', '2026-12-20T00:00:00Z'),
    row('due-longtail', '2025-11-01T00:00:00Z'),
  ];
  const selected = selectPlannerRefreshTargets({
    rows,
    corePlaceIds: [],
    now: NOW,
    limit: 10,
  }).selected.map((item) => item.placeId);
  assert.ok(!selected.includes('fresh-longtail'));
  assert.ok(selected.includes('due-longtail'));

  const capped = selectPlannerRefreshTargets({
    rows: Array.from({ length: 15 }, (_, i) => row(`place-${i}`, '2020-01-01T00:00:00Z')),
    corePlaceIds: [],
    now: NOW,
    limit: 25,
  });
  assert.equal(MAX_DAILY_LIMIT, 10);
  assert.equal(capped.selected.length, 10);
});

test('validation catches month-only past deadlines, visa-day conflicts, and lookup fail-closed', () => {
  const monthStale = completeGuide();
  monthStale.categories.visa.advice = '2025년 11월까지 한시적으로 무비자 체류 가능';
  assert.ok(findPastDeadlineSentences(monthStale.categories.visa.advice, '2026-12-28').length > 0);
  const monthFail = validatePlannerRefreshGuide({
    nextGuide: monthStale,
    previousGuide: completeGuide(),
    todayIso: '2026-12-28',
    countryEntry: { visa_listed: true, visa_status: 'exempt', gnrl_pspt_visa_cn: '90일' },
  });
  assert.equal(monthFail.ok, false);

  const visaPhrase = completeGuide();
  visaPhrase.categories.visa.advice = '무사증 15일 체류 가능';
  assert.ok(
    findOfficialEntryConflicts(visaPhrase, {
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '30일',
    }).length > 0,
  );
  const maxDays = completeGuide();
  maxDays.categories.visa.advice = '무비자 체류는 최대 15일까지 가능';
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: maxDays,
      previousGuide: completeGuide(),
      todayIso: '2026-12-28',
      countryEntry: { visa_listed: true, visa_status: 'exempt', gnrl_pspt_visa_cn: '30일' },
    }).ok,
    false,
  );

  const lookupFail = validatePlannerRefreshGuide({
    nextGuide: completeGuide('ok'),
    previousGuide: completeGuide('old'),
    todayIso: '2026-12-28',
    countryEntryLookupFailed: true,
  });
  assert.equal(lookupFail.ok, false);
  assert.match(lookupFail.errors.join(' '), /fail-closed/);
});

const SCHENGEN_ENTRY = {
  visa_listed: true,
  visa_status: 'exempt',
  gnrl_pspt_visa_cn: '솅겐국가 최종 출국일(단속일) 기준으로 이전 180일 이내 90일간',
};

test('schengen rolling-window visa phrases pass at official 90 days', () => {
  const phrases = [
    '180일 중 90일 무비자 체류 가능',
    '180일 기간 내 최대 90일 무비자',
    '180일 이내 최대 90일 무비자 체류',
    '180일 동안 최대 90일간 무비자',
    '최근 180일 중 최대 90일까지 무비자',
    'Visa-free: 90 days within 180 days for Korean passport holders',
    '90 days in any 180-day period, visa-free entry',
  ];
  for (const phrase of phrases) {
    const guide = completeGuide('schengen-ok');
    guide.categories.visa.advice = `사증면제 90일 — ${phrase}`;
    assert.equal(findOfficialEntryConflicts(guide, SCHENGEN_ENTRY).length, 0, phrase);
  }

  const multi = completeGuide('schengen-multiline');
  multi.categories.visa.advice = '무비자·사증면제 90일 (본문 상세 참고)';
  multi.categories.transport.advice =
    '입국 후 체류: 180일 중 90일 무비자 규정을 지켜야 합니다. 초과 시 과태료.';
  assert.equal(findOfficialEntryConflicts(multi, SCHENGEN_ENTRY).length, 0);

  const crossLine = completeGuide('schengen-cross');
  crossLine.categories.visa.advice = '무비자 체류 요약은 아래 비자 안내를 확인하세요';
  crossLine.categories.safety.advice = '180일 기간 내 최대 90일 무비자 초과 시 입국 거절 위험이 있습니다.';
  assert.equal(findOfficialEntryConflicts(crossLine, SCHENGEN_ENTRY).length, 0);

  const afterKeywordRolling = [
    '무비자(180일 중 90일)',
    '무비자로 180일 이내 최대 90일',
    '사증면제: 180일 내 90일',
    '사증면제: 180일 기간 내 90일',
    '무비자 체류(최근 180일 중 90일)',
    'Visa-free (90 days within 180 days)',
    'Visa-free: 180 days ... 90 days for Korean passport holders',
  ];
  for (const phrase of afterKeywordRolling) {
    const guide = completeGuide('schengen-after-kw');
    guide.categories.visa.advice = phrase;
    assert.equal(findOfficialEntryConflicts(guide, SCHENGEN_ENTRY).length, 0, phrase);
  }
});

const OSLO_ENTRY = {
  visa_listed: true,
  visa_status: 'exempt',
  gnrl_pspt_visa_cn: '180일 중 90일',
};

test('oslo rolling-window official term parses stay days as 90 not 180', () => {
  const okGuide = completeGuide('oslo');
  okGuide.categories.visa.advice = '한국 여권 무비자 90일 체류 가능';
  assert.equal(findOfficialEntryConflicts(okGuide, OSLO_ENTRY).length, 0);

  const rollingOfficials = [
    '180일 중 90일',
    '180일 중 90일간',
    '180일 이내 90일',
    '180일 내 90일',
    '180일 기간 중 90일',
    '최초 입국일 기준 180일 중 90일',
    '6개월 중 90일',
    '90 days within 180 days',
    '90 days in any 180-day period',
    'up to 90 days in any 180 days',
  ];
  for (const official of rollingOfficials) {
    const guide = completeGuide('oslo-rolling');
    guide.categories.visa.advice = '무비자 90일 체류';
    assert.equal(
      findOfficialEntryConflicts(guide, { ...OSLO_ENTRY, gnrl_pspt_visa_cn: official }).length,
      0,
      official,
    );
  }

  for (const badAdvice of ['무비자 30일 체류', '무비자 180일 체류 가능']) {
    const bad = completeGuide('oslo-bad');
    bad.categories.visa.advice = badAdvice;
    const conflicts = findOfficialEntryConflicts(bad, OSLO_ENTRY);
    assert.ok(conflicts.length > 0, badAdvice);
    assert.match(conflicts.join(' '), /visa-free days (30|180) != official 90/);
  }
});

test('simple official stay strings still parse as before', () => {
  const cases = [
    { official: '90일간', body: '무비자 90일' },
    { official: '90일', body: '무비자 90일' },
    { official: '30일', body: '무비자 30일' },
    { official: '90 days', body: 'visa-free 90 days' },
    { official: '최대 90일', body: '무비자 최대 90일' },
  ];
  for (const { official, body } of cases) {
    const guide = completeGuide('simple');
    guide.categories.visa.advice = body;
    assert.equal(
      findOfficialEntryConflicts(guide, {
        visa_listed: true,
        visa_status: 'exempt',
        gnrl_pspt_visa_cn: official,
      }).length,
      0,
      official,
    );
  }
});

test('schengen wrong stay length still conflicts with official 90 days', () => {
  const badPhrases = [
    '180일 무비자 체류 가능',
    '무비자 180일 체류 가능',
    '최대 180일 무비자',
    '180-day visa-free stay for Koreans',
  ];
  for (const phrase of badPhrases) {
    const guide = completeGuide('schengen-bad');
    guide.categories.visa.advice = phrase;
    const conflicts = findOfficialEntryConflicts(guide, SCHENGEN_ENTRY);
    assert.ok(conflicts.length > 0, phrase);
    assert.match(conflicts.join(' '), /visa-free days 180 != official 90/i);
  }
});

test('visa stay scan ignores itinerary and accommodation max-day phrases', () => {
  const guide = completeGuide('schengen');
  guide.categories.visa.advice = 'ok 사증면제 90일';
  guide.categories.map_poi.advice = '근교 여행은 최대 3일 코스로 잡으면 좋아요';
  guide.categories.accommodation.advice = '성수기에는 최대 2일 전까지 무료 취소';
  const entry = { visa_listed: true, visa_status: 'exempt', gnrl_pspt_visa_cn: '90일간' };
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: guide,
      previousGuide: completeGuide('old'),
      todayIso: '2026-12-28',
      countryEntry: entry,
    }).ok,
    true,
  );
  const visaConflict = completeGuide('bad-visa');
  visaConflict.categories.visa.advice = '무비자 체류는 최대 15일까지 가능';
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: visaConflict,
      previousGuide: completeGuide('old'),
      todayIso: '2026-12-28',
      countryEntry: entry,
    }).ok,
    false,
  );
});

test('refresh run insert row maps log fields for cooldown persistence', () => {
  const log = buildPlannerRefreshRunLog({
    mode: 'apply',
    startedAt: '2026-12-28T00:00:00Z',
    finishedAt: '2026-12-28T01:00:00Z',
    selected: [{ placeId: 'paris', reason: 'core_overdue' }],
    results: [{ placeId: 'paris', validation: 'fail', archived: false, updated: false, keptExisting: true }],
    applyEnabled: true,
    cronEnabled: false,
  });
  const row = buildPlannerRefreshRunInsertRow(log);
  assert.equal(row.mode, 'apply');
  assert.equal(row.apply_enabled, true);
  assert.equal(row.results[0].validation, 'fail');
  assert.equal(row.summary.failed, 1);
});

test('recent validation failures stay out of the daily selection cap', () => {
  const rows = [row('repeat-fail', '2020-01-01T00:00:00Z'), row('ok-longtail', '2020-02-01T00:00:00Z')];
  const failureMap = buildRefreshFailureCooldownMap(
    [
      {
        finished_at: '2026-12-27T12:00:00Z',
        results: [{ placeId: 'repeat-fail', validation: 'fail' }],
      },
    ],
    { now: NOW },
  );
  assert.equal(isPlaceInRefreshFailureCooldown('repeat-fail', failureMap, { now: NOW }), true);
  const selected = selectPlannerRefreshTargets({
    rows,
    corePlaceIds: [],
    refreshFailureCooldown: failureMap,
    now: NOW,
    limit: 10,
  }).selected.map((item) => item.placeId);
  assert.ok(!selected.includes('repeat-fail'));
  assert.ok(selected.includes('ok-longtail'));
});

test('empty slugs keep default target selection; explicit slugs override due rules', () => {
  const rows = [
    row('paris', '2026-04-10T00:00:00Z'),
    row('jeju', '2026-12-01T00:00:00Z'),
    row('fukuoka', '2026-12-01T00:00:00Z'),
    row('hwacheon', '2026-12-01T00:00:00Z'),
  ];
  const corePlaceIds = ['paris', 'hwacheon'];
  const visitOverduePlaceIds = ['osaka'];
  const baseArgs = { rows, corePlaceIds, visitOverduePlaceIds, now: NOW, limit: 10 };

  const emptyParsed = parsePlannerRefreshSlugList('');
  assert.equal(emptyParsed.explicit, false);
  assert.deepEqual(emptyParsed.slugs, []);

  const defaultSel = selectPlannerRefreshTargets(baseArgs);
  const defaultAgain = selectPlannerRefreshTargets(baseArgs);
  assert.deepEqual(
    defaultSel.selected.map((item) => item.placeId),
    defaultAgain.selected.map((item) => item.placeId),
  );
  assert.ok(defaultSel.selected.some((item) => item.placeId === 'paris'));

  const { slugs, explicit } = parsePlannerRefreshSlugList('hwacheon,jeju,fukuoka');
  assert.equal(explicit, true);
  const catalog = new Set(['hwacheon', 'jeju', 'fukuoka', 'paris']);
  const explicitSel = selectPlannerRefreshTargetsBySlugs({
    slugs,
    rows,
    corePlaceIds,
    catalogHasSlug: (id) => catalog.has(id),
  });
  assert.deepEqual(explicitSel.selected.map((item) => item.placeId), ['hwacheon', 'jeju', 'fukuoka']);
  assert.equal(explicitSel.selected.every((item) => item.reason === 'explicit_slug'), true);
  assert.equal(explicitSel.selected.some((item) => item.placeId === 'paris'), false);

  const withUnknown = selectPlannerRefreshTargetsBySlugs({
    slugs: ['jeju', 'totally-unknown-slug'],
    rows,
    catalogHasSlug: (id) => catalog.has(id),
  });
  assert.deepEqual(withUnknown.selected.map((item) => item.placeId), ['jeju']);
  assert.equal(withUnknown.skipped.length, 1);
  assert.equal(withUnknown.skipped[0].slug, 'totally-unknown-slug');

  const tooMany = Array.from({ length: MAX_EXPLICIT_SLUGS + 1 }, (_, i) => `slug-${i}`).join(',');
  assert.throws(() => parsePlannerRefreshSlugList(tooMany), /exceeds max 10/);
});

function plannerRefreshBaseCatalogFromTravelSpots() {
  const travelSpotsList = JSON.parse(
    readFileSync(new URL('../../src/pages/Home/data/travelSpots-list.json', import.meta.url), 'utf8'),
  );
  const map = new Map();
  for (const spot of travelSpotsList || []) {
    const slug = String(spot?.slug || '').toLowerCase();
    if (slug) map.set(slug, spot);
  }
  return map;
}

test('explicit slugs hwacheon,jeju,fukuoka resolve hub promo catalog like /place/hwacheon/planner', () => {
  const rows = [
    row('hwacheon', '2026-12-01T00:00:00Z'),
    row('jeju', '2026-12-01T00:00:00Z'),
    row('fukuoka', '2026-12-01T00:00:00Z'),
  ];
  const { slugs } = parsePlannerRefreshSlugList('hwacheon,jeju,fukuoka');
  const baseCatalog = plannerRefreshBaseCatalogFromTravelSpots();
  assert.equal(baseCatalog.has('hwacheon'), false);
  assert.equal(baseCatalog.has('jeju'), true);
  assert.equal(baseCatalog.has('fukuoka'), true);
  const catalog = augmentPlannerRefreshCatalogForExplicitSlugs(baseCatalog, slugs);
  assert.ok(catalog.has('hwacheon'));
  const sel = selectPlannerRefreshTargetsBySlugs({
    slugs,
    rows,
    corePlaceIds: ['hwacheon'],
    catalogHasSlug: (id) => catalog.has(id),
  });
  assert.deepEqual(sel.selected.map((item) => item.placeId), ['hwacheon', 'jeju', 'fukuoka']);
  const body = buildCatalogToolkitInvokeBody('hwacheon', catalog.get('hwacheon'), 'ko');
  assert.equal(body.locationName, '화천');
  assert.equal(body.country, '대한민국');
  assert.equal(body.lat, 38.1063);
  assert.equal(body.lng, 127.7082);
});

test('workflow has daily schedule apply and dispatch dry-run defaults', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planner-periodic-refresh.yml', import.meta.url), 'utf8');
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /^\s+slugs:/m);
  assert.match(workflow, /--slugs "\$SLUGS_RAW"/);
  assert.match(workflow, /cron: '40 18 \* \* \*'/);
  assert.match(workflow, /^\s+schedule:/m);
  assert.doesNotMatch(workflow, /PLANNER_REFRESH_CRON_ENABLED/);
  assert.match(workflow, /inputs:\s*\n\s*mode:/m);
  assert.match(workflow, /PLANNER_REFRESH_TOKEN:/);
  assert.match(
    workflow,
    /PLANNER_REFRESH_APPLY: \$\{\{ \(github\.event_name == 'schedule' \|\| github\.event\.inputs\.mode == 'apply'\)/,
  );
  assert.match(workflow, /schedule" \]; then[\s\S]*MODE="apply"[\s\S]*LIMIT=10/);
  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(edge, /buildToolkitPrompts/);
  assert.match(edge, /GEMINI_WRITE_TRY_ORDER/);
  const models = readFileSync(new URL('../../supabase/functions/_shared/geminiModelPolicy.js', import.meta.url), 'utf8');
  assert.match(models, /GEMINI_WRITE = "gemini-3.8-flash"/);
});

test('apply path blocks missing batch token before fetch', () => {
  assert.throws(() => requirePlannerRefreshToken({}), /PLANNER_REFRESH_TOKEN unset/);
});

test('execution limit clamps to daily cap of 10', () => {
  assert.equal(resolvePlannerRefreshExecutionLimit(undefined), 5);
  assert.equal(resolvePlannerRefreshExecutionLimit(5), 5);
  assert.equal(resolvePlannerRefreshExecutionLimit(25), 10);
});

test('CLI rejects non-numeric --limit before Supabase reads', () => {
  const scriptPath = new URL('../../scripts/planner-periodic-refresh.mjs', import.meta.url).pathname;
  const run = spawnSync(process.execPath, [scriptPath, '--dry-run', '--limit', 'hwacheon,jeju,fukuoka'], {
  cwd: new URL('../..', import.meta.url).pathname,
    encoding: 'utf8',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /limit은 숫자여야 해요/);
  assert.match(run.stderr, /--slugs/);
});

test('workflow rejects non-numeric dispatch limit before planner refresh script', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planner-periodic-refresh.yml', import.meta.url), 'utf8');
  assert.match(workflow, /limit은 숫자여야 해요\. 장소는 slugs 칸에 넣어 주세요/);
  assert.match(workflow, /숫자만\(1~10, 비우면 5\)\. 장소 slug는 slugs 칸/);
  assert.doesNotMatch(workflow, /LIMIT=10\s*\n\s*fi[\s\S]*-gt 10.*LIMIT=10/m);
});

test('edge headers include refresh token and supabase apikey without logging token value', () => {
  const headers = buildPlannerRefreshEdgeHeaders({ token: 'batch-secret', supabaseKey: 'anon-key' });
  assert.equal(headers['x-planner-refresh-token'], 'batch-secret');
  assert.equal(headers.apikey, 'anon-key');
  assert.equal(headers.Authorization, 'Bearer anon-key');
});

test('mapPlannerRefreshEdgeResult covers success, keptExisting validation fail, and network errors', () => {
  const pass = mapPlannerRefreshEdgeResult({
    placeId: 'paris',
    reason: 'core_overdue',
    previousLength: 120,
    hadExisting: true,
    response: { ok: true, status: 200 },
    data: { success: true, essentialGuide: completeGuide('fresh-body') },
  });
  assert.equal(pass.validation, 'pass');
  assert.equal(pass.updated, true);
  assert.equal(pass.archived, true);
  assert.equal(pass.keptExisting, false);

  const kept = mapPlannerRefreshEdgeResult({
    placeId: 'cairo',
    reason: 'core_overdue',
    previousLength: 200,
    hadExisting: true,
    response: { ok: true, status: 200 },
    data: { success: false, keptExisting: true, error: 'length dropped' },
  });
  assert.equal(kept.validation, 'fail');
  assert.equal(kept.keptExisting, true);
  assert.equal(kept.updated, false);
  assert.equal(kept.error, 'length dropped');

  const rejectedBody = completeGuide('reject-body');
  rejectedBody.categories.visa.advice = '무비자 90일 체류';
  const rejected = mapPlannerRefreshEdgeResult({
    placeId: 'da-nang',
    reason: 'core_overdue',
    previousLength: 3442,
    hadExisting: true,
    response: { ok: true, status: 200 },
    data: {
      success: false,
      keptExisting: true,
      error: 'official entry conflict: visa-free days 90 != official 45',
      essentialGuide: rejectedBody,
      nextLength: 4100,
      validationExcerpt: '무비자 90일 체류',
    },
  });
  assert.equal(rejected.nextLength, 4100);
  assert.equal(rejected.validationExcerpt, '무비자 90일 체류');
  assert.notEqual(rejected.nextLength, rejected.previousLength);

  const net = mapPlannerRefreshEdgeResult({
    placeId: 'osaka',
    reason: 'visit_overdue',
    previousLength: 50,
    fetchError: 'fetch failed',
  });
  assert.equal(net.validation, 'fail');
  assert.equal(net.error, 'fetch failed');
  assert.equal(net.keptExisting, true);

  const cached = mapPlannerRefreshEdgeResult({
    placeId: 'tokyo',
    reason: 'core_overdue',
    previousLength: 200,
    hadExisting: true,
    response: { ok: true, status: 200 },
    data: { success: true, cached: true, essentialGuide: completeGuide('cached') },
  });
  assert.equal(cached.validation, 'fail');
  assert.equal(cached.updated, false);
  assert.equal(cached.keptExisting, true);
  assert.equal(cached.error, 'cached_response_not_refreshed');
});

test('runPlannerRefreshApplyBatch invokes sequentially and respects MAX_DAILY_LIMIT selection cap', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    const placeId = JSON.parse(init.body).placeId;
    if (placeId === 'fail-place') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: false, keptExisting: true, error: 'validation failed' }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, essentialGuide: completeGuide(placeId) }),
    };
  };
  const catalog = new Map([
    ['paris', { slug: 'paris', name: '파리', country: '프랑스', lat: 48.8, lng: 2.3 }],
    ['fail-place', { slug: 'fail-place', name: '실패', country: '프랑스' }],
  ]);
  const targets = [
    { placeId: 'paris', reason: 'core_overdue', locale: 'ko', current: { present: true, length: 10 } },
    { placeId: 'fail-place', reason: 'incomplete', locale: 'ko', current: { present: false, length: 0 } },
  ];
  const results = await runPlannerRefreshApplyBatch({
    targets,
    catalog,
    fetchImpl,
    supabaseUrl: 'https://example.supabase.co',
    supabaseKey: 'anon-key',
    token: 'batch-secret',
  });
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /update-place-toolkit$/);
  assert.equal(calls[0].headers['x-planner-refresh-token'], 'batch-secret');
  assert.equal(calls[0].body.placeId, 'paris');
  assert.equal(results[0].validation, 'pass');
  assert.equal(results[1].keptExisting, true);
  const body = buildCatalogToolkitInvokeBody('paris', catalog.get('paris'), 'ko');
  assert.equal(body.locationName, '파리');
});

test('persistPlannerRefreshRun stores apply payload for cooldown reads', async () => {
  const inserts = [];
  const supabase = {
    from(table) {
      assert.equal(table, 'place_toolkit_refresh_runs');
      return {
        insert(row) {
          inserts.push(row);
          return Promise.resolve({ error: null });
        },
      };
    },
  };
  const log = buildPlannerRefreshRunLog({
    mode: 'apply',
    startedAt: '2026-12-28T00:00:00Z',
    finishedAt: '2026-12-28T00:05:00Z',
    selected: [{ placeId: 'paris', reason: 'core_overdue' }],
    results: [
      {
        placeId: 'paris',
        slug: 'paris',
        reason: 'core_overdue',
        validation: 'pass',
        archived: true,
        updated: true,
        keptExisting: false,
        previousLength: 100,
        nextLength: 120,
      },
    ],
    applyEnabled: true,
    cronEnabled: true,
  });
  await persistPlannerRefreshRun(supabase, log);
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].mode, 'apply');
  assert.equal(inserts[0].cron_enabled, true);
  assert.equal(inserts[0].results[0].nextLength, 120);
});

test('apply exit code is 1 only after failed refresh summary and script exits post-report', async () => {
  const failedLog = buildPlannerRefreshRunLog({
    mode: 'apply',
    startedAt: '2026-12-28T00:00:00Z',
    finishedAt: '2026-12-28T00:05:00Z',
    selected: [{ placeId: 'paris', reason: 'core_overdue' }],
    results: [{ placeId: 'paris', validation: 'fail', archived: false, updated: false, keptExisting: true }],
    applyEnabled: true,
  });
  assert.equal(failedLog.summary.failed, 1);
  assert.equal(resolvePlannerRefreshApplyExitCode({ mode: 'apply', log: failedLog }), 1);
  assert.equal(resolvePlannerRefreshApplyExitCode({ mode: 'dry_run', log: failedLog }), 0);
  const okLog = buildPlannerRefreshRunLog({
    mode: 'apply',
    startedAt: '2026-12-28T00:00:00Z',
    finishedAt: '2026-12-28T00:05:00Z',
    selected: [{ placeId: 'paris', reason: 'core_overdue' }],
    results: [{ placeId: 'paris', validation: 'pass', archived: true, updated: true, keptExisting: false }],
    applyEnabled: true,
  });
  assert.equal(resolvePlannerRefreshApplyExitCode({ mode: 'apply', log: okLog }), 0);

  const script = readFileSync(
    new URL('../../scripts/planner-periodic-refresh.mjs', import.meta.url),
    'utf8',
  );
  const reportIdx = script.indexOf('writeFileSync(args.report, report)');
  const exitIdx = script.indexOf('process.exit(exitCode)');
  assert.ok(reportIdx > 0 && exitIdx > reportIdx, 'apply should exit only after report is written');
  assert.match(script, /resolvePlannerRefreshApplyExitCode/);
  assert.match(script, /--slugs/);
  assert.match(script, /selectPlannerRefreshTargetsBySlugs/);

  const inserts = [];
  const supabase = {
    from(table) {
      assert.equal(table, 'place_toolkit_refresh_runs');
      return {
        insert(row) {
          inserts.push(row);
          return Promise.resolve({ error: null });
        },
      };
    },
  };
  await persistPlannerRefreshRun(supabase, failedLog);
  assert.equal(inserts.length, 1);
  assert.equal(resolvePlannerRefreshApplyExitCode({ mode: 'apply', log: failedLog }), 1);
});

const PLANNER_VALIDATE_TODAY = '2026-12-30';
const TH_COUNTRY_ENTRY = {
  country_iso2: 'TH',
  visa_listed: true,
  visa_status: 'exempt',
  gnrl_pspt_visa_cn: '90일',
};
const ES_COUNTRY_ENTRY = {
  country_iso2: 'ES',
  visa_listed: true,
  visa_status: 'exempt',
  gnrl_pspt_visa_cn: '90일',
};
const BO_UYUNI_NOT_EXEMPT = {
  visa_listed: true,
  visa_status: 'not_exempt',
  gnrl_pspt_visa_cn: 'X',
};

const CHIANG_MAI_FIXED_VISA_ADVICE = `**필수 준비물 및 비자 규정**
- 무비자: 한국 여권 소지자는 관광 목적 입국 시 90일 무비자 체류 가능
- 여권 잔여 유효기간 6개월 이상 필수
- 태국 디지털 입국카드(TDAC)는 한국인을 포함한 모든 비태국 국적자가 입국 전 제출해야 해요. 도착일을 포함해 3일 이내에 https://tdac.immigration.go.th 에서 작성하고, 수수료는 없어요. 예전 종이 입국신고서를 대신하는 절차라서 면제가 아니에요.
- 태국 관광세는 2026-12-15 태국 정부 의결 기준으로 아직 징수 전이에요.`;

const UYUNI_FIXED_VISA_ADVICE = `**볼리비아 비자 및 입국 필수 준비물**
- 한국 일반여권은 관광 목적이면 볼리비아 비자 없이 입국할 수 있어요. 2025-12-02부터 시행됐어요.
- 체류 가능 일수는 외교부 0404가 관광 목적 90일, 주한 볼리비아 대사관 FAQ가 최초 최대 30일이라고 해서 서로 달라요.`;

function plannerFixtureGuide(overrides = {}) {
  const guide = completeGuide('fixture');
  if (overrides.visaAdvice != null) guide.categories.visa.advice = overrides.visaAdvice;
  if (overrides.preTravel != null) guide.categories.pre_travel = overrides.preTravel;
  return guide;
}

test('planner refresh rules A/B reject stale TDAC exemption and past planned years', () => {
  const prev = completeGuide('old');

  const oldChiang = plannerFixtureGuide({
    visaAdvice: '사전 온라인 입국신고서나 관광세는 현재 한국인 대상으로는 면제됨',
  });
  const oldChiangFail = validatePlannerRefreshGuide({
    nextGuide: oldChiang,
    previousGuide: prev,
    todayIso: PLANNER_VALIDATE_TODAY,
    countryEntry: TH_COUNTRY_ENTRY,
    countryIso2: 'TH',
  });
  assert.equal(oldChiangFail.ok, false);
  assert.match(oldChiangFail.errors.join(' '), /thailand tdac exemption claim/i);

  const oldChiangEn = plannerFixtureGuide({
    visaAdvice:
      'The online arrival form and tourist fee are currently waived for Korean passport holders.',
  });
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: oldChiangEn,
      previousGuide: prev,
      todayIso: PLANNER_VALIDATE_TODAY,
      countryIso2: 'TH',
      countryEntry: TH_COUNTRY_ENTRY,
    }).ok,
    false,
  );

  const oldSant = plannerFixtureGuide({
    preTravel: [
      { title: '스페인 입국 준비 (2025년 ETIAS 도입 예정 확인)', cost: '약 €7 (도입 시)' },
    ],
  });
  const oldSantFail = validatePlannerRefreshGuide({
    nextGuide: oldSant,
    previousGuide: prev,
    todayIso: PLANNER_VALIDATE_TODAY,
    countryEntry: ES_COUNTRY_ENTRY,
  });
  assert.equal(oldSantFail.ok, false);
  assert.match(oldSantFail.errors.join(' '), /stale planned year: 2025/i);

  for (const title of [
    'Spain entry prep (ETIAS expected in 2025)',
    'Spain prep (ETIAS planned for 2025)',
  ]) {
    const enTitle = plannerFixtureGuide({ preTravel: [{ title, cost: 'TBD' }] });
    assert.equal(
      validatePlannerRefreshGuide({
        nextGuide: enTitle,
        previousGuide: prev,
        todayIso: PLANNER_VALIDATE_TODAY,
        countryEntry: ES_COUNTRY_ENTRY,
      }).ok,
      false,
    );
  }

  const oldUyuni = plannerFixtureGuide({
    visaAdvice: '도착 비자(VOA)는 현금(USD) 결제. 볼리비아 관광비자 온라인 신청 필요.',
    preTravel: [{ title: '볼리비아 관광비자 온라인 신청 (Sworn Statement)', cost: '약 $100~130(도착비자)' }],
  });
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: oldUyuni,
      previousGuide: prev,
      todayIso: PLANNER_VALIDATE_TODAY,
      countryEntry: BO_UYUNI_NOT_EXEMPT,
    }).ok,
    true,
  );
});

test('planner refresh rules A/B accept corrected copy and guard false positives', () => {
  const prev = completeGuide('old');

  const fixedChiang = plannerFixtureGuide({
    visaAdvice: CHIANG_MAI_FIXED_VISA_ADVICE,
    preTravel: [{ title: '태국 디지털 입국카드(TDAC) 작성', cost: '무료' }],
  });
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: fixedChiang,
      previousGuide: prev,
      todayIso: PLANNER_VALIDATE_TODAY,
      countryEntry: TH_COUNTRY_ENTRY,
      countryIso2: 'TH',
    }).ok,
    true,
  );

  const fixedSant = plannerFixtureGuide({
    preTravel: [{ title: '스페인 입국 준비 (ETIAS 시행 전)', cost: '현재 미시행' }],
  });
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: fixedSant,
      previousGuide: prev,
      todayIso: PLANNER_VALIDATE_TODAY,
      countryEntry: ES_COUNTRY_ENTRY,
    }).ok,
    true,
  );

  const fixedUyuni = plannerFixtureGuide({
    visaAdvice: UYUNI_FIXED_VISA_ADVICE,
    preTravel: [{ title: '볼리비아 관광 목적 무사증 입국 확인', cost: '관광 목적 비자 수수료 없음' }],
  });
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: fixedUyuni,
      previousGuide: prev,
      todayIso: PLANNER_VALIDATE_TODAY,
      countryEntry: null,
    }).ok,
    true,
  );

  const uyuniBoConflict = validatePlannerRefreshGuide({
    nextGuide: fixedUyuni,
    previousGuide: prev,
    todayIso: PLANNER_VALIDATE_TODAY,
    countryEntry: BO_UYUNI_NOT_EXEMPT,
  });
  assert.equal(uyuniBoConflict.ok, false);
  assert.match(uyuniBoConflict.errors.join(' '), /not_exempt/i);

  const fpCases = [
    { guide: plannerFixtureGuide({ visaAdvice: 'TDAC는 모든 비태국 국적자에게 의무이며 면제가 아니에요.' }), iso2: 'TH' },
    { guide: plannerFixtureGuide({ visaAdvice: 'TDAC submission is required; it is not waived.' }), iso2: 'TH' },
    { guide: plannerFixtureGuide({ visaAdvice: '수수료는 없어요.' }), iso2: 'TH' },
    {
      guide: plannerFixtureGuide({ preTravel: [{ title: '2026년 ETIAS 도입 예정', cost: 'TBD' }] }),
      entry: ES_COUNTRY_ENTRY,
    },
    {
      guide: plannerFixtureGuide({ preTravel: [{ title: '2027년 ETIAS 시행 예정', cost: 'TBD' }] }),
      entry: ES_COUNTRY_ENTRY,
    },
    { guide: plannerFixtureGuide({ visaAdvice: '2025-12-02부터 시행됐어요.' }) },
    { guide: plannerFixtureGuide({ visaAdvice: '여권 유효기간은 스페인 출국 예정일 기준으로 최소 3개월' }) },
    {
      guide: plannerFixtureGuide({ visaAdvice: '입국신고서 면제 대상입니다.' }),
      entry: ES_COUNTRY_ENTRY,
      iso2: 'ES',
    },
  ];
  for (const item of fpCases) {
    assert.equal(
      validatePlannerRefreshGuide({
        nextGuide: item.guide,
        previousGuide: prev,
        todayIso: PLANNER_VALIDATE_TODAY,
        countryEntry: item.entry ?? null,
        countryIso2: item.iso2 ?? null,
      }).ok,
      true,
    );
  }

  const rejectCases = [
    { guide: plannerFixtureGuide({ visaAdvice: 'TDAC는 한국인에게 면제' }), iso2: 'TH' },
    { guide: plannerFixtureGuide({ visaAdvice: '디지털 입국카드 작성 필요 없음' }), iso2: 'TH' },
    { guide: plannerFixtureGuide({ preTravel: [{ title: '2025년 ETIAS 시행 예정', cost: 'TBD' }] }) },
    { guide: plannerFixtureGuide({ visaAdvice: 'ETIAS expected in 2025 for Spain entry.' }) },
    { guide: plannerFixtureGuide({ visaAdvice: 'ETIAS planned for 2025 — check before travel.' }) },
  ];
  for (const item of rejectCases) {
    assert.equal(
      validatePlannerRefreshGuide({
        nextGuide: item.guide,
        previousGuide: prev,
        todayIso: PLANNER_VALIDATE_TODAY,
        countryIso2: item.iso2 ?? null,
        countryEntry: item.iso2 === 'TH' ? TH_COUNTRY_ENTRY : ES_COUNTRY_ENTRY,
      }).ok,
      false,
    );
  }
});

test('rule C merges previous pre_travel when new generation returns an empty array', () => {
  const previous = completeGuide('prev');
  previous.categories.visa.advice = 'prev visa body';
  previous.categories.pre_travel = [{ title: 'TDAC 작성', url: 'https://tdac.example', cost: '무료' }];

  const nextEmpty = completeGuide('next');
  nextEmpty.categories.visa.advice = 'next visa body';
  nextEmpty.categories.pre_travel = [];

  const merged = mergePlannerPreTravelFromPrevious(nextEmpty, previous);
  assert.equal(merged.preTravelMerged, true);
  assert.deepEqual(merged.guide.categories.pre_travel, previous.categories.pre_travel);
  assert.equal(merged.guide.categories.visa.advice, 'next visa body');

  const nextMissing = completeGuide('next-missing');
  nextMissing.categories.visa.advice = 'next missing pre_travel';
  delete nextMissing.categories.pre_travel;
  const mergedMissing = mergePlannerPreTravelFromPrevious(nextMissing, previous);
  assert.equal(mergedMissing.preTravelMerged, true);
  assert.deepEqual(mergedMissing.guide.categories.pre_travel, previous.categories.pre_travel);

  const nextHasItems = completeGuide('next-items');
  nextHasItems.categories.pre_travel = [{ title: '새 항목', url: 'https://new.example', cost: '€7' }];
  const keptNew = mergePlannerPreTravelFromPrevious(nextHasItems, previous);
  assert.equal(keptNew.preTravelMerged, false);
  assert.deepEqual(keptNew.guide.categories.pre_travel, nextHasItems.categories.pre_travel);

  const bothEmpty = mergePlannerPreTravelFromPrevious(
    { ...completeGuide('empty-next'), categories: { ...completeGuide('empty-next').categories, pre_travel: [] } },
    { ...completeGuide('empty-prev'), categories: { ...completeGuide('empty-prev').categories, pre_travel: [] } },
  );
  assert.equal(bothEmpty.preTravelMerged, false);
  assert.deepEqual(bothEmpty.guide.categories.pre_travel, []);
});

test('rule C does not apply when planner validation rules A or B reject the row', () => {
  const prev = completeGuide('old');
  const stale = plannerFixtureGuide({
    visaAdvice: '사전 온라인 입국신고서나 관광세는 현재 한국인 대상으로는 면제됨',
    preTravel: [{ title: 'keep-me', cost: '무료' }],
  });
  const validation = validatePlannerRefreshGuide({
    nextGuide: stale,
    previousGuide: prev,
    todayIso: PLANNER_VALIDATE_TODAY,
    countryIso2: 'TH',
    countryEntry: TH_COUNTRY_ENTRY,
  });
  assert.equal(validation.ok, false);
  const mergeIfWeIgnoredValidation = mergePlannerPreTravelFromPrevious(stale, prev);
  assert.equal(mergeIfWeIgnoredValidation.preTravelMerged, false);

  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  const batchIdx = edge.indexOf('if (isBatchRefresh)');
  const failIdx = edge.indexOf('if (!refreshValidation.ok)', batchIdx);
  const mergeIdx = edge.indexOf('mergePlannerPreTravelFromPrevious', failIdx);
  const upsertIdx = edge.indexOf('.upsert({', mergeIdx);
  assert.ok(failIdx > 0 && mergeIdx > failIdx && upsertIdx > mergeIdx);
});

test('batch validation failure returns before archive or place_toolkit upsert', () => {
  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  const batchIdx = edge.indexOf('if (isBatchRefresh)');
  const failIdx = edge.indexOf('if (!refreshValidation.ok)', batchIdx);
  const archiveIdx = edge.indexOf('await archivePlannerRowBeforeRefresh', failIdx);
  const upsertIdx = edge.indexOf('.upsert({', archiveIdx);
  assert.ok(failIdx > 0 && archiveIdx > failIdx, 'validation fail must precede archive');
  assert.ok(upsertIdx > archiveIdx, 'upsert must follow archive on success path');
  const failBlockEnd = edge.indexOf('if (existingRow)', failIdx);
  const failBlock = edge.slice(failIdx, failBlockEnd > failIdx ? failBlockEnd : failIdx + 400);
  assert.match(failBlock, /keptExisting:\s*true/);
  assert.match(failBlock, /validationExcerpt/);
  assert.match(failBlock, /nextLength:\s*failedNextLength/);
  assert.doesNotMatch(failBlock, /archivePlannerRowBeforeRefresh/);
  assert.doesNotMatch(failBlock, /\.upsert\(/);
});

const GU_ENTRY_45 = {
  visa_listed: true,
  visa_status: 'exempt',
  gnrl_pspt_visa_cn: '45일',
};

const VN_ENTRY_45 = {
  visa_listed: true,
  visa_status: 'exempt',
  gnrl_pspt_visa_cn: '45일',
};

function visaAdviceGuide(advice) {
  const guide = completeGuide('visa-case');
  guide.categories.visa.advice = advice;
  return guide;
}

test('guam and phu-quoc allow conditional second visa-free days; sapa blocks wrong 90', () => {
  const guamEstaOk =
    '괌-북마리아나 무비자 45일. [@ESTA@] 발급 시 최대 90일 체류 가능';
  assert.equal(findOfficialEntryConflicts(visaAdviceGuide(guamEstaOk), GU_ENTRY_45, 'guam').length, 0);

  const guam90Bare = '대한민국 여권 소지자는 무비자 90일 체류 가능';
  assert.ok(findOfficialEntryConflicts(visaAdviceGuide(guam90Bare), GU_ENTRY_45, 'guam').length > 0);

  const phuQuocBoth =
    '베트남 전 지역 45일 무비자 체류 가능. 푸꾸옥 직항편 이용 후 섬 내에만 체류할 경우 30일 무비자 특례 적용';
  assert.equal(findOfficialEntryConflicts(visaAdviceGuide(phuQuocBoth), VN_ENTRY_45, 'phu-quoc').length, 0);

  const phuQuoc30Bare = '무비자 30일 체류 가능합니다';
  assert.ok(findOfficialEntryConflicts(visaAdviceGuide(phuQuoc30Bare), VN_ENTRY_45, 'phu-quoc').length > 0);

  const sapaWrong90 = '관광 목적 시 최대 90일간 무비자 입국 가능';
  assert.ok(findOfficialEntryConflicts(visaAdviceGuide(sapaWrong90), VN_ENTRY_45, 'sapa').length > 0);

  const sapaEvOk =
    '무비자 45일. 더 오래 머물려면 최대 90일 전자비자(e-Visa) 신청이 필요합니다';
  assert.equal(findOfficialEntryConflicts(visaAdviceGuide(sapaEvOk), VN_ENTRY_45, 'sapa').length, 0);

  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: visaAdviceGuide(guamEstaOk),
      previousGuide: completeGuide(),
      todayIso: '2026-12-28',
      countryEntry: GU_ENTRY_45,
      placeSlug: 'guam',
    }).ok,
    true,
  );
});

test('vietnam and myanmar visa phrases: e-visa max days are not visa-free; real wrong days still fail', () => {
  const daNang =
    '사증면제: 45일. 최대 45일까지 무비자 체류 가능. 45일을 초과하면 사전 E-비자(최대 90일) 신청이 필요해요.';
  assert.equal(findOfficialEntryConflicts(visaAdviceGuide(daNang), VN_ENTRY_45, 'da-nang').length, 0);

  const hanoi =
    '한국인은 사증면제로 최대 45일간 체류할 수 있어요. 더 오래 머무르려면 E-visa로 최대 90 days 연장이 가능합니다.';
  assert.equal(findOfficialEntryConflicts(visaAdviceGuide(hanoi), VN_ENTRY_45, 'hanoi').length, 0);

  const bagan =
    '미얀마 입국은 사전 E-비자(e-Visa) 온라인 신청이 필요해요. 체류 가능 기간: 최대 28일.';
  const MM_ENTRY_28 = {
    visa_listed: true,
    visa_status: 'exempt',
    gnrl_pspt_visa_cn: '28일',
  };
  assert.equal(findOfficialEntryConflicts(visaAdviceGuide(bagan), MM_ENTRY_28, 'bagan').length, 0);

  const wrongKr90 = '대한민국 여권 소지자는 관광 목적으로 무비자 90일 체류 가능';
  assert.ok(findOfficialEntryConflicts(visaAdviceGuide(wrongKr90), VN_ENTRY_45, 'da-nang').length > 0);

  const wrongMixed =
    '무비자 45일까지 가능. 단, 사증면제 없이 visa-free 90 days 체류 시 입국 거절될 수 있음';
  const conflictsMixed = findOfficialEntryConflicts(visaAdviceGuide(wrongMixed), VN_ENTRY_45, 'hanoi');
  assert.ok(conflictsMixed.some((c) => /visa-free days 90 != official 45/.test(c)));

  const valWrong = validatePlannerRefreshGuide({
    nextGuide: visaAdviceGuide('무비자 90일 체류 가능'),
    previousGuide: completeGuide(),
    todayIso: '2026-12-28',
    countryEntry: VN_ENTRY_45,
    placeSlug: 'da-nang',
  });
  assert.equal(valWrong.ok, false);
  assert.match(valWrong.errors.join(' '), /visa-free days 90 != official 45/);
});
