from collections import Counter

from .reader import records, series
from .timing import ranked as choose


def build(scope=None):
    rounds = []
    counts = Counter()
    for s in records("val/series.csv"):
        if not s["event"].startswith(("VCT Americas", "Game Changers NA")):
            counts["other competition series"] += 1
            continue
        try:
            batch, report = series(s, spatial=False)
        except ValueError as e:
            counts["excluded series: " + str(e)] += 1
            continue
        counts["processed series"] += 1
        counts.update(report)
        rounds.extend(batch)
    return {
        "kind": "historical",
        "cards": choose(rounds, scope=scope),
        "report": dict(counts),
    }
