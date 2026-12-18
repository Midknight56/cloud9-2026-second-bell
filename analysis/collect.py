"""Collect target VALORANT series rounds and plant facts."""

import os
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import orjson

from analysis import reader
from analysis.plants import series_plants


REPO_ROOT = Path(__file__).resolve().parents[1]


def target_rows():
    rows = [
        row
        for row in reader.records("val/series.csv")
        if row["event"].startswith(("VCT Americas", "Game Changers NA"))
    ]
    return sorted(rows, key=lambda row: str(row["series_id"]))


def _cache_path(row):
    if "STL_WORK_DIR" not in os.environ:
        return None

    work_dir = Path(os.environ["STL_WORK_DIR"]).resolve()
    if work_dir == REPO_ROOT or REPO_ROOT in work_dir.parents:
        raise ValueError("STL_WORK_DIR must be outside the project repository")

    cache_dir = (work_dir / "second-bell" / "series").resolve()
    if cache_dir == REPO_ROOT or REPO_ROOT in cache_dir.parents:
        raise ValueError("Series cache must be outside the project repository")

    cache_file = (cache_dir / f"{row['series_id']}.json").resolve()
    if cache_file.parent != cache_dir:
        raise ValueError("Invalid series id for cache file")
    return cache_file


def _load_cache(cache_file):
    cached = orjson.loads(cache_file.read_bytes())
    plants = {
        (sid, gid, rid): fact
        for sid, gid, rid, fact in cached["plants"]
    }
    return cached["rounds"], plants, cached["report"]


def _write_cache(cache_file, rounds, plants, report):
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    partial_file = cache_file.with_suffix(cache_file.suffix + ".partial")
    payload = orjson.dumps(
        {
            "rounds": rounds,
            "plants": [
                [sid, gid, rid, fact]
                for (sid, gid, rid), fact in plants.items()
            ],
            "report": report,
        }
    )
    partial_file.write_bytes(payload)
    partial_file.replace(cache_file)


def read_one(row):
    cache_file = _cache_path(row)
    if cache_file is not None and cache_file.is_file():
        return _load_cache(cache_file)

    try:
        rounds, report = reader.series(row, spatial=True)
    except ValueError as err:
        result = ([], {}, {"excluded series: " + str(err): 1})
    else:
        round_keys = {(item["sid"], item["gid"], item["rid"]) for item in rounds}
        try:
            facts = series_plants(row)
        except Exception:
            report = Counter(report)
            report["plant read failed"] += 1
            result = (rounds, {}, dict(report))
        else:
            sid = row["series_id"]
            plants = {
                (sid, gid, rid): fact
                for (gid, rid), fact in facts.items()
                if (sid, gid, rid) in round_keys
            }
            result = (rounds, plants, report)

    if cache_file is not None:
        _write_cache(cache_file, *result)
    return result


def _merge_results(rows, results):
    rounds = []
    plants = {}
    report = Counter()
    processed = 0

    for index, (series_rounds, series_plants, series_report) in enumerate(results, 1):
        rounds.extend(series_rounds)
        plants.update(series_plants)
        report.update(series_report)
        processed += bool(series_rounds)
        if index % 25 == 0:
            print(f"Read {index} of {len(rows)} series", file=sys.stderr, flush=True)

    report["processed series"] = processed
    report["target series"] = len(rows)
    return rounds, plants, dict(report)


def collect(workers=None):
    rows = sorted(target_rows(), key=lambda row: str(row["series_id"]))
    if workers is None:
        workers = min(8, os.cpu_count() or 1)

    if workers == 1:
        return _merge_results(rows, map(read_one, rows))

    with ProcessPoolExecutor(max_workers=workers) as pool:
        results = pool.map(read_one, rows, chunksize=2)
        return _merge_results(rows, results)