-- Read-only check. Chile row should be Santiago, Chile. Galicia row stays Compostela.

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
WHERE place_id IN ('santiago', 'santiago-de-compostela')
ORDER BY place_id;

-- Expect:
-- santiago
--   source manual-homonym-fix
--   primary ["SCL"]
--   map_poi contains 아르마스 광장 and does not contain 콤포스텔라
-- santiago-de-compostela
--   id b81e7e8c-57d4-45a9-a628-6804ebe203d2
--   primary ["SCQ","MAD"]
--   map_poi still contains 산티아고 데 콤포스텔라 대성당
