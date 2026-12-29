-- Manual rollback for 20261229120000_account_privacy_gat320.sql.
-- Not a forward migration. Do not run against prod unless the forward migration should be undone.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url, status)
  VALUES (new.id, split_part(new.email, '@', 1), '', 'active');
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "profiles_select_own_public_or_ops" ON public.profiles;

CREATE POLICY "누구나 프로필을 볼 수 있음"
  ON public.profiles
  FOR SELECT
  USING (true);

DROP VIEW IF EXISTS public.profile_author_cards;

DROP POLICY IF EXISTS "logbook_private_select_own" ON storage.objects;
DROP POLICY IF EXISTS "logbook_private_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "logbook_private_update_own" ON storage.objects;
DROP POLICY IF EXISTS "logbook_private_delete_own" ON storage.objects;

-- Leave the empty private bucket in place; dropping it would delete any new private objects.
-- UPDATE storage.buckets SET public = true WHERE id = 'logbook-private';

DROP FUNCTION IF EXISTS public.is_gateo_ops_admin();
