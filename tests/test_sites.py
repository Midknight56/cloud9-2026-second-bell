"""Deterministic plant-site clustering and callout naming."""

import json
import random
import unittest
from pathlib import Path

from analysis.sites import build_sites, cluster_sites, name_sites, site_of


class SiteTests(unittest.TestCase):
    def test_cluster_sites_finds_three_blobs_independent_of_order(self):
        points = [
            (center_x + x_offset, center_y + y_offset)
            for center_x, center_y in ((100, 100), (500, 100), (300, 500))
            for x_offset in range(-2, 3)
            for y_offset in range(-2, 3)
            for _ in range(2)
        ]
        expected = [(100, 100), (300, 500), (500, 100)]

        self.assertEqual(cluster_sites(points, 3), expected)

        shuffled = points.copy()
        random.Random(24).shuffle(shuffled)
        self.assertEqual(cluster_sites(shuffled, 3), expected)

    def test_cluster_sites_rejects_too_few_distinct_points(self):
        with self.assertRaises(ValueError):
            cluster_sites([(0, 0), (0, 0), (1, 1)], 3)

    def test_name_sites_uses_nearest_site_callout(self):
        callouts = {
            "test map": {
                "callouts": [
                    {"region": "Site", "super": "A", "x": 0, "y": 0},
                    {"region": "Site", "super": "B", "x": 100, "y": 0},
                ]
            }
        }

        self.assertEqual(
            name_sites("Test Map", [(3, 0), (97, 0)], callouts), ["A", "B"]
        )

    def test_nearer_center_keeps_shared_nearest_letter(self):
        callouts = {
            "test map": {
                "callouts": [
                    {"region": "Site", "super": "A", "x": 0, "y": 0},
                    {"region": "Site", "super": "B", "x": 10, "y": 0},
                ]
            }
        }

        self.assertEqual(
            name_sites("test map", [(1, 0), (2, 0)], callouts), ["A", "B"]
        )

    def test_conflict_does_not_displace_another_centers_first_choice(self):
        callouts = {
            "test map": {
                "callouts": [
                    {"region": "Site", "super": "A", "x": 0, "y": 0},
                    {"region": "Site", "super": "B", "x": 10, "y": 0},
                    {"region": "Site", "super": "C", "x": 20, "y": 0},
                ]
            }
        }

        self.assertEqual(
            name_sites("test map", [(1, 0), (4, 0), (8, 100)], callouts),
            ["A", "C", "B"],
        )

    def test_missing_map_assigns_letters_by_x_order(self):
        self.assertEqual(name_sites("missing", [(10, 0), (-10, 0)], {}), ["B", "A"])

    def test_build_sites_skips_maps_below_minimum(self):
        self.assertEqual(build_sites({"Ascent": [(x, 0) for x in range(39)]}, {}), {})

    def test_build_sites_returns_rounded_centers_and_nearest_counts(self):
        points = [
            (center_x + x_offset, y_offset)
            for center_x in (10.4, 99.6)
            for x_offset in (-1, 1)
            for y_offset in (-1, 1)
            for _ in range(5)
        ]

        self.assertEqual(
            build_sites({"Bind": points}, {}),
            {
                "Bind": {
                    "centers": [[10, 0], [100, 0]],
                    "letters": ["A", "B"],
                    "counts": [20, 20],
                }
            },
        )

    def test_site_of_returns_letter_for_nearest_center(self):
        sites = {
            "centers": [[0, 0], [100, 0]],
            "letters": ["A", "B"],
        }

        self.assertEqual(site_of(sites, 88, 0), "B")

    def test_public_callout_table_has_haven_and_lotus_sites(self):
        path = Path(__file__).resolve().parents[1] / "public-data" / "valorant-callouts.json"
        table = json.loads(path.read_text(encoding="utf-8"))

        for map_name in ("haven", "lotus"):
            letters = {
                callout["super"]
                for callout in table["maps"][map_name]["callouts"]
                if callout["region"] == "Site"
            }
            self.assertTrue({"A", "B", "C"}.issubset(letters), map_name)


if __name__ == "__main__":
    unittest.main()