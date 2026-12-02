-- Close direct writes on public.place_chat_intro.
-- The app SELECTs this table and writes only through SECURITY DEFINER
-- public.save_place_chat_intro. INSERT/UPDATE policies were WITH CHECK (true),
-- so the anon key could bypass that RPC. This migration does not change the
-- function, its EXECUTE grants, or any other table.
-- Idempotent. SELECT grant and place_chat_intro_select_anon stay as they are.
-- service_role keeps its existing grants (GRANT ALL in 20260514120000).

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

DROP POLICY IF EXISTS "place_chat_intro_insert_anon" ON public.place_chat_intro;
DROP POLICY IF EXISTS "place_chat_intro_update_anon" ON public.place_chat_intro;
DROP POLICY IF EXISTS "place_chat_intro_delete_anon" ON public.place_chat_intro;

-- Any other INSERT/UPDATE/DELETE/ALL policy for anon, authenticated, or PUBLIC.
DO $drop_write_policies$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT p.polname
    FROM pg_policy AS p
    JOIN pg_class AS c ON c.oid = p.polrelid
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'place_chat_intro'
      AND p.polcmd IN ('a', 'w', 'd', '*')
      AND (
        cardinality(p.polroles) = 0
        OR EXISTS (
          SELECT 1
          FROM pg_roles AS r
          WHERE r.oid = ANY (p.polroles)
            AND r.rolname IN ('anon', 'authenticated')
        )
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.place_chat_intro', pol.polname);
  END LOOP;
END
$drop_write_policies$;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.place_chat_intro FROM PUBLIC, anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
