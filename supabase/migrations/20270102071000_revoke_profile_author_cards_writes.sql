-- profile_author_cards 뷰의 쓰기 권한을 anon·authenticated에서 회수한다.
-- 운영 DB에는 2027-01-02 07:10 KST에 이미 적용됨. 이 파일은 리포 기록용이다.
--
-- 이유:
--   뷰가 소유자 권한(security_invoker=false)으로 동작해, 뷰를 통한 쓰기가
--   profiles RLS를 우회할 수 있었다.
--   SELECT는 리뷰 작성자 카드에 필요해 유지한다.
--   security_invoker는 바꾸지 않는다. true로 바꾸면 비공개 작성자 필명이
--   profiles RLS에 막혀 빠지기 때문이다.
--   MAINTAIN은 Postgres 17 전용 권한이며 운영 DB는 17.6이므로 그대로 둔다.
--
-- 뷰를 만든 20261229120000_account_privacy_gat320.sql 은 수정하지 않는다.
-- 테이블 구조(DDL)는 바꾸지 않는다.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.profile_author_cards FROM anon, authenticated;
