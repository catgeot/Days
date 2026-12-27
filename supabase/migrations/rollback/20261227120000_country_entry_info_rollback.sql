-- Manual rollback for 20261227120000_country_entry_info.sql.
-- Not a forward migration. supabase db push does not apply files in this folder.
-- Do not run against prod unless the forward migration should be undone.

DROP TABLE IF EXISTS public.country_entry_info;