"""Opening-utility tells from synthetic rounds only."""

import json
import unittest

from analysis.tells import (
    attack_groups,
    build_tells,
    find_tells,
    raw_tell_count,
    shuffle_test,
    shuffle_without_zones,
)


def make_rows(signal_indices=None, site_by_index=None, series_by_index=None):
    signal_indices = set(signal_indices or ())
    site_by_index = site_by_index or {}
    rows = []
    for index in range(40):
        series_index = (index // 8) if series_by_index is None else series_by_index[index]
        site = site_by_index.get(index, "A" if index % 8 < 4 else "B")
        signals = set()
        if index in signal_indices:
            signals.add(("any", "neon", "fast-lane"))
            signals.add(("band", "neon", "fast-lane", "early"))
        rows.append(
            {
                "sid": f"series-{series_index}",
                "gid": "game-1",
                "rid": f"round-{index}",
                "round": index + 1,
                "number": 1,
                "date": f"2026-01-{series_index + 1:02d}",
                "opp": "Opponent",
                "site": site,
                "won": site == "A",
                "uses": [],
                "signals": signals,
            }
        )
    return rows


def planted_rows():
    signal_indices = (0, 1, 2, 8, 9, 10, 16, 17, 18, 24, 25, 26, 32, 33)
    rows = make_rows(signal_indices)
    for row in rows:
        row["site"] = "B"
    for index in signal_indices[:13]:
        rows[index]["site"] = "A"
    remaining = [index for index in range(40) if index not in signal_indices]
    for index in remaining[:7]:
        rows[index]["site"] = "A"
    return rows


def synthetic_round(index, uses=None, side="attacker"):
    return {
        "sid": f"series-{index // 8}",
        "gid": "game-1",
        "rid": f"round-{index}",
        "round": index + 1,
        "number": 1,
        "date": "2026-01-01",
        "map": "lotus",
        "circuit": "VCT",
        "teams": [
            {"id": "team-a", "name": "Teevee", "side": side},
            {"id": "team-b", "name": "Opponent", "side": "defender"},
        ],
        "uses": uses or [],
    }


class TellTests(unittest.TestCase):
    def test_planted_opening_signal_is_a_holding_tell(self):
        tells = find_tells(planted_rows())
        tell = next(
            tell
            for tell in tells
            if tell["kind"] == "band" and tell["ability"] == "fast-lane"
        )

        self.assertIn(tell["grade"], {"proven", "strict"})
        self.assertEqual((tell["hits"], tell["rounds"]), (13, 14))
        self.assertTrue(tell["holds"])

    def test_signal_matching_base_split_is_not_a_tell(self):
        sites = {index: ("A" if index < 7 else "B") for index in range(14)}
        self.assertEqual(find_tells(make_rows(range(14), sites)), [])

    def test_signal_from_only_two_series_is_not_a_tell(self):
        series = [0] * 8 + [1] * 8 + [2] * 8 + [3] * 8 + [4] * 8
        sites = {index: "A" for index in range(12)}
        self.assertEqual(
            find_tells(make_rows(range(12), sites, series_by_index=series)), []
        )

    def test_groups_under_25_rows_are_not_studied(self):
        self.assertEqual(find_tells(make_rows(range(14))[:24]), [])

    def test_unplanted_round_and_round_with_two_attackers_are_excluded(self):
        rounds = [synthetic_round(index) for index in range(2)]
        rounds.append(synthetic_round(2, side="attacker"))
        rounds[2]["teams"][1]["side"] = "attacker"
        plants = {
            ("series-0", "game-1", "round-0"): {
                "x": 0,
                "y": 0,
                "winner": "team-a",
            },
            ("series-0", "game-1", "round-2"): {
                "x": 0,
                "y": 0,
                "winner": "team-a",
            },
        }
        sites = {"lotus": {"centers": [[0, 0]], "letters": ["A"]}}

        groups = attack_groups(rounds, plants, sites)

        self.assertEqual(sum(map(len, groups.values())), 1)

    def test_zone_signals_use_three_by_three_cells_and_good_origins(self):
        uses = [
            {
                "team": "team-a",
                "agent": "neon",
                "ability": "dash",
                "ms": 1000,
                "origin": [0.9, 0.1],
                "quality": "ok",
            },
            {
                "team": "team-a",
                "agent": "neon",
                "ability": "wall",
                "ms": 2000,
                "origin": [1.0, 1.0],
                "quality": "ok",
            },
            {
                "team": "team-a",
                "agent": "neon",
                "ability": "stun",
                "ms": 3000,
                "origin": [0.9, 0.1],
                "quality": "poor",
            },
            {
                "team": "team-a",
                "agent": "neon",
                "ability": "late",
                "ms": 20000,
                "origin": [0.5, 0.5],
                "quality": "ok",
            },
            {
                "team": "team-b",
                "agent": "jett",
                "ability": "enemy-use",
                "ms": 1000,
                "origin": [0.5, 0.5],
                "quality": "ok",
            },
        ]
        round_data = synthetic_round(0, uses)
        key = (round_data["sid"], round_data["gid"], round_data["rid"])

        row = attack_groups(
            [round_data], {key: {"x": 0, "y": 0, "winner": "team-a"}},
            {"lotus": {"centers": [[0, 0]], "letters": ["A"]}},
        )[("team-a", "Teevee", "lotus", "VCT")][0]

        self.assertIn(("zone", "neon", "dash", 2, 0), row["signals"])
        self.assertIn(("zone", "neon", "wall", 2, 2), row["signals"])
        self.assertFalse(any(signal[1] == "stun" for signal in row["signals"]))
        self.assertFalse(any(signal[1] in {"late", "enemy-use"} for signal in row["signals"]))

    def test_same_rows_prefers_band_over_any(self):
        tells = find_tells(planted_rows())

        self.assertEqual(len(tells), 1)
        self.assertEqual(tells[0]["kind"], "band")
        self.assertEqual(tells[0]["band"], "early")

    def test_leave_one_series_out_demotes_a_nonholding_proven_tell(self):
        site_by_index = {}
        # Series one has eight A results; the next two series each add one A and
        # one B signal result. Remaining rows make the overall site split even.
        for index in range(8):
            site_by_index[index] = "A"
        for index, site in zip((8, 9, 16, 17), ("A", "B", "A", "B")):
            site_by_index[index] = site
        for index in range(10, 40):
            site_by_index[index] = "A" if index in (10, 11, 12, 13, 16, 18, 19, 20, 21, 22, 23) else "B"
        tells = find_tells(make_rows((*range(8), 8, 9, 16, 17), site_by_index))

        self.assertEqual(len(tells), 1)
        self.assertEqual(tells[0]["grade"], "likely", tells[0])
        self.assertEqual((tells[0]["hits"], tells[0]["rounds"]), (10, 12))
        self.assertFalse(tells[0]["holds"])

    def test_shuffle_comparison_is_deterministic_and_unlikely_by_chance(self):
        rows = planted_rows()
        group = {("team-a", "Teevee", "lotus", "VCT"): rows}

        first = shuffle_test(group, trials=50, seed=11)
        second = shuffle_test(group, trials=50, seed=11)

        self.assertEqual(first, second)
        self.assertEqual(raw_tell_count(rows, "proven"), 2)
        self.assertEqual(first["proven"]["real"], 2)
        self.assertLess(first["proven"]["chance_mean"], 0.5)

    def test_build_tells_result_is_json_serializable(self):
        signal_indices = (0, 1, 2, 8, 9, 10, 16, 17, 18, 24, 25, 26, 32, 33)
        signal_set = set(signal_indices)
        a_sites = set(signal_indices[:13])
        non_signal_indices = [index for index in range(40) if index not in signal_set]
        a_sites.update(non_signal_indices[:7])
        rounds = []
        plants = {}
        for index in range(40):
            uses = (
                [
                    {
                        "team": "team-a",
                        "agent": "neon",
                        "ability": "fast-lane",
                        "ms": 7000,
                        "origin": None,
                        "quality": "unmatched",
                    }
                ]
                if index in signal_set
                else []
            )
            round_data = synthetic_round(index, uses)
            rounds.append(round_data)
            plants[(round_data["sid"], round_data["gid"], round_data["rid"])] = {
                "x": 0 if index in a_sites else 10,
                "y": 0,
                "winner": "team-a",
            }
        result = build_tells(
            rounds,
            plants,
            {"lotus": {"centers": [[0, 0], [10, 0]], "letters": ["A", "B"]}},
            trials=2,
        )

        json.dumps(result)
        self.assertEqual(len(result["groups"]), 1)
        self.assertEqual(len(result["groups"][0]["tells"]), 1)


    def test_shuffle_without_zones_drops_only_zone_signals(self):
        signal_indices = (0, 1, 2, 8, 9, 10, 16, 17, 18, 24, 25, 26, 32, 33)
        signal_set = set(signal_indices)
        a_sites = set(signal_indices[:13])
        a_sites.update([i for i in range(40) if i not in signal_set][:7])
        rounds = []
        plants = {}
        for index in range(40):
            uses = []
            if index in signal_set:
                # A usable origin makes a zone signal as well as a time signal.
                uses = [
                    {
                        "team": "team-a",
                        "agent": "neon",
                        "ability": "fast-lane",
                        "ms": 7000,
                        "origin": [0.9, 0.1],
                        "quality": "ok",
                    }
                ]
            round_data = synthetic_round(index, uses)
            rounds.append(round_data)
            plants[(round_data["sid"], round_data["gid"], round_data["rid"])] = {
                "x": 0 if index in a_sites else 10,
                "y": 0,
                "winner": "team-a",
            }
        sites = {"lotus": {"centers": [[0, 0], [10, 0]], "letters": ["A", "B"]}}
        with_zones = shuffle_test(attack_groups(rounds, plants, sites), trials=2)
        without = shuffle_without_zones(rounds, plants, sites, trials=2)

        # The time signals (any, band) and the zone signal carry the same rows.
        self.assertEqual(with_zones["proven"]["real"], 3)
        self.assertEqual(without["proven"]["real"], 2)


if __name__ == "__main__":
    unittest.main()