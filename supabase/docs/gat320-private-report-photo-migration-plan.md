# GAT-320 기존 비공개 기록 사진 이전 계획 (실행하지 않음)

이 문서는 **계획만** 담아요. 운영 스토리지·운영 DB에서 파일을 옮기거나 지우지 않아요.
GAT-320 코드는 **새로 올리는** 비공개 기록 사진만 `logbook-private` 버킷에 두고, 기존 `images` 버킷 파일은 그대로 둬요.

## 1. 대상 수를 세는 읽기 전용 SQL

운영·스테이징에서 `SELECT`만 실행해요. `UPDATE`/`DELETE`/`storage` 쓰기는 하지 않아요.

```sql
-- 비공개(또는 공개가 아닌) 기록 수
SELECT count(*) AS private_report_count
FROM public.reports
WHERE coalesce(is_deleted, false) = false
  AND coalesce(is_public, false) = false;

-- 비공개 기록에 붙은 images 항목 수 (공개 버킷 URL이 남아 있는 기존 파일)
SELECT count(*) AS private_report_image_item_count
FROM public.reports r
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(to_jsonb(r.images)) = 'array' THEN to_jsonb(r.images)
    ELSE '[]'::jsonb
  END
) AS img
WHERE coalesce(r.is_deleted, false) = false
  AND coalesce(r.is_public, false) = false;

-- 본문에 공개 images 버킷 주소가 들어 있는 비공개 기록 수
SELECT count(*) AS private_report_body_public_image_count
FROM public.reports
WHERE coalesce(is_deleted, false) = false
  AND coalesce(is_public, false) = false
  AND content ILIKE '%/storage/v1/object/public/images/%';

-- 이미 새 비공개 참조를 쓰는 기록 수 (이전 이후 점검용)
SELECT count(*) AS private_ref_report_count
FROM public.reports
WHERE images::text ILIKE '%gateo-private:logbook-private/%'
   OR content ILIKE '%gateo-private:logbook-private/%';
```

`reports.images`가 `text[]`이면 `to_jsonb(r.images)` 대신 `unnest(r.images)`를 쓰면 돼요.

## 2. 백업 방법

1. 이전 창을 잡기 전에 대상 기록 `id`, `user_id`, `images`, `content`, `is_public`만 읽기 전용으로보보내요. 개인 본문 전체를 채팅·이슈에 붙이지 않아요.
2. Storage: `images` 버킷에서 대상 객체 키 목록을 복사해 별도 백업 버킷(예: `images-backup-gat320`)에 **복사만** 해요. 원본은 지우지 않아요.
3. DB: 대상 행을 `reports_images_backup_gat320` 같은 백업 테이블에 `CREATE TABLE … AS SELECT`로 복사해요.
4. 백업 행 수와 객체 수가 1절 집계와 같은지 확인한 뒤에만 이전을 시작해요.

## 3. 이전 스크립트 (초안, 실행 금지)

아래는 나중에 운영자가 검토할 초안이에요. 이번 PR에서는 실행하지 않아요.

```js
// scripts/ops/migrate-private-logbook-photos.mjs  (초안)
// 환경: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY — 운영 키는 이 저장소에 넣지 않음
// 1) 비공개 기록만 페이지 단위로 읽음
// 2) images[] 와 content 안의 /object/public/images/ URL에서 객체 키를 추출
// 3) images 버킷에서 내려받아 logbook-private/{user_id}/{filename} 에 업로드
// 4) DB의 URL을 gateo-private:logbook-private/{user_id}/{filename} 로 바꿈
// 5) 공개 버킷 원본은 바로 지우지 않음 (되돌리기 기간이 끝난 뒤 별도 승인)
```

의사 코드:

```text
for report in private_reports:
  mapping = {}
  for url in report.images + markdown_image_urls(report.content):
    key = public_images_object_key(url)
    dest = f"{report.user_id}/{basename(key)}"
    copy images/key -> logbook-private/dest
    mapping[url] = f"gateo-private:logbook-private/{dest}"
  update reports set images/content using mapping where id = report.id
```

## 4. 되돌리기 SQL·스크립트

DB만 되돌릴 때 (백업 테이블이 있을 때):

```sql
UPDATE public.reports r
SET
  images = b.images,
  content = b.content
FROM public.reports_images_backup_gat320 b
WHERE r.id = b.id;
```

스토리지 되돌리기:

```text
- logbook-private 에 새로 복사한 객체는 이전 배치 id 목록으로만 지움
- images 버킷 원본과 images-backup-gat320 복사는 유지
- 앱은 공개 URL을 계속 읽을 수 있으므로 DB만 되돌려도 화면은 복구됨
```

전체 스키마 되돌리기는 `supabase/migrations/rollback/20261229120000_account_privacy_gat320_rollback.sql`을 참고해요. 기존 파일 이전 되돌리기와 스키마 되돌리기는 따로 실행해요.
