# Task 04: read all target series in parallel, with an optional work-folder cache

Repo: second-bell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/collect.py`. It reads every VCT Americas and Game Changers North America series with the existing `analysis.reader.series(row, spatial=True)` and `analysis.plants.series_plants(row)`, in parallel, and returns the rounds, the plant facts and a count report. A work-folder cache makes a second run fast.

## Files
- New: `analysis/collect.py`
- New: `tests/test_collect.py`
- Change nothing else.

## Behaviour
- `target_rows()` -> list of `series.csv` records (`analysis.reader.records("val/series.csv")`) whose `event` starts with `"VCT Americas"` or `"Game Changers NA"`, sorted by `series_id` as a string. 
- `read_one(row)` -> `(rounds, plants, report)` for one series:
  - `rounds, report = reader.series(row, spatial=True)`. When it raises `ValueError`, return `([], {}, {"excluded series: " + str(err): 1})`.
  - `plants`: a dict `{(sid, gid, rid): fact}` from `series_plants(row)`, kept only for keys of the returned rounds (`r["sid"], r["gid"], r["rid"]`). If `series_plants` raises, return the rounds with `{}` plants and add `"plant read failed": 1` to the report.
  - A round whose plant fact is missing stays in `rounds` (a round can have no plant).
- Cache: when the environment variable `STL_WORK_DIR` is set, `read_one` first looks for `<STL_WORK_DIR>/second-bell/series/<series_id>.json`. If it exists, load it with orjson and return it. Otherwise compute and write it (write to a `.partial` file, then rename). The cache file holds `{"rounds": [...], "plants": [[sid, gid, rid, fact], ...], "report": {...}}`. Plant keys are tuples in memory and lists in the file. The cache folder must never be inside the repo: if `STL_WORK_DIR` resolves to a path inside the repo folder, raise ValueError.
- `collect(workers=None)` -> `(rounds, plants, report)`: use `concurrent.futures.ProcessPoolExecutor` with `workers` (default `min(8, os.cpu_count())`); map over `target_rows()` with `chunksize=2`; merge in series id order; add the counts of all reports (`collections.Counter`), plus `"processed series"` (series that returned rounds) and `"target series"` (all target rows). Print one progress line every 25 series to stderr. With `workers == 1` do not start a pool (run in-process; tests use this).

## Tests first (use a temp starter folder outside the repo; look at `tests/test_plants.py` and `tests/test_reader.py` for how a fake starter is built)
1. `target_rows` keeps VCT Americas and Game Changers NA series and drops others (a fake `series.csv` with four rows), sorted by id.
2. `read_one` for a series that makes `reader.series` raise `ValueError`: returns no rounds and the "excluded series" count. Patch `analysis.collect.reader.series` and `analysis.collect.series_plants` with `unittest.mock.patch` so no real feed is needed.
3. `read_one` with patched functions returns rounds and keeps only plants whose key matches a returned round.
4. Cache: with `STL_WORK_DIR` set to a temp folder, the first call writes the file and the second call does not call the patched `reader.series` (assert call count 1), and returns equal data (tuples restored for plant keys).
5. `STL_WORK_DIR` inside the repo raises ValueError.
6. `collect(workers=1)` merges two fake series and the report has `"target series": 2`.

## Done when
New tests pass, old tests pass, only the two files change.
