# PR #985 place_toolkit match diff

Generated: 2026-11-29T22:28:53.219Z
Compare: `origin/main` (before) → `b82a3d13fa0b05d7c24e66c9a38bf906400458a0` (after)
Production `place_toolkit` rows (read-only anon REST): **339**
Lookup keys enumerated: **1925**
Changed toolkit outcomes: **6**
「broke a correct match」: **0**

## Changed keys

| key | before → after | classification |
| --- | --- | --- |
| 리마 | toolkit:kilimanjaro; spot:(none) → toolkit:(none); spot:(none) | fixed wrong match |
| 산티아고 | toolkit:santiago-de-compostela; spot:santiago-de-compostela → toolkit:(none); spot:(none) | fixed wrong match |
| lima | toolkit:kilimanjaro; spot:kilimanjaro → toolkit:(none); spot:(none) | fixed wrong match |
| Lima | toolkit:kilimanjaro; spot:kilimanjaro → toolkit:(none); spot:(none) | fixed wrong match |
| santiago | toolkit:santiago-de-compostela; spot:(none) → toolkit:(none); spot:(none) | fixed wrong match |
| Santiago | toolkit:santiago-de-compostela; spot:(none) → toolkit:(none); spot:(none) | fixed wrong match |

## Sanity (제주, 제주도, Jeju, New Delhi, 산티아고, 리마)

| key | before | after | changed? |
| --- | --- | --- | --- |
| 리마 | toolkit:kilimanjaro; spot:(none) | toolkit:(none); spot:(none) | yes |
| 산티아고 | toolkit:santiago-de-compostela; spot:santiago-de-compostela | toolkit:(none); spot:(none) | yes |
| 제주 | toolkit:jeju; spot:jeju | toolkit:jeju; spot:jeju | no |
| 제주도 | toolkit:jeju; spot:jeju | toolkit:jeju; spot:jeju | no |
| jeju | toolkit:jeju; spot:jeju | toolkit:jeju; spot:jeju | no |
| Jeju | toolkit:jeju; spot:jeju | toolkit:jeju; spot:jeju | no |
| New Delhi | toolkit:delhi; spot:delhi | toolkit:delhi; spot:delhi | no |
