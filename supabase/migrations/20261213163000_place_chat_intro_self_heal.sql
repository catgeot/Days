-- 무니 개요 2차: 있는 place_chat_intro 행의 summary만 바꾸는 RPC.
-- 이 파일은 저장소에만 둬요. 운영 DB에 적용하지 않아요.
-- public.save_place_chat_intro 는 바꾸지 않아요. 새 행만 넣는 기존 동작이 남아요.
-- 문장 끝·길이·금지문자 검사는 20261008120000_save_place_chat_intro_sentence_end.sql 과 같게 맞춰요.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE IF NOT EXISTS public.place_chat_intro_revision (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_key text NOT NULL,
  summary text NOT NULL,
  reason text NOT NULL,
  replaced_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_place_chat_intro_revision_key
  ON public.place_chat_intro_revision (destination_key, replaced_at DESC);

CREATE TABLE IF NOT EXISTS public.place_chat_intro_regen_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_place_chat_intro_regen_log_created
  ON public.place_chat_intro_regen_log (created_at);

-- 잠금 키. place_chat_intro 에 없는 키도 넣을 수 있어요. 외래 키는 두지 않아요.
CREATE TABLE IF NOT EXISTS public.place_chat_intro_lock (
  destination_key text PRIMARY KEY
);

ALTER TABLE public.place_chat_intro_revision ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_chat_intro_regen_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_chat_intro_lock ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.place_chat_intro_revision FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.place_chat_intro_regen_log FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.place_chat_intro_lock FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.place_chat_intro_revision TO service_role;
GRANT ALL ON TABLE public.place_chat_intro_regen_log TO service_role;
GRANT ALL ON TABLE public.place_chat_intro_lock TO service_role;

CREATE OR REPLACE FUNCTION public.replace_place_chat_intro(
  p_destination_key text,
  p_summary text,
  p_reason text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_key text := btrim(coalesce(p_destination_key, ''));
  v_sum text := btrim(coalesce(p_summary, ''));
  v_reason text := btrim(coalesce(p_reason, ''));
  v_recent integer;
  v_old text;
  v_day_start timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('place_chat_intro_regen'));

  IF char_length(v_key) NOT BETWEEN 1 AND 120
     OR v_key ~ '[[:cntrl:]<>\\]'
     OR v_key ~* '(https?:|www\.|://)' THEN
    RAISE EXCEPTION 'place_chat_intro: invalid destination_key' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_reason) NOT BETWEEN 1 AND 80
     OR v_reason ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'place_chat_intro: invalid reason' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_sum) NOT BETWEEN 40 AND 1200
     OR v_sum ~ '[\x01-\x09\x0b-\x1f\x7f<>]'          -- newline (\x0a) allowed, other control chars not
     OR v_sum ~* '(https?:|www\.|://|javascript:|data:)' THEN
    RAISE EXCEPTION 'place_chat_intro: summary must be 40-1200 chars, no URLs, no HTML' USING ERRCODE = '22023';
  END IF;

  -- PREVENTION ⑥: complete sentence ending (no mid-word, trailing comma/colon, unclosed markdown)
  IF v_sum ~ '[,;:：，、]\s*$'
     OR (char_length(v_sum) - char_length(replace(v_sum, '**', ''))) % 4 <> 0
     OR (char_length(v_sum) - char_length(replace(v_sum, '`', ''))) % 2 <> 0
     OR v_sum !~ ('[.!?\u3002\uff01\uff1f\u2026]["''\u201d\u2019\u300d\u300f\uff09)\]]*'||'\s*$') THEN
    RAISE EXCEPTION 'place_chat_intro: summary must end with a complete sentence' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.place_chat_intro_lock WHERE destination_key = v_key
  ) THEN
    RAISE EXCEPTION 'place_chat_intro: locked destination' USING ERRCODE = '42501';
  END IF;

  SELECT summary INTO v_old
  FROM public.place_chat_intro
  WHERE destination_key = v_key
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'place_chat_intro: destination_key not found' USING ERRCODE = 'P0002';
  END IF;

  v_day_start := (date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul');
  SELECT count(*)::integer INTO v_recent
  FROM public.place_chat_intro_regen_log
  WHERE created_at >= v_day_start;
  IF v_recent >= 30 THEN
    RAISE EXCEPTION 'place_chat_intro: daily replace limit reached' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.place_chat_intro_revision (destination_key, summary, reason)
  VALUES (v_key, v_old, v_reason);

  UPDATE public.place_chat_intro
  SET summary = v_sum, updated_at = now()
  WHERE destination_key = v_key;

  INSERT INTO public.place_chat_intro_regen_log (destination_key)
  VALUES (v_key);

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.replace_place_chat_intro(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_place_chat_intro(text, text, text) TO service_role;

-- 잠금 키를 멱등으로 넣어요. place_chat_intro 에 없는 키도 행만 생기고 오류는 나지 않아요.
CREATE OR REPLACE FUNCTION public.seed_place_chat_intro_lock(p_keys text[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_key text;
  v_inserted integer := 0;
BEGIN
  IF p_keys IS NULL THEN
    RETURN 0;
  END IF;
  FOREACH v_key IN ARRAY p_keys LOOP
    v_key := btrim(coalesce(v_key, ''));
    IF char_length(v_key) NOT BETWEEN 1 AND 120
       OR v_key ~ '[[:cntrl:]<>\\]'
       OR v_key ~* '(https?:|www\.|://)' THEN
      CONTINUE;
    END IF;
    INSERT INTO public.place_chat_intro_lock (destination_key)
    VALUES (v_key)
    ON CONFLICT (destination_key) DO NOTHING;
    IF FOUND THEN
      v_inserted := v_inserted + 1;
    END IF;
  END LOOP;
  RETURN v_inserted;
END;
$function$;

REVOKE ALL ON FUNCTION public.seed_place_chat_intro_lock(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_place_chat_intro_lock(text[]) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
