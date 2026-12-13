# 무니 개요 2차 — 교체 RPC 설계 초안

이 문서는 설계 메모예요. `supabase/migrations/`에 파일을 만들지 않았고, 운영 DB에 적용하지 않아요. 1차 PR은 앱이 읽을 때 잘못된 `place_chat_intro`를 화면에 올리지 않는 쪽만 다뤄요. 표에 남은 문장을 바꾸는 일은 대표님 승인 뒤의 2차 PR이에요.

기준이 된 기존 마이그레이션은 아래예요.

- `supabase/migrations/20260514120000_place_chat_intro.sql` — 표·RLS·anon SELECT
- `supabase/migrations/20261008120000_save_place_chat_intro_sentence_end.sql` — `save_place_chat_intro`는 기존 키가 있으면 `false`이고, 문장 끝·길이·시간당 30건을 봐요
- `supabase/migrations/20261202120000_place_chat_intro_revoke_direct_writes.sql` — anon의 INSERT/UPDATE/DELETE를 걷어 냈어요

`save_place_chat_intro`는 그대로 두어요. 새 행만 넣고, 있는 행은 고치지 않아요.

## 바꿀 것

1. `place_chat_intro_revision` — 교체 직전 본문을 남겨 두는 백업 표
2. `place_chat_intro_regen_log` — 교체 횟수. 한국 시간 달력 하루 30건을 넘기면 멈춰요
3. `place_chat_intro_lock` — 잠금 `destination_key`. 이 키는 RPC가 거절해요
4. `replace_place_chat_intro(text, text, text)` — `SECURITY DEFINER`. 있는 행의 `summary`만 바꿔요

앱은 RPC를 부르기 전에 `assessPlaceChatIntroSummary`로 새 문장을 검사해요. 지명 대조는 SQL에 다시 만들지 않아요. `isPlaceIntroLocked`인 장소는 앱이 RPC를 부르지 않아요. 잠금 표는 그 호출을 서버에서 한 번 더 막는 장치예요. 표가 비어 있으면 서버는 키를 잠그지 못하니, 2차 PR에서 잠금 슬러그의 실제 `destination_key`를 확인한 뒤에만 넣어요.

호출 권한은 `service_role`만 열어요. anon에 열면 아무 개요나 덮어쓸 수 있어요. 브라우저가 직접 부르려면 Edge를 거치거나, 그 경로를 승인한 뒤에만 `GRANT`를 넓혀요.

## SQL 초안

```sql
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

CREATE TABLE IF NOT EXISTS public.place_chat_intro_lock (
  destination_key text PRIMARY KEY
);

ALTER TABLE public.place_chat_intro_revision ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_chat_intro_regen_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_chat_intro_lock ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.place_chat_intro_revision FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.place_chat_intro_regen_log FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.place_chat_intro_lock FROM PUBLIC, anon, authenticated;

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

COMMIT;
NOTIFY pgrst, 'reload schema';
```

문장 끝 조건은 `save_place_chat_intro`와 같은 형태예요. 2차 PR로 옮길 때 저장 RPC의 정규식과 한 글자도 같게 맞추고, 위 초안의 탈출 문자가 에디터에서 바뀌지 않았는지 확인해요.

시간당 30건이던 신규 삽입 상한은 `save_place_chat_intro`에 그대로 있어요. 교체는 그 상한에 안 들어가서, 교체만 `place_chat_intro_regen_log`로 한국 시간 하루 30건을 세어요.

## P0-7 다섯 행 정리 확인

1차 앱은 이 키의 잘못된 본문을 이미 화면에 올리지 않아요. 2차는 표의 문장을 바꾸는 단계예요. 승인과 `service_role`이 있기 전에는 아래를 실행하지 않아요.

대상 키는 `알 수 없는 지역`, `대한민국 도담삼봉`, `France Eiffel Tower@en`, `Maldives@en`, `사하라 사막`이에요.

1. 교체 전에 다섯 행의 `destination_key`, `summary`, `updated_at`를 읽어서 초안 밖에 적어 둬요.
2. 각 새 문장을 앱의 `assessPlaceChatIntroSummary`에 넣어 `ok === true`인지 확인해요. 잠금 장소면 RPC를 부르지 않아요.
3. `service_role`로 `replace_place_chat_intro(키, 새 문장, 'p0-7')`를 키마다 한 번 불러요. 다섯 건은 하루 30건 안에 들어가요.
4. `place_chat_intro_revision`에 예전 문장이 있고, `place_chat_intro.summary`가 새 문장이며, `place_chat_intro_regen_log`가 이번 호출만큼 늘었는지 확인해요.
5. 앱 읽기 경로로 그 키를 다시 읽어 새 문장이 보이고, 예전 문장은 `localStorage`에 남지 않는지 확인해요.
6. 잠금 키를 `place_chat_intro_lock`에 넣은 뒤 같은 RPC가 `42501`로 거절되는지도 한 번 확인해요.

```sql
SELECT destination_key, updated_at, left(summary, 120) AS summary_head
FROM public.place_chat_intro
WHERE destination_key IN (
  '알 수 없는 지역',
  '대한민국 도담삼봉',
  'France Eiffel Tower@en',
  'Maldives@en',
  '사하라 사막'
)
ORDER BY destination_key;
```

## 롤백

교체를 아직 하지 않았다면 객체만 지워요.

```sql
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

DROP FUNCTION IF EXISTS public.replace_place_chat_intro(text, text, text);
DROP TABLE IF EXISTS public.place_chat_intro_regen_log;
DROP TABLE IF EXISTS public.place_chat_intro_revision;
DROP TABLE IF EXISTS public.place_chat_intro_lock;

COMMIT;
NOTIFY pgrst, 'reload schema';
```

이미 교체했다면, revision을 지우기 전에 최신 백업으로 본문을 되돌려요. `place_chat_intro` 표 자체는 지우지 않아요.

```sql
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

UPDATE public.place_chat_intro AS live
SET summary = backup.summary,
    updated_at = now()
FROM (
  SELECT DISTINCT ON (destination_key)
    destination_key,
    summary
  FROM public.place_chat_intro_revision
  ORDER BY destination_key, replaced_at DESC
) AS backup
WHERE live.destination_key = backup.destination_key
  AND live.destination_key IN (
    '알 수 없는 지역',
    '대한민국 도담삼봉',
    'France Eiffel Tower@en',
    'Maldives@en',
    '사하라 사막'
  );

COMMIT;
```

되돌린 뒤 위를 다시 읽고, 그다음에 객체 삭제 SQL을 실행해요. 삭제 SQL은 revision을 지우므로 복구 확인 뒤에만 써요.
