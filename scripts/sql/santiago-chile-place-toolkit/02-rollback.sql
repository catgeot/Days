-- Rollback for 01-insert.sql. Removes only the curated Chile row.
-- Does not touch santiago-de-compostela (id b81e7e8c-57d4-45a9-a628-6804ebe203d2).

DELETE FROM public.place_toolkit
WHERE place_id = 'santiago'
  AND source = 'manual-homonym-fix';
