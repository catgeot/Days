import {
  PLANNER_REFRESH_CORE_MONTHS,
  PLANNER_REFRESH_DAILY_LIMIT,
  PLANNER_REFRESH_LONGTAIL_MONTHS,
} from './plannerRefreshFlags.js';
import { isPlaceInRefreshFailureCooldown } from './plannerRefreshRunCooldown.js';

export const MAX_DAILY_LIMIT = 10;
export const MAX_EXPLICIT_SLUGS = 10;
import {
  PLANNER_REFRESH_EMPTY_PLACE_IDS,
  PLANNER_REFRESH_INCOMPLETE_PLACE_IDS,
} from './plannerRefreshCorePlaces.js';

function normId(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function parseTime(value) {
  const ms = Date.parse(String(value ?? ''));
  return Number.isFinite(ms) ? ms : NaN;
}

export function addCalendarMonths(isoOrMs, months) {
  const date = new Date(typeof isoOrMs === 'number' ? isoOrMs : parseTime(isoOrMs));
  if (!Number.isFinite(date.getTime())) return null;
  const next = new Date(date.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

export function isPlannerRefreshDue({ updatedAt, isCore, now = new Date() }) {
  const updatedMs = parseTime(updatedAt);
  if (!Number.isFinite(updatedMs)) return true;
  const months = isCore ? PLANNER_REFRESH_CORE_MONTHS : PLANNER_REFRESH_LONGTAIL_MONTHS;
  const dueAt = addCalendarMonths(updatedMs, months);
  if (!dueAt) return true;
  return dueAt.getTime() <= new Date(now).getTime();
}

function guideColumnHasContent(value) {
  if (value == null) return false;
  if (typeof value === 'string') {
    const t = value.trim();
    return t !== '' && t !== '{}' && t !== 'null' && t !== '[]';
  }
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

export function classifyPlannerRowShape(row) {
  if (!row) return 'missing';
  const ko = row.essential_guide;
  const en = row.essential_guide_en;
  const koHas = guideColumnHasContent(ko);
  const enHas = guideColumnHasContent(en);
  if (!koHas && !enHas) return 'empty';
  if (!koHas && enHas) return 'english_only';
  if (Array.isArray(ko)) return 'array_wrap';
  if (ko && typeof ko === 'object' && ko['0'] && typeof ko['0'] === 'object' && !ko.categories) {
    return 'zero_key_wrap';
  }
  return 'ok';
}

function rowUpdatedAt(row) {
  return row?.toolkit_updated_at ?? row?.created_at ?? null;
}

function compareOldest(a, b) {
  const aMs = parseTime(rowUpdatedAt(a.row) ?? a.updatedAt);
  const bMs = parseTime(rowUpdatedAt(b.row) ?? b.updatedAt);
  const aSafe = Number.isFinite(aMs) ? aMs : 0;
  const bSafe = Number.isFinite(bMs) ? bMs : 0;
  if (aSafe !== bSafe) return aSafe - bSafe;
  return String(a.placeId).localeCompare(String(b.placeId));
}

/**
 * 우선순위:
 * 1 핵심 기한 초과
 * 2 불완전 4행 + 빈 플래너 3곳
 * 3 방문 중 기한 초과
 * 4 오래된 롱테일
 */
export function selectPlannerRefreshTargets({
  rows = [],
  corePlaceIds = [],
  incompletePlaceIds = PLANNER_REFRESH_INCOMPLETE_PLACE_IDS,
  emptyPlaceIds = PLANNER_REFRESH_EMPTY_PLACE_IDS,
  visitOverduePlaceIds = [],
  refreshFailureCooldown = null,
  now = new Date(),
  limit = PLANNER_REFRESH_DAILY_LIMIT,
} = {}) {
  const core = new Set((corePlaceIds || []).map(normId).filter(Boolean));
  const incomplete = new Set((incompletePlaceIds || []).map(normId).filter(Boolean));
  const empty = new Set((emptyPlaceIds || []).map(normId).filter(Boolean));
  const visitOverdue = new Set((visitOverduePlaceIds || []).map(normId).filter(Boolean));
  const byId = new Map();
  for (const row of rows || []) {
    const id = normId(row?.place_id);
    if (id) byId.set(id, row);
  }

  const picked = [];
  const seen = new Set();
  const push = (placeId, reason, extra = {}) => {
    const id = normId(placeId);
    if (!id || seen.has(id)) return;
    if (isPlaceInRefreshFailureCooldown(id, refreshFailureCooldown, { now })) return;
    seen.add(id);
    const row = byId.get(id) ?? null;
    picked.push({
      placeId: id,
      reason,
      isCore: core.has(id),
      updatedAt: rowUpdatedAt(row),
      shape: classifyPlannerRowShape(row),
      row,
      ...extra,
    });
  };

  const coreOverdue = [];
  for (const id of core) {
    const row = byId.get(id);
    if (!row) continue;
    if (isPlannerRefreshDue({ updatedAt: rowUpdatedAt(row), isCore: true, now })) {
      coreOverdue.push({ placeId: id, row, updatedAt: rowUpdatedAt(row) });
    }
  }
  coreOverdue.sort(compareOldest);
  for (const item of coreOverdue) push(item.placeId, 'core_overdue');

  for (const id of incomplete) {
    const row = byId.get(id);
    const shape = classifyPlannerRowShape(row);
    if (!row || shape !== 'ok') push(id, 'incomplete');
  }
  for (const id of empty) {
    const row = byId.get(id);
    if (!row || classifyPlannerRowShape(row) === 'empty' || classifyPlannerRowShape(row) === 'missing') {
      push(id, 'empty_planner');
    }
  }

  const visitRows = [];
  for (const id of visitOverdue) {
    const row = byId.get(id);
    if (!row) continue;
    const due = isPlannerRefreshDue({
      updatedAt: rowUpdatedAt(row),
      isCore: core.has(id),
      now,
    });
    if (due) visitRows.push({ placeId: id, row, updatedAt: rowUpdatedAt(row) });
  }
  visitRows.sort(compareOldest);
  for (const item of visitRows) push(item.placeId, 'visit_overdue');

  const longtail = [];
  for (const [id, row] of byId) {
    if (seen.has(id) || core.has(id)) continue;
    longtail.push({ placeId: id, row, updatedAt: rowUpdatedAt(row) });
  }
  longtail.sort(compareOldest);
  for (const item of longtail) {
    if (
      !isPlannerRefreshDue({
        updatedAt: item.updatedAt,
        isCore: false,
        now,
      })
    ) {
      continue;
    }
    push(item.placeId, 'longtail_oldest');
  }

  const requested =
    Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.floor(Number(limit)) : PLANNER_REFRESH_DAILY_LIMIT;
  const cap = Math.min(requested, MAX_DAILY_LIMIT);
  return {
    selected: picked.slice(0, cap),
    queued: picked,
    counts: {
      coreOverdue: coreOverdue.length,
      incomplete: [...incomplete].length,
      empty: [...empty].length,
      visitOverdue: visitRows.length,
      longtail: longtail.length,
      queued: picked.length,
    },
  };
}

export function parsePlannerRefreshSlugList(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { slugs: [], explicit: false };
  const slugs = trimmed
    .split(',')
    .map((part) => normId(part))
    .filter(Boolean);
  if (slugs.length > MAX_EXPLICIT_SLUGS) {
    throw new Error(`explicit slug list exceeds max ${MAX_EXPLICIT_SLUGS}`);
  }
  return { slugs, explicit: true };
}

/**
 * workflow_dispatch slugs 입력 — 주기·만료·cooldown 무시, 카탈로그에 없는 slug는 건너뜀.
 */
export function selectPlannerRefreshTargetsBySlugs({
  slugs = [],
  rows = [],
  corePlaceIds = [],
  catalogHasSlug = () => true,
} = {}) {
  const core = new Set((corePlaceIds || []).map(normId).filter(Boolean));
  const byId = new Map();
  for (const row of rows || []) {
    const id = normId(row?.place_id);
    if (id) byId.set(id, row);
  }
  const picked = [];
  const skipped = [];
  for (const slug of slugs || []) {
    const id = normId(slug);
    if (!id) continue;
    if (!catalogHasSlug(id)) {
      skipped.push({ slug: id, reason: 'unknown_slug' });
      continue;
    }
    const row = byId.get(id) ?? null;
    picked.push({
      placeId: id,
      reason: 'explicit_slug',
      isCore: core.has(id),
      updatedAt: rowUpdatedAt(row),
      shape: classifyPlannerRowShape(row),
      row,
    });
  }
  return {
    selected: picked,
    queued: picked,
    skipped,
    counts: {
      explicit: picked.length,
      skipped: skipped.length,
      queued: picked.length,
    },
  };
}
