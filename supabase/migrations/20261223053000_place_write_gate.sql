-- T-73 Phase 2-2: DB write gate for place_id / destination_key.
-- Review only. Do not apply to production from this PR.
-- Idempotent CREATE OR REPLACE. Table columns stay unchanged.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

CREATE OR REPLACE FUNCTION public.place_write_key_irregular(p text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT p IS NULL
     OR btrim(p) = ''
     OR p ~ '[[:cntrl:]]'
     OR p ~ '[\x00-\x1f\x7f]'
     OR p ~ '[[:space:]]'
     OR p ~ '[A-Z]'
     OR p ~* '^(search|loc|label)-'
     OR p ~* '^city--?[0-9]+(\.[0-9]+)?--?[0-9]+(\.[0-9]+)?$'
     OR (
       p ~* '^geo-(-?[0-9]+(\.[0-9]+)?)-(-?[0-9]+(\.[0-9]+)?)$'
       AND (
         abs((regexp_match(p, '^geo-(-?[0-9]+(?:\.[0-9]+)?)-', 'i'))[1]::double precision) > 90
         OR abs((regexp_match(p, '-(-?[0-9]+(?:\.[0-9]+)?)$'))[1]::double precision) > 180
         OR (
           abs((regexp_match(p, '^geo-(-?[0-9]+(?:\.[0-9]+)?)-', 'i'))[1]::double precision) < 0.000001
           AND abs((regexp_match(p, '-(-?[0-9]+(?:\.[0-9]+)?)$'))[1]::double precision) < 0.000001
         )
       )
     )
     OR (
       p !~* '^geo-'
       AND p ~ '(-?[0-9]+(\.[0-9]+)?)-(-?[0-9]+(\.[0-9]+)?)$'
       AND abs((regexp_match(p, '(-?[0-9]+(?:\.[0-9]+)?)$'))[1]::double precision) > 180
     );
$function$;

CREATE OR REPLACE FUNCTION public.canonicalize_place_write_key(p text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_raw text := coalesce(p, '');
  v_suffix text := '';
  v_key text;
  v_alias text;
  v_stripped text;
BEGIN
  IF v_raw ~ '[[:cntrl:]]' OR v_raw ~ '[\x00-\x1f\x7f]' THEN
    RETURN '';
  END IF;
  v_raw := btrim(v_raw);
  IF v_raw = '' THEN
    RETURN '';
  END IF;

  IF v_raw ~* '@en$' THEN
    v_suffix := '@en';
    v_raw := btrim(regexp_replace(v_raw, '@en$', '', 'i'));
  END IF;

  IF v_raw ~* '^geo-(-?[0-9]+(\.[0-9]+)?)-(-?[0-9]+(\.[0-9]+)?)$' THEN
    v_key := lower(v_raw);
    IF v_suffix <> '' THEN
      RETURN v_key || v_suffix;
    END IF;
    RETURN v_key;
  END IF;

  v_key := v_raw;
  IF v_key ~ '[A-Za-z]' AND v_key !~ '[가-힣]' THEN
    v_key := lower(v_key);
    v_key := regexp_replace(v_key, '[[:space:]_]+', '-', 'g');
  END IF;

  SELECT a.canonical_slug INTO v_alias
  FROM public.place_alias a
  WHERE a.alias = v_raw OR a.alias = v_key
  LIMIT 1;
  IF v_alias IS NOT NULL AND btrim(v_alias) <> '' THEN
    v_key := lower(btrim(v_alias));
  END IF;

  IF v_key IN (
    'gangwon', 'gangwondo', 'gangwon-do', 'gangwon-special-self-governing-province'
  ) THEN
    v_key := 'gangwon';
  ELSIF v_key IN ('jeju', 'jejusi', 'jeju-si', 'jeju-do', 'jejudo') THEN
    v_key := 'jeju';
  ELSIF v_key IN ('seogwipo', 'seogwiposi', 'seogwipo-si') THEN
    v_key := 'seogwipo';
  ELSIF v_key IN ('seoul-jung-gu', 'seouljunggu') THEN
    v_key := 'junggu';
  ELSIF v_key IN ('chuncheon-si', 'chuncheonsi') THEN
    v_key := 'chuncheon';
  END IF;

  IF v_key ~ '-(si|gun|gu|do)$' THEN
    v_stripped := regexp_replace(v_key, '-(si|gun|gu|do)$', '');
    IF v_stripped <> '' AND (
      v_stripped IN ('gangwon', 'jeju', 'seogwipo', 'junggu', 'chuncheon')
      OR EXISTS (SELECT 1 FROM public.place_alias a WHERE a.canonical_slug = v_stripped)
      OR EXISTS (SELECT 1 FROM public.place_stats s WHERE s.place_id = v_stripped)
    ) THEN
      v_key := v_stripped;
    END IF;
  END IF;

  IF v_suffix <> '' THEN
    RETURN v_key || v_suffix;
  END IF;
  RETURN v_key;
END;
$function$;

CREATE OR REPLACE FUNCTION public.place_stats_write_key(p text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_raw text := coalesce(p, '');
  v_canon text;
BEGIN
  IF v_raw ~ '[[:cntrl:]]' OR v_raw ~ '[\x00-\x1f\x7f]' THEN
    RETURN NULL;
  END IF;
  v_raw := btrim(v_raw);
  v_canon := public.canonicalize_place_write_key(v_raw);
  IF v_canon <> '' AND NOT public.place_write_key_irregular(v_canon) THEN
    RETURN v_canon;
  END IF;
  -- Existing irregular rows stay updatable; new irregular inserts are refused.
  IF v_raw <> '' AND EXISTS (SELECT 1 FROM public.place_stats s WHERE s.place_id = v_raw) THEN
    RETURN v_raw;
  END IF;
  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_place_stats(p_id text, i_type text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_id text;
BEGIN
  IF i_type IS NULL OR i_type NOT IN ('view', 'chat', 'save') THEN
    RAISE EXCEPTION 'increment_place_stats: i_type must be view, chat or save' USING ERRCODE = '22023';
  END IF;
  v_id := public.place_stats_write_key(p_id);
  IF v_id IS NULL OR NOT public.place_stats_id_ok(v_id) THEN
    RAISE EXCEPTION 'increment_place_stats: invalid place id' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.place_stats AS ps (place_id, view_count, chat_count, save_count, total_score)
  VALUES (
    v_id,
    CASE WHEN i_type = 'view' THEN 1 ELSE 0 END,
    CASE WHEN i_type = 'chat' THEN 1 ELSE 0 END,
    CASE WHEN i_type = 'save' THEN 1 ELSE 0 END,
    CASE i_type WHEN 'view' THEN 1 WHEN 'chat' THEN 3 WHEN 'save' THEN 5 END
  )
  ON CONFLICT (place_id) DO UPDATE SET
    view_count  = coalesce(ps.view_count, 0) + CASE WHEN i_type = 'view' THEN 1 ELSE 0 END,
    chat_count  = coalesce(ps.chat_count, 0) + CASE WHEN i_type = 'chat' THEN 1 ELSE 0 END,
    save_count  = coalesce(ps.save_count, 0) + CASE WHEN i_type = 'save' THEN 1 ELSE 0 END,
    total_score = coalesce(ps.total_score, 0) + CASE i_type WHEN 'view' THEN 1 WHEN 'chat' THEN 3 WHEN 'save' THEN 5 END,
    last_updated = now();
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_place_visit(p_place_id text, p_lat double precision, p_lng double precision, p_name_ko text DEFAULT NULL::text, p_name_en text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_id text;
  v_ko text := nullif(btrim(coalesce(p_name_ko, '')), '');
  v_en text := nullif(btrim(coalesce(p_name_en, '')), '');
BEGIN
  v_id := public.place_stats_write_key(p_place_id);
  IF v_id IS NULL OR NOT public.place_stats_id_ok(v_id) THEN
    RAISE EXCEPTION 'record_place_visit: invalid place_id' USING ERRCODE = '22023';
  END IF;
  IF p_lat IS NULL OR p_lng IS NULL OR p_lat NOT BETWEEN -90 AND 90 OR p_lng NOT BETWEEN -180 AND 180
     OR (abs(p_lat) < 0.000001 AND abs(p_lng) < 0.000001) THEN
    RAISE EXCEPTION 'record_place_visit: unusable coordinates' USING ERRCODE = '22023';
  END IF;
  IF v_ko IS NOT NULL AND (NOT public.place_text_ok(v_ko, 80) OR v_ko !~ '[가-힣]') THEN
    v_ko := NULL;
  END IF;
  IF v_en IS NOT NULL AND NOT public.place_text_ok(v_en, 120) THEN
    v_en := NULL;
  END IF;
  IF v_ko IS NULL AND v_en IS NULL THEN
    RAISE EXCEPTION 'record_place_visit: a Korean or Latin name is required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.place_stats AS ps (place_id, lat, lng, name_ko, name_en, source)
  VALUES (v_id, p_lat, p_lng, v_ko, v_en, 'visit')
  ON CONFLICT (place_id) DO UPDATE SET
    name_ko = coalesce(ps.name_ko, excluded.name_ko),
    name_en = coalesce(ps.name_en, excluded.name_en),
    lat     = CASE WHEN ps.lat IS NULL AND ps.lng IS NULL THEN excluded.lat ELSE ps.lat END,
    lng     = CASE WHEN ps.lat IS NULL AND ps.lng IS NULL THEN excluded.lng ELSE ps.lng END,
    source  = coalesce(ps.source, 'visit')
  WHERE ps.name_ko IS NULL OR ps.name_en IS NULL OR ps.lat IS NULL OR ps.lng IS NULL OR ps.source IS NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.persist_place_gallery(p_place_id text, p_mode text, p_images jsonb DEFAULT NULL::jsonb, p_image_url text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  c_max     constant integer := 60;
  c_thin    constant integer := 7;
  v_place_id text;
  v_applied text := p_mode;
  v_gallery jsonb;
  v_thumb   text;
  v_exist   jsonb;
  v_clean   jsonb := '[]'::jsonb;
  v_fresh   jsonb;
  v_new     jsonb;
  v_len     integer;
  v_tour_new numeric;
  v_tour_old numeric;
  v_dropped jsonb;
  v_cap     integer;
BEGIN
  v_place_id := public.place_stats_write_key(p_place_id);
  IF v_place_id IS NULL OR NOT public.place_stats_id_ok(v_place_id) THEN
    RAISE EXCEPTION 'persist_place_gallery: invalid place_id' USING ERRCODE = '22023';
  END IF;
  IF p_mode IS NULL OR p_mode NOT IN ('replace', 'merge_keep_hero', 'append', 'thumb') THEN
    RAISE EXCEPTION 'persist_place_gallery: mode must be replace, merge_keep_hero, append or thumb' USING ERRCODE = '22023';
  END IF;

  IF p_mode = 'thumb' THEN
    IF NOT public.gallery_url_ok(p_image_url, 'image') THEN
      RETURN jsonb_build_object('applied', 'noop', 'reason', 'image_url not allowed');
    END IF;
  ELSE
    IF p_images IS NULL OR jsonb_typeof(p_images) <> 'array'
       OR jsonb_array_length(p_images) > c_max OR pg_column_size(p_images) > 524288 THEN
      RAISE EXCEPTION 'persist_place_gallery: images must be an array of at most 60 items (512 KB)' USING ERRCODE = '22023';
    END IF;
    v_clean := public.gallery_clean_list(v_place_id, p_images, c_max);
    SELECT coalesce(jsonb_agg(x ->> 'id'), '[]'::jsonb) INTO v_dropped
    FROM jsonb_array_elements(p_images) e(x)
    WHERE jsonb_typeof(x) = 'object'
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_clean) c WHERE c ->> 'id' = x ->> 'id');
    IF jsonb_array_length(v_clean) = 0 THEN
      RETURN jsonb_build_object('applied', 'noop', 'reason', 'no valid images', 'dropped_ids', v_dropped);
    END IF;
  END IF;

  INSERT INTO public.place_stats (place_id) VALUES (v_place_id) ON CONFLICT (place_id) DO NOTHING;
  SELECT ps.gallery_urls, ps.image_url INTO v_gallery, v_thumb
  FROM public.place_stats ps WHERE ps.place_id = v_place_id FOR UPDATE;

  v_exist := public.gallery_keep_stored(v_place_id, v_gallery);
  v_len := jsonb_array_length(v_exist);
  v_cap := GREATEST(c_max, v_len);

  IF p_mode = 'thumb' THEN
    IF coalesce(v_thumb, '') = ''
       OR NOT public.gallery_url_ok(v_thumb, 'image')
       OR public.gallery_url_is_excluded(v_place_id, v_thumb) THEN
      IF public.gallery_url_is_excluded(v_place_id, p_image_url) THEN
        RETURN jsonb_build_object('applied', 'noop', 'reason', 'image_url excluded');
      END IF;
      UPDATE public.place_stats SET image_url = p_image_url WHERE place_id = v_place_id;
      RETURN jsonb_build_object('applied', 'thumb', 'image_url', p_image_url);
    END IF;
    RETURN jsonb_build_object('applied', 'noop', 'reason', 'thumbnail already set', 'image_url', v_thumb);
  END IF;

  IF p_mode = 'replace' THEN
    SELECT coalesce(avg(CASE WHEN x ->> 'source' = 'tourapi' THEN 1 ELSE 0 END), 0) INTO v_tour_new
      FROM jsonb_array_elements(v_clean) e(x);
    SELECT coalesce(avg(CASE WHEN x ->> 'source' = 'tourapi' THEN 1 ELSE 0 END), 0) INTO v_tour_old
      FROM jsonb_array_elements(v_exist) e(x);
    IF v_len <= c_thin OR (v_tour_new >= 0.5 AND v_tour_old < 0.5) THEN
      v_new := public.gallery_take(v_clean || public.gallery_fresh_only(v_exist, v_clean), v_cap);
    ELSE
      v_applied := 'merge_keep_hero';
    END IF;
  END IF;

  IF v_applied IN ('merge_keep_hero', 'append') THEN
    v_fresh := public.gallery_fresh_only(v_clean, v_exist);

    IF v_len = 0 THEN
      v_new := v_fresh;
    ELSIF v_applied = 'merge_keep_hero' THEN
      v_new := jsonb_build_array(v_exist -> 0) || v_fresh || (v_exist - 0);
    ELSE
      v_new := v_exist || v_fresh;
    END IF;
    v_new := public.gallery_take(v_new, v_cap);
  END IF;

  IF coalesce(v_thumb, '') = ''
     OR v_applied = 'replace'
     OR NOT public.gallery_url_ok(v_thumb, 'image')
     OR public.gallery_url_is_excluded(v_place_id, v_thumb) THEN
    v_thumb := public.gallery_thumb_of(v_new);
  END IF;

  UPDATE public.place_stats
  SET gallery_urls = v_new,
      image_url = v_thumb
  WHERE place_id = v_place_id
    AND (gallery_urls IS DISTINCT FROM v_new OR image_url IS DISTINCT FROM v_thumb);

  RETURN jsonb_build_object('applied', v_applied, 'count', jsonb_array_length(v_new),
                            'image_url', v_thumb, 'dropped_ids', coalesce(v_dropped, '[]'::jsonb));
END;
$function$;

CREATE OR REPLACE FUNCTION public.save_place_chat_intro(p_destination_key text, p_summary text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_key text := coalesce(p_destination_key, '');
  v_base text;
  v_sum text := btrim(coalesce(p_summary, ''));
  v_recent integer;
  v_id uuid;
BEGIN
  IF v_key ~ '[[:cntrl:]]' OR v_key ~ '[\x00-\x1f\x7f]' THEN
    RAISE EXCEPTION 'place_chat_intro: invalid destination_key' USING ERRCODE = '22023';
  END IF;
  v_key := btrim(v_key);
  IF char_length(v_key) NOT BETWEEN 1 AND 120
     OR v_key ~ '[[:cntrl:]<>\\]'
     OR v_key ~* '(https?:|www\.|://)' THEN
    RAISE EXCEPTION 'place_chat_intro: invalid destination_key' USING ERRCODE = '22023';
  END IF;

  v_base := CASE WHEN v_key ~* '@en$' THEN btrim(regexp_replace(v_key, '@en$', '', 'i')) ELSE v_key END;
  IF v_base = ''
     OR v_base ~* '^(search|loc|label)-'
     OR v_base ~* '^city--?[0-9]+(\.[0-9]+)?--?[0-9]+(\.[0-9]+)?$'
     OR public.place_write_key_irregular(v_base) AND v_base ~* '^geo-' THEN
    RAISE EXCEPTION 'place_chat_intro: invalid destination_key' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_sum) NOT BETWEEN 40 AND 1200
     OR v_sum ~ '[\x01-\x09\x0b-\x1f\x7f<>]'
     OR v_sum ~* '(https?:|www\.|://|javascript:|data:)' THEN
    RAISE EXCEPTION 'place_chat_intro: summary must be 40-1200 chars, no URLs, no HTML' USING ERRCODE = '22023';
  END IF;

  IF v_sum ~ '[,;:：，、]\s*$'
     OR (char_length(v_sum) - char_length(replace(v_sum, '**', ''))) % 4 <> 0
     OR (char_length(v_sum) - char_length(replace(v_sum, '`', ''))) % 2 <> 0
     OR v_sum !~ ('[.!?\u3002\uff01\uff1f\u2026]["''\u201d\u2019\u300d\u300f\uff09)\]]*'||'\s*$') THEN
    RAISE EXCEPTION 'place_chat_intro: summary must end with a complete sentence' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.place_chat_intro WHERE destination_key = v_key) THEN
    RETURN false;
  END IF;

  SELECT count(*)::integer INTO v_recent
  FROM public.place_chat_intro WHERE created_at > now() - interval '1 hour';
  IF v_recent >= 30 THEN
    RAISE EXCEPTION 'place_chat_intro: hourly insert limit reached' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.place_chat_intro (destination_key, summary)
  VALUES (v_key, v_sum)
  ON CONFLICT (destination_key) DO NOTHING
  RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.place_write_key_irregular(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.canonicalize_place_write_key(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.place_stats_write_key(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_write_key_irregular(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.canonicalize_place_write_key(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.place_stats_write_key(text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.increment_place_stats(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_place_stats(text, text) TO postgres, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.record_place_visit(text, double precision, double precision, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_place_visit(text, double precision, double precision, text, text) TO postgres, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.persist_place_gallery(text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.persist_place_gallery(text, text, jsonb, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.save_place_chat_intro(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_place_chat_intro(text, text) TO anon, authenticated, service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
