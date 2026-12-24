"""Strict local VAL event reader. No match file belongs in a source checkout."""

import csv
import io
import os
import re
from collections import Counter
from datetime import datetime
from functools import lru_cache
from pathlib import Path

import orjson
import zstandard

QUARANTINE = {
    "2855902",
    "2855906",
    "2877148",
    "2890334",
    "2890361",
    "2855006",
    "2890336",
}
NUMBER = re.compile(rb'"sequenceNumber"\s*:\s*(\d+)')
MARKERS = (
    b"round-ended-freezetime",
    b"player-used-ability",
    b"game-ended-round",
    b"series-ended-game",
    b"grid-started-feed",
    b"grid-ended-feed",
    b"game-started-round",
    b"paused-game",
    b"unpaused-game",
    b"!used-ability",
    b"!ended-round",
    b"!started-round",
    b"!started-game",
    b"!ended-freezetime",
    b"!ended-game",
    b"!started-freezetime",
)
ROOT = Path(__file__).resolve().parents[1]


def data_dir():
    if not os.environ.get("STL_DATA_DIR"):
        raise ValueError(
            "Set STL_DATA_DIR to your separately licensed starter directory."
        )
    folder = Path(os.environ["STL_DATA_DIR"]).resolve()
    if (
        folder == ROOT
        or ROOT in folder.parents
        or not (folder / "val/series.csv").is_file()
    ):
        raise ValueError("Use the official starter outside the project.")
    return folder


def records(name):
    with (data_dir() / name).open(encoding="utf-8-sig", newline="") as file:
        yield from csv.DictReader(file)


def rows(relative, selected=False):
    root = data_dir()
    file = (root / relative).resolve()
    if root not in file.parents:
        raise ValueError("Source path outside starter")
    with (
        file.open("rb") as compressed,
        zstandard.ZstdDecompressor().stream_reader(compressed) as stream,
    ):
        previous = 0
        for raw in io.BufferedReader(stream, 1 << 19):
            if selected:
                head = NUMBER.search(raw, 0, 500)
                if not head or int(head[1]) != previous + 1:
                    raise ValueError("discontinuous sequence")
                previous += 1
                if not any(key in raw for key in MARKERS):
                    continue
            yield orjson.loads(raw)


@lru_cache(maxsize=1)
def index():
    games = {}
    for g in records("meta/games.csv"):
        if g["title"] == "val":
            games.setdefault(g["series_id"], {})[g["game_id"]] = g
    return games


def stamp(iso):
    return round(datetime.fromisoformat(iso).timestamp() * 1000)


def position(cast, gid, pid, when, ability, bounds):
    if not cast:
        return None, "unmatched"
    if (
        cast["game_id"] != gid
        or cast["player_id"] != pid
        or stamp(cast["occurred_at"]) != when
        or cast["ability"] != ability
    ):
        return None, "join conflict"
    if cast.get("quality") != "ok" or not cast.get("interpolated"):
        return None, "poor position"
    xy = cast["interpolated"]["position"]
    coords = []
    for axis in ("x", "y"):
        lo, hi = bounds["min"][axis], bounds["max"][axis]
        if hi <= lo or not lo <= xy[axis] <= hi:
            return None, "out of bounds"
        coords.append((xy[axis] - lo) / (hi - lo))
    return coords, "ok"


def team_name(raw):
    """The feed adds a counter to a team that it holds twice, as in "LOUD (1)". Some names end in a space."""
    return re.sub(r"\s*\(\d+\)\s*$", "", raw).strip()


def freeze_roster(game, segment):
    """Match the two sides by team ID and require one owner per character per team."""
    sides = {t.get("id"): t.get("side") for t in segment["teams"]}
    if (
        len(segment["teams"]) != 2
        or len(game["teams"]) != 2
        or set(sides.values()) != {"attacker", "defender"}
        or set(sides) != {t.get("id") for t in game["teams"]}
    ):
        return None
    people = {}
    teams = []
    for team in game["teams"]:
        tid = team.get("id")
        players = [p for p in team["players"] if p.get("character")]
        if not tid or len(players) != 5:
            return None
        roster = [p.get("id") for p in players]
        agents = [p["character"].get("name") for p in players]
        if (
            not all(roster)
            or len(set(roster)) != 5
            or any(pid in people for pid in roster)
            or any(not isinstance(a, str) or not a.strip() for a in agents)
            or len({a.strip().casefold() for a in agents}) != 5
        ):
            return None
        people.update({pid: (tid, agent) for pid, agent in zip(roster, agents)})
        teams.append(
            {
                "id": tid,
                "name": team_name(team["name"]),
                "side": sides[tid],
                "roster": sorted(roster),
                "agents": sorted(agents),
            }
        )
    return people, teams


