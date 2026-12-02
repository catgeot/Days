-- Non-production verification for 20261202120000_place_chat_intro_revoke_direct_writes.sql.
-- Run as a superuser that can SET ROLE to anon, authenticated, and service_role
-- (service_role must be BYPASSRLS, as on Supabase):
--   psql -v ON_ERROR_STOP=1 -f supabase/migrations/verify/place_chat_intro_revoke_direct_writes.sql
-- Uses destination_key prefix __qa_revoke_ and deletes those rows as service_role.
-- Does not change grants, policies, or save_place_chat_intro.

DROP TABLE IF EXISTS place_chat_intro_verify_results;
CREATE TEMP TABLE place_chat_intro_verify_results (
  check_id text PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('PASS', 'FAIL')),
  detail text NOT NULL
);

CREATE OR REPLACE FUNCTION pg_temp.record(p_id text, p_status text, p_detail text)
RETURNS void
LANGUAGE sql
AS $$
  INSERT INTO place_chat_intro_verify_results (check_id, status, detail)
  VALUES (p_id, p_status, p_detail);
$$;

CREATE OR REPLACE FUNCTION pg_temp.expect_denied(p_id text, p_role text, p_sql text)
RETURNS void
LANGUAGE plpgsql
AS $fn$
DECLARE
  msg text;
  st text;
BEGIN
  BEGIN
    EXECUTE format('SET LOCAL ROLE %I', p_role);
    EXECUTE p_sql;
    EXECUTE 'RESET ROLE';
    PERFORM pg_temp.record(p_id, 'FAIL', 'statement succeeded');
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT, st = RETURNED_SQLSTATE;
      IF st = '42501' AND msg ILIKE '%permission denied%' THEN
        PERFORM pg_temp.record(p_id, 'PASS', st || ' ' || msg);
      ELSE
        PERFORM pg_temp.record(p_id, 'FAIL', st || ' ' || msg);
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT, st = RETURNED_SQLSTATE;
      PERFORM pg_temp.record(p_id, 'FAIL', st || ' ' || msg);
  END;
END;
$fn$;

DO $verify$
DECLARE
  v_key text := '__qa_revoke_ok';
  v_sum text := '강원도 홍천의 공작산 자락에 아늑하게 품겨 있는 수타사는 신라 시대에 처음 세워졌다고 전해지는 유서 깊은 산사입니다. 사계절 숲길과 고즈넉한 법당이 어우러져, 잠시 발길을 멈추고 쉬어 가 보기 좋습니다.';
  v_other text := '이 문장은 저장되면 안 됩니다. 기존 키가 있으면 덮어쓰지 않고 false를 반환해야 합니다.';
  v_bool boolean;
  v_got text;
  v_n integer;
  v_left integer;
  v_using text;
  v_write_policies integer;
  v_pub_iud integer;
