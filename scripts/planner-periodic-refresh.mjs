#!/usr/bin/env node
/**
 * 플래너 주기 갱신 배치.
 * 기본은 dry-run(읽기만). 운영 쓰기는 --apply 와 PLANNER_REFRESH_APPLY=on 이 함께일 때만.
 *
 *   npm run planner:refresh
 *   npm run planner:refresh -- --limit 5 --report /tmp/planner-refresh-dry-run.md
 */
import { createClient } from '@supabase/supabase-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { toolkitPromptToday } from '../supabase/functions/_shared/toolkitPromptDate.js';
import {
  PLANNER_REFRESH_MODEL,
  isPlannerRefreshApplyEnabled,
  resolvePlannerRefreshCronEnabled,
  resolvePlannerRefreshMode,
} from '../supabase/functions/_shared/plannerRefreshFlags.js';
import { augmentPlannerRefreshCatalogForExplicitSlugs } from '../supabase/functions/_shared/plannerRefreshCatalog.js';
import { buildPlannerRefreshCorePlaceSet } from '../supabase/functions/_shared/plannerRefreshCorePlaces.js';
import {
  parsePlannerRefreshSlugList,
  selectPlannerRefreshTargets,
  selectPlannerRefreshTargetsBySlugs,
} from '../supabase/functions/_shared/plannerRefreshSelect.js';
import { buildRefreshFailureCooldownMap } from '../supabase/functions/_shared/plannerRefreshRunCooldown.js';
import {
  listPlannerRefreshValidationPlan,
  plannerGuideTextLength,
  validatePlannerRefreshGuide,
} from '../supabase/functions/_shared/plannerRefreshValidate.js';
import {
  buildPlannerRefreshRunLog,
  formatPlannerRefreshRunLog,
  persistPlannerRefreshRun,
} from '../supabase/functions/_shared/plannerRefreshLog.js';
import {
  requirePlannerRefreshToken,
  resolvePlannerRefreshApplyExitCode,
  resolvePlannerRefreshExecutionLimit,
  runPlannerRefreshApplyBatch,
} from '../supabase/functions/_shared/plannerRefreshApply.js';
import { resolveCountryEntryIso } from '../src/data/countryEntryIso.js';
import travelSpotsList from '../src/pages/Home/data/travelSpots-list.json' with { type: 'json' };
import { citiesData } from '../src/pages/Home/data/citiesData.js';

const SUPABASE_URL = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/$/, '');
const SUPABASE_KEY = String(
  process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    '',
).trim();
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const LIMIT_ARG_MESSAGE = 'limit은 숫자여야 해요. 장소는 --slugs에 넣어 주세요.';

function parseLimitCliValue(raw) {
  const value = raw === undefined || raw === null ? '' : String(raw).trim();
  if (!value) {
    fail(`--limit requires a value. ${LIMIT_ARG_MESSAGE}`);
  }
  if (!/^\d+$/.test(value)) {
    fail(LIMIT_ARG_MESSAGE);
  }
  return Number(value);
}

