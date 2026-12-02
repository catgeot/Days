-- DRAFT — production manual review only (do not run from CI/agents).
-- Purpose: clear stale Aconcagua place_videos cache polluted with Argentina-only vlogs.
-- Related fix: placeVideoRelevance filter + anchored YouTube queries (Edge deploy required).

-- === VERIFY (read-only) ===
SELECT
  place_id,
  jsonb_array_length(videos) AS video_count,
  last_updated,
  last_error,
  videos->0->>'id' AS first_id,
  videos->0->>'title' AS first_title
FROM public.place_videos
WHERE place_id = 'aconcagua';

-- === UPDATE (apply only after Edge relevance filter is deployed) ===
BEGIN;
UPDATE public.place_videos
SET
  videos = '[]'::jsonb,
  last_error = 'relevance_rescan',
  fail_count = 0,
  next_retry_at = NULL,
  last_updated = NOW()
WHERE place_id = 'aconcagua';
COMMIT;

-- === ROLLBACK (restore prior row — run in same session if UPDATE was wrong) ===
-- Replace :backup_videos with jsonb from VERIFY snapshot before UPDATE.
-- BEGIN;
-- UPDATE public.place_videos
-- SET videos = :backup_videos::jsonb, last_error = NULL, next_retry_at = NULL, last_updated = :backup_last_updated
-- WHERE place_id = 'aconcagua';
-- COMMIT;

-- === POST-VERIFY ===
SELECT place_id, jsonb_array_length(videos), last_error FROM public.place_videos WHERE place_id = 'aconcagua';