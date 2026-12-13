"""Wholly invented times and identities for the practice edition."""

from .timing import case


def sample_cases():
    cards = []
    for i, (league, name, place, side) in enumerate(
        (
            ("VCT", "Northwind", "Estuary", "attacker"),
            ("GC", "Juniper", "Atrium", "defender"),
            ("VCT", "Meridian", "Foothill", "defender"),
            ("GC", "Solstice", "Estuary", "attacker"),
        )
    ):
        rows = []
        a, b = ("Kite", "signal-pulse"), ("Iris", "cloud-cover")
        for sid in range(3 if i != 3 else 1):
            for n in range(10):
                t = [800, 3300, 6100, 8900, 2200, 4800, 7250, 1200, 5600, 0][
                    n
                ] + sid * 80
                bt = [t + 1300] if (n + sid) % 3 != 2 else ([t + 4200] if n % 2 else [])
                if i == 1:
                    t, bt = 1000, [2000]
                elif i == 2:
                    bt = [max(t - 2500, 0)]
                elif n == 1:
                    bt = [t - 300, t + 1100, t + 3000]
                rows.append(
                    {
                        "sid": str(sid + 1),
                        "gid": str(20 + sid),
                        "number": sid % 2 + 1,
                        "date": f"2026-04-{10 + sid:02}",
                        "round": n + 1,
                        "event": "Practice series",
                        "teamName": name,
                        "timeline": {a: [t] if n != 9 else [11000], b: bt},
                    }
                )
        card = case((league, name, place, side, "Demo", a, b), rows)
        card.update(faced=False, example=True)
        cards.append(card)
    return cards