function parseArgs(argv) {
  const out = {
    apply: false,
    limit: null,
    report: '',
    trigger: 'cli',
    slugs: '',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') out.apply = true;
    else if (arg === '--dry-run') out.apply = false;
    else if (arg === '--limit') {
      out.limit = parseLimitCliValue(argv[++i]);
    } else if (arg === '--report') out.report = String(argv[++i] || '');
    else if (arg === '--trigger') out.trigger = String(argv[++i] || 'cli');
    else if (arg === '--slugs') out.slugs = String(argv[++i] ?? '');
  }
  return out;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function catalogBySlug() {
  const map = new Map();
  for (const spot of travelSpotsList || []) {
    if (spot?.slug) map.set(String(spot.slug).toLowerCase(), spot);
  }
  for (const city of citiesData || []) {
    const slug = String(city?.slug || '').toLowerCase();
    if (slug && !map.has(slug)) map.set(slug, city);
  }
  map.set('almaty', {
    slug: 'almaty',
    name: '알마티',
    name_en: 'Almaty',
    country: '카자흐스탄',
    country_en: 'Kazakhstan',
    lat: 43.222,
    lng: 76.8512,
  });
  map.set('yanggu', {
    slug: 'yanggu',
    name: '양구',
    name_en: 'Yanggu',
    country: '한국',
    country_en: 'South Korea',
  });
  map.set('kings-canyon', {
    slug: 'kings-canyon',
    name: '킹스캐니언',
    name_en: 'Kings Canyon',
    country: '미국',
    country_en: 'United States',
  });
  return map;
}

function resolveTopViewedSlugs(statsRows, catalog) {
  const slugs = [];
  const seen = new Set();
  for (const row of statsRows || []) {
    const raw = String(row?.place_id || '').trim();
    if (!raw) continue;
    const lower = raw.toLowerCase();
    let slug = catalog.has(lower) ? lower : '';
    if (!slug) {
      for (const spot of catalog.values()) {
        const keys = [spot.slug, spot.name, spot.name_en, ...(spot.searchKeys || [])]
          .map((v) => String(v || '').trim().toLowerCase())
          .filter(Boolean);
        if (keys.includes(lower) || keys.includes(raw)) {
          slug = String(spot.slug).toLowerCase();
          break;
        }
      }
    }
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    slugs.push(slug);
    if (slugs.length >= 50) break;
  }
  return slugs;
}

async function fetchAll(supabase, table, select, extra) {
  const pageSize = 1000;
  const rows = [];
  for (let from = 0; from < 20000; from += pageSize) {
    let query = supabase.from(table).select(select).range(from, from + pageSize - 1);
    if (typeof extra === 'function') query = extra(query);
    const { data, error } = await query;
    if (error) throw new Error(`${table} read failed: ${error.message}`);
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

async function fetchVisitOverdue(supabase) {
  const { data, error } = await supabase.from('place_toolkit_visit_overdue').select('place_id');
  if (error) return [];
  return (data || []).map((row) => row.place_id).filter(Boolean);
}

function countryIso2ForPlace(placeId, catalog) {
  const meta = catalog.get(placeId) || {};
  const resolution = resolveCountryEntryIso({
    slug: placeId,
    country: meta.country,
    countryEn: meta.country_en,
  });
  return resolution?.iso2 ?? null;
}

function countryEntryForPlace(placeId, catalog, entryByIso) {
  const iso2 = countryIso2ForPlace(placeId, catalog);
  if (!iso2) return null;
  return entryByIso.get(iso2) || null;
}

function summarizeGuide(row) {
  if (!row) return { present: false, locale: null, length: 0, keys: [] };
  const ko = row.essential_guide;
  const en = row.essential_guide_en;
  const guide = ko && typeof ko === 'object' ? ko : en && typeof en === 'object' ? en : null;
  const locale = ko ? 'ko' : en ? 'en' : null;
  const keys = guide && !Array.isArray(guide) ? Object.keys(guide) : Array.isArray(guide) ? ['<array>'] : [];
  return {
    present: Boolean(guide),
    locale,
    length: plannerGuideTextLength(guide),
    keys,
  };
}

function renderMarkdownReport({ todayIso, mode, core, selection, samples, log, applyResults = null }) {
  const isApply = mode === 'apply';
  const title = isApply
    ? `플래너 주기 갱신 적용 결과 (${todayIso})`
    : `플래너 주기 갱신 드라이런 비교 (${todayIso})`;
  const lines = [
    `# ${title}`,
    '',
    `- 모드: ${mode}`,
    `- 모델: ${PLANNER_REFRESH_MODEL} (기존 update-place-toolkit 경로, 프롬프트 유지)`,
    `- 핵심 묶음: ${core.slugs.length}곳 (월별 ${core.sources.monthly.length} · 홍보 ${core.sources.promo.length} · 축제지역 ${core.sources.festivalRegions.length} · 사이트추천 ${core.sources.siteRecommended.length} · 조회상위 ${core.sources.topViewed.length})`,
    `- 핵심 기한 초과: ${selection.counts.coreOverdue}곳`,
    `- 선정 대기열: ${selection.counts.queued}곳 · 이번 실행 ${samples.length}곳`,
    `- 운영 쓰기: ${isApply ? 'update-place-toolkit Edge 순차 호출' : '하지 않음'}`,
    '',
    `## ${isApply ? '적용' : '드라이런'} ${samples.length}곳`,
    '',
  ];
  const resultByPlace = new Map((applyResults || []).map((row) => [row.placeId, row]));
  samples.forEach((sample, index) => {
    const outcome = resultByPlace.get(sample.placeId);
    lines.push(`### ${index + 1}. ${sample.placeId}`);
    lines.push(`- 선정 이유: ${sample.reason}`);
    lines.push(`- 핵심 여부: ${sample.isCore ? '핵심(6개월)' : '롱테일(1년)'}`);
    lines.push(`- 현재 toolkit_updated_at: ${sample.updatedAt || '행 없음'}`);
    lines.push(`- 현재 본문: locale=${sample.current.locale || '없음'} · length=${sample.current.length} · shape=${sample.shape}`);
    lines.push(`- 현재 본문 검증: ${sample.currentValidation.ok ? '통과' : `실패 (${sample.currentValidation.errors.join('; ')})`}`);
    if (outcome) {
      lines.push(
        `- 실행 결과: validation=${outcome.validation} · archived=${outcome.archived} · updated=${outcome.updated} · keptExisting=${outcome.keptExisting} · length ${outcome.previousLength}→${outcome.nextLength}`,
      );
      if (outcome.error) lines.push(`- 오류: ${outcome.error}`);
      if (outcome.validationExcerpt) {
        lines.push(`- 검증 실패 시 생성 본문(비자·발췌):`);
        lines.push('```');
        lines.push(outcome.validationExcerpt);
        lines.push('```');
      }
    } else {
      lines.push(`- 예상 변경: 기존 update-place-toolkit 프롬프트로 ${sample.locale} 본문 재생성. 검증 실패 시 기존 본문 유지.`);
    }
    lines.push(
      `- 검증 항목: 필수 칸(${sample.validationPlan.requiredFields.join(', ')}) · 길이(${sample.validationPlan.lengthDrop}) · 지난 날짜 예정 문장(< ${sample.validationPlan.pastDeadlineBefore}) · 지난 연도 제도 예정(< ${sample.validationPlan.stalePlannedYearBefore}년) · 태국 TDAC 면제 주장(${sample.validationPlan.thailandTdacExemption}) · 공식 입국 충돌(${sample.validationPlan.officialEntry ? JSON.stringify(sample.validationPlan.officialEntry) : '해당 없음'})`,
    );
    lines.push(`- 보관: 갱신 전 place_toolkit_archive (archive_reason=periodic-refresh)`);
    lines.push('');
  });
  lines.push('## 실행 로그 요약');
  lines.push('');
  lines.push('```json');
  lines.push(formatPlannerRefreshRunLog(log));
  lines.push('```');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    fail('Need SUPABASE_URL/VITE_SUPABASE_URL and anon or service key for read-only dry-run');
  }

  const mode = resolvePlannerRefreshMode({ applyRequested: args.apply, env: process.env });
  if (args.apply && mode !== 'apply') {
    fail('apply requested but PLANNER_REFRESH_APPLY is not on — refusing writes');
  }

  const startedAt = new Date().toISOString();
  const todayIso = toolkitPromptToday();
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let catalog = catalogBySlug();
  const toolkitRows = await fetchAll(
    supabase,
    'place_toolkit',
    'place_id, essential_guide, essential_guide_en, toolkit_updated_at, created_at, name_ko, name_en',
  );
  const { data: statsRows, error: statsErr } = await supabase
    .from('place_stats')
    .select('place_id, total_score')
    .order('total_score', { ascending: false })
    .limit(80);
  if (statsErr) throw new Error(`place_stats read failed: ${statsErr.message}`);
  const entryRows = await fetchAll(
    supabase,
    'country_entry_info',
    'country_iso2, visa_status, gnrl_pspt_visa_cn, visa_listed',
  );
  const visitOverduePlaceIds = await fetchVisitOverdue(supabase);
  let refreshFailureCooldown = null;
  try {
    const { data: refreshRuns, error: runsErr } = await supabase
      .from('place_toolkit_refresh_runs')
      .select('started_at, finished_at, results')
      .order('finished_at', { ascending: false, nullsFirst: false })
      .limit(30);
    if (!runsErr) {
      refreshFailureCooldown = buildRefreshFailureCooldownMap(refreshRuns || [], { now: new Date() });
    }
  } catch {
    refreshFailureCooldown = null;
  }
  const topViewed = resolveTopViewedSlugs(statsRows, catalog);
  const core = buildPlannerRefreshCorePlaceSet({ topViewedPlaceIds: topViewed });
  const executionLimit = resolvePlannerRefreshExecutionLimit(args.limit);
  let explicitSlugList;
  try {
    explicitSlugList = parsePlannerRefreshSlugList(args.slugs);
  } catch (slugError) {
    fail(slugError?.message || String(slugError));
  }
  let selection;
  if (explicitSlugList.explicit) {
    catalog = augmentPlannerRefreshCatalogForExplicitSlugs(catalog, explicitSlugList.slugs);
    selection = selectPlannerRefreshTargetsBySlugs({
      slugs: explicitSlugList.slugs,
      rows: toolkitRows,
      corePlaceIds: core.slugs,
      catalogHasSlug: (id) => catalog.has(id),
    });
    for (const skip of selection.skipped || []) {
      console.error(
        JSON.stringify({
          event: 'planner_refresh_slug_skipped',
          slug: skip.slug,
          reason: skip.reason,
        }),
      );
    }
  } else {
    selection = selectPlannerRefreshTargets({
      rows: toolkitRows,
      corePlaceIds: core.slugs,
      visitOverduePlaceIds,
      refreshFailureCooldown,
      now: new Date(),
      limit: executionLimit,
    });
  }
  const samples = selection.selected.map((item) => {
    const entry = countryEntryForPlace(item.placeId, catalog, new Map(entryRows.map((row) => [row.country_iso2, row])));
    const previous = item.row?.essential_guide ?? item.row?.essential_guide_en ?? null;
    const countryIso2 = countryIso2ForPlace(item.placeId, catalog);
    const currentValidation = previous
      ? validatePlannerRefreshGuide({
          nextGuide: previous,
          previousGuide: previous,
          todayIso,
          countryEntry: entry,
          countryIso2,
          placeSlug: item.placeId,
        })
      : { ok: false, errors: ['no current body'] };
    return {
      ...item,
      locale: item.row?.essential_guide ? 'ko' : item.row?.essential_guide_en ? 'en' : 'ko',
      current: summarizeGuide(item.row),
      currentValidation,
      validationPlan: listPlannerRefreshValidationPlan(previous, todayIso, entry, countryIso2),
    };
  });

  let applyResults = null;
  const finishedAt = () => new Date().toISOString();

  if (mode === 'apply') {
    if (!SUPABASE_SERVICE_ROLE_KEY) {
      fail('apply mode requires SUPABASE_SERVICE_ROLE_KEY to persist refresh runs');
    }
    let refreshToken;
    try {
      refreshToken = requirePlannerRefreshToken(process.env);
    } catch (tokenError) {
      fail(tokenError?.message || String(tokenError));
    }
    const invokeKey = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_KEY;
    applyResults = await runPlannerRefreshApplyBatch({
      targets: samples,
      catalog,
      fetchImpl: fetch,
      supabaseUrl: SUPABASE_URL,
      supabaseKey: invokeKey,
      token: refreshToken,
    });
  }

  const log = buildPlannerRefreshRunLog({
    mode,
    startedAt,
    finishedAt: finishedAt(),
    selected: samples,
    results:
      mode === 'apply'
        ? applyResults
        : samples.map((sample) => ({
            placeId: sample.placeId,
            slug: sample.placeId,
            reason: sample.reason,
            validation: 'planned',
            archived: false,
            updated: false,
            keptExisting: true,
          })),
    applyEnabled: isPlannerRefreshApplyEnabled(process.env),
    cronEnabled: resolvePlannerRefreshCronEnabled({ trigger: args.trigger, env: process.env }),
    model: PLANNER_REFRESH_MODEL,
  });

  if (mode === 'apply') {
    const persistClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    try {
      await persistPlannerRefreshRun(persistClient, log);
    } catch (persistError) {
      console.error(
        JSON.stringify({
          event: 'planner_refresh_run_persist_failed',
          error: persistError?.message || String(persistError),
        }),
      );
      fail(persistError?.message || String(persistError));
    }
    console.log(
      JSON.stringify({
        event: 'planner_refresh_apply_summary',
        mode,
        selected: log.summary.selected,
        passed: log.summary.passed,
        failed: log.summary.failed,
        updated: log.summary.updated,
        keptExisting: log.summary.keptExisting,
      }),
    );
  }

  const report = renderMarkdownReport({
    todayIso,
    mode,
    core,
    selection,
    samples,
    log,
    applyResults,
  });
  console.log(report);
  if (args.report) {
    mkdirSync(dirname(args.report), { recursive: true });
    writeFileSync(args.report, report);
  }

  const exitCode = resolvePlannerRefreshApplyExitCode({ mode, log });
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}

main().catch((error) => {
  fail(error?.message || String(error));
});
