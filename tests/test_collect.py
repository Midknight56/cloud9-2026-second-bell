"""Series collection and its optional work-folder cache."""

import csv
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from analysis import collect


def starter_with_series(rows):
    temporary = tempfile.TemporaryDirectory()
    starter = Path(temporary.name)
    (starter / "val").mkdir()
    with (starter / "val" / "series.csv").open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=["series_id", "event", "file"])
        writer.writeheader()
        writer.writerows(rows)
    return temporary, starter


class CollectTests(unittest.TestCase):
    def test_target_rows_filters_events_and_sorts_series_ids_as_strings(self):
        temporary, starter = starter_with_series(
            [
                {"series_id": "2", "event": "VCT Americas Stage 1", "file": "vct"},
                {"series_id": "10", "event": "Game Changers NA Stage 1", "file": "gc"},
                {"series_id": "1", "event": "VCT EMEA Stage 1", "file": "emea"},
                {"series_id": "3", "event": "Game Changers EMEA", "file": "gc-emea"},
            ]
        )
        try:
            with patch.dict(os.environ, {"STL_DATA_DIR": str(starter)}):
                rows = collect.target_rows()
        finally:
            temporary.cleanup()

        self.assertEqual([row["series_id"] for row in rows], ["10", "2"])

    def test_read_one_returns_exclusion_report_for_reader_value_error(self):
        row = {"series_id": "excluded"}
        with (
            patch("analysis.collect.reader.series", side_effect=ValueError("bad feed")) as read_series,
            patch("analysis.collect.series_plants") as read_plants,
        ):
            result = collect.read_one(row)

        self.assertEqual(result, ([], {}, {"excluded series: bad feed": 1}))
        read_series.assert_called_once_with(row, spatial=True)
        read_plants.assert_not_called()

    def test_read_one_keeps_only_plant_facts_for_returned_rounds(self):
        row = {"series_id": "series-a"}
        rounds = [
            {"sid": "series-a", "gid": "game-a", "rid": "round-a"},
            {"sid": "series-a", "gid": "game-b", "rid": "round-b"},
        ]
        plant_fact = {"plantMs": 12500}
        with (
            patch("analysis.collect.reader.series", return_value=(rounds, {"accepted": 2})),
            patch(
                "analysis.collect.series_plants",
                return_value={
                    ("game-a", "round-a"): plant_fact,
                    ("game-x", "round-x"): {"plantMs": 9000},
                },
            ),
        ):
            result = collect.read_one(row)

        self.assertEqual(
            result,
            (rounds, {("series-a", "game-a", "round-a"): plant_fact}, {"accepted": 2}),
        )

    def test_cache_round_trips_and_skips_second_read(self):
        row = {"series_id": "series-cache"}
        rounds = [{"sid": "series-cache", "gid": "game", "rid": "round"}]
        plant_fact = {"plantMs": 42000}
        with tempfile.TemporaryDirectory() as work_dir:
            with patch.dict(os.environ, {"STL_WORK_DIR": work_dir}):
                with (
                    patch(
                        "analysis.collect.reader.series",
                        return_value=(rounds, {"accepted": 1}),
                    ) as read_series,
                    patch(
                        "analysis.collect.series_plants",
                        return_value={("game", "round"): plant_fact},
                    ),
                ):
                    first = collect.read_one(row)
                    second = collect.read_one(row)
                    cache_file = (
                        Path(work_dir)
                        / "second-bell"
                        / "series"
                        / "series-cache.json"
                    )
                    cache_data = json.loads(cache_file.read_text(encoding="utf-8"))
                    partial_exists = cache_file.with_suffix(".json.partial").exists()

        self.assertEqual(read_series.call_count, 1)
        self.assertEqual(first, second)
        self.assertEqual(second[1], {("series-cache", "game", "round"): plant_fact})
        self.assertEqual(
            cache_data["plants"], [["series-cache", "game", "round", plant_fact]]
        )
        self.assertFalse(partial_exists)

    def test_cache_work_directory_inside_repo_is_rejected(self):
        repo = Path(collect.__file__).resolve().parents[1]
        with patch.dict(os.environ, {"STL_WORK_DIR": str(repo)}):
            with self.assertRaises(ValueError):
                collect.read_one({"series_id": "series-a"})

    def test_plant_read_failure_keeps_rounds_and_adds_report_count(self):
        row = {"series_id": "series-a"}
        rounds = [{"sid": "series-a", "gid": "game-a", "rid": "round-a"}]
        with (
            patch("analysis.collect.reader.series", return_value=(rounds, {"accepted": 1})),
            patch("analysis.collect.series_plants", side_effect=OSError("feed unavailable")),
        ):
            result = collect.read_one(row)

        self.assertEqual(result, (rounds, {}, {"accepted": 1, "plant read failed": 1}))

    def test_collect_merges_series_in_process_and_counts_targets(self):
        rows = [
            {"series_id": "a", "event": "VCT Americas", "file": "a"},
            {"series_id": "b", "event": "Game Changers NA", "file": "b"},
        ]
        round_a = {"sid": "a", "gid": "game-a", "rid": "round-a"}
        round_b = {"sid": "b", "gid": "game-b", "rid": "round-b"}
        with (
            patch("analysis.collect.target_rows", return_value=rows),
            patch(
                "analysis.collect.reader.series",
                side_effect=[([round_a], {"accepted": 1}), ([round_b], {"rejected": 2})],
            ),
            patch(
                "analysis.collect.series_plants",
                side_effect=[
                    {("game-a", "round-a"): {"plantMs": 1000}},
                    {("game-b", "round-b"): {"plantMs": 2000}},
                ],
            ),
            patch("analysis.collect.ProcessPoolExecutor") as pool,
        ):
            rounds, plants, report = collect.collect(workers=1)

        pool.assert_not_called()
        self.assertEqual(rounds, [round_a, round_b])
        self.assertEqual(
            plants,
            {
                ("a", "game-a", "round-a"): {"plantMs": 1000},
                ("b", "game-b", "round-b"): {"plantMs": 2000},
            },
        )
        self.assertEqual(
            report,
            {"accepted": 1, "rejected": 2, "processed series": 2, "target series": 2},
        )

    def test_collect_uses_process_pool_with_chunksize_two(self):
        rows = [
            {"series_id": "b", "event": "Game Changers NA", "file": "b"},
            {"series_id": "a", "event": "VCT Americas", "file": "a"},
        ]
        round_a = {"sid": "a", "gid": "game-a", "rid": "round-a"}
        round_b = {"sid": "b", "gid": "game-b", "rid": "round-b"}
        with (
            patch("analysis.collect.target_rows", return_value=rows),
            patch(
                "analysis.collect._cache_path",
                return_value=None,
            ),
            patch(
                "analysis.collect.reader.series",
                side_effect=[([round_a], {"accepted": 1}), ([round_b], {"accepted": 1})],
            ),
            patch(
                "analysis.collect.series_plants",
                side_effect=[{("game-a", "round-a"): {}}, {("game-b", "round-b"): {}}],
            ),
            patch("analysis.collect.ProcessPoolExecutor") as pool_factory,
        ):
            pool = pool_factory.return_value.__enter__.return_value
            pool.map.side_effect = lambda function, mapped_rows, chunksize: map(
                function, mapped_rows
            )
            rounds, _, report = collect.collect(workers=2)

        pool_factory.assert_called_once_with(max_workers=2)
        self.assertEqual(pool.map.call_args.kwargs["chunksize"], 2)
        self.assertEqual(rounds, [round_a, round_b])
        self.assertEqual(report["target series"], 2)


if __name__ == "__main__":
    unittest.main()