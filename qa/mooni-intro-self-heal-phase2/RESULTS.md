# 무니 여행지 개요 2차 — 교체 RPC와 자동 정리

기준은 `origin/main` `ecc440015ec289dced665cd51e0acd8a0aa6be28`예요. 운영 DB에는 마이그레이션을 적용하지 않았고, `replace_place_chat_intro`도 호출하지 않았어요. `save_place_chat_intro` 정의는 바꾸지 않았어요.

## 마이그레이션

`supabase/migrations/20261213163000_place_chat_intro_self_heal.sql`이 백업 표 `place_chat_intro_revision`, 한국 시간 하루 30건 상한 표 `place_chat_intro_regen_log`, 잠금 표 `place_chat_intro_lock`을 만들어요. 세 표 모두 RLS를 켜고 `PUBLIC`, `anon`, `authenticated`의 권한을 걷어요. DML은 `service_role`만 받아요.

`replace_place_chat_intro(text, text, text)`는 `SECURITY DEFINER`이고 `search_path`는 비어 있어요. 실행 권한은 `service_role`만 열려요. 문장 끝·길이·금지문자 정규식은 `20261008120000_save_place_chat_intro_sentence_end.sql`의 `save_place_chat_intro`와 같게 맞춰 두었어요. 잠긴 키는 `42501`, 하루 30건을 넘기면 `54000`으로 멈춰요. 바꾸기 전에 기존 문장을 revision에 남겨요.

잠금 시드는 `seed_place_chat_intro_lock(text[])`예요. `INSERT ... ON CONFLICT DO NOTHING`이라 같은 키를 다시 넣어도 늘지 않아요. `place_chat_intro`에 없는 키도 외래 키 없이 잠금 행만 생겨요. 그 키로 교체를 부르면 없는 행 오류 전에 `42501`로 거절해요. 추측한 운영 키는 마이그레이션에 넣지 않았어요. 실제 `destination_key`를 확인한 뒤에 이 함수로 넣어요.

## 롤백·검증

롤백 파일은 백업 복원 UPDATE를 먼저 두고, 그 다음에 함수와 세 표를 지워요. `place_chat_intro` 표 자체는 지우지 않아요. 복원은 revision에 남은 키를 모두 최근 백업으로 돌려요. 일부만 되돌린 채 표를 지우면 나머지 백업이 사라지기 때문이에요.

검증 SQL은 비운영 데이터베이스용이에요. RLS, 권한 회수, `service_role` 전용 EXECUTE, anon 실행 거절 `42501`, 없는 키 잠금 `42501`, 백업 생성, 하루 30건 `54000`, `save_place_chat_intro` 권한 유지를 봐요. 이 세션에서는 그 파일을 실행하지 않았어요.

## 자동 정리 스크립트

`scripts/mooni-intro-self-heal.mjs`의 기본은 `--dry-run`이에요. `--apply`가 있을 때만 `service_role`로 교체 RPC를 불러요. 행은 `assessPlaceChatIntroSummary`로 검사하고, `isPlaceIntroLocked`인 여행지는 빼요. 새 문장은 `--summaries-file` 또는 `--generate`(gemini-proxy `place_intro`)로 받고, 검사가 `ok === true`이고 문장 끝·길이 검사를 통과할 때만 RPC로 가요. `알 수 없는 지역`처럼 등록 여행지가 아닌 키는 `manual_review_or_delete`로 보고하고 새 문장을 만들지 않아요. `--out`에 JSON과 마크다운을 쓰며, 토큰과 키는 빼요.

## 확인

- `npm run lint:ci` PASS (error 0, 기존 warning 13).
- 빌드 전 `npm run test:health` — 2307 pass, fail 0.
- `npm run test:place-chat-intro-keys` — 26 pass, fail 0.
- `VERCEL_ENV=production npm run build` PASS.
- 빌드 직후 `npm run test:health` — 2307 pass, fail 0.
- `prebuild`가 바꾼 sitemap·RSS·에디토리얼 JSON·크롤러 메타는 커밋하지 않고 되돌렸어요.
- 단위 테스트 8개는 정규식 일치, RLS·REVOKE·`service_role` GRANT, 롤백/검증 파일, P0-7 다섯 행 분류, 잠금 제외, 불합격 재생성의 RPC 0회, `--dry-run` 쓰기 0회를 봐요.

운영 표의 다섯 행은 아직 그대로예요. 교체는 마이그레이션을 비운영에 적용하고, 검증 SQL이 통과한 뒤, 사람이 `--apply`를 실행할 때 일어나요.
