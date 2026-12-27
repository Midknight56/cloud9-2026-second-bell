"""Find opening utility signals associated with bomb-site choices."""

from collections import Counter, defaultdict
from random import Random

from analysis.sites import site_of

MIN_GROUP = 25
BARS = (
    {"name": "watch", "minn": 8, "minp": 0.75, "minlift": 0.25},
    {"name": "likely", "minn": 10, "minp": 0.80, "minlift": 0.30},
    {"name": "proven", "minn": 12, "minp": 0.80, "minlift": 0.30},
    {"name": "strict", "minn": 12, "minp": 0.85, "minlift": 0.35},
)
_GRADE_STRENGTH = {bar["name"]: index for index, bar in enumerate(BARS)}
_SIGNAL_PREFERENCE = {"zone": 0, "band": 1, "any": 2}


def _bar_values(bar):
    if isinstance(bar, str):
        bar = next(item for item in BARS if item["name"] == bar)
    if isinstance(bar, dict):
        return bar["name"], bar["minn"], bar["minp"], bar["minlift"]
    return tuple(bar)


def _signals_for(uses):
    signals = set()
    for use in uses:
        agent = use["agent"]
        ability = use["ability"]
        signals.add(("any", agent, ability))
        signals.add(
            ("band", agent, ability, "early" if use["ms"] < 8000 else "mid")
        )
        origin = use.get("origin")
        if use.get("quality") == "ok" and origin is not None:
            gx = min(2, int(3 * origin[0]))
            gy = min(2, int(3 * origin[1]))
            signals.add(("zone", agent, ability, gx, gy))
    return signals


def attack_groups(rounds, plants, sites):
    """Build attacking-team round rows grouped by team, map, and circuit."""
    groups = defaultdict(list)
    for round_data in rounds:
        map_name = round_data["map"]
        if map_name not in sites:
            continue

        teams = round_data["teams"]
        attackers = [team for team in teams if team["side"] == "attacker"]
        if len(attackers) != 1:
            continue

        attacker = attackers[0]
        key = (round_data["sid"], round_data["gid"], round_data["rid"])
        plant = plants.get(key)
        if plant is None or plant.get("x") is None or plant.get("y") is None:
            continue

        uses = [
            use
            for use in round_data["uses"]
            if use["team"] == attacker["id"] and use["ms"] < 20000
        ]
        opponent = next(team for team in teams if team["id"] != attacker["id"])
        group_key = (
            attacker["id"],
            attacker["name"],
            map_name,
            round_data["circuit"],
        )
        groups[group_key].append(
            {
                "sid": round_data["sid"],
                "gid": round_data["gid"],
                "rid": round_data["rid"],
                "round": round_data["round"],
                "number": round_data["number"],
                "date": round_data["date"],
                "opp": opponent["name"],
                "site": site_of(sites[map_name], plant["x"], plant["y"]),
                "x": plant["x"],
                "y": plant["y"],
                "won": plant.get("winner") == attacker["id"],
                "uses": uses,
                "signals": _signals_for(uses),
            }
        )
    return dict(groups)


def _signal_statistics(rows, signals=None, labels=None):
    if labels is None:
        labels = [row["site"] for row in rows]
    if signals is None:
        signal_rows = defaultdict(list)
        for index, row in enumerate(rows):
            for signal in row["signals"]:
                signal_rows[signal].append(index)
    else:
        signal_rows = signals

    base = Counter(labels)
    result = {}
    for signal, indices in signal_rows.items():
        selected = [labels[index] for index in indices]
        counts = Counter(selected)
        site = min(counts, key=lambda value: (-counts[value], value))
        result[signal] = {
            "indices": indices,
            "site": site,
            "top": counts[site],
            "count": len(indices),
            "share": counts[site] / len(indices),
            "usual": base[site] / len(labels),
            "series": len({rows[index]["sid"] for index in indices}),
        }
    return result


def _passes_values(count, share, usual, series, total, bar):
    _, minimum, min_share, min_lift = _bar_values(bar)
    return (
        minimum <= count <= total - 5
        and share >= min_share
        and share - usual >= min_lift
        and series >= 3
    )


def raw_tell_count(rows, bar):
    """Count qualifying signals before same-row deduplication or demotion."""
    if len(rows) < MIN_GROUP:
        return 0
    statistics = _signal_statistics(rows)
    return sum(
        _passes_values(
            stats["count"], stats["share"], stats["usual"], stats["series"],
            len(rows), bar,
        )
        for stats in statistics.values()
    )


