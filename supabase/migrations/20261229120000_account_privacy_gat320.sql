-- GAT-320: private profiles, new-user pen names, private logbook photos.
-- Does not rewrite existing display_name values or move existing storage objects.

CREATE OR REPLACE FUNCTION public.is_gateo_ops_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    coalesce(auth.role(), '') = 'service_role'
    OR current_user IN ('postgres', 'supabase_admin')
    OR coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('admin', 'ops', 'gateo_admin')
    OR lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'gateo_admin', '')) IN ('true', '1', 'yes');
$$;

REVOKE ALL ON FUNCTION public.is_gateo_ops_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_gateo_ops_admin() TO anon, authenticated, service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "누구나 프로필을 볼 수 있음" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_public_or_ops" ON public.profiles;

CREATE POLICY "profiles_select_own_public_or_ops"
  ON public.profiles
  FOR SELECT
  USING (
    auth.uid() = id
    OR profile_public IS TRUE
    OR public.is_gateo_ops_admin()
  );

CREATE OR REPLACE VIEW public.profile_author_cards
WITH (security_barrier = true, security_invoker = false)
AS
SELECT
  p.id,
  p.display_name,
  CASE WHEN p.profile_public IS TRUE THEN p.avatar_url ELSE NULL END AS avatar_url,
  CASE WHEN p.profile_public IS TRUE THEN p.avatar_urls ELSE '[]'::jsonb END AS avatar_urls,
  p.profile_public
FROM public.profiles p;

COMMENT ON VIEW public.profile_author_cards IS
  'Public author card: pen name always; photos only when profile_public is true.';

GRANT SELECT ON public.profile_author_cards TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pen text;
BEGIN
  pen := '여행자' || lpad((100000 + floor(random() * 900000)::int)::text, 6, '0');
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    pen,
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', '')), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'logbook-private',
  'logbook-private',
  false,
  52428800,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE
SET public = false;

DROP POLICY IF EXISTS "logbook_private_select_own" ON storage.objects;
DROP POLICY IF EXISTS "logbook_private_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "logbook_private_update_own" ON storage.objects;
DROP POLICY IF EXISTS "logbook_private_delete_own" ON storage.objects;

CREATE POLICY "logbook_private_select_own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'logbook-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "logbook_private_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'logbook-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "logbook_private_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'logbook-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'logbook-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "logbook_private_delete_own"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'logbook-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
