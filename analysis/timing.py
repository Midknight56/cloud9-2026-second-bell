"""Describe opening ability sequences. Counts are descriptive, never causal."""

from collections import Counter, defaultdict
from fractions import Fraction

GAPS = (1000, 2000, 3000, 5000)


def follows(anchor, other, gap):
    return any(0 < time - anchor <= gap for time in other)


def contrast(rows, gap):
    if gap not in GAPS:
        raise ValueError("Choose a gap of one, two, three or five seconds.")
    groups = defaultdict(list)
    for item in rows:
        groups[item["game"]].append(item)
    retained = [group for group in groups.values() if len(group) > 1]
    per_game = []
    examples = []
    for group in retained:
        group.sort(key=lambda point: point["round"])
        observed = 0
        paired = 0
        animated = 0
        for i, r in enumerate(group):
            hit = follows(r["a"], r["b"], gap)
            rotated = group[(i + 1) % len(group)]
            observed += hit
            paired += sum(
                follows(r["a"], other["b"], gap)
                for j, other in enumerate(group)
                if i != j
            )
            animated += follows(r["a"], rotated["b"], gap)
            examples.append(
                {
                    "series": r["series"],
                    "number": r["number"],
                    "round": r["round"],
                    "date": r["date"],
                    "at": r["a"] // 1000,
                    "b": sorted(b // 1000 for b in r["b"] if b < 15000),
                    "mixed": sorted(b // 1000 for b in rotated["b"] if b < 15000),
                    "from": rotated["round"],
                    "hit": hit,
                    "mixedHit": bool(follows(r["a"], rotated["b"], gap)),
                }
            )
        per_game.append(
            {
                "series": group[0]["series"],
                "number": group[0]["number"],
                "count": len(group),
                "hit": observed,
                "pairs": paired,
                "rotation": animated,
            }
        )
    n = sum(r["count"] for r in per_game)
    if not n:
        return None
    hit = sum(r["hit"] for r in per_game)
    expected = sum(Fraction(r["pairs"], r["count"] - 1) for r in per_game)
    mixed = expected / n
    diff = (Fraction(hit, n) - mixed) * 100
    for g in per_game:
        g["mixed"] = round(g["pairs"] * 100 / (g["count"] * (g["count"] - 1)), 1)
    return {
        "hit": hit,
        "n": n,
        "singletons": len(rows) - n,
        "observed": round(hit * 100 / n, 1),
        "mixed": round(float(mixed) * 100, 1),
        "difference": round(float(diff), 1),
        "sign": 1 if diff > 0 else -1 if diff < 0 else 0,
        "raw": sum(follows(r["a"], r["b"], gap) for r in rows),
        "anchors": len(rows),
        "pairs": sum(g["count"] * (g["count"] - 1) for g in per_game),
        "games": per_game,
        "examples": examples,
    }


def case(key, inputs):
    circuit, team, map_name, side, patch, a, b = key
    series = sorted({r["sid"] for r in inputs})
    aliases = {sid: i + 1 for i, sid in enumerate(series)}
    table = []
    totals = Counter()
    for r in inputs:
        label = aliases[r["sid"]]
        totals[label] += 1
        if a not in r["timeline"] or r["timeline"][a][0] >= 10000:
            continue
        table.append(
            {
                "series": label,
                "game": (r["sid"], r["gid"]),
                "number": r["number"],
                "round": r["round"],
                "date": r["date"],
                "a": r["timeline"][a][0],
                "b": r["timeline"].get(b, []),
            }
        )
    versions = {}
    for gap in GAPS:
        baseline = contrast(table, gap)
        if baseline is None:
            return None
        baseline["eligible"] = len(inputs)
        baseline["removed"] = {}
        for label in totals:
            sub = contrast([r for r in table if r["series"] != label], gap)
            if sub:
                sub["eligible"] = len(inputs) - totals[label]
                sub["examples"] = []
            baseline["removed"][str(label)] = sub
        tested = {r["series"] for r in baseline["games"]}
        baseline["consistent"] = (
            len(tested) >= 3
            and baseline["n"] >= 20
            and baseline["sign"] != 0
            and all(
                sub and sub["sign"] == baseline["sign"]
                for sub in baseline["removed"].values()
            )
        )
        versions[str(gap // 1000)] = baseline
    return {
        "circuit": circuit,
        "team": inputs[0]["teamName"],
        "map": map_name,
        "side": side,
        "patch": patch,
        "a": list(a),
        "b": list(b),
        "event": " / ".join(sorted({r["event"] for r in inputs})),
        "rosters": len({tuple(r.get("roster", ())) for r in inputs}),
        "dates": [min(r["date"] for r in inputs), max(r["date"] for r in inputs)],
        "versions": versions,
    }


def ranked(rounds, limit=12, scope=None):
    from .scope import accepts, inside

    by_context = defaultdict(list)
    c9_opponents = set()
    for r in rounds:
        for t in r["teams"]:
            if "cloud9" in t["name"].lower():
                c9_opponents.update(other["id"] for other in r["teams"] if other != t)
    for r in rounds:
        if not inside(scope, r["date"]):
            continue
        for team in r["teams"]:
            if not accepts(
                scope,
                circuit=r["circuit"],
                team=team["name"],
                map=r["map"],
                side=team["side"],
                patch=r["patch"],
            ):
                continue
            if "cloud9" in team["name"].lower():
                continue
            context = (r["circuit"], team["id"], r["map"], team["side"], r["patch"])
            uses = defaultdict(list)
            for u in r["uses"]:
                if u["team"] == team["id"]:
                    uses[(u["agent"], u["ability"])].append(u["ms"])
            for timeline in uses.values():
                timeline.sort()
            by_context[context].append(
                {
                    **{
                        k: r[k]
                        for k in ("sid", "gid", "date", "round", "number", "event")
                    },
                    "agents": team["agents"],
                    "roster": team.get("roster", []),
                    "teamName": team["name"],
                    "timeline": dict(uses),
                }
            )
    candidates = defaultdict(list)
    for context, group in by_context.items():
        abilities = sorted(set(k for r in group for k in r["timeline"]))
        options = []
        for a in abilities:
            anchors = [
                r for r in group if a in r["timeline"] and r["timeline"][a][0] < 10000
            ]
            if len(anchors) < 2:
                continue
            for b in abilities:
                if not accepts(
                    scope, agent_a=a[0], ability_a=a[1], agent_b=b[0], ability_b=b[1]
                ):
                    continue
                if b[0] == a[0]:
                    continue
                pool = [r for r in anchors if b[0] in r["agents"]]
                sizes = Counter((r["sid"], r["gid"]) for r in pool)
                if not any(
                    b in r["timeline"]
                    and r["timeline"][b][0] < 15000
                    and sizes[(r["sid"], r["gid"])] > 1
                    for r in pool
                ):
                    continue
                n = sum(x for x in sizes.values() if x > 1)
                options.append((-n, a, b))
        for minus, a, b in sorted(options)[:8]:
            valid = [r for r in group if a[0] in r["agents"] and b[0] in r["agents"]]
            candidates[context[0]].append((minus, context + (a, b), valid))
    cards = []
    for circuit, values in sorted(candidates.items()):
        primary, illustrative, seen = [], [], set()
        for minus, key, inputs in sorted(values, key=lambda item: item[:2]):
            if key[1:5] in seen and illustrative:
                continue
            card = case(key, inputs)
            if not card:
                continue
            stats = card["versions"]["2"]
            card["faced"] = key[1] in c9_opponents
            card["example"] = False
            if key[1:5] not in seen and len(primary) < limit:
                primary.append(card)
                seen.add(key[1:5])
            if 0 < stats["hit"] < stats["n"] and not illustrative:
                illustrative.append(card)
            if len(primary) >= limit and illustrative:
                break
        if illustrative and illustrative[0] not in primary:
            illustrative[0]["example"] = True
            primary.append(illustrative[0])
        cards.extend(primary)
    return sorted(
        cards,
        key=lambda card_item: (
            not card_item["faced"],
            -card_item["versions"]["2"]["n"],
        ),
    )
