export function buildPlannerRefreshRunLog({
  mode,
  startedAt,
  finishedAt = null,
  selected = [],
  results = [],
  applyEnabled = false,
  cronEnabled = false,
  model = 'gemini-3.8-flash',
} = {}) {
  const passed = results.filter((row) => row.validation === 'pass').length;
  const failed = results.filter((row) => row.validation === 'fail').length;
  const archived = results.filter((row) => row.archived === true).length;
  const updated = results.filter((row) => row.updated === true).length;
  const kept = results.filter((row) => row.keptExisting === true).length;
  return {
    type: 'planner-periodic-refresh',
    mode,
    applyEnabled: Boolean(applyEnabled),
    cronEnabled: Boolean(cronEnabled),
    model,
    startedAt,
    finishedAt,
    selected: selected.map((row) => ({
      placeId: row.placeId,
      reason: row.reason,
      updatedAt: row.updatedAt ?? null,
      shape: row.shape ?? null,
    })),
    summary: {
      selected: selected.length,
      passed,
      failed,
      archived,
      updated,
      keptExisting: kept,
    },
    results,
  };
}

export function formatPlannerRefreshRunLog(log) {
  return JSON.stringify(log);
}

export function buildPlannerRefreshRunInsertRow(log) {
  return {
    started_at: log.startedAt,
    finished_at: log.finishedAt,
    mode: log.mode,
    selected: log.selected,
    results: log.results,
    summary: log.summary,
    apply_enabled: Boolean(log.applyEnabled),
    cron_enabled: Boolean(log.cronEnabled),
  };
}

export async function persistPlannerRefreshRun(supabase, log) {
  const { error } = await supabase
    .from('place_toolkit_refresh_runs')
    .insert(buildPlannerRefreshRunInsertRow(log));
  if (error) {
    throw new Error(`place_toolkit_refresh_runs insert failed: ${error.message}`);
  }
}
