-- public.users 뷰의 권한을 anon·authenticated에서 회수한다.
-- 운영 DB에는 2027-01-02 08:23 KST에 이미 적용됨. 이 파일은 리포 기록용이다.
--
-- 이유:
--   public.users는 auth.users의 id·email·raw_user_meta_data를 보여 주는
--   security_invoker 뷰이다. 리포 밖에서 만들어져 마이그레이션이 없었다.
--   Supabase public 스키마 기본 권한 때문에 anon·authenticated에 전체 권한이 있었고,
--   security_invoker가 꺼지면 이메일이 노출될 수 있어 회수했다.
--   사이트·Edge·다른 뷰·함수·정책은 이 뷰를 참조하지 않는다.
--   service_role·postgres 권한은 유지한다. 뷰 삭제·구조 변경은 하지 않는다.
--
-- 로컬·CI에는 이 뷰가 없을 수 있으므로, 뷰가 있을 때만 REVOKE한다.
-- 테이블 구조(DDL)는 바꾸지 않는다.

DO $$
BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.users FROM anon, authenticated';
  END IF;
END
$$;
