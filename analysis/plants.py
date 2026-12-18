"""Extract bomb plant facts from VALORANT series feeds."""

import io
from datetime import datetime

import orjson
import zstandard

from analysis import reader


PLANT_MARKERS = (
    b"round-ended-freezetime",
    b"plantBomb",
    b"team-won-round",
    b"game-started-round",
    b"series-started-game",
    b"series-!started-game",
)


def _when(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00"))


def plant_facts(envelopes):
    rounds = {}
    freeze_times = {}
    plant_times = {}
    undone_games = set()
    current_game = None
    current_round = None

    for envelope in envelopes:
        occurred_at = _when(envelope["occurredAt"])
        for event in envelope.get("events", []):
            kind = event.get("type")
            actor = event.get("actor") or {}
            target = event.get("target") or {}

            if kind == "series-started-game":
                current_game = target.get("id")
                current_round = None
            elif kind == "series-!started-game":
                game_id = target.get("id")
                undone_games.add(game_id)
                if current_game == game_id:
                    current_game = None
                    current_round = None
            elif kind == "game-started-round":
                game_id = actor.get("id")
                if game_id is None:
                    current_round = None
                    continue
                current_game = game_id
                current_round = (game_id, target.get("id"))
                freeze_times.pop(current_round, None)
                plant_times.pop(current_round, None)
                rounds[current_round] = {
                    "map": None,
                    "bounds": None,
                    "x": None,
                    "y": None,
                    "planterTeam": None,
                    "winner": None,
                    "winType": None,
                }
            elif current_round is not None:
                if kind == "round-ended-freezetime":
                    freeze_times[current_round] = occurred_at
                    state = event.get("seriesState") or {}
                    for game in state.get("games", []):
                        if game.get("id") == current_game:
                            map_data = game.get("map") or {}
                            rounds[current_round]["map"] = map_data.get("name")
                            rounds[current_round]["bounds"] = map_data.get("bounds")
                            break
                elif kind == "player-completed-plantBomb":
                    state = actor.get("state") or {}
                    position = (state.get("game") or {}).get("position") or {}
                    rounds[current_round].update(
                        {
                            "x": position.get("x"),
                            "y": position.get("y"),
                            "planterTeam": state.get("teamId"),
                        }
                    )
                    plant_times[current_round] = occurred_at
                elif kind == "team-won-round":
                    state = actor.get("state") or {}
                    round_state = state.get("round") or {}
                    rounds[current_round]["winner"] = actor.get("id")
                    rounds[current_round]["winType"] = round_state.get("winType")

    facts = {}
    for key, fact in rounds.items():
        freeze_at = freeze_times.get(key)
        if freeze_at is None or key[0] in undone_games:
            continue

        plant_at = plant_times.get(key)
        fact["plantMs"] = None
        if plant_at is not None:
            elapsed = plant_at - freeze_at
            fact["plantMs"] = (
                elapsed.days * 86_400_000
                + elapsed.seconds * 1_000
                + elapsed.microseconds // 1_000
            )
        result = {
            "map": fact["map"],
            "bounds": fact["bounds"],
            "plantMs": fact["plantMs"],
            "x": fact["x"],
            "y": fact["y"],
            "planterTeam": fact["planterTeam"],
            "winner": fact["winner"],
            "winType": fact["winType"],
        }
        facts[key] = result

    return facts


def series_plants(row):
    root = reader.data_dir()
    path = (root / row["file"]).resolve()
    if root not in path.parents:
        raise ValueError("Source path outside starter")

    def selected_envelopes():
        with (
            path.open("rb") as compressed,
            zstandard.ZstdDecompressor().stream_reader(compressed) as stream,
            io.BufferedReader(stream, 1 << 19) as lines,
        ):
            for raw in lines:
                if any(marker in raw for marker in PLANT_MARKERS):
                    yield orjson.loads(raw)

    return plant_facts(selected_envelopes())