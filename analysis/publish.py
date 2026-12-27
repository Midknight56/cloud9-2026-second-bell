"""Build small, static public summaries from collected match data."""

import json
from datetime import datetime, timezone
from pathlib import Path

from analysis import sites as site_analysis
from analysis.tells import build_tells, shuffle_without_zones

PUBLIC_DATA = Path(__file__).resolve().parents[1] / "public-data"
GRID_SIZE = 48
MAX_TELLS_SIZE = 8 * 1024 * 1024


def _round_key(round_data):
    return round_data["sid"], round_data["gid"], round_data["rid"]


def _map_bounds(plants, round_by_key, map_name):
    for key, fact in plants.items():
        fact_map = fact.get("map") or round_by_key.get(key, {}).get("map")
        bounds = fact.get("bounds")
        if fact_map == map_name and bounds:
            low, high = bounds.get("min"), bounds.get("max")
            if low and high and all(
                axis in low and axis in high for axis in ("x", "y")
            ):
                if all(high[axis] > low[axis] for axis in ("x", "y")):
                    return bounds
    raise ValueError(f"Missing valid map bounds for {map_name}")


def _normalise(bounds, x, y):
    if x is None or y is None:
        return None
    low, high = bounds["min"], bounds["max"]
    return (
        (float(x) - low["x"]) / (high["x"] - low["x"]),
        (float(y) - low["y"]) / (high["y"] - low["y"]),
    )


def _place_rows(groups, bounds_by_map):
    """Swap the game's own x and y of each plant for its place on the drawn map."""
    for group in groups:
        bounds = bounds_by_map[group["map"]]
        for tell in group["tells"]:
            for row in tell["rows"]:
                point = _normalise(bounds, row.pop("x"), row.pop("y"))
                row["at"] = [round(value, 3) for value in point]


def _callout_name(callout):
    region = callout["region"]
    super_name = callout["super"]
    if region == "Site":
        return f"{super_name} Site"
    if region == "Spawn":
        side = str(super_name).split()[0].title()
        return f"{side} Spawn"
    return f"{super_name} {region}"


def _map_callouts(map_name, bounds, callouts):
    map_data = callouts.get(map_name.lower()) or {}
    result = []
    for callout in map_data.get("callouts", []):
        nx, ny = _normalise(bounds, callout["x"], callout["y"])
        result.append(
            {
                "name": _callout_name(callout),
                "region": callout["region"],
                "super": callout["super"],
                "nx": nx,
                "ny": ny,
            }
        )
    return result


def _zones(bounds, callouts):
    low, high = bounds["min"], bounds["max"]
    labels = []
    for gy in range(3):
        for gx in range(3):
            nx, ny = (gx + 0.5) / 3, (gy + 0.5) / 3
            x = low["x"] + nx * (high["x"] - low["x"])
            y = low["y"] + ny * (high["y"] - low["y"])
            nearest = min(
                callouts,
                key=lambda callout: (callout["x"] - x) ** 2
                + (callout["y"] - y) ** 2,
                default=None,
            )
            labels.append(_callout_name(nearest) if nearest else None)
    return labels


def _add_density(cells, point):
    if point is None:
        return
    nx, ny = point
    if not (0 <= nx <= 1 and 0 <= ny <= 1):
        return
    gx = min(GRID_SIZE - 1, int(nx * GRID_SIZE))
    gy = min(GRID_SIZE - 1, int(ny * GRID_SIZE))
    cells[gy * GRID_SIZE + gx] += 1


def _map_data(map_name, rounds, plants, round_by_key, bounds, callouts):
    map_callouts = (callouts.get(map_name.lower()) or {}).get("callouts", [])
    output_callouts = _map_callouts(map_name, bounds, callouts)
    plant_points = []
    cells = [0] * (GRID_SIZE * GRID_SIZE)

    for key, fact in plants.items():
        fact_map = fact.get("map") or round_by_key.get(key, {}).get("map")
        if (
            fact_map != map_name
            or fact.get("x") is None
            or fact.get("y") is None
        ):
            continue
        point = _normalise(bounds, fact["x"], fact["y"])
        _add_density(cells, point)
        if point is not None and 0 <= point[0] <= 1 and 0 <= point[1] <= 1:
            plant_points.append([round(point[0], 3), round(point[1], 3)])

    for round_data in rounds:
        if round_data.get("map") != map_name:
            continue
        for use in round_data.get("uses", []):
            if (
                use.get("quality") == "ok"
                and 0 <= use.get("ms", -1) < 20_000
            ):
                origin = use.get("origin")
                if origin is not None and len(origin) == 2:
                    _add_density(cells, (float(origin[0]), float(origin[1])))

    return {
        "bounds": bounds,
        "callouts": output_callouts,
        "zones": _zones(bounds, map_callouts),
        "density": {"size": GRID_SIZE, "cells": cells},
        "plants": sorted(plant_points),
    }