def series(s, spatial=False):
    """Project only stable per-round identities from full states and append discrete uses.

    Never infer a side from game number. Partial event states do not overwrite a
    missing roster. Unresolvable reversals, sessions and sequence gaps fail closed.
    """
    sid = s["series_id"]
    meta = index().get(sid, {})
    counts = Counter()
    if (
        sid in QUARANTINE
        or not meta
        or any(
            g["session_valid"] != "True" or g["session"] != "1" for g in meta.values()
        )
    ):
        raise ValueError("excluded session or known map issue")
    casts = {}
    if spatial and s["ability_supplement"]:
        for cast in rows(s["ability_supplement"]):
            if cast["in_grid"] and cast["series_id"] == sid:
                key = cast["grid_event_id"]
                casts[key] = cast if key not in casts else None
    seen = set()
    rounds, confirmed, anchors = [], set(), set()
    active = None
    # The three fields are replaced together at each confirmed freeze end.
    start, people, bounds = 0, {}, {}
    opened = None
    for batch in rows(s["file"], True):
        if batch["seriesId"] != sid:
            raise ValueError("series mismatch")
        now = stamp(batch["occurredAt"])
        for e in batch["events"]:
            kind = e["type"]
            if kind in ("grid-started-feed", "grid-ended-feed"):
                if active and 0 <= now - start < 20000:
                    active["bad"] = True
                continue
            if not any(
                key in kind
                for key in (
                    "round",
                    "freezetime",
                    "used-ability",
                    "paused-game",
                    "ended-game",
                    "!started-game",
                )
            ):
                continue
            if "!" in kind:
                raise ValueError("reversal needs review")
            if e["id"] in seen:
                counts["duplicate events"] += 1
                continue
            seen.add(e["id"])
            if kind == "game-started-round":
                if active:
                    counts["unresolved boundary"] += 1
                active = None
                opened = (e["actor"]["id"], e["target"]["id"])
            if kind == "round-ended-freezetime":
                if active:
                    raise ValueError("two freeze ends")
                if not e["includesFullState"]:
                    counts["missing freeze state"] += 1
                    continue
                games = [
                    g
                    for g in e["seriesState"]["games"]
                    if g["started"] and not g["finished"]
                ]
                if len(games) != 1:
                    counts["ambiguous game"] += 1
                    continue
                g = games[0]
                gid = g["id"]
                seg = g["segments"][-1]
                m = meta.get(gid)
                key = (gid, seg["id"])
                if key != opened or seg["id"] != e["actor"]["id"] or key in anchors:
                    counts["clock mismatch"] += 1
                    continue
                anchors.add(key)
                if (
                    not m
                    or not m["patch"]
                    or m["finished"] != "True"
                    or m["map"] != g["map"]["name"]
                ):
                    counts["unverified game"] += 1
                    continue
                num = seg["sequenceNumber"]
                if num > 24:
                    counts["overtime"] += 1
                    continue
                roster = freeze_roster(g, seg)
                if roster is None:
                    counts["roster or side"] += 1
                    continue
                people, teams = roster
                active = {
                    "sid": sid,
                    "gid": gid,
                    "number": int(m["game_number"]),
                    "date": m["started_at"][:10],
                    "rid": seg["id"],
                    "round": num,
                    "map": m["map"],
                    "patch": m["patch"],
                    "event": s["event"],
                    "circuit": "GC" if "Game Changers" in s["event"] else "VCT",
                    "rate": 1
                    if s["event"].startswith("VCT Americas") and "2025" in s["event"]
                    else 5,
                    "teams": teams,
                    "uses": [],
                    "bad": bool(g.get("paused")),
                }
                start = now
                bounds = g["map"]["bounds"]
            elif active and kind == "player-used-ability" and now - start < 20000:
                pid = e["actor"]["id"]
                ability = e["target"]["id"]
                games = e["seriesState"].get("games", [])
                if (
                    now < start
                    or pid not in people
                    or not ability
                    or len(games) != 1
                    or games[0]["id"] != active["gid"]
                    or (games[0].get("map") or {}).get("name", active["map"])
                    != active["map"]
                ):
                    active["bad"] = True
                    continue
                tid, char = people[pid]
                origin, quality = (None, "unused")
                if spatial:
                    origin, quality = position(
                        casts.get(e["id"]), active["gid"], pid, now, ability, bounds
                    )
                    if e["id"] in casts and not casts[e["id"]]:
                        quality = "duplicate join"
                active["uses"].append(
                    {
                        "team": tid,
                        "agent": char,
                        "ability": ability,
                        "ms": now - start,
                        "origin": origin,
                        "quality": quality,
                    }
                )
            elif active and "paused-game" in kind and now - start < 20000:
                active["bad"] = True
            elif active and kind == "game-ended-round":
                if (
                    not e["includesFullState"]
                    or e["actor"]["id"] != active["gid"]
                    or e["target"]["id"] != active["rid"]
                    or active["bad"]
                ):
                    counts["ambiguous round"] += 1
                elif now - start < 20000:
                    counts["short opening"] += 1
                else:
                    ended = [
                        v for v in e["seriesState"]["games"] if v["id"] == active["gid"]
                    ]
                    if (
                        len(ended) == 1
                        and (ended[0].get("map") or {}).get("name") == active["map"]
                        and any(
                            r["id"] == active["rid"] and r["finished"]
                            for r in ended[0]["segments"]
                        )
                    ):
                        rounds.append(active)
                    else:
                        counts["end not confirmed"] += 1
                active = None
                opened = None
            elif kind == "series-ended-game" and e["includesFullState"]:
                for g in e["seriesState"]["games"]:
                    if (
                        g["finished"]
                        and g["id"] in meta
                        and g["map"]["name"] == meta[g["id"]]["map"]
                    ):
                        confirmed.add(g["id"])
    if active:
        counts["unresolved boundary"] += 1
    accepted = [r for r in rounds if r["gid"] in confirmed]
    counts["unconfirmed game"] += len(rounds) - len(accepted)
    counts["accepted"] += len(accepted)
    return accepted, dict(counts)
