# Expected database diff — Clark

No production write was run. The live search card and `/place/clark` come from code (`travelSpots.js`, `citiesData.js`). Supabase is not the city catalog.

## Table that needs rows

`public.place_alias` only.

Cebu rows in `supabase/migrations/20260521120100_seed_place_alias.sql`:

| alias | canonical_slug | source |
| --- | --- | --- |
| 세부 | cebu | travel_spots |
| Cebu | cebu | travel_spots |
| 고래상어 | cebu | search_keys |
| 캐녀닝 | cebu | search_keys |

There is no separate `cebu` alias row. The seed generator folds `Cebu` and `cebu` into one key. `created_at` is the column default `now()` and is not set in the seed.

Clark rows this script would add (same three columns; `created_at` left to the default):

| alias | canonical_slug | source | Cebu counterpart |
| --- | --- | --- | --- |
| 클락 | clark | travel_spots | 세부 / travel_spots |
| Clark | clark | travel_spots | Cebu / travel_spots |
| clark | clark | travel_spots | none — extra, because toolkit `place_id` lookup is case-sensitive and the seed fold would drop it |
| 팜팡가 | clark | search_keys | keyword row (고래상어) |
| 클락프리포트 | clark | search_keys | keyword row |
| 클락국제공항 | clark | search_keys | keyword row (캐녀닝) |

Columns not written: `created_at` (default). No other columns exist on `place_alias` (`alias` PK, `canonical_slug`, `source`, `created_at`).

## Tables that do not get rows

| table | why |
| --- | --- |
| `place_chat_intro` | Korean intro is `travelSpots.desc`. `VITE_GATEO_PLACE_INTRO_OVER_SSOT` defaults off. |
| `place_stats`, `place_wiki`, `place_toolkit`, `place_videos` | Created when a place is visited or a toolkit is generated. Cebu’s rows are usage data, not a city seed. |
| schema | No new column. Ferry JSON stays without `clark` (tier `none` is omitted; Clark is not a ferry island). |

`insert.sql` adds at most the six aliases above, and only when that exact `alias` is absent.
