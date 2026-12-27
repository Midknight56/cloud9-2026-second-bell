"""Public-data generation from synthetic rounds only."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from analysis.publish import build_public, write_public


ROOT = Path(__file__).resolve().parents[1]
PUBLIC_DATA = ROOT / "public-data"


def public_fixture():
    rounds = []
    plants = {}
    signal_indexes = {
        0, 1, 2, 8, 9, 10, 16, 17, 18, 24, 25, 26, 32, 33
    }
    site_a_indexes = set(signal_indexes)
    site_a_indexes.remove(33)
    site_a_indexes.update((3, 4, 5, 6, 7, 11, 12))

    for index in range(40):
        sid = f"series-{index // 8}"
        gid = "game-1"
        rid = f"round-{index}"
        x, y = (20, 20) if index in site_a_indexes else (80, 80)
        uses = []
        if index in signal_indexes:
            uses.append(
                {
                    "team": "team-a",
                    "agent": "neon",
                    "ability": "fast-lane",
                    "ms": 1000,
                    "origin": [0.2, 0.2],
                    "quality": "ok",
                }
            )
        rounds.append(
            {
                "sid": sid,
                "gid": gid,
                "rid": rid,
                "round": index + 1,
                "number": 1,
                "date": f"2026-01-{index % 28 + 1:02d}",
                "map": "Bind",
                "circuit": "VCT",
                "teams": [
                    {"id": "team-a", "name": "Teevee", "side": "attacker"},
                    {"id": "team-b", "name": "Opponent", "side": "defender"},
                ],
                "uses": uses,
            }
        )
        plants[(sid, gid, rid)] = {
            "map": "Bind",
            "bounds": {
                "min": {"x": 0, "y": 0},
                "max": {"x": 100, "y": 100},
            },
            "x": x,
            "y": y,
            "plantMs": 25_000,
            "winner": "team-a",
        }

    sites = {
        "Bind": {
            "centers": [[20, 20], [80, 80]],
            "letters": ["A", "B"],
            "counts": [20, 20],
        }
    }
    callouts = {
        "bind": {
            "callouts": [
                {"region": "Site", "super": "A", "x": 20, "y": 20},
                {"region": "Spawn", "super": "Attacker Side", "x": 50, "y": 0},
                {"region": "Main", "super": "A", "x": 50, "y": 50},
                {"region": "Site", "super": "B", "x": 80, "y": 80},
            ]
        }
    }
    return rounds, plants, sites, callouts


class PublishTests(unittest.TestCase):
    def test_build_public_returns_tells_and_map_visualisation(self):
        rounds, plants, sites, callouts = public_fixture()

        files = build_public(rounds, plants, callouts, trials=2)
        tells = files["tells.json"]
        map_data = files["maps.json"]["Bind"]

        self.assertIn("tells.json", files)
        self.assertIn("maps.json", files)
        self.assertEqual(tells["sites"], sites)
        self.assertEqual(
            tells["counts"],
            {
                "rounds": 40,
                "plantedRounds": 40,
                "series": 5,
                "teams": 1,
                "groups": 1,
            },
        )
        self.assertEqual(len(map_data["zones"]), 9)
        self.assertEqual(map_data["density"]["size"], 48)
        self.assertEqual(len(map_data["density"]["cells"]), 48 * 48)
        self.assertEqual(sum(map_data["density"]["cells"]), 54)
        self.assertEqual(
            [callout["name"] for callout in map_data["callouts"]],
            ["A Site", "Attacker Spawn", "A Main", "B Site"],
        )
        self.assertEqual(map_data["plants"], [[0.2, 0.2]] * 20 + [[0.8, 0.8]] * 20)
        self.assertEqual(tells["range"], ["2026-01-01", "2026-01-28"])
        # The map marks the plants behind a tell, so each row carries its own place, on the map's scale.
        rows = [row for group in tells["groups"] for tell in group["tells"] for row in tell["rows"]]
        self.assertTrue(rows)
        for row in rows:
            self.assertEqual(row["at"], [0.2, 0.2] if row["site"] == "A" else [0.8, 0.8])
            self.assertNotIn("x", row)
            self.assertNotIn("y", row)
        example_uses = [
            tell["examples"]["hit"]["uses"]
            for group in tells["groups"]
            for tell in group["tells"]
        ]
        self.assertTrue(any(example_uses))
        with tempfile.TemporaryDirectory(dir=PUBLIC_DATA) as folder:
            write_public(files, folder, {})

    def test_write_public_is_json_readable_and_rejects_outside_folder(self):
        files = {"tells.json": {"groups": [], "examples": []}, "maps.json": {}}
        with tempfile.TemporaryDirectory(dir=PUBLIC_DATA) as folder:
            write_public(files, folder, {"accepted": 40})
            tells = json.loads(
                (Path(folder) / "tells.json").read_text(encoding="utf-8")
            )

        self.assertEqual(tells["report"], {"accepted": 40})
        self.assertRegex(tells["generated"], r"^\d{4}-\d{2}-\d{2}$")
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(ValueError):
                write_public(files, folder, {})

    def test_write_public_rejects_uses_outside_examples(self):
        files = {"tells.json": {"groups": [{"uses": []}], "examples": []}}
        with tempfile.TemporaryDirectory(dir=PUBLIC_DATA) as folder:
            with self.assertRaises(ValueError):
                write_public(files, folder, {})

    def test_prepare_public_needs_the_starter_folder(self):
        env = {k: v for k, v in os.environ.items() if k != "STL_DATA_DIR"}
        result = subprocess.run(
            [sys.executable, str(ROOT / "serve.py"), "--prepare-public"],
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("STL_DATA_DIR", result.stderr)

    def test_old_prepare_option_is_gone(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / "serve.py"), "--prepare", "x.json"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertNotEqual(result.returncode, 0)


if __name__ == "__main__":
    unittest.main()