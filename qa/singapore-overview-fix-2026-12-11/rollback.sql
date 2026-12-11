-- 싱가포르 여행지 개요 정정 롤백
-- update.sql이 넣은 문장이 그대로일 때만 읽기 당시의 도쿄 문장으로 되돌린다.
-- 테이블 구조는 바꾸지 않는다. 이 파일을 만든 에이전트는 실행하지 않았다.

BEGIN;

DO $rollback$
DECLARE
  n integer;
  new_summary text := $txt$싱가포르의 공용어는 말레이어, 만다린, 타밀어, 영어이고, 국어는 로마자로 적는 말레이어예요. 마리나 베이는 미래적인 건축과 현대적인 명소, 도시 스카이라인이 있는 구역이에요. 다운타운의 가든스 바이 더 베이는 2012년에 연 베이 사우스를 중심으로 냉방 온실과 슈퍼트리를 둔 정원이에요.$txt$;
  old_summary text := $txt$도쿄는 첨단 기술과 오랜 전통이 어우러져 독특한 매력을 뽐내는 활기찬 대도시입니다. 눈부신 빌딩 숲 사이로 고즈넉한 신사와 아름다운 정원이 자리해 다채로운 분위기를 선사합니다. 최신 유행을 선도하는 쇼핑 거리, 세계적인 미식 경험, 그리고 깊이 있는 문화 체험까지, 도쿄는 방문객에게 잊지 못할 순간을 선물할 것입니다.$txt$;
BEGIN
  UPDATE public.place_chat_intro
  SET summary = old_summary,
      updated_at = timestamptz '2026-07-30 22:06:35.187638+00'
  WHERE destination_key = '싱가포르'
    AND summary = new_summary;

  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'singapore overview rollback matched % rows, expected 1', n;
  END IF;
END
$rollback$;

COMMIT;
