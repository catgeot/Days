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
