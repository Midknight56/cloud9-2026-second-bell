# Task 05: write the public data files for the tells screen

Repo: second-bell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/publish.py` and a `--prepare-public` option in `serve.py`. Together they rebuild `public-data/` from the starter data: read all series, find plant sites, find tells, run the shuffle test, and write small JSON files the static site loads. No raw match file and no per-event dump ever goes into the repo.

## Files
- New: `analysis/publish.py`
- New: `tests/test_publish.py`
- Change: `serve.py` (add the option only; keep every existing option working)
- Change: `public-data/DATA-NOTICE.md` (extend, see below)
- Change nothing else.

## `analysis/publish.py`
`build_public(rounds, plants, callouts, trials=200)` -> dict of file name to JSON-friendly object:
- `"tells.json"`: the output of `analysis.tells.build_tells(rounds, plants, sites, trials=trials)` plus these keys: `"sites"` (the sites dict), `"report"` (leave `{}`; the caller fills it), `"generated"` (leave `""`), `"range"` (`[first date, last date]` over all rounds), `"counts"`: `{"rounds": len(rounds), "plantedRounds": rounds with a plant, "series": distinct sid, "teams": distinct attacker team names with tells groups, "groups": number of groups}`.
- `"maps.json"`: `{map: {"bounds": ..., "callouts": [{"name","region","super","nx","ny"}...], "zones": [9 labels, index gy*3+gx], "density": {"size": 48, "cells": [...]}, "plants": [[nx, ny]...]}}` for every map in `sites`. Normalise plant and cast positions with the map bounds (take the bounds from the plant fact of any round of that map). Callout label rule: region "Site" gives "<super> Site"; region "Spawn" gives "<Attacker|Defender> Spawn"; otherwise "<super> <region>". A zone label is the label of the callout nearest to the zone centre (zone centre in normalised units, then to world units with the bounds; straight world distance). Density: 48 by 48 counts from the normalised origins of all uses with quality "ok" in the first 20 s, plus all plants; ignore values outside 0 to 1. `callouts` here is the whole table (the JSON file's top-level object with a "maps" key). Plants rounded to 3 decimals, sorted.

`write_public(files, folder, report)`: write each file with `json.dumps(..., separators=(",", ":"), ensure_ascii=False, sort_keys=True)`, UTF-8, atomically (write `.partial`, rename). Put `report` and `generated` (UTC ISO date string) into `tells.json` before writing. Refuse a folder that is not inside the repo's `public-data`. After writing, check that no key named `uses` appears anywhere in the written text outside `examples`, and that the total size of `tells.json` is under 8 MB; raise ValueError otherwise.

## `serve.py`
Add `--prepare-public`. It does: `from analysis import collect, publish, sites`, `rounds, plants, report = collect.collect()`, build `plant points per map` from the plant facts of the returned rounds (`{map: [(x, y), ...]}`, skip None), `sites.build_sites(...)` with the callouts `maps` dict loaded from `public-data/valorant-callouts.json`, then `build_public(...)` and `write_public(...)` into `<repo>/public-data`. Print: rounds, planted rounds, series, groups, tells per grade, and the shuffle table (real against chance for each bar). It must refuse to run when `--prepare` or `--source` is also given. It needs `STL_DATA_DIR`, as the other prepare option does.

## DATA-NOTICE.md
Replace the file with this text:
```
# Data notice
Source: Sky's The Limit 2026 GRID starter data (VCT Americas and Game Changers North America, 2025 and 2026).
What is here: small totals only. tells.json holds opening tells per team and map with counts, the rounds behind them (series id, game number, round number, date, opponent name) and two example rounds per tell with ability times. maps.json holds map outlines drawn from cast and plant positions, callout names and plant points.
What is not here: no raw match file, no per-event dump, no copy of the starter tables.
Team and map names are shown as text. No logos. No game art.
valorant-callouts.json: map callout names and positions from valorant-api.com. No images.
Rebuild: set STL_DATA_DIR to the starter folder and run python serve.py --prepare-public.
```

## Tests first (synthetic rounds, no real data)
1. `build_public` on a small synthetic set (reuse the shape from `tests/test_tells.py` helpers if easy, or build 30 rounds by hand with a planted tell) returns both files; `maps.json` has 9 zone labels and a 48 by 48 density; `tells.json` has `counts`.
2. `write_public` writes files that `json.loads` can read; refuses a folder outside `public-data`.
3. `write_public` raises when a `uses` key appears outside `examples`.
4. A callout label test for the three label rules.
5. `serve.py --prepare-public --prepare x` exits with an error (use `subprocess` or call the parser the way the existing access tests do; look at `tests/test_access.py`).

## Done when
New tests pass, old tests pass, only the files listed change.
