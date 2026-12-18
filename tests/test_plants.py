"""Plant facts from invented series events and temporary compressed feeds."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import orjson
import zstandard

from analysis.plants import plant_facts, series_plants


def envelope(occurred_at, kind, actor=None, target=None, state=None, actor_state=None):
    event = {
        "type": kind,
        "actor": {"id": actor} if actor is not None else {},
        "target": {"id": target} if target is not None else {},
    }
    if state is not None:
        event["seriesState"] = state
    if actor_state is not None:
        event["actor"]["state"] = actor_state
    return {"seriesId": "series", "occurredAt": occurred_at, "events": [event]}


def started_game(game_id):
    return envelope("2026-01-01T09:00:00Z", "series-started-game", target=game_id)


def started_round(game_id, round_id):
    return envelope("2026-01-01T09:00:01Z", "game-started-round", actor=game_id, target=round_id)


def freeze_end(game_id, when="2026-01-01T10:00:00Z", map_name="Ascent"):
    state = {
        "games": [
            {
                "id": game_id,
                "map": {"name": map_name, "bounds": {"xMin": -10, "xMax": 10}},
            }
        ]
    }
    return envelope(when, "round-ended-freezetime", state=state)


def planted(when, x=12.5, y=-7.25, player="player-a", team="team-a"):
    return envelope(
        when,
        "player-completed-plantBomb",
        actor=player,
        actor_state={"game": {"position": {"x": x, "y": y}}, "teamId": team},
    )


def won(when="2026-01-01T10:01:00Z", team="team-b", win_type="elimination"):
    return envelope(
        when,
        "team-won-round",
        actor=team,
        actor_state={"round": {"winType": win_type}},
    )


class PlantFactsTests(unittest.TestCase):
    def test_plant_time_position_winner_and_map(self):
        feed = [
            started_game("game-1"),
            started_round("game-1", "round-1"),
            freeze_end("game-1"),
            planted("2026-01-01T10:00:42.500Z"),
            won(),
        ]

        self.assertEqual(
            plant_facts(feed),
            {
                ("game-1", "round-1"): {
                    "map": "Ascent",
                    "bounds": {"xMin": -10, "xMax": 10},
                    "plantMs": 42500,
                    "x": 12.5,
                    "y": -7.25,
                    "planterTeam": "team-a",
                    "winner": "team-b",
                    "winType": "elimination",
                }
            },
        )

    def test_round_without_plant_has_none_plant_fields_and_winner(self):
        facts = plant_facts(
            [started_game("game-1"), started_round("game-1", "round-1"), freeze_end("game-1"), won()]
        )

        self.assertEqual(
            facts[("game-1", "round-1")],
            {
                "map": "Ascent",
                "bounds": {"xMin": -10, "xMax": 10},
                "plantMs": None,
                "x": None,
                "y": None,
                "planterTeam": None,
                "winner": "team-b",
                "winType": "elimination",
            },
        )

    def test_round_without_freeze_end_is_omitted(self):
        facts = plant_facts(
            [started_game("game-1"), started_round("game-1", "round-1"), planted("2026-01-01T10:00:42Z")]
        )

        self.assertEqual(facts, {})

    def test_undone_game_rounds_are_omitted(self):
        feed = [
            started_game("game-1"),
            started_round("game-1", "round-1"),
            freeze_end("game-1"),
            envelope("2026-01-01T10:02:00Z", "series-!started-game", target="game-1"),
        ]

        self.assertEqual(plant_facts(feed), {})

    def test_same_round_id_in_different_games_is_kept_separately(self):
        feed = [
            started_game("game-1"),
            started_round("game-1", "round-1"),
            freeze_end("game-1", map_name="Ascent"),
            started_game("game-2"),
            started_round("game-2", "round-1"),
            freeze_end("game-2", map_name="Bind"),
        ]

        facts = plant_facts(feed)
        self.assertEqual(set(facts), {("game-1", "round-1"), ("game-2", "round-1")})
        self.assertEqual(facts[("game-1", "round-1")]["map"], "Ascent")
        self.assertEqual(facts[("game-2", "round-1")]["map"], "Bind")

    def test_series_plants_streams_selected_lines_from_starter(self):
        lines = [
            b"not json and not a selected event\n",
            *(
                orjson.dumps(item) + b"\n"
                for item in [
                    started_game("game-1"),
                    started_round("game-1", "round-1"),
                    freeze_end("game-1"),
                    planted("2026-01-01T10:00:42.500Z"),
                    won(),
                ]
            ),
        ]

        with tempfile.TemporaryDirectory() as temporary:
            starter = Path(temporary)
            (starter / "val").mkdir()
            (starter / "val" / "series.csv").write_text("file\n", encoding="utf-8")
            compressed = zstandard.ZstdCompressor().compress(b"".join(lines))
            (starter / "plants.jsonl.zst").write_bytes(compressed)

            with patch.dict(os.environ, {"STL_DATA_DIR": str(starter)}):
                facts = series_plants({"file": "plants.jsonl.zst"})

        self.assertEqual(facts[("game-1", "round-1")]["plantMs"], 42500)
        self.assertEqual(facts[("game-1", "round-1")]["winner"], "team-b")

    def test_series_plants_refuses_a_path_outside_the_starter(self):
        with tempfile.TemporaryDirectory() as temporary:
            starter = Path(temporary) / "starter"
            (starter / "val").mkdir(parents=True)
            (starter / "val" / "series.csv").write_text("file\n", encoding="utf-8")
            (Path(temporary) / "outside.jsonl.zst").write_bytes(b"")
            with patch.dict(os.environ, {"STL_DATA_DIR": str(starter)}):
                with self.assertRaises(ValueError):
                    series_plants({"file": "../outside.jsonl.zst"})


if __name__ == "__main__":
    unittest.main()
