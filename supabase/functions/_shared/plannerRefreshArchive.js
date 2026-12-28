import { PLANNER_REFRESH_ARCHIVE_REASON } from './plannerRefreshFlags.js';

export function buildPlannerRefreshArchiveRow(row, options = {}) {
  const { archivedAt = new Date().toISOString(), supersededBy = null } = options;
  if (!row || typeof row !== 'object') {
    throw new Error('archive source row required');
  }
  const { id: _omitId, ...rest } = row;
  return {
    ...rest,
    archived_at: archivedAt,
    archive_reason: PLANNER_REFRESH_ARCHIVE_REASON,
    superseded_by: supersededBy,
  };
}

export function buildPlannerRefreshRollbackPatch(archiveRow) {
  if (!archiveRow || typeof archiveRow !== 'object') {
    throw new Error('archive row required');
  }
  return {
    essential_guide: archiveRow.essential_guide ?? null,
    essential_guide_en: archiveRow.essential_guide_en ?? null,
    toolkit_updated_at: archiveRow.toolkit_updated_at ?? null,
    name_ko: archiveRow.name_ko ?? null,
    name_en: archiveRow.name_en ?? null,
  };
}

/**
 * @param {{ supersededBy?: string | null }} [options]
 */
export async function archivePlannerRowBeforeRefresh(supabase, placeId, options = {}) {
  const { supersededBy = null } = options;
  const { data: row, error: selErr } = await supabase
    .from('place_toolkit')
    .select('*')
    .eq('place_id', placeId)
    .maybeSingle();
  if (selErr) throw new Error(`archive lookup failed: ${selErr.message}`);
  if (!row) return { archived: false, reason: 'no existing row' };

  const payload = buildPlannerRefreshArchiveRow(row, { supersededBy });
  const { error: insErr } = await supabase.from('place_toolkit_archive').insert(payload);
  if (insErr) throw new Error(`archive insert failed: ${insErr.message}`);
  return { archived: true, archive_reason: PLANNER_REFRESH_ARCHIVE_REASON, place_id: placeId };
}

export async function rollbackPlannerRowFromArchive(supabase, placeId) {
  const { data: archiveRow, error: selErr } = await supabase
    .from('place_toolkit_archive')
    .select('*')
    .eq('place_id', placeId)
    .eq('archive_reason', PLANNER_REFRESH_ARCHIVE_REASON)
    .order('archived_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (selErr) throw new Error(`rollback lookup failed: ${selErr.message}`);
  if (!archiveRow) throw new Error(`rollback archive missing: ${placeId}`);
  const patch = buildPlannerRefreshRollbackPatch(archiveRow);
  const { error: updErr } = await supabase.from('place_toolkit').update(patch).eq('place_id', placeId);
  if (updErr) throw new Error(`rollback update failed: ${updErr.message}`);
  return { rolledBack: true, place_id: placeId };
}
