-- T-89 플래너 주기 갱신 안전장치.
-- 운영 DB에 직접 적용하지 말 것. 대표님/비서실장 GO 뒤에만 적용.

ALTER TABLE public.place_toolkit_archive DROP CONSTRAINT IF EXISTS place_toolkit_archive_place_id_key;

ALTER TABLE public.place_toolkit_archive
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS archive_reason TEXT,
  ADD COLUMN IF NOT EXISTS superseded_by TEXT,
  ADD COLUMN IF NOT EXISTS essential_guide_en JSONB;

ALTER TABLE public.place_toolkit_archive
  ALTER COLUMN id SET DEFAULT gen_random_uuid();

CREATE INDEX IF NOT EXISTS idx_place_toolkit_archive_place_reason_archived
  ON public.place_toolkit_archive (place_id, archive_reason, archived_at DESC);

CREATE TABLE IF NOT EXISTS public.place_toolkit_refresh_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  mode TEXT NOT NULL,
  selected JSONB NOT NULL DEFAULT '[]'::jsonb,
  results JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  apply_enabled BOOLEAN NOT NULL DEFAULT false,
  cron_enabled BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.place_toolkit_visit_overdue (
  place_id TEXT PRIMARY KEY,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  toolkit_updated_at TIMESTAMPTZ
);

ALTER TABLE public.place_toolkit_refresh_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_toolkit_visit_overdue ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.place_toolkit_refresh_runs TO service_role;
GRANT ALL ON public.place_toolkit_visit_overdue TO service_role;

REVOKE ALL ON TABLE public.place_toolkit_refresh_runs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.place_toolkit_visit_overdue FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
