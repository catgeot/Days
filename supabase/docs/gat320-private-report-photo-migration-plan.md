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

운영 집계 참고(2026-12 기준, 실행 전 다시 세기): 비공개 기록 **29건**, 이관 대상 공개 버킷 객체 **93개**(이미지 항목·본문 URL 합산 기준으로 운영자가 1절 SQL로 재확인).

## 2. 백업 방법

**만드는 시점**: GAT-320 마이그레이션(`20261229120000_account_privacy_gat320.sql`)과 이 PR은 `images-backup-gat320`을 만들지 않아요. 로컬 `supabase start` 뒤에도 이 버킷이 없는 것이 맞아요. 버킷·백업 테이블·정책은 **기존 비공개 사진 이관 창을 열 때**, 아래 2.1 SQL로 한 번 만들어요. 이관 GO 전에는 실행하지 않아요.

1. 이전 창을 잡기 전에 대상 기록 `id`, `user_id`, `images`, `content`, `is_public`만 읽기 전용으로보보내요. 개인 본문 전체를 채팅·이슈에 붙이지 않아요.
2. 이관 창 시작 시 2.1 SQL로 비공개 백업 버킷 `images-backup-gat320`과 백업 테이블을 만들어요.
3. Storage: `images` 버킷에서 대상 객체 키 목록을 복사해 `images-backup-gat320`에 **복사만** 해요. 원본은 지우지 않아요.
4. DB: 대상 행을 `reports_images_backup_gat320` 백업 테이블에 `CREATE TABLE … AS SELECT`로 복사해요.
5. 백업 행 수와 객체 수가 1절 집계와 같은지 확인한 뒤에만 이전을 시작해요.

### 2.1 백업 버킷·백업 테이블 준비 SQL (이관 창에서만, 여기서 실행하지 않음)

백업 버킷은 **반드시 비공개**(`public = false`)예요. `anon`·`authenticated`용 `storage.objects` 정책은 두지 않아요. 정책이 없으면 일반 사용자는 객체를 읽거나 쓸 수 없고, 복사·복구는 `service_role`만 해요. 백업 테이블은 RLS를 켜고 **일반 정책은 두지 않아요**. `service_role`만 읽고 써요.

```sql
-- Storage: 전용 백업 버킷 (비공개)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'images-backup-gat320',
  'images-backup-gat320',
  false,
  52428800,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public;

-- 비공개 버킷 + 일반 정책 없음 = anon/authenticated 접근 불가.
-- 실수로 열린 정책이 있으면 이관 전에 지워요.
DROP POLICY IF EXISTS "images_backup_gat320_anon_all" ON storage.objects;
DROP POLICY IF EXISTS "images_backup_gat320_authenticated_all" ON storage.objects;

-- DB: 이전 전 스냅샷 (스키마는 운영 reports와 동일하게 맞춤)
CREATE TABLE IF NOT EXISTS public.reports_images_backup_gat320 (
  LIKE public.reports INCLUDING ALL
);

ALTER TABLE public.reports_images_backup_gat320 ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reports_images_backup_gat320 FROM PUBLIC;
REVOKE ALL ON TABLE public.reports_images_backup_gat320 FROM anon, authenticated;
GRANT ALL ON TABLE public.reports_images_backup_gat320 TO service_role;
```

`CREATE TABLE … AS SELECT … WHERE …`로 행을 채운 뒤에도 RLS·GRANT는 위와 같아요. 정책을 추가하지 않으면 `authenticated`·`anon`은 행을 읽을 수 없고, Edge·이관 스크립트는 `service_role`로만 접근해요.

## 3. 이전 스크립트 (초안, 실행 금지)

아래는 나중에 운영자가 검토할 초안이에요. 이번 PR에서는 실행하지 않아요.

