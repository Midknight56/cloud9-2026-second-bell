# Task 02: plant sites per map, named from a callout table

Repo: second-bell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/sites.py`. It turns the bomb plant positions of one map into 2 or 3 plant sites, and names each site A, B or C by the nearest "Site" callout of a public callout table.

## Files
- New: `analysis/sites.py`
- New: `tests/test_sites.py`
- New: `public-data/valorant-callouts.json` (a copy of the file given below, unchanged)
- New: `public-data/DATA-NOTICE.md` (text given below)
- Change nothing else.

The callout table to copy is the lead's callout table (names and positions from valorant-api.com). Shape: `{"source","fetched","note","maps":{"<map name lower case>":{"callouts":[{"region":"Site","super":"A","x":6309.0,"y":-9226.0}, ...]}}}`. A "Site" callout has `region == "Site"` and `super` is the site letter. Coordinates are game units, the same frame as the feed positions.

DATA-NOTICE.md text (write exactly this, then stop; the lead will extend it later):
```
# Data notice
This folder holds small totals computed from the Sky's The Limit 2026 GRID starter data (VCT Americas and Game Changers North America, 2025 and 2026).
It holds no raw match file and no per-event dump.
valorant-callouts.json: map callout names and positions from valorant-api.com. No images.
```

## Write the test first. Show it fail. Then write the code.

## Functions
- `SITE_COUNT = {"haven": 3, "lotus": 3}`; every other map uses 2.
- `cluster_sites(points, k)`: `points` is a list of `(x, y)`. Deterministic k-means. Sort the points first. Start centers with farthest-point seeding: first center is the first sorted point, each next center is the point farthest from the chosen centers. Run Lloyd iterations (max 50) until no assignment changes. Return the centers sorted by `(x, y)` as a list of `(x, y)` tuples. If fewer than `k` distinct points, raise ValueError.
- `name_sites(map_name, centers, callouts)`: `callouts` is the `maps` dict of the table. For each center find the nearest callout with region "Site" for that map. Return a list of letters in the same order as `centers`. If two centers pick the same letter, the center that is nearer keeps it and the other takes the next nearest unused Site letter. A map missing in the table gives letters "A", "B", "C" by center order sorted by x. 
- `build_sites(plants, callouts, minimum=40)`: `plants` is `{map name: [(x, y), ...]}`. For each map with at least `minimum` points return `{map: {"centers": [[x, y], ...], "letters": [...], "counts": [n per site]}}` (centers rounded to whole units; counts are the plants nearest to each center).
- `site_of(sites_for_map, x, y)`: return the letter of the nearest center.

## Tests (synthetic points only)
1. Three tight blobs of 50 points each: `cluster_sites(points, 3)` finds the 3 centers within 1 unit, same result when the point order is shuffled.
2. `name_sites` with a tiny fake table: two sites A and B; centers near each get the right letter.
3. Two centers that both sit nearest to A: the nearer keeps A, the other gets B.
4. A map missing in the table gives A, B by x order.
5. `build_sites` skips a map with fewer than 40 points. 
6. `site_of` returns the nearest letter.
7. A test that reads `public-data/valorant-callouts.json` and checks Haven has Site callouts for A, B and C and Lotus has A, B and C.

## Done when
- New tests pass. Old tests still pass. Only the files listed change.
