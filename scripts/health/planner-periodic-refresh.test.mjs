import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  isPlannerRefreshApplyEnabled,
  isPlannerRefreshCronEnabled,
  resolvePlannerRefreshMode,
} from '../../supabase/functions/_shared/plannerRefreshFlags.js';
import { resolvePlannerRefreshBatchAuth } from '../../supabase/functions/_shared/plannerRefreshAuth.js';
import {
  buildPlannerRefreshCorePlaceSet,
  listMonthlyPickSlugs,
} from '../../supabase/functions/_shared/plannerRefreshCorePlaces.js';
import {
  classifyPlannerRowShape,
  isPlannerRefreshDue,
  selectPlannerRefreshTargets,
} from '../../supabase/functions/_shared/plannerRefreshSelect.js';
import {
  findOfficialEntryConflicts,
  findPastDeadlineSentences,
  validatePlannerRefreshGuide,
} from '../../supabase/functions/_shared/plannerRefreshValidate.js';
import {
  buildPlannerRefreshArchiveRow,
  buildPlannerRefreshRollbackPatch,
} from '../../supabase/functions/_shared/plannerRefreshArchive.js';
import { buildPlannerRefreshRunLog } from '../../supabase/functions/_shared/plannerRefreshLog.js';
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
});

test('batch auth is fail-closed and does not use admin user tokens', () => {
  const req = { headers: { get: (name) => (name === 'x-planner-refresh-token' ? 'batch-secret' : '') } };
  assert.equal(resolvePlannerRefreshBatchAuth(req, {}).ok, false);
  assert.equal(resolvePlannerRefreshBatchAuth(req, { PLANNER_REFRESH_TOKEN: 'other' }).ok, false);
  assert.equal(resolvePlannerRefreshBatchAuth(req, { PLANNER_REFRESH_TOKEN: 'batch-secret' }).ok, true);
  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(edge, /resolvePlannerRefreshBatchAuth/);
  assert.match(edge, /planner refresh apply disabled/);
  assert.doesNotMatch(edge, /TOOLKIT_ADMIN_USER_IDS.*=.*PLANNER_REFRESH/);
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
    row('mauritius', '2026-04-09T00:00:00Z'),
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
    limit: 20,
  }).selected.filter((item) => item.reason === 'longtail_oldest');
  assert.equal(longtail[0].placeId, 'mauritius');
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

test('workflow stays dispatch-only and prompt/model files stay wired', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planner-periodic-refresh.yml', import.meta.url), 'utf8');
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /# schedule:/);
  assert.doesNotMatch(workflow, /^\s+schedule:/m);
  assert.match(workflow, /PLANNER_REFRESH_APPLY: ''/);
  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(edge, /buildToolkitPrompts/);
  assert.match(edge, /GEMINI_WRITE_TRY_ORDER/);
  const models = readFileSync(new URL('../../supabase/functions/_shared/geminiModelPolicy.js', import.meta.url), 'utf8');
  assert.match(models, /GEMINI_WRITE = "gemini-3.8-flash"/);
});