```js
// scripts/ops/migrate-private-logbook-photos.mjs  (초안)
// 환경: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY — 운영 키는 이 저장소에 넣지 않음
// 1) 비공개 기록만 페이지 단위로 읽음
// 2) images[] 와 content 안의 /object/public/images/ URL에서 객체 키를 추출
// 3) images 버킷에서 내려받아 logbook-private/{user_id}/{filename} 에 업로드
// 4) DB의 URL을 gateo-private:logbook-private/{user_id}/{filename} 로 바꿈
// 5) 공개 버킷 원본은 바로 지우지 않음 (4절 검증·승인 후 삭제)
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

## 4. 이전 후 검증·공개 원본 삭제 (4단계)

이전 배치가 끝난 뒤 순서를 지켜요.

1. **라이브 표시 확인** — 운영(또는 스테이징) 앱에서 **비공개 기록 전부**(집계 참고 **29건**)를 본인·운영 계정으로 열어, 첨부·본문 사진이 **signed URL**로만 뜨는지 봐요. 공개 `images` URL이 남아 있으면 이전·DB 갱신을 멈추고 되돌리기(5절)를 검토해요.
2. **하루 관찰** — 최소 **24시간** 동안 오류·누락 신고가 없는지 봐요. 이 기간에는 `images` 버킷 원본을 지우지 않아요.
3. **공개 버킷 원본 삭제** — 관찰 후 **비서실장 별도 GO**가 있을 때만, 대상 **93개**(1절 집계로 다시 확인) `images` 객체를 삭제해요.
   - **이유**: DB와 앱이 비공개 참조를 써도, 공개 버킷에 파일이 남으면 **URL을 아는 사람은 누구나** 여전히 열 수 있어요.
   - GO 없이 삭제하지 않아요.
4. **삭제 이후 되돌리기(스토리지)** — 잘못 지웠거나 화면이 깨지면:
   - `images-backup-gat320`에서 같은 객체 키로 `images` 버킷에 **다시 복사**해요.
   - 필요하면 5절 DB 백업 테이블로 `reports` 행도 되돌려요.

## 5. 되돌리기 SQL·스크립트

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
- images 버킷을 비운 경우: images-backup-gat320 → images 로 키 단위 복사 복구
- DB만 되돌리면 공개 URL이 살아 있는 한 예전 화면도 복구될 수 있음(원본이 남아 있을 때)
```

전체 스키마 되돌리기는 `supabase/migrations/rollback/20261229120000_account_privacy_gat320_rollback.sql`을 참고해요. 기존 파일 이전 되돌리기와 스키마 되돌리기는 따로 실행해요.

## 6. `profile_author_cards` 뷰와 디오 회귀 범위

### 6.1 뷰 정의·보안 (마이그레이션 `20261229120000_account_privacy_gat320.sql`)

- **내보내는 열**: `id`, `display_name`, `profile_public`, 그리고 **프로필 공개(`profile_public IS TRUE`)일 때만** `avatar_url`, `avatar_urls`. 이메일·비밀번호·기타 `profiles` 비공개 열은 없어요.
- **`security_invoker = false`**: 뷰 정의자(definer) 권한으로 `profiles`를 읽어, **RLS 때문에 타인 `profiles` 행이 막혀도** 필명·공개 여부·(공개 시) 사진만 일관되게 내보내요. 호출자가 `profiles` SELECT 정책을 통과하지 못해도 **필명은 항상** 노출돼요.
- **`security_barrier = true`**: 플래너가 뷰 밖 조건으로 `profiles` 비공개 열을 끌어내지 못하게 막아요.
- **`GRANT SELECT`**: `anon`, `authenticated`, `service_role` — 공개 글·댓글·후기에서 익명·로그인 사용자가 author card를 읽을 수 있게 해요.

### 6.2 코드에서 `profiles` / author 읽기 경로 (`rg` 기준, 2026-12-29)

