"""Round integrity checks using only invented events and in-memory metadata."""

import unittest
from unittest.mock import patch

from analysis import reader


def batch(second, kind, actor="", target="", game=None):
    event = {
        "type": kind,
        "id": f"{kind}-{second}",
        "actor": {"id": actor},
        "target": {"id": target},
        "includesFullState": game is not None,
        "seriesState": {"games": [game] if game else []},
    }
    return {
        "seriesId": "series",
        "occurredAt": f"2026-01-01T00:00:{second:02d}Z",
        "events": [event],
    }


class OpeningIntegrity(unittest.TestCase):
    def setUp(self):
        self.sides = [{"id": "b", "side": "defender"}, {"id": "a", "side": "attacker"}]
        self.teams = [
            {
                "id": tid,
                "name": tid,
                "players": [
                    {"id": tid + str(i), "character": {"name": "Echo" + str(i)}}
                    for i in range(5)
                ],
            }
            for tid in ("a", "b")
        ]
        game = {
            "id": "g",
            "map": {"name": "Arch", "bounds": {}},
            "started": True,
            "finished": False,
            "segments": [{"id": "r", "sequenceNumber": 1, "teams": self.sides}],
            "teams": self.teams,
        }
        self.cast = {"id": "g"}
        self.end = {**game, "segments": [{"id": "r", "finished": True}]}
        self.events = [
            batch(0, "game-started-round", "g", "r"),
            batch(2, "round-ended-freezetime", "r", game=game),
            batch(5, "player-used-ability", "a0", "pulse", self.cast),
            batch(25, "game-ended-round", "g", "r", self.end),
            batch(30, "series-ended-game", game={**game, "finished": True}),
        ]
        self.events[2]["events"][0]["includesFullState"] = False

    def read(self):
        meta = {
            "session": "1",
            "session_valid": "True",
            "patch": "Test",
            "map": "Arch",
            "started_at": "2026-01-01",
            "finished": "True",
            "game_number": "1",
        }
        with (
            patch.object(reader, "index", return_value={"series": {"g": meta}}),
            patch.object(reader, "rows", return_value=self.events),
        ):
            return reader.series(
                {"series_id": "series", "file": "fiction", "event": "Practice"}
            )

    def rejected(self, reason):
        rounds, report = self.read()
        self.assertEqual(rounds, [])
        self.assertEqual(report.get(reason), 1)

    def test_matches_reversed_sides_and_allows_same_agent_on_other_team(self):
        self.teams[0]["players"].append({"id": "bench", "character": None})
        rounds, report = self.read()
        self.assertEqual(report["accepted"], 1)
        self.assertEqual(rounds[0]["teams"][0]["side"], "attacker")
        self.assertEqual(rounds[0]["uses"][0]["agent"], "Echo0")
        self.assertEqual(rounds[0]["uses"][0]["ms"], 3000)

    def test_a_team_name_reads_as_people_write_it(self):
        self.teams[0]["name"], self.teams[1]["name"] = "LOUD (1)", "Hakikimori GC "
        names = {team["id"]: team["name"] for team in self.read()[0][0]["teams"]}
        self.assertEqual(names, {"a": "LOUD", "b": "Hakikimori GC"})

    def test_mismatched_side_or_duplicate_team(self):
        self.sides[0]["id"] = "other"
        self.rejected("roster or side")
        self.sides[0]["id"] = "b"
        self.teams[1]["id"] = "a"
        self.rejected("roster or side")

    def test_character_needs_one_owner_per_team(self):
        for name in ("Echo0", "  ", None):
            with self.subTest(name=name):
                self.teams[0]["players"][1]["character"]["name"] = name
                self.rejected("roster or side")

    def test_player_cannot_occupy_multiple_slots(self):
        for pid in ("a0", "b0"):
            with self.subTest(pid=pid):
                self.teams[0]["players"][1]["id"] = pid
                self.rejected("roster or side")

    def test_same_game_id_does_not_hide_map_change(self):
        self.cast["map"] = {"name": "Elsewhere"}
        self.rejected("ambiguous round")
        del self.cast["map"]
        self.end["map"] = {"name": "Elsewhere"}
        self.rejected("end not confirmed")

    def test_feed_interruptions_only_in_the_observed_window(self):
        for kind in ("grid-started-feed", "grid-ended-feed"):
            with self.subTest(kind=kind):
                self.events.insert(3, batch(21, kind))
                self.rejected("ambiguous round")
                self.events[3] = batch(22, kind)
                self.assertEqual(self.read()[1]["accepted"], 1)
                self.events.pop(3)
        self.events.insert(0, batch(0, "grid-started-feed"))
        self.assertEqual(self.read()[1]["accepted"], 1)