def _row_sort_key(row):
    return row["date"], row["sid"], row["number"], row["round"]


def _signal_data(signal):
    kind, agent, ability, *extra = signal
    return {
        "agent": agent,
        "ability": ability,
        "kind": kind,
        "band": extra[0] if kind == "band" else None,
        "zone": list(extra) if kind == "zone" else None,
    }


def _leave_one_series_holds(rows, indices, site):
    series_ids = {rows[index]["sid"] for index in indices}
    for removed in series_ids:
        remaining_indices = [
            index for index, row in enumerate(rows) if row["sid"] != removed
        ]
        remaining_signal = [
            index for index in indices if rows[index]["sid"] != removed
        ]
        if len(remaining_signal) < 3 or not remaining_indices:
            return False
        signal_share = sum(rows[index]["site"] == site for index in remaining_signal)
        signal_share /= len(remaining_signal)
        usual = sum(rows[index]["site"] == site for index in remaining_indices)
        usual /= len(remaining_indices)
        if signal_share < 0.70 or signal_share - usual < 0.20:
            return False
    return True


def _example(row):
    return {
        "sid": row["sid"],
        "number": row["number"],
        "round": row["round"],
        "date": row["date"],
        "opp": row["opp"],
        "site": row["site"],
        "uses": [
            {"agent": use["agent"], "ability": use["ability"], "ms": use["ms"]}
            for use in sorted(
                row["uses"], key=lambda use: (use["ms"], use["agent"], use["ability"])
            )
        ],
    }


def _tell_rows(rows, indices, site):
    return [
        {
            "sid": row["sid"],
            "number": row["number"],
            "round": row["round"],
            "date": row["date"],
            "opp": row["opp"],
            "site": row["site"],
            "hit": row["site"] == site,
            **{axis: row[axis] for axis in ("x", "y") if axis in row},
        }
        for row in sorted((rows[index] for index in indices), key=_row_sort_key)
    ]


def _signal_sort_key(signal):
    return (
        _SIGNAL_PREFERENCE[signal[0]],
        tuple(str(value) for value in signal[1:]),
    )


def find_tells(rows, bars=BARS):
    """Find and grade opening signals within one team/map/circuit group."""
    if len(rows) < MIN_GROUP:
        return []

    bars = tuple(bars)
    statistics = _signal_statistics(rows)
    candidates = []
    for signal, stats in statistics.items():
        grade = next(
            (
                bar
                for bar in reversed(bars)
                if _passes_values(
                    stats["count"], stats["share"], stats["usual"],
                    stats["series"], len(rows), bar,
                )
            ),
            None,
        )
        if grade is None:
            continue

        holds = _leave_one_series_holds(rows, stats["indices"], stats["site"])
        grade_name = _bar_values(grade)[0]
        if grade_name in ("proven", "strict") and not holds:
            grade_name = "likely"

        signal_rows = [rows[index] for index in stats["indices"]]
        ordered_rows = sorted(signal_rows, key=_row_sort_key)
        hit = next((row for row in ordered_rows if row["site"] == stats["site"]), None)
        miss = next((row for row in ordered_rows if row["site"] != stats["site"]), None)
        tell = {
            **_signal_data(signal),
            "site": stats["site"],
            "hits": stats["top"],
            "rounds": stats["count"],
            "share": stats["share"],
            "usual": stats["usual"],
            "lift": stats["share"] - stats["usual"],
            "series": stats["series"],
            "grade": grade_name,
            "holds": holds,
            "rows": _tell_rows(rows, stats["indices"], stats["site"]),
            "examples": {
                "hit": _example(hit) if hit is not None else None,
                "miss": _example(miss) if miss is not None else None,
            },
            "_signal": signal,
            "_row_indices": tuple(stats["indices"]),
        }
        candidates.append(tell)

    # Identical signal-round sets carry the same evidence; retain the clearest form.
    candidates.sort(key=lambda item: _signal_sort_key(item["_signal"]))
    deduped = []
    seen_rows = set()
    for tell in candidates:
        row_set = frozenset(tell["_row_indices"])
        if row_set in seen_rows:
            continue
        seen_rows.add(row_set)
        del tell["_signal"]
        del tell["_row_indices"]
        deduped.append(tell)

    deduped.sort(
        key=lambda item: (
            _GRADE_STRENGTH.get(item["grade"], -1),
            item["lift"],
            item["hits"],
            _SIGNAL_PREFERENCE[item["kind"]],
            item["agent"],
            item["ability"],
            item["band"] or "",
            item["zone"] or [],
        ),
        reverse=True,
    )
    return deduped


