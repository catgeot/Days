-- Rollback for 01-insert.sql. Removes only the curated Peru Lima row.
-- Does not touch place_id = 'kilimanjaro' (Mount Kilimanjaro, Tanzania).

DELETE FROM public.place_toolkit
WHERE place_id = 'lima'
  AND source = 'manual-homonym-fix';