BEGIN
  BEGIN
    EXECUTE 'SET LOCAL ROLE service_role';
    DELETE FROM public.place_chat_intro WHERE destination_key LIKE '__qa_revoke_%';
    EXECUTE 'RESET ROLE';
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('z_cleanup_service_role', 'FAIL', 'pre-clean ' || SQLSTATE || ' ' || SQLERRM);
    RETURN;
  END;

  BEGIN
    EXECUTE 'SET LOCAL ROLE anon';
    PERFORM 1 FROM public.place_chat_intro LIMIT 1;
    EXECUTE 'RESET ROLE';
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('a_anon_select', 'FAIL', 'empty select ' || SQLSTATE || ' ' || SQLERRM);
  END;

  PERFORM pg_temp.expect_denied(
    'b_anon_insert',
    'anon',
    'INSERT INTO public.place_chat_intro (destination_key, summary) VALUES (''__qa_revoke_direct_insert'', ''direct insert'')'
  );
  PERFORM pg_temp.expect_denied(
    'b_authenticated_insert',
    'authenticated',
    'INSERT INTO public.place_chat_intro (destination_key, summary) VALUES (''__qa_revoke_auth_insert'', ''direct insert'')'
  );

  BEGIN
    EXECUTE 'SET LOCAL ROLE anon';
    v_bool := public.save_place_chat_intro(v_key, v_sum);
    EXECUTE 'RESET ROLE';
    SELECT summary INTO v_got
    FROM public.place_chat_intro
    WHERE destination_key = v_key;
    IF v_bool IS TRUE AND v_got = v_sum THEN
      PERFORM pg_temp.record('c_anon_rpc_new_key', 'PASS', 'returned true and inserted');
    ELSE
      PERFORM pg_temp.record(
        'c_anon_rpc_new_key',
        'FAIL',
        'returned=' || coalesce(v_bool::text, 'null') || ' summary_match=' || coalesce((v_got = v_sum)::text, 'null')
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('c_anon_rpc_new_key', 'FAIL', SQLSTATE || ' ' || SQLERRM);
  END;

  IF NOT EXISTS (SELECT 1 FROM place_chat_intro_verify_results WHERE check_id = 'a_anon_select') THEN
    BEGIN
      EXECUTE 'SET LOCAL ROLE anon';
      SELECT summary INTO v_got
      FROM public.place_chat_intro
      WHERE destination_key = v_key;
      EXECUTE 'RESET ROLE';
      IF v_got = v_sum THEN
        PERFORM pg_temp.record('a_anon_select', 'PASS', 'anon read the inserted row');
      ELSE
        PERFORM pg_temp.record('a_anon_select', 'FAIL', 'anon read ' || coalesce(v_got, 'null'));
      END IF;
    EXCEPTION WHEN OTHERS THEN
      PERFORM pg_temp.record('a_anon_select', 'FAIL', SQLSTATE || ' ' || SQLERRM);
    END;
  END IF;

  PERFORM pg_temp.expect_denied(
    'b_anon_update',
    'anon',
    'UPDATE public.place_chat_intro SET summary = ''direct update'' WHERE destination_key = ''__qa_revoke_ok'''
  );
  PERFORM pg_temp.expect_denied(
    'b_authenticated_update',
    'authenticated',
    'UPDATE public.place_chat_intro SET summary = ''direct update'' WHERE destination_key = ''__qa_revoke_ok'''
  );
  PERFORM pg_temp.expect_denied(
    'b_anon_delete',
    'anon',
    'DELETE FROM public.place_chat_intro WHERE destination_key = ''__qa_revoke_ok'''
  );
  PERFORM pg_temp.expect_denied(
    'b_authenticated_delete',
    'authenticated',
    'DELETE FROM public.place_chat_intro WHERE destination_key = ''__qa_revoke_ok'''
  );

  SELECT summary INTO v_got
  FROM public.place_chat_intro
  WHERE destination_key = v_key;
  IF v_got IS DISTINCT FROM v_sum THEN
    PERFORM pg_temp.record('b_row_unchanged', 'FAIL', coalesce(v_got, 'missing'));
  ELSE
    PERFORM pg_temp.record('b_row_unchanged', 'PASS', 'summary unchanged after direct writes');
  END IF;

  BEGIN
    EXECUTE 'SET LOCAL ROLE anon';
    v_bool := public.save_place_chat_intro(v_key, v_other);
    EXECUTE 'RESET ROLE';
    SELECT summary INTO v_got
    FROM public.place_chat_intro
    WHERE destination_key = v_key;
    IF v_bool IS FALSE AND v_got = v_sum THEN
      PERFORM pg_temp.record('d_anon_rpc_existing_key', 'PASS', 'returned false and kept the original summary');
    ELSE
      PERFORM pg_temp.record(
        'd_anon_rpc_existing_key',
        'FAIL',
        'returned=' || coalesce(v_bool::text, 'null') || ' summary_match=' || coalesce((v_got = v_sum)::text, 'null')
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('d_anon_rpc_existing_key', 'FAIL', SQLSTATE || ' ' || SQLERRM);
  END;

  IF has_table_privilege('anon', 'public.place_chat_intro', 'SELECT')
     AND NOT has_table_privilege('anon', 'public.place_chat_intro', 'INSERT')
     AND NOT has_table_privilege('anon', 'public.place_chat_intro', 'UPDATE')
     AND NOT has_table_privilege('anon', 'public.place_chat_intro', 'DELETE') THEN
    PERFORM pg_temp.record('e_grants_anon', 'PASS', 'SELECT kept; INSERT/UPDATE/DELETE revoked');
  ELSE
    PERFORM pg_temp.record(
      'e_grants_anon',
      'FAIL',
      'select=' || has_table_privilege('anon', 'public.place_chat_intro', 'SELECT')
        || ' insert=' || has_table_privilege('anon', 'public.place_chat_intro', 'INSERT')
        || ' update=' || has_table_privilege('anon', 'public.place_chat_intro', 'UPDATE')
        || ' delete=' || has_table_privilege('anon', 'public.place_chat_intro', 'DELETE')
    );
  END IF;

  IF has_table_privilege('authenticated', 'public.place_chat_intro', 'SELECT')
     AND NOT has_table_privilege('authenticated', 'public.place_chat_intro', 'INSERT')
     AND NOT has_table_privilege('authenticated', 'public.place_chat_intro', 'UPDATE')
     AND NOT has_table_privilege('authenticated', 'public.place_chat_intro', 'DELETE') THEN
    PERFORM pg_temp.record('e_grants_authenticated', 'PASS', 'SELECT kept; INSERT/UPDATE/DELETE revoked');
  ELSE
    PERFORM pg_temp.record(
      'e_grants_authenticated',
      'FAIL',
      'select=' || has_table_privilege('authenticated', 'public.place_chat_intro', 'SELECT')
        || ' insert=' || has_table_privilege('authenticated', 'public.place_chat_intro', 'INSERT')
        || ' update=' || has_table_privilege('authenticated', 'public.place_chat_intro', 'UPDATE')
        || ' delete=' || has_table_privilege('authenticated', 'public.place_chat_intro', 'DELETE')
    );
  END IF;

  SELECT count(*) INTO v_pub_iud
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name = 'place_chat_intro'
    AND grantee = 'PUBLIC'
    AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE');
  IF v_pub_iud = 0 THEN
    PERFORM pg_temp.record('e_grants_public', 'PASS', 'PUBLIC has no INSERT/UPDATE/DELETE');
  ELSE
    PERFORM pg_temp.record('e_grants_public', 'FAIL', 'PUBLIC write grants=' || v_pub_iud);
  END IF;

  IF has_table_privilege('service_role', 'public.place_chat_intro', 'SELECT')
     AND has_table_privilege('service_role', 'public.place_chat_intro', 'INSERT')
     AND has_table_privilege('service_role', 'public.place_chat_intro', 'UPDATE')
     AND has_table_privilege('service_role', 'public.place_chat_intro', 'DELETE') THEN
    PERFORM pg_temp.record('e_grants_service_role', 'PASS', 'SELECT/INSERT/UPDATE/DELETE remain');
  ELSE
    PERFORM pg_temp.record('e_grants_service_role', 'FAIL', 'service_role lost a DML grant');
  END IF;

  IF has_function_privilege('anon', 'public.save_place_chat_intro(text,text)', 'EXECUTE')
     AND has_function_privilege('authenticated', 'public.save_place_chat_intro(text,text)', 'EXECUTE')
     AND has_function_privilege('service_role', 'public.save_place_chat_intro(text,text)', 'EXECUTE') THEN
    PERFORM pg_temp.record('e_rpc_execute', 'PASS', 'EXECUTE remains for anon, authenticated, service_role');
  ELSE
    PERFORM pg_temp.record('e_rpc_execute', 'FAIL', 'EXECUTE missing on save_place_chat_intro');
  END IF;

  SELECT pg_get_expr(p.polqual, p.polrelid) INTO v_using
  FROM pg_policy AS p
  JOIN pg_class AS c ON c.oid = p.polrelid
  JOIN pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'place_chat_intro'
    AND p.polname = 'place_chat_intro_select_anon'
    AND p.polcmd = 'r';
  IF v_using = 'true' THEN
    PERFORM pg_temp.record('e_policy_select', 'PASS', 'place_chat_intro_select_anon USING (true)');
  ELSE
    PERFORM pg_temp.record('e_policy_select', 'FAIL', coalesce(v_using, 'missing'));
  END IF;

  SELECT count(*) INTO v_write_policies
  FROM pg_policy AS p
  JOIN pg_class AS c ON c.oid = p.polrelid
  JOIN pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'place_chat_intro'
    AND p.polcmd IN ('a', 'w', 'd', '*');
  IF v_write_policies = 0 THEN
    PERFORM pg_temp.record('e_policy_no_writes', 'PASS', 'no INSERT/UPDATE/DELETE/ALL policies');
  ELSE
    PERFORM pg_temp.record('e_policy_no_writes', 'FAIL', 'write policies=' || v_write_policies);
  END IF;

  BEGIN
    EXECUTE 'SET LOCAL ROLE service_role';
    DELETE FROM public.place_chat_intro WHERE destination_key LIKE '__qa_revoke_%';
    GET DIAGNOSTICS v_n = ROW_COUNT;
    EXECUTE 'RESET ROLE';
    SELECT count(*) INTO v_left
    FROM public.place_chat_intro
    WHERE destination_key LIKE '__qa_revoke_%';
    IF v_left = 0 THEN
      PERFORM pg_temp.record('z_cleanup_service_role', 'PASS', 'deleted ' || v_n || ' row(s) as service_role');
    ELSE
      PERFORM pg_temp.record('z_cleanup_service_role', 'FAIL', 'rows left=' || v_left);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('z_cleanup_service_role', 'FAIL', SQLSTATE || ' ' || SQLERRM);
  END;

  RAISE NOTICE 'INFO anon residual truncate=% references=% trigger=%',
    has_table_privilege('anon', 'public.place_chat_intro', 'TRUNCATE'),
    has_table_privilege('anon', 'public.place_chat_intro', 'REFERENCES'),
    has_table_privilege('anon', 'public.place_chat_intro', 'TRIGGER');
END
$verify$;

SELECT check_id, status, detail
FROM place_chat_intro_verify_results
ORDER BY check_id;

DO $gate$
DECLARE
  v_fail integer;
  v_msg text;
  v_n integer;
BEGIN
  SELECT count(*) INTO v_n FROM place_chat_intro_verify_results;
  SELECT count(*), string_agg(check_id || ' ' || detail, ' | ' ORDER BY check_id)
  INTO v_fail, v_msg
  FROM place_chat_intro_verify_results
  WHERE status <> 'PASS';
  IF v_n <> 18 THEN
    RAISE EXCEPTION 'VERIFY FAILED: expected 18 checks, got %', v_n;
  END IF;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'VERIFY FAILED (%): %', v_fail, v_msg;
  END IF;
  RAISE NOTICE 'VERIFY ALL PASS (18 checks)';
END
$gate$;
