-- Manual rollback for 20261202120000_place_chat_intro_revoke_direct_writes.sql.
-- Not a forward migration. supabase db push does not apply files in this folder.
-- Restores the policies and table grants from 20260514120000_place_chat_intro.sql.
-- Does not change save_place_chat_intro or its EXECUTE grants.
--
-- 20260514120000 granted SELECT, INSERT, UPDATE (not DELETE) to anon and
-- authenticated, and did not grant those privileges to PUBLIC. DELETE is not
-- re-granted here. GRANT ALL to service_role matches that migration and is a
-- no-op when service_role already has ALL.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

DROP POLICY IF EXISTS "place_chat_intro_insert_anon" ON public.place_chat_intro;
CREATE POLICY "place_chat_intro_insert_anon"
  ON public.place_chat_intro FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "place_chat_intro_update_anon" ON public.place_chat_intro;
CREATE POLICY "place_chat_intro_update_anon"
  ON public.place_chat_intro FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON TABLE public.place_chat_intro TO anon, authenticated;
GRANT ALL ON TABLE public.place_chat_intro TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
