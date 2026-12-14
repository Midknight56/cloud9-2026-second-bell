import unittest
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from analysis.sample import sample_cases
from serve import outside, payload, scope_allowed


class ReleaseGate(unittest.TestCase):
    def test_deadline(self):
        self.assertTrue(
            scope_allowed(datetime(2027, 2, 3, 22, 59, 59, tzinfo=timezone.utc))
        )
        self.assertFalse(
            scope_allowed(datetime(2027, 2, 3, 23, 0, tzinfo=timezone.utc))
        )
        with self.assertRaises(ValueError):
            outside("web/study.json")

    def test_withdrawal(self):
        from unittest.mock import patch

        with (
            TemporaryDirectory() as tmp,
            patch("serve.scope_allowed", return_value=True),
        ):
            case = Path(tmp) / "example.json"
            case.write_bytes(b"first")
            self.assertEqual(payload(case, b"fallback"), b"first")
            case.with_suffix(".stop").touch()
            self.assertEqual(payload(case, b"fallback"), b"fallback")
        self.assertEqual(payload(None, b"fixture"), b"fixture")


from analysis.reader import position


class Recording(unittest.TestCase):
    def test_join_and_boundary(self):
        event = {
            "game_id": "1",
            "player_id": "p",
            "occurred_at": "2026-01-01T00:00:00Z",
            "ability": "glow",
            "quality": "ok",
            "interpolated": {"position": {"x": 50, "y": 100}},
        }
        bounds = {"min": {"x": 0, "y": 0}, "max": {"x": 100, "y": 100}}

        def pos(s):
            return position(s, "1", "p", 1767225600000, "glow", bounds)

        self.assertEqual(pos(event), ([0.5, 1], "ok"))
        self.assertEqual(pos(None)[1], "unmatched")
        self.assertEqual(pos({**event, "player_id": "q"})[1], "join conflict")
        self.assertEqual(pos({**event, "quality": "gap_exceeded"})[1], "poor position")
        event["interpolated"]["position"]["y"] = 100.01
        self.assertEqual(pos(event)[1], "out of bounds")


from analysis.timing import case, contrast, follows


def example(a, b, g="one"):
    return [
        {
            "a": t,
            "b": u,
            "date": "2026-01-01",
            "game": g,
            "number": 1,
            "series": 1,
            "round": i,
        }
        for i, (t, u) in enumerate(zip(a, b, strict=True))
    ]


class Timing(unittest.TestCase):
    def test_mixed_comparison(self):
        records = example([1000, 4000, 7000, 9000], [[2000], [5000], [8000], []])
        c = contrast(records, 2000)
        self.assertEqual((c["hit"], c["n"], c["pairs"], c["mixed"]), (3, 4, 12, 0))
        self.assertTrue(all(v["round"] != v["from"] for v in c["examples"]))

    def test_tiny_signed_difference(self):
        # One hit in 22 against (5/9 + 5/11) expected hits. Both gaps round to zero.
        records = []
        for size in (10, 12):
            a = [500 if i in range(1, 6) or (size == 10 and i == 0) else 9500 for i in range(size)]
            records.extend(example(a, [[1500]] + [[]] * (size - 1), str(size)))
        lower = contrast(records, 2000)
        self.assertEqual((lower["hit"], lower["difference"], lower["sign"]), (1, 0, -1))
        for r in records:
            r["b"] = [10500] if r["b"] else [1500, 10500]
        higher = contrast(records, 2000)
        self.assertEqual((higher["hit"], higher["difference"], higher["sign"]), (21, 0, 1))

    def test_consistent_clock(self):
        c = contrast(example([1000] * 4, [[2000]] * 4), 2000)
        self.assertEqual((c["difference"], c["mixed"]), (0, 100))

    def test_multiple_uses_and_edges(self):
        self.assertTrue(follows(1000, [500, 1000, 3000, 2000], 2000))
        self.assertFalse(follows(1000, [0, 500, 1000, 3001], 2000))
        self.assertFalse(follows(1000, [], 2000))
        self.assertIsNone(contrast(example([50], [[60]]), 2000))
        with self.assertRaises(ValueError):
            contrast([], 1999)

    def test_equal_anchor_weight(self):
        s = (
            example([1000, 1000], [[1500], [1500]])
            + example([1000] * 4, [[]] * 4, "two")
            + example([2000], [[]], "three")
        )
        c = contrast(s, 2000)
        self.assertEqual((c["mixed"], c["singletons"], c["n"]), (33.3, 1, 6))

    def test_reversal_and_missing_series(self):
        cards = sample_cases()
        self.assertTrue(any(r["versions"]["2"]["difference"] < 0 for r in cards))
        self.assertIsNone(cards[-1]["versions"]["2"]["removed"]["1"])
        self.assertEqual(cards[0]["versions"]["2"]["eligible"], 30)

    def test_independent(self):
        from random import Random

        rng = Random(61)
        for n in range(2, 24):
            a = [rng.randrange(10000) for _ in range(n)]
            b = [[rng.randrange(15000) for _ in range(rng.randrange(4))] for _ in a]
            for gap in (1000, 2000, 3000, 5000):
                c = contrast(example(a, b), gap)
                pairs = sum(
                    any(v > t and v <= t + gap for v in bs)
                    for i, t in enumerate(a)
                    for j, bs in enumerate(b)
                    if i != j
                )
                self.assertAlmostEqual(
                    c["mixed"], pairs * 100 / (n * (n - 1)), delta=0.051
                )

    def test_rotation_and_first_use_boundary(self):
        for n in (2, 3, 4, 5):
            other = [[i * 1000, i * 1000] if i else [] for i in range(n)]
            examples = contrast(example([0] * n, other), 2000)["examples"]
            self.assertEqual([x["from"] for x in examples], [*range(1, n), 0])
            self.assertEqual(examples[-1]["mixed"], [])
            self.assertEqual(examples[0]["mixed"], [1, 1])
        a, b = ("Kite", "pulse"), ("Iris", "cloud")
        rows = [
            dict(sid="1", gid="1", teamName="A", round=i, number=1,
                 event="Demo", date="2026-01-01", timeline={a: [t], b: [t+2000]})
            for i, t in enumerate((0, 9999, 10000))
        ]
        result = case(("GC", "A", "Demo", "attacker", "1", a, b), rows)["versions"]["2"]
        self.assertEqual((result["eligible"], result["hit"], result["n"]), (3, 2, 2))
        self.assertEqual(result["pairs"], 2)
        self.assertFalse(result["consistent"])

    def test_default_pair_and_series_exclusion(self):
        studies = sample_cases()
        full = studies[0]["versions"]["2"]
        self.assertEqual((full["n"], full["pairs"], full["hit"]), (27, 216, 19))
        self.assertTrue(full["consistent"])
        self.assertEqual((full["mixed"], full["difference"]), (15.7, 54.6))
        self.assertTrue(full["examples"][1]["hit"])
        self.assertFalse(full["examples"][5]["hit"])
        reduced = full["removed"]["2"]
        self.assertEqual((reduced["n"], reduced["pairs"], reduced["hit"]), (18, 144, 12))
        self.assertEqual(studies[1]["versions"]["2"]["difference"], 0)
        self.assertFalse(studies[3]["versions"]["2"]["consistent"])
