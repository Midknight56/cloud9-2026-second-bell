"""A fixed list of context choices applied locally before outcome ranking."""

from datetime import date

FIELDS = [
    "circuit",
    "team",
    "map",
    "side",
    "patch",
    "agent_a",
    "ability_a",
    "agent_b",
    "ability_b",
]


def parse_scope(filters, start=None, end=None):
    values = {}
    for item in filters:
        field, sep, text = item.partition("=")
        if field not in FIELDS or field in values or not sep or not text.strip():
            raise ValueError("Use one value per field. Choose " + ", ".join(FIELDS))
        values[field] = text.strip().casefold()
    for name, iso in (("start", start), ("end", end)):
        if iso:
            values[name] = date.fromisoformat(iso).isoformat()
    if values.get("start", "") > values.get("end", "9999"):
        raise ValueError("Start must be on or before end.")
    return values


def inside(scope, day):
    return not scope or scope.get("start", "") <= day <= scope.get("end", "9999")


def accepts(scope, **context):
    return not scope or all(
        k not in scope or str(v).casefold() == scope[k] for k, v in context.items()
    )
