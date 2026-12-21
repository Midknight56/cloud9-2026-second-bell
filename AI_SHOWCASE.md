# Second Bell: how it was made

## The obstacle

Version 0.3.1 asked if two abilities in the first seconds follow each other more than the round clock explains. On the real data the answer was almost always "no". The best real effect was +6.6 points. So the question changed to opening tells: does a team's first 20 seconds show where it will plant? That needed a new data path, a shuffle test and a new screen in one working session.

## How the work was divided

Each piece was a small task file in [docs/tasks](docs/tasks) with its failing test named first. The Junie coding agent (Junie Lite) wrote the code. The lead read each diff, ran the tests, then ran a Junie review. Small faults were fixed by hand and are marked "lane lead, by hand" in the [tool log](docs/JETBRAINS-LOG.md).

| Piece | Tool |
| --- | --- |
| Plant reader, site clustering, tells and shuffle test, series reader, public data writer | Junie tasks 1 to 5 |
| Screen model, screen parts 1 to 3, release package | Junie tasks 6 to 10 |
| Label placement on every map, bundled font test | 2 more Junie tasks |
| Reviews of the changes | Junie review, 8 runs |
| Code checks on the final code | PyCharm 2026.3.1 on `analysis` (0 problems), WebStorm 2026.3.1 on `src` |

Junie ran 12 tasks for 84.4 minutes and 8 reviews for 19.3 minutes. The log has one row for every run.

## One real problem, and the fix

The detail panel passed its own tests but a screenshot showed no styles. Junie had left the old stylesheet inside a disabled `@media not all` block, and the new detail rules landed inside that block. Counting braces found it. The stylesheet now parses with every rule live. The browser flow test now checks three phone widths, the print sheet and accessibility, so a dead stylesheet fails a test.

## Mistakes the checks caught

- The release task left the old screen as a 650 line unused function. WebStorm listed it as unused. It is gone.
- Junie's review of the plant reader asked for a kept test of the feed path guard. The test is in `tests/test_plants.py`.
- The first totals did not match the research probe. The probe had measured cast zones on values already scaled to 0 to 1. [The real data check](docs/REAL-DATA-CHECK.md) shows both sets of numbers.

- The lead found overlapping strip labels and site letters on top of plant dots in 0.4.0. The flow test now measures every label box on every map with tells; the first run failed, then Junie reworked the strips and the label placement. The first version of the test only changed the link hash, so the page did not reload and it checked one map; it now reloads for each map.

## What to check

[Tells and shuffle test](analysis/tells.py), [its tests](tests/test_tells.py), [browser flow on the real data](tests/flows.mjs), [outside check](docs/OUTSIDE-CHECK.md), [JetBrains inspection index](docs/INSPECTIONS.json).

## Limits

Junie Lite is a small model. It needed corrections in several places, listed in the log. The inspection counts apply to the dated runs.
