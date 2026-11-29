-- Read-only check. Peru row should be Lima. Kilimanjaro row stays Tanzania.

SELECT
  id,
  place_id,
  source,
  name_ko,
  name_en,
  lat,
  lng,
  essential_guide->>'primary_arrival_airports_iata' AS primary_raw,
  essential_guide->'primary_arrival_airports_iata' AS primary_iata,
  left(essential_guide#>>'{categories,map_poi,advice}', 180) AS map_poi,
  left(essential_guide#>>'{categories,transport,advice}', 180) AS transport
FROM public.place_toolkit
WHERE place_id IN ('lima', 'kilimanjaro')
ORDER BY place_id;

-- Expect:
-- lima
--   source manual-homonym-fix
--   primary ["LIM"]
--   map_poi contains 미라플로레스 or Plaza de Armas; must not contain Kilimanjaro
-- kilimanjaro
--   primary does not include LIM
--   map_poi still Tanzania / Kilimanjaro content