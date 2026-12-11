-- Clark (slug clark) place_alias rows only.
-- Search and /place/clark read the code SSOT. This script is not applied to production here.
-- INSERT only. No UPDATE, DELETE, or DDL.
-- Re-running inserts nothing once these aliases exist.

BEGIN;

INSERT INTO public.place_alias (alias, canonical_slug, source)
SELECT v.alias, v.canonical_slug, v.source
FROM (
  VALUES
    ('클락', 'clark', 'travel_spots'),
    ('Clark', 'clark', 'travel_spots'),
    ('clark', 'clark', 'travel_spots'),
    ('팜팡가', 'clark', 'search_keys'),
    ('클락프리포트', 'clark', 'search_keys'),
    ('클락국제공항', 'clark', 'search_keys')
) AS v(alias, canonical_slug, source)
WHERE v.canonical_slug = 'clark'
  AND NOT EXISTS (
    SELECT 1
    FROM public.place_alias AS existing
    WHERE existing.alias = v.alias
  );

COMMIT;
