-- 무니 개요 2차 롤백.
-- 운영 DB에서 이 파일을 실행하지 않아요. 적용한 환경에서 되돌릴 때만 써요.
-- 순서: 백업으로 본문을 되돌린 뒤에 객체를 지워요. place_chat_intro 표는 지우지 않아요.
-- 객체 삭제는 revision 을 지우므로, 아래 복원이 끝난 뒤에만 의미가 있어요.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

-- 백업 복원
-- 교체 이력이 있는 키의 summary 를 가장 최근 place_chat_intro_revision 으로 되돌려요.
-- P0-7 로 알려진 키는 알 수 없는 지역, 대한민국 도담삼봉, France Eiffel Tower@en,
-- Maldives@en, 사하라 사막이에요. 복원은 그 다섯만 고르지 않고, 백업이 있는 키를 모두 돌려요.
-- 일부만 되돌린 채 revision 을 지우면 나머지 백업이 사라져요.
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
WHERE live.destination_key = backup.destination_key;

-- 객체 삭제
-- 복원 결과를 확인한 뒤에 이어서 지워요.
DROP FUNCTION IF EXISTS public.seed_place_chat_intro_lock(text[]);
DROP FUNCTION IF EXISTS public.replace_place_chat_intro(text, text, text);
DROP TABLE IF EXISTS public.place_chat_intro_regen_log;
DROP TABLE IF EXISTS public.place_chat_intro_revision;
DROP TABLE IF EXISTS public.place_chat_intro_lock;

COMMIT;
NOTIFY pgrst, 'reload schema';
