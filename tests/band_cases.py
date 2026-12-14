"""Exact and near-boundary clocks for the browser's rounded-band checks."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from analysis.timing import case


def examples():
    a, b = ("Kite", "signal-pulse"), ("Iris", "cloud-cover")
    # The first two pairs both display 0s -> 0s. The next two both display
    # 0s -> 1s. Only the second and third count at one second.
    points = [(900, 900), (100, 900), (200, 1200), (700, 1750), (9850, 14850)]
    rows = [
        {
            "sid": "training",
            "gid": "timing",
            "number": 1,
            "date": "2026-04-10",
            "round": i + 1,
            "event": "Timing exercise",
            "teamName": "Band checks",
            "timeline": {a: [start], b: [follow]},
        }
        for i, (start, follow) in enumerate(points)
    ]
    study = case(("GC", "Band checks", "Estuary", "attacker", "Demo", a, b), rows)
    study.update(example=True, faced=False)
    return {"kind": "practice", "cards": [study], "report": {}}


if __name__ == "__main__":
    print(json.dumps(examples()))
