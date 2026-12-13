-- 비운영 검증: 20261213163000_place_chat_intro_self_heal.sql 적용 뒤.
-- 운영 DB에서 실행하지 않아요. 테스트 행(__qa_self_heal_)을 넣고 지워요.
-- 슈퍼유저로 실행하고, service_role 은 BYPASSRLS 라고 가정해요.
--   psql -v ON_ERROR_STOP=1 -f supabase/migrations/verify/place_chat_intro_self_heal.sql
-- 한국 시간 오늘 교체 로그가 이미 30건이면 백업 생성 검사는 실패로 남아요.

DROP TABLE IF EXISTS place_chat_intro_self_heal_verify_results;
CREATE TEMP TABLE place_chat_intro_self_heal_verify_results (
  check_id text PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('PASS', 'FAIL')),
  detail text NOT NULL
);

CREATE OR REPLACE FUNCTION pg_temp.record(p_id text, p_status text, p_detail text)
RETURNS void
LANGUAGE sql
AS $$
  INSERT INTO place_chat_intro_self_heal_verify_results (check_id, status, detail)
  VALUES (p_id, p_status, p_detail);
$$;

DO $verify$
DECLARE
  v_old text := '강원도 홍천의 공작산 자락에 아늑하게 품겨 있는 수타사는 신라 시대에 처음 세워졌다고 전해지는 유서 깊은 산사입니다. 사계절 숲길과 고즈넉한 법당이 어우러져, 잠시 발길을 멈추고 쉬어 가 보기 좋습니다.';
  v_new text := '단양 남한강에 선 도담삼봉은 세 봉우리가 물 위에 솟은 석회암 경관입니다. 강변을 따라 걸으며 봉우리 모양을 바라보기 좋습니다.';
  v_cap text := '사하라 사막은 북아프리카를 가로지르는 넓은 모래와 바위 지대입니다. 밤에는 사구 위에서 별이 선명하게 보입니다.';
  v_key text := '__qa_self_heal_ok';
  v_cap_key text := '__qa_self_heal_cap';
  v_missing text := '__qa_self_heal_missing_key';
  v_bool boolean;
  v_got text;
  v_reason text;
  v_recent integer;
  v_seed integer;
  v_day_start timestamptz;
  v_pad integer;
  v_i integer;
  v_rls integer;
  v_open_grants integer;
