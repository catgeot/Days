-- 외교부 입국허가요건(EntranceVisaService2) + 여행경보(TravelAlarmService2) 국가별 캐시 (PR-A)

CREATE TABLE IF NOT EXISTS public.country_entry_info (
  country_iso2 TEXT PRIMARY KEY,
  country_nm TEXT,
  country_eng_nm TEXT,
  gnrl_pspt_visa_yn TEXT,
  gnrl_pspt_visa_cn TEXT,
  visa_status TEXT NOT NULL DEFAULT 'unknown',
  nvisa_entry_evdc_cn TEXT,
  visa_remark TEXT,
  visa_listed BOOLEAN NOT NULL DEFAULT false,
  alarms JSONB NOT NULL DEFAULT '[]'::jsonb,
  alarm_listed BOOLEAN NOT NULL DEFAULT false,
  visa_synced_at TIMESTAMPTZ,
  alarm_synced_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT country_entry_info_visa_status_check CHECK (
    visa_status IN ('exempt', 'not_exempt', 'unknown')
  )
);

CREATE INDEX IF NOT EXISTS idx_country_entry_info_synced_at
  ON public.country_entry_info (synced_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_country_entry_info_visa_listed
  ON public.country_entry_info (visa_listed)
  WHERE visa_listed = true;

CREATE INDEX IF NOT EXISTS idx_country_entry_info_alarm_listed
  ON public.country_entry_info (alarm_listed)
  WHERE alarm_listed = true;

ALTER TABLE public.country_entry_info ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "country_entry_info_select_anon" ON public.country_entry_info;
CREATE POLICY "country_entry_info_select_anon"
  ON public.country_entry_info FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON public.country_entry_info TO anon, authenticated;
GRANT ALL ON public.country_entry_info TO service_role;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.country_entry_info FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';