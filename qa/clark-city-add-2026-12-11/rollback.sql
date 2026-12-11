-- Deletes only the Clark aliases inserted by insert.sql. Does not touch other slugs.

BEGIN;

DELETE FROM public.place_alias
WHERE canonical_slug = 'clark'
  AND alias IN (
    '클락',
    'Clark',
    'clark',
    '팜팡가',
    '클락프리포트',
    '클락국제공항'
  );

COMMIT;
