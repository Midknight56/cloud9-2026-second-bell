"""Operate on original fixtures. No private data required."""

import unittest

from analysis.sample import sample_cases
from analysis.scope import accepts, inside, parse_scope


class Filters(unittest.TestCase):
    def test_dates_and_name(self):
        name = sample_cases()[0]["team"]
        scope = parse_scope(["team=" + name.upper()], "2026-01-01", "2026-10-03")
        self.assertTrue(accepts(scope, team=name))
        self.assertFalse(accepts(scope, team=name + " alternate"))
        self.assertTrue(inside(scope, "2026-01-01"))
        self.assertTrue(inside(scope, "2026-10-03"))
        self.assertFalse(inside(scope, "2026-10-04"))

    def test_invalid_scope(self):
        for terms in [["unknown=flag"], ["team="], ["team=a", "team=b"]]:
            with self.assertRaises(ValueError):
                parse_scope(terms)
        with self.assertRaises(ValueError):
            parse_scope([], "2026-04-01", "2026-01-01")
        with self.assertRaises(ValueError):
            parse_scope([], "2026-02-31")