def _precompute_group(rows):
    signal_indices = defaultdict(list)
    for index, row in enumerate(rows):
        for signal in row["signals"]:
            signal_indices[signal].append(index)
    return {
        "rows": rows,
        "labels": [row["site"] for row in rows],
        "series": [row["sid"] for row in rows],
        "signals": dict(signal_indices),
    }


def _precomputed_count(group, bar, labels):
    rows = group["rows"]
    if len(rows) < MIN_GROUP:
        return 0
    _, minimum, _, _ = _bar_values(bar)
    base = Counter(labels)
    count = 0
    for indices in group["signals"].values():
        signal_count = len(indices)
        if signal_count < minimum or signal_count > len(rows) - 5:
            continue
        series_count = len({group["series"][index] for index in indices})
        if series_count < 3:
            continue
        sites = Counter(labels[index] for index in indices)
        site = min(sites, key=lambda value: (-sites[value], value))
        share = sites[site] / signal_count
        usual = base[site] / len(rows)
        if _passes_values(
            signal_count, share, usual, series_count, len(rows), bar
        ):
            count += 1
    return count


def shuffle_test(groups, trials=200, seed=11):
    """Compare raw tell counts against shuffled site labels, reproducibly."""
    if trials < 1:
        raise ValueError("trials must be positive")

    prepared = [
        _precompute_group(rows)
        for rows in groups.values()
        if len(rows) >= MIN_GROUP
    ]
    real = {
        bar["name"]: sum(
            _precomputed_count(group, bar, group["labels"]) for group in prepared
        )
        for bar in BARS
    }
    samples = {bar["name"]: [] for bar in BARS}
    for trial in range(trials):
        rng = Random(seed + trial)
        shuffled_groups = []
        for group in prepared:
            labels = group["labels"].copy()
            rng.shuffle(labels)
            shuffled_groups.append((group, labels))
        for bar in BARS:
            samples[bar["name"]].append(
                sum(
                    _precomputed_count(group, bar, labels)
                    for group, labels in shuffled_groups
                )
            )

    return {
        bar["name"]: {
            "real": real[bar["name"]],
            "chance_mean": sum(samples[bar["name"]]) / trials,
            "chance_max": max(samples[bar["name"]]),
            "trials": trials,
        }
        for bar in BARS
    }


def shuffle_without_zones(rounds, plants, sites, trials=200, seed=11):
    """Same shuffle test with only time signals (no cast zones).

    Time signals are the ones a coach reads as "when". Reported next to the
    full test so the two can be compared with studies that used time only.
    """
    groups = attack_groups(rounds, plants, sites)
    for rows in groups.values():
        for row in rows:
            row["signals"] = {s for s in row["signals"] if s[0] != "zone"}
    return shuffle_test(
        {key: rows for key, rows in groups.items() if len(rows) >= MIN_GROUP},
        trials=trials,
        seed=seed,
    )


def build_tells(rounds, plants, sites, trials=200, seed=11):
    """Build a JSON-friendly summary of tells and their shuffle comparison."""
    all_groups = attack_groups(rounds, plants, sites)
    studied = {
        key: rows for key, rows in all_groups.items() if len(rows) >= MIN_GROUP
    }
    output_groups = []
    for (team_id, team_name, map_name, circuit), rows in studied.items():
        split = Counter(row["site"] for row in rows)
        output_groups.append(
            {
                "team": team_name,
                "teamId": team_id,
                "circuit": circuit,
                "map": map_name,
                "rounds": len(rows),
                "siteSplit": {site: split[site] for site in sorted(split)},
                "tells": find_tells(rows),
            }
        )
    output_groups.sort(
        key=lambda group: (group["team"], group["map"], group["circuit"], group["teamId"])
    )

    return {
        "bars": [
            {
                "name": bar["name"],
                "minRounds": bar["minn"],
                "minShare": bar["minp"],
                "minLift": bar["minlift"],
            }
            for bar in BARS
        ],
        "shuffle": shuffle_test(studied, trials=trials, seed=seed),
        "groups": output_groups,
    }