BEGIN
  DELETE FROM public.place_chat_intro_revision WHERE destination_key LIKE '__qa_self_heal_%';
  DELETE FROM public.place_chat_intro_regen_log WHERE destination_key LIKE '__qa_self_heal_%';
  DELETE FROM public.place_chat_intro_lock WHERE destination_key LIKE '__qa_self_heal_%';
  DELETE FROM public.place_chat_intro WHERE destination_key LIKE '__qa_self_heal_%';

  SELECT count(*) INTO v_rls
  FROM pg_class AS c
  JOIN pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN (
      'place_chat_intro_revision',
      'place_chat_intro_regen_log',
      'place_chat_intro_lock'
    )
    AND c.relrowsecurity IS TRUE;
  IF v_rls = 3 THEN
    PERFORM pg_temp.record('a_rls', 'PASS', 'three tables have RLS');
  ELSE
    PERFORM pg_temp.record('a_rls', 'FAIL', 'rls tables=' || v_rls);
  END IF;

  SELECT count(*) INTO v_open_grants
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN (
      'place_chat_intro_revision',
      'place_chat_intro_regen_log',
      'place_chat_intro_lock'
    )
    AND grantee IN ('PUBLIC', 'anon', 'authenticated');
  IF v_open_grants = 0 THEN
    PERFORM pg_temp.record('b_revoke_tables', 'PASS', 'PUBLIC anon authenticated have no table grants');
  ELSE
    PERFORM pg_temp.record('b_revoke_tables', 'FAIL', 'open grants=' || v_open_grants);
  END IF;

  IF has_table_privilege('service_role', 'public.place_chat_intro_revision', 'SELECT')
     AND has_table_privilege('service_role', 'public.place_chat_intro_regen_log', 'INSERT')
     AND has_table_privilege('service_role', 'public.place_chat_intro_lock', 'INSERT')
     AND NOT has_table_privilege('anon', 'public.place_chat_intro_lock', 'SELECT')
     AND NOT has_table_privilege('authenticated', 'public.place_chat_intro_revision', 'SELECT') THEN
    PERFORM pg_temp.record('c_table_privileges', 'PASS', 'service_role keeps DML; anon and authenticated do not');
  ELSE
    PERFORM pg_temp.record('c_table_privileges', 'FAIL', 'table privilege mismatch');
  END IF;

  SELECT count(*) INTO v_open_grants
  FROM information_schema.routine_privileges
  WHERE specific_schema = 'public'
    AND routine_name IN ('replace_place_chat_intro', 'seed_place_chat_intro_lock')
    AND grantee IN ('PUBLIC', 'anon', 'authenticated')
    AND privilege_type = 'EXECUTE';
  IF has_function_privilege('service_role', 'public.replace_place_chat_intro(text,text,text)', 'EXECUTE')
     AND NOT has_function_privilege('anon', 'public.replace_place_chat_intro(text,text,text)', 'EXECUTE')
     AND NOT has_function_privilege('authenticated', 'public.replace_place_chat_intro(text,text,text)', 'EXECUTE')
     AND has_function_privilege('service_role', 'public.seed_place_chat_intro_lock(text[])', 'EXECUTE')
     AND NOT has_function_privilege('anon', 'public.seed_place_chat_intro_lock(text[])', 'EXECUTE')
     AND v_open_grants = 0 THEN
    PERFORM pg_temp.record('d_execute_service_role', 'PASS', 'EXECUTE is service_role only');
  ELSE
    PERFORM pg_temp.record('d_execute_service_role', 'FAIL', 'function privilege mismatch open=' || v_open_grants);
  END IF;

  BEGIN
    EXECUTE 'SET LOCAL ROLE anon';
    PERFORM public.replace_place_chat_intro(v_key, v_new, 'verify');
    EXECUTE 'RESET ROLE';
    PERFORM pg_temp.record('e_anon_execute', 'FAIL', 'anon execute succeeded');
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLSTATE = '42501' THEN
      PERFORM pg_temp.record('e_anon_execute', 'PASS', SQLSTATE);
    ELSE
      PERFORM pg_temp.record('e_anon_execute', 'FAIL', SQLSTATE || ' ' || SQLERRM);
    END IF;
  WHEN OTHERS THEN
    PERFORM pg_temp.record('e_anon_execute', 'FAIL', SQLSTATE || ' ' || SQLERRM);
  END;

  BEGIN
    EXECUTE 'SET LOCAL ROLE service_role';
    v_seed := public.seed_place_chat_intro_lock(ARRAY[v_missing]::text[]);
    EXECUTE 'RESET ROLE';
    IF v_seed = 1 AND EXISTS (
      SELECT 1 FROM public.place_chat_intro_lock WHERE destination_key = v_missing
    ) AND NOT EXISTS (
      SELECT 1 FROM public.place_chat_intro WHERE destination_key = v_missing
    ) THEN
      PERFORM pg_temp.record('f_seed_missing_key', 'PASS', 'lock row inserted without a live intro');
    ELSE
      PERFORM pg_temp.record('f_seed_missing_key', 'FAIL', 'seed=' || coalesce(v_seed::text, 'null'));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('f_seed_missing_key', 'FAIL', SQLSTATE || ' ' || SQLERRM);
  END;

  BEGIN
    EXECUTE 'SET LOCAL ROLE service_role';
    v_seed := public.seed_place_chat_intro_lock(ARRAY[v_missing]::text[]);
    EXECUTE 'RESET ROLE';
    IF v_seed = 0 THEN
      PERFORM pg_temp.record('f_seed_idempotent', 'PASS', 'second seed inserted 0');
    ELSE
      PERFORM pg_temp.record('f_seed_idempotent', 'FAIL', 'seed=' || coalesce(v_seed::text, 'null'));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM pg_temp.record('f_seed_idempotent', 'FAIL', SQLSTATE || ' ' || SQLERRM);
  END;

  BEGIN
    EXECUTE 'SET LOCAL ROLE service_role';
    PERFORM public.replace_place_chat_intro(v_missing, v_new, 'verify-lock');
    EXECUTE 'RESET ROLE';
    PERFORM pg_temp.record('g_lock_42501', 'FAIL', 'locked missing key was replaced');
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = '42501' THEN
      PERFORM pg_temp.record('g_lock_42501', 'PASS', SQLSTATE || ' ' || SQLERRM);
    ELSE
      PERFORM pg_temp.record('g_lock_42501', 'FAIL', SQLSTATE || ' ' || SQLERRM);
    END IF;
  END;

  DELETE FROM public.place_chat_intro_lock WHERE destination_key = v_missing;

  v_day_start := (date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul');
  SELECT count(*)::integer INTO v_recent
  FROM public.place_chat_intro_regen_log
  WHERE created_at >= v_day_start;

  IF v_recent >= 30 THEN
    PERFORM pg_temp.record('h_backup_created', 'FAIL', 'Korea-day replace log already at ' || v_recent);
  ELSE
    INSERT INTO public.place_chat_intro (destination_key, summary)
    VALUES (v_key, v_old);
    BEGIN
      EXECUTE 'SET LOCAL ROLE service_role';
      v_bool := public.replace_place_chat_intro(v_key, v_new, 'verify');
      EXECUTE 'RESET ROLE';
      SELECT summary, reason INTO v_got, v_reason
      FROM public.place_chat_intro_revision
      WHERE destination_key = v_key
      ORDER BY replaced_at DESC
      LIMIT 1;
      IF v_bool IS TRUE
         AND v_got = v_old
         AND v_reason = 'verify'
         AND EXISTS (
           SELECT 1 FROM public.place_chat_intro
           WHERE destination_key = v_key AND summary = v_new
         )
         AND EXISTS (
           SELECT 1 FROM public.place_chat_intro_regen_log WHERE destination_key = v_key
         ) THEN
        PERFORM pg_temp.record('h_backup_created', 'PASS', 'revision kept the previous summary');
      ELSE
        PERFORM pg_temp.record(
          'h_backup_created',
          'FAIL',
          'returned=' || coalesce(v_bool::text, 'null') || ' backup=' || coalesce(v_got, 'null')
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      PERFORM pg_temp.record('h_backup_created', 'FAIL', SQLSTATE || ' ' || SQLERRM);
    END;
  END IF;

  INSERT INTO public.place_chat_intro (destination_key, summary)
  VALUES (v_cap_key, v_old)
  ON CONFLICT (destination_key) DO NOTHING;

  SELECT count(*)::integer INTO v_recent
  FROM public.place_chat_intro_regen_log
  WHERE created_at >= v_day_start;
  v_pad := 30 - v_recent;
  IF v_pad > 0 THEN
    FOR v_i IN 1..v_pad LOOP
      INSERT INTO public.place_chat_intro_regen_log (destination_key)
      VALUES ('__qa_self_heal_pad_' || v_i::text);
    END LOOP;
  END IF;

  BEGIN
    EXECUTE 'SET LOCAL ROLE service_role';
    PERFORM public.replace_place_chat_intro(v_cap_key, v_cap, 'verify-cap');
    EXECUTE 'RESET ROLE';
    PERFORM pg_temp.record('i_daily_54000', 'FAIL', 'replace succeeded at the daily cap');
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = '54000' THEN
      PERFORM pg_temp.record('i_daily_54000', 'PASS', SQLSTATE || ' ' || SQLERRM);
    ELSE
      PERFORM pg_temp.record('i_daily_54000', 'FAIL', SQLSTATE || ' ' || SQLERRM);
    END IF;
  END;

  IF has_function_privilege('anon', 'public.save_place_chat_intro(text,text)', 'EXECUTE')
     AND has_function_privilege('authenticated', 'public.save_place_chat_intro(text,text)', 'EXECUTE')
     AND has_function_privilege('service_role', 'public.save_place_chat_intro(text,text)', 'EXECUTE') THEN
    PERFORM pg_temp.record('j_save_unchanged', 'PASS', 'save_place_chat_intro EXECUTE grants remain');
  ELSE
    PERFORM pg_temp.record('j_save_unchanged', 'FAIL', 'save_place_chat_intro EXECUTE changed');
  END IF;

  DELETE FROM public.place_chat_intro_revision WHERE destination_key LIKE '__qa_self_heal_%';
  DELETE FROM public.place_chat_intro_regen_log WHERE destination_key LIKE '__qa_self_heal_%';
  DELETE FROM public.place_chat_intro_lock WHERE destination_key LIKE '__qa_self_heal_%';
  DELETE FROM public.place_chat_intro WHERE destination_key LIKE '__qa_self_heal_%';
  PERFORM pg_temp.record('z_cleanup', 'PASS', 'qa rows removed');
END
$verify$;

SELECT check_id, status, detail
FROM place_chat_intro_self_heal_verify_results
ORDER BY check_id;

DO $gate$
DECLARE
  v_fail integer;
  v_msg text;
  v_n integer;
BEGIN
  SELECT count(*) INTO v_n FROM place_chat_intro_self_heal_verify_results;
  SELECT count(*), string_agg(check_id || ' ' || detail, ' | ' ORDER BY check_id)
  INTO v_fail, v_msg
  FROM place_chat_intro_self_heal_verify_results
  WHERE status <> 'PASS';
  IF v_n <> 12 THEN
    RAISE EXCEPTION 'VERIFY FAILED: expected 12 checks, got %', v_n;
  END IF;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'VERIFY FAILED (%): %', v_fail, v_msg;
  END IF;
  RAISE NOTICE 'VERIFY ALL PASS (12 checks)';
END
$gate$;
