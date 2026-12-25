# Second Bell: how it was made

## The obstacle

Version 0.3.1 asked if two abilities in the first seconds follow each other more than the round clock explains. On the real data the answer was almost always "no". The best real effect was +6.6 points. So the question changed to opening tells: does a team's first 20 seconds show where it will plant? That needed a new data path, a shuffle test and a new screen in one working session.

## How the work was divided

Each coding job was a small task file in [docs/tasks](docs/tasks). It names the tests to write first. Only the release task does not. The Junie coding agent (Junie Lite) wrote the code. The lead read each diff and ran the tests. Junie then reviewed the changes in 9 runs. The lead fixed small faults without Junie. Those rows are marked "lane lead, by hand" in the [tool log](docs/JETBRAINS-LOG.md).

| Piece | Tool |
| --- | --- |
| Plant reader, site clustering, tells and shuffle test, series reader, public data writer | Junie tasks 1 to 5 |
| Screen model, screen parts 1 to 3, release package | Junie tasks 6 to 10 |
| Label placement on every map, bundled font test, the type filter and pasted links | 3 more Junie tasks |
| Reviews of the changes | Junie review, 9 runs |
| Fault hunt on the finished code | JetBrains Air, 1 run of 4 minutes |
| Code checks on the final code | PyCharm 2026.3.1 on `analysis` (0 problems), WebStorm 2026.3.1 on `src` |

Junie ran 13 tasks for 91.3 minutes and 9 reviews for 22.7 minutes. One more review run read no code, and the log says so. The log has a row for each of these runs.

## One real problem, and the fix

The detail panel passed its own tests but a screenshot showed no styles. Junie had left the old stylesheet inside a disabled `@media not all` block, and the new detail rules landed inside that block. Counting braces found it. That block is gone. The browser flow test now checks the page at 15 widths from 320 to 1920 pixels, the print sheet and accessibility, so a dead stylesheet fails a test.

## A fault hunt with JetBrains Air

On 23 December, with every test green, a coding agent ran inside JetBrains Air. Its brief was one page: find one real fault that the tests miss, prove it with a test that fails, then fix it. It checked 8 possible faults in 4 minutes. The worst one: two tells can share rounds, and the second tell took the shared rounds off the first review sheet. For Teevee on Lotus, a sheet of 17 rounds fell to 3. Junie then fixed the next two faults on the list. Junie's review of the whole branch found one more, and it is fixed too. [The table, the failing test and the fix](docs/AIR-FAULT-HUNT.md)

## Mistakes the checks caught

- The release task left the old screen as a 650 line unused function. WebStorm listed it as unused. It is gone.
- Junie's review of the plant reader asked for a kept test of the feed path guard. The test is in `tests/test_plants.py`.
- The first totals did not match the research probe. The probe had measured cast zones on values already scaled to 0 to 1. [The real data check](docs/REAL-DATA-CHECK.md) shows both sets of numbers.

- The lead found overlapping strip labels and site letters on top of plant dots in 0.4.0. The flow test now measures the label boxes on each map with tells, for one team on each map; the first run failed, then Junie reworked the strips and the label placement. The first version of the test only changed the link hash, so the page did not reload and it checked one map; it now reloads for each map.

## What to check

[Tells and shuffle test](analysis/tells.py), [its tests](tests/test_tells.py), [browser flow on the real data](tests/flows.mjs), [outside check](docs/OUTSIDE-CHECK.md), [JetBrains inspection index](docs/INSPECTIONS.json).

## Limits

Junie Lite is a small model. It needed corrections in several places, listed in the log. The inspection counts apply to the dated runs.
