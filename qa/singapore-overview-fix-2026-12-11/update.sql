-- 싱가포르 여행지 개요 정정
-- 대상: public.place_chat_intro.destination_key = '싱가포르'
-- 이 스크립트는 테이블 구조를 바꾸지 않는다. DDL, GRANT, 컬럼 추가 없음.
-- anon 직접 UPDATE는 이미 revoke 되어 있다. SQL 편집기에서 테이블을 고칠 수 있는 역할로만 실행한다.
-- 이 파일을 만든 에이전트는 실행하지 않았다.
-- 현재 summary가 아래 도쿄 문장과 글자까지 같을 때만 1행을 바꾼다. 아니면 예외로 롤백된다.

BEGIN;

DO $fix$
DECLARE
  n integer;
  old_summary text := $txt$도쿄는 첨단 기술과 오랜 전통이 어우러져 독특한 매력을 뽐내는 활기찬 대도시입니다. 눈부신 빌딩 숲 사이로 고즈넉한 신사와 아름다운 정원이 자리해 다채로운 분위기를 선사합니다. 최신 유행을 선도하는 쇼핑 거리, 세계적인 미식 경험, 그리고 깊이 있는 문화 체험까지, 도쿄는 방문객에게 잊지 못할 순간을 선물할 것입니다.$txt$;
  new_summary text := $txt$싱가포르의 공용어는 말레이어, 만다린, 타밀어, 영어이고, 국어는 로마자로 적는 말레이어예요. 마리나 베이는 미래적인 건축과 현대적인 명소, 도시 스카이라인이 있는 구역이에요. 다운타운의 가든스 바이 더 베이는 2012년에 연 베이 사우스를 중심으로 냉방 온실과 슈퍼트리를 둔 정원이에요.$txt$;
BEGIN
  IF char_length(new_summary) NOT BETWEEN 40 AND 1200 THEN
    RAISE EXCEPTION 'summary length % is outside 40-1200', char_length(new_summary);
  END IF;
  IF new_summary !~ '[.!?]\s*$' THEN
    RAISE EXCEPTION 'summary must end with a complete sentence';
  END IF;

  UPDATE public.place_chat_intro
  SET summary = new_summary,
      updated_at = now()
  WHERE destination_key = '싱가포르'
    AND summary = old_summary;

  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'singapore overview update matched % rows, expected 1', n;
  END IF;
END
$fix$;

COMMIT;