| 파일:줄 | 읽기 경로 | 비공개 프로필(`profile_public = false`)일 때 화면·동작 | 회귀 |
|---------|-----------|--------------------------------------------------------|------|
| `src/pages/DailyReport/utils/reportAuthor.js:28` | `profile_author_cards` → 실패 시 `profiles` 폴백 | 필명 유지, 아바타·`avatar_urls` 빈 값 (`attachAuthorLabels` / `fillMissingReviewAuthors`) | 폴백만 쓰이면 RLS로 타인 필명 누락 가능 |
| `src/pages/DailyReport/utils/reportAuthor.js:33` | `profiles` 직접 SELECT (뷰 미배포·스키마 오류 시) | 타인 행 조회 불가 → 빈 맵 → 「여행자」 폴백. id 조각은 쓰지 않음 | 필명 누락 가능 |
| `src/pages/DailyReport/hooks/useDashboardData.js:77` | `attachAuthorLabels` → 위 뷰 | 공개 피드 카드: 필명 O, 사진 X | — |
| `src/pages/DailyReport/components/RecentList.jsx:447` | `author_label` / `author_avatar` (위 훅) | 공개 모드 목록에 필명·(공개 시만) 썸네일 | — |
| `src/pages/DailyReport/PublicViewer.jsx:197` | `fetchAuthorProfiles` | 공개 글 상단: 필명 O, 비공개면 사진 X | — |
| `src/pages/DailyReport/components/LogbookComments.jsx:20` | `fetchAuthorProfiles` | 댓글: 필명 O, 비공개면 아바타 X | — |
| `src/components/PlaceCard/hooks/useRelatedBlogs.js:26` | `attachAuthorLabels` | 장소 연관 로그북: 필명 O | — |
| `src/hooks/usePlaceReviews.js:18,151,193` | PostgREST embed `user:profiles!user_id(...)` + `fillMissingReviewAuthors` | RLS로 embed 비면 뷰로 필명·아바타 보강 | 힌트 없으면 로컬 이중 관계에서 PGRST201 |
| `src/components/PlaceCard/tabs/ReviewsTab.jsx:401-415` | `review.user` (위 훅 결과) | 후기: 필명 O, 비공개면 이니셜·사진 X | — |
| `src/components/PlaceCard/hooks/useVisitStories.js:74` | `user_id` + embed `user:profiles!user_id(display_name)` + `fillMissingReviewAuthors` | 방문 스토리 카드: 필명 O (fill 경유) | `user_id` 없으면 fill이 건너뛰어 「익명 사용자」 |
| `src/components/PlaceCard/common/PlaceVisitStoryCards.jsx:24` | `source.user.display_name` (fill 이후) | 필명 없으면 i18n 폴백 문구 | fill 실패 시 익명 폴백 |
| `src/shared/api/supabase.js:112` | `profiles` `select *` | **본인만** (RLS `auth.uid() = id`) | — |
| `src/shared/Auth/useAccountProfile.js:23` | `fetchUserProfile` | 로고 패널·계정: 본인 필명·사진 | — |
| `src/pages/Home/components/LogoPanel.jsx:64-166` | `useAccountProfile` / 세션 라벨 | 홈 사이드: **본인** 표시만, 타인 프로필 없음 | — |
| `src/pages/DailyReport/hooks/usePenName.js:22,41` | `fetchUserProfile` + `profiles` upsert | /blog 필명 편집: 본인 | — |
| `src/shared/Auth/uploadProfileAvatar.js:49,60` | `profiles` upsert + storage `profiles` | 본인 아바타 업로드 | — |
| `src/hooks/usePlaceReviews.js:23` | `place_review_likes(user_id)` only | 좋아요 수·본인 좋아요 여부만, **타인 필명 없음** | — |

**회귀 위험 요약 (코드 수정 없이 모니터링)**

- `reportAuthor.js`의 **`profiles` 폴백**(뷰 미적용·PostgREST 오류): 타인 필명이 「여행자」로 바뀔 수 있어요. id 조각은 화면에 나가지 않아요.
- `usePlaceReviews` / `useVisitStories`의 **FK embed `profiles!user_id`**: 운영 FK 이름은 `fk_place_reviews_profiles`, 로컬 QA 기준선 이름은 `place_reviews_user_id_fkey`라서 열 힌트를 써요. 마이그레이션 전·뷰 장애 시 embed가 비고 `fillMissingReviewAuthors`가 실패하면 후기·방문 스토리에서 익명 폴백이 늘 수 있어요 (현재 코드는 fill 호출함).

## 7. 스테이징 TLS 실패로 시험하지 못한 범위

스테이징 Supabase/Vercel TLS가 깨져 Cloud 에이전트·CI E2E mock으로만 검증한 항목이에요. 운영 반영 전 사람이 아래를 확인해요.

| 항목 | 확인 방법 |
|------|-----------|
| 실제 비밀번호 변경·설정 메일 발송 | 운영 Auth에서 테스트 계정으로 「비밀번호 변경 메일」·소셜 전용 「설정 메일」 요청 → 수신·링크 도메인 |
| 실제 RLS(`profiles`·`reports`) | 비공개 프로필 계정 A, 계정 B로 REST/앱에서 A 프로필 직접 조회 거절, 공개 글에는 A 필명만 노출 |
| `logbook-private` 업로드·**signed URL** 표시 | 비공개 기록에 사진 첨부 → 저장 → 재로그인 후 미리보기·본문 URL이 signed이고 만료 후 갱신되는지 |
| 재설정 링크 세션 + `require_current_password` | 메일 링크 recovery 세션에서 비밀번호 저장 성공, 일반 로그인 세션에서 `updateUser({ password })`만 보내면 거절. `secure_password_change`만으로는 로그인 24시간 안 세션을 막지 못함 |
| 이관 4단계(29건 signed URL·93개 삭제) | 본 문서 4절·비서실장 GO 후 운영에서만 |