def build_public(rounds, plants, callouts, trials=200, site_data=None):
    """Return the JSON objects used by the static tells screen."""
    round_by_key = {_round_key(round_data): round_data for round_data in rounds}
    if site_data is None:
        plant_points = {}
        for key, fact in plants.items():
            map_name = fact.get("map") or round_by_key.get(key, {}).get("map")
            if (
                map_name
                and fact.get("x") is not None
                and fact.get("y") is not None
            ):
                plant_points.setdefault(map_name, []).append((fact["x"], fact["y"]))
        site_data = site_analysis.build_sites(plant_points, callouts)

    tell_data = build_tells(rounds, plants, site_data, trials=trials)
    tell_data["shuffleWithoutZones"] = shuffle_without_zones(
        rounds, plants, site_data, trials=trials
    )
    groups = tell_data["groups"]
    dates = [round_data["date"] for round_data in rounds]
    planted_rounds = sum(
        1
        for round_data in rounds
        if (fact := plants.get(_round_key(round_data)))
        and (
            fact.get("plantMs") is not None
            or (fact.get("x") is not None and fact.get("y") is not None)
        )
    )
    tell_data.update(
        {
            "sites": site_data,
            "report": {},
            "generated": "",
            "range": [min(dates, default=""), max(dates, default="")],
            "counts": {
                "rounds": len(rounds),
                "plantedRounds": planted_rounds,
                "series": len({round_data["sid"] for round_data in rounds}),
                "teams": len({group["team"] for group in groups}),
                "groups": len(groups),
            },
        }
    )

    bounds_by_map = {
        map_name: _map_bounds(plants, round_by_key, map_name)
        for map_name in sorted(site_data)
    }
    _place_rows(groups, bounds_by_map)
    maps = {
        map_name: _map_data(
            map_name, rounds, plants, round_by_key, bounds, callouts
        )
        for map_name, bounds in bounds_by_map.items()
    }
    return {"tells.json": tell_data, "maps.json": maps}


def _has_uses_outside_examples(value, in_examples=False):
    if isinstance(value, dict):
        for key, item in value.items():
            if key == "uses" and not in_examples:
                return True
            if _has_uses_outside_examples(item, in_examples or key == "examples"):
                return True
    elif isinstance(value, list):
        return any(_has_uses_outside_examples(item, in_examples) for item in value)
    return False


def _validate_written_file(name, path):
    text = path.read_text(encoding="utf-8")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as err:
        raise ValueError(f"Invalid JSON in {name}") from err
    if _has_uses_outside_examples(data):
        raise ValueError(f"The uses key is only allowed inside examples: {name}")
    if name == "tells.json" and len(text.encode("utf-8")) >= MAX_TELLS_SIZE:
        raise ValueError("tells.json must be under 8 MB")


def write_public(files, folder, report):
    """Atomically write validated JSON files under this repository's public-data."""
    public_root = PUBLIC_DATA.resolve()
    target_folder = Path(folder).resolve()
    if not target_folder.is_relative_to(public_root):
        raise ValueError("Public files must be written inside public-data")

    payloads = dict(files)
    if "tells.json" in payloads:
        tells = dict(payloads["tells.json"])
        tells["report"] = report
        tells["generated"] = datetime.now(timezone.utc).date().isoformat()
        payloads["tells.json"] = tells

    serialized = {}
    for name, data in payloads.items():
        if not isinstance(name, str) or not name or Path(name).name != name:
            raise ValueError(f"Invalid public data filename: {name!r}")
        serialized[name] = json.dumps(
            data,
            separators=(",", ":"),
            ensure_ascii=False,
            sort_keys=True,
        )

    target_folder.mkdir(parents=True, exist_ok=True)
    partial_files = {}
    try:
        for name, text in serialized.items():
            destination = target_folder / name
            partial = destination.with_name(destination.name + ".partial")
            partial_files[name] = partial
            partial.write_text(text, encoding="utf-8")

        for name, partial in partial_files.items():
            _validate_written_file(name, partial)

        for name, partial in partial_files.items():
            partial.replace(target_folder / name)
    except Exception:
        for partial in partial_files.values():
            if partial.exists():
                partial.unlink()
